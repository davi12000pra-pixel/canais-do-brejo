import * as THREE from 'three';
import { LAND_Y } from '../world/sectors/mapData.js';

/**
 * Jogador a pé (player.glb + weapon_melee.glb no weapon_socket + luz quente na lanterna).
 * Controles fluidos:
 *   WASD = andar | Shift (segurar) = correr | Espaço = esquiva/pulo ágil
 * Usa NavGrid para movimentação limpa sem travamentos + detector de travamento.
 */
export class Player {
  constructor(scene, assets, navGrid) {
    this.scene = scene;
    this.assets = assets;
    this.navGrid = navGrid;
    this.radius = 0.45;
    this.walkSpeed = 6.2;
    this.sprintSpeed = 9.6;
    this.dodgeSpeed = 13.0;
    this.dodgeDuration = 0.34;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDir = new THREE.Vector2(0, 1);
    this.isSprinting = false;

    this.group = new THREE.Group();
    this.group.name = 'player_entity';

    this.model = assets.instance('player');
    this.group.add(this.model);

    // Anexa arma visível na mão direita (weapon_socket)
    this.weaponSocket = this.model.getObjectByName('weapon_socket');
    this.weaponMesh = null;
    this.equipWeapon('melee', 1, 1);

    // Luz quente na lanterna do explorador
    const lanternAnchor = this.model.getObjectByName('lantern_light');
    this.lanternLight = new THREE.PointLight(0xffb85c, 9.5, 16, 1.6);
    if (lanternAnchor) {
      lanternAnchor.add(this.lanternLight);
    } else {
      this.lanternLight.position.set(0.35, 0.75, 0.1);
      this.group.add(this.lanternLight);
    }

    // Partes nomeadas para animação procedural
    this.parts = {
      body: this.model.getObjectByName('body'),
      head: this.model.getObjectByName('head'),
      armL: this.model.getObjectByName('arm_L'),
      armR: this.model.getObjectByName('arm_R'),
      legL: this.model.getObjectByName('leg_L'),
      legR: this.model.getObjectByName('leg_R'),
    };

    this.walkPhase = 0;
    this.isMoving = false;
    this.justJumped = false;
    this.meleeAnim = 0;
    this.rangedAnim = 0;
    this.hurtFlash = 0;
    this.comboStep = 1;
    this.lastValid = { x: 15, z: 0 };
    this.validTimer = 0;

    // Coleta materiais para flash de dano
    this.matData = [];
    this.model.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => m.clone());
        for (const m of child.material) {
          this.matData.push({
            mat: m,
            baseEmissive: m.emissive ? m.emissive.clone() : new THREE.Color(0),
            baseEmissiveIntensity: m.emissiveIntensity ?? 0,
          });
        }
      } else {
        child.material = child.material.clone();
        const m = child.material;
        this.matData.push({
          mat: m,
          baseEmissive: m.emissive ? m.emissive.clone() : new THREE.Color(0),
          baseEmissiveIntensity: m.emissiveIntensity ?? 0,
        });
      }
    });

    // Detector de travamento (regra 8: input ativo por 2s com deslocamento < 0.1m)
    this.stuckTimer = 0;
    this.stuckAnchor = { x: 15, z: 0 };
    this.isStuckHint = false;

    this.group.position.set(15, LAND_Y, 0);
    scene.add(this.group);
  }

  equipWeapon(activeType = 'melee', meleeLevel = 1, rangedLevel = 1) {
    if (!this.weaponSocket) return;
    if (this.weaponMesh) {
      this.weaponSocket.remove(this.weaponMesh);
      this.weaponMesh = null;
    }
    const modelName = activeType === 'ranged' ? 'weapon_ranged' : 'weapon_melee';
    const tier = activeType === 'ranged' ? rangedLevel : meleeLevel;
    const mesh = this.assets.instance(modelName);
    // Leve ganho visual de escala para tiers superiores da arma
    const s = 1.0 + (Math.max(1, tier) - 1) * 0.1;
    mesh.scale.setScalar(s);
    this.weaponSocket.add(mesh);
    this.weaponMesh = mesh;
  }

  isInvulnerable() {
    return this.dodgeTimer > 0.02;
  }

  triggerMeleeAnim(comboStep = 1) {
    this.comboStep = comboStep;
    this.meleeAnim = 1.0;
  }

  triggerRangedAnim() {
    this.rangedAnim = 1.0;
  }

  triggerHurtFlash() {
    this.hurtFlash = 0.22;
    const red = new THREE.Color(0xff3b30);
    for (const md of this.matData) {
      if (!md.mat.emissive) continue;
      md.mat.emissive.copy(red);
      md.mat.emissiveIntensity = 1.6;
    }
  }

  setPosition(x, z, rotY = this.group.rotation.y) {
    this.group.position.set(x, LAND_Y, z);
    this.group.rotation.y = rotY;
    this.dodgeTimer = 0;
    this.lastValid.x = x;
    this.lastValid.z = z;
    this.stuckTimer = 0;
    this.isStuckHint = false;
  }

  setVisible(v) {
    this.group.visible = v;
  }

  update(dt, time, input, cameraYaw) {
    // Flicker suave da lanterna do jogador
    this.lanternLight.intensity = 9.0 + Math.sin(time * 9.1) * 0.9 + Math.sin(time * 16.3) * 0.4;

    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.meleeAnim > 0) this.meleeAnim = Math.max(0, this.meleeAnim - dt * 4.2);
    if (this.rangedAnim > 0) this.rangedAnim = Math.max(0, this.rangedAnim - dt * 5.0);
    if (this.hurtFlash > 0) {
      this.hurtFlash -= dt;
      if (this.hurtFlash <= 0) {
        for (const md of this.matData) {
          if (!md.mat.emissive) continue;
          md.mat.emissive.copy(md.baseEmissive);
          md.mat.emissiveIntensity = md.baseEmissiveIntensity;
        }
      }
    }

    // Direção do teclado relativa à câmera (W = frente da câmera)
    let inX = 0;
    let inZ = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) inZ -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) inZ += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) inX -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) inX += 1;

    const hasInput = inX !== 0 || inZ !== 0;
    this.isSprinting = hasInput && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));

    let moveX = 0;
    let moveZ = 0;
    if (hasInput) {
      const len = Math.hypot(inX, inZ);
      inX /= len;
      inZ /= len;
      const sinY = Math.sin(cameraYaw);
      const cosY = Math.cos(cameraYaw);
      moveX = inX * cosY + inZ * sinY;
      moveZ = -inX * sinY + inZ * cosY;
    }

    // Espaço = esquiva / pulo ágil com arco vertical suave
    this.justJumped = false;
    if (input.consumePress('Space') && this.dodgeCooldown <= 0 && this.dodgeTimer <= 0) {
      this.dodgeTimer = this.dodgeDuration;
      this.dodgeCooldown = 0.65;
      this.justJumped = true;
      if (hasInput) {
        this.dodgeDir.set(moveX, moveZ).normalize();
      } else {
        this.dodgeDir.set(Math.sin(this.group.rotation.y), Math.cos(this.group.rotation.y));
      }
    }

    let dx = 0;
    let dz = 0;
    let movingSpeed = 0;
    let jumpOffset = 0;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      const prog = 1 - this.dodgeTimer / this.dodgeDuration; // 0 -> 1
      jumpOffset = Math.sin(prog * Math.PI) * 0.92;
      dx = this.dodgeDir.x * this.dodgeSpeed * dt;
      dz = this.dodgeDir.y * this.dodgeSpeed * dt;
      movingSpeed = this.dodgeSpeed;
    } else if (hasInput) {
      const spd = this.isSprinting ? this.sprintSpeed : this.walkSpeed;
      dx = moveX * spd * dt;
      dz = moveZ * spd * dt;
      movingSpeed = spd;
    }

    if (movingSpeed > 0.01) {
      const res = this.navGrid.move(
        this.group.position.x,
        this.group.position.z,
        dx,
        dz,
        'land',
        this.radius,
        this.lastValid.x,
        this.lastValid.z,
      );
      this.group.position.x = res.x;
      this.group.position.z = res.z;

      // Rotação suave na direção do movimento
      const targetAngle = Math.atan2(dx, dz);
      let diff = targetAngle - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, dt * 15);
    }

    this.group.position.y = LAND_Y + jumpOffset;
    this.isMoving = movingSpeed > 0.2 && jumpOffset <= 0.05;

    // Atualiza lastValidPosition a cada 0.5s
    this.validTimer += dt;
    if (this.validTimer >= 0.5) {
      this.validTimer = 0;
      if (this.navGrid.isValidPosition(this.group.position.x, this.group.position.z, 'land', this.radius)) {
        this.lastValid.x = this.group.position.x;
        this.lastValid.z = this.group.position.z;
      }
    }

    // Detector de travamento (regra 8)
    if (hasInput) {
      const moved = Math.hypot(
        this.group.position.x - this.stuckAnchor.x,
        this.group.position.z - this.stuckAnchor.z,
      );
      if (moved < 0.1) {
        this.stuckTimer += dt;
        if (this.stuckTimer > 2.0) this.isStuckHint = true;
      } else {
        this.stuckTimer = 0;
        this.isStuckHint = false;
        this.stuckAnchor.x = this.group.position.x;
        this.stuckAnchor.z = this.group.position.z;
      }
    } else {
      this.stuckTimer = 0;
      this.isStuckHint = false;
      this.stuckAnchor.x = this.group.position.x;
      this.stuckAnchor.z = this.group.position.z;
    }

    // Animação procedural de caminhada / corrida / pulo-esquiva / idle
    this._animate(dt, time, movingSpeed, jumpOffset > 0.05);
  }

  /** Animação do explorador sentado/pilotando em cima da jangada/barco. */
  updateRiding(time, boatSpeed = 0) {
    const p = this.parts;
    this.lanternLight.intensity = 9.0 + Math.sin(time * 9.1) * 0.9 + Math.sin(time * 16.3) * 0.4;
    // Pose sentada/firme no convés segurando lanterna à frente e remando/guiando
    const sway = Math.sin(time * 2.2) * 0.05;
    const drive = Math.min(1, Math.abs(boatSpeed) / 10);
    if (p.legL) p.legL.rotation.x = -1.15;
    if (p.legR) p.legR.rotation.x = -1.15;
    if (p.body) {
      p.body.position.y = 0.9;
      p.body.rotation.x = 0.06 + drive * 0.08 + sway;
    }
    if (p.armL) {
      // Braço da lanterna levemente erguido
      p.armL.rotation.x = -0.68 + Math.sin(time * 2.8) * 0.06;
    }
    if (p.armR) {
      // Braço direito acompanhando o remo/direção
      p.armR.rotation.x = -0.55 + Math.sin(time * (1.8 + drive * 3.5)) * (0.08 + drive * 0.28);
      p.armR.rotation.z *= 0.8;
    }
    if (p.head) {
      p.head.rotation.y = Math.sin(time * 1.1) * 0.14;
    }
  }

  _animate(dt, time, speed, inAir) {
    const p = this.parts;
    if (inAir) {
      if (p.legL) p.legL.rotation.x = 0.55;
      if (p.legR) p.legR.rotation.x = -0.45;
      if (p.armL) p.armL.rotation.x = -0.65;
      if (p.armR) p.armR.rotation.x = -0.5;
      if (p.body) p.body.rotation.x = 0.18;
      return;
    }

    if (p.body) p.body.rotation.x *= 0.8;

    if (speed > 0.2) {
      const freq = this.isSprinting ? 15.5 : 10.8;
      const amp = this.isSprinting ? 0.85 : 0.62;
      this.walkPhase += dt * freq;
      const s = Math.sin(this.walkPhase);
      if (p.legL) p.legL.rotation.x = s * amp;
      if (p.legR) p.legR.rotation.x = -s * amp;
      if (p.armL) p.armL.rotation.x = -0.35 - s * 0.28;
      if (p.armR && this.meleeAnim <= 0 && this.rangedAnim <= 0) p.armR.rotation.x = s * (amp * 0.85);
      if (p.body) {
        p.body.position.y = 0.9 + Math.abs(s) * (this.isSprinting ? 0.065 : 0.038);
        p.body.rotation.x = this.isSprinting ? 0.12 : 0.04;
      }
    } else {
      const breathe = Math.sin(time * 2.6);
      if (p.legL) p.legL.rotation.x *= 0.82;
      if (p.legR) p.legR.rotation.x *= 0.82;
      if (p.armL) p.armL.rotation.x = -0.28 + breathe * 0.05;
      if (p.armR && this.meleeAnim <= 0 && this.rangedAnim <= 0) p.armR.rotation.x = breathe * 0.04;
      if (p.body) p.body.position.y = 0.9 + breathe * 0.015;
    }

    // Animação de golpe corpo a corpo ou recuo de disparo
    if (p.armR) {
      if (this.meleeAnim > 0) {
        const swing = Math.sin(this.meleeAnim * Math.PI);
        const side = this.comboStep === 2 ? -0.65 : 0.65;
        p.armR.rotation.x = -1.75 * swing;
        p.armR.rotation.z = side * swing;
      } else if (this.rangedAnim > 0) {
        const kick = Math.sin(this.rangedAnim * Math.PI);
        p.armR.rotation.x = -1.25 + kick * 0.38;
        p.armR.rotation.z *= 0.7;
      } else {
        p.armR.rotation.z *= 0.82;
      }
    }
  }
}
