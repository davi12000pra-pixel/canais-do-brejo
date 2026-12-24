import * as THREE from 'three';

/**
 * Jangada / Barco de Sucata (boat_base.glb + upgrades modulares).
 * Inclui:
 * - Física leve na água (inércia de velocidade e giro, flutuação e inclinação nas curvas)
 * - Lanterna frontal (SpotLight + farol brilhante na proa iluminando os canais)
 * - Rastro animado na água (anéis de espuma/ondulação atrás da popa ao navegar)
 */
export class Boat {
  constructor(scene, assets, navGrid, saveState) {
    this.scene = scene;
    this.assets = assets;
    this.navGrid = navGrid;
    this.radius = 1.15;

    this.group = new THREE.Group();
    this.group.name = 'boat_entity';

    this.baseModel = assets.instance('boat_base');
    this.group.add(this.baseModel);

    this.oar = this.baseModel.getObjectByName('oar');
    this.propeller = null;

    // Lanterna frontal fixa na proa (mesmo na jangada inicial) para iluminar os canais
    this._setupFrontLantern();

    // Anexa upgrades caso já desbloqueados no save
    this.upgradeMeshes = {};
    this.cargoBonus = 0;
    this.shipyardSpeedMult = 1.0;
    this.applyUpgrades(saveState?.boatUpgrades || {}, saveState?.buildings?.shipyard || 0);

    // Física leve na água
    this.speed = 0;
    this.angularVel = 0;
    this.maxSpeed = 10.0;
    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.justBoosted = false;
    this.lastValid = { x: 23, z: 0 };
    this.validTimer = 0;
    this.stuckTimer = 0;
    this.stuckAnchor = { x: 23, z: 0 };
    this.isStuckHint = false;

    this.group.position.set(23, 0, 0);
    this.group.rotation.y = Math.PI / 2;
    scene.add(this.group);

    // Pool leve de rastro na água (20 anéis de espuma que expandem e somem)
    this._setupWakeTrail();
  }

  _setupFrontLantern() {
    // Poste curto e lanterna âmbar na proa (+Z local)
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, 0.36, 1.55);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.6, metalness: 0.8 }),
    );
    pole.position.y = 0.42;
    bowGroup.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8),
      new THREE.MeshStandardMaterial({
        color: 0xffdf99,
        emissive: 0xffb84d,
        emissiveIntensity: 5.0,
        roughness: 0.2,
      }),
    );
    bulb.position.set(0, 0.82, 0.08);
    bowGroup.add(bulb);
    this.group.add(bowGroup);

    // Luz pontual quente local na proa
    this.lampLight = new THREE.PointLight(0xffcf7a, 8.5, 22, 1.5);
    this.lampLight.position.set(0, 1.45, 1.85);
    this.group.add(this.lampLight);

    // Feixe direcional (SpotLight) apontando para a frente nos canais nebulosos
    this.headlight = new THREE.SpotLight(0xffe1a8, 18.0, 34, Math.PI / 4.2, 0.55, 1.35);
    this.headlight.position.set(0, 1.35, 1.8);
    this.headlightTarget = new THREE.Object3D();
    this.headlightTarget.position.set(0, 0.1, 14.0);
    this.group.add(this.headlightTarget);
    this.headlight.target = this.headlightTarget;
    this.group.add(this.headlight);
  }

  _setupWakeTrail() {
    this.wakePool = [];
    this.wakeSpawnTimer = 0;
    const geo = new THREE.RingGeometry(0.35, 0.62, 14);
    geo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9fd1be,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.wakePool.push({ mesh, life: 0, maxLife: 1.15 });
    }
  }

  _spawnWake(x, z, boost) {
    const slot = this.wakePool.find((w) => w.life <= 0);
    if (!slot) return;
    slot.life = slot.maxLife;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, 0.04, z);
    slot.mesh.scale.setScalar(boost ? 1.05 : 0.78);
    slot.mesh.material.opacity = boost ? 0.55 : 0.38;
  }

  _updateWake(dt) {
    for (const w of this.wakePool) {
      if (w.life <= 0) continue;
      w.life -= dt;
      if (w.life <= 0) {
        w.mesh.visible = false;
        continue;
      }
      const prog = 1 - w.life / w.maxLife; // 0 -> 1
      const scale = 0.8 + prog * 2.5;
      w.mesh.scale.set(scale, scale, 1);
      w.mesh.material.opacity = (1 - prog) * 0.42;
    }
  }

  _buildCargoMesh() {
    const g = new THREE.Group();
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x85603a, roughness: 0.86 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0xc2934b, roughness: 0.6, metalness: 0.4 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.45, 0.56), crateMat);
    c1.position.set(-0.55, 0.62, -0.55);
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.48), crateMat);
    c2.position.set(0.58, 0.58, -0.68);
    c2.rotation.y = 0.25;
    g.add(c2);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.6), strapMat);
    strap.position.set(-0.55, 0.68, -0.55);
    g.add(strap);
    return g;
  }

  applyUpgrades(upgrades = {}, shipyardLevel = 0) {
    const map = [
      ['armor', 'boat_armor'],
      ['lamp', 'boat_lamp'],
      ['engine', 'boat_engine'],
    ];

    // Remove peças caso um Novo Jogo tenha zerado os upgrades
    for (const [key] of [...map, ['cargo', null]]) {
      const lvl = Number(upgrades[key] || 0);
      if (lvl <= 0 && this.upgradeMeshes[key]) {
        this.group.remove(this.upgradeMeshes[key]);
        delete this.upgradeMeshes[key];
        if (key === 'engine') this.propeller = null;
      }
    }

    for (const [key, modelName] of map) {
      const lvl = Number(upgrades[key] || 0);
      if (lvl >= 1 && !this.upgradeMeshes[key]) {
        const m = this.assets.instance(modelName);
        this.group.add(m);
        this.upgradeMeshes[key] = m;
        if (key === 'engine') {
          this.propeller = m.getObjectByName('propeller');
        }
      }
    }

    const cargoLvl = Number(upgrades.cargo || 0);
    if (cargoLvl >= 1 && !this.upgradeMeshes.cargo) {
      const cm = this._buildCargoMesh();
      this.group.add(cm);
      this.upgradeMeshes.cargo = cm;
    }

    // Aplica ganhos reais dos níveis
    const engineLvl = Number(upgrades.engine || 0);
    const lampLvl = Number(upgrades.lamp || 0);
    this.shipyardSpeedMult = shipyardLevel >= 2 ? 1.3 : shipyardLevel >= 1 ? 1.15 : 1.0;
    const baseMax = engineLvl >= 2 ? 15.5 : engineLvl >= 1 ? 13.0 : 10.0;
    this.maxSpeed = baseMax * this.shipyardSpeedMult;
    this.cargoBonus = cargoLvl;

    this.lampLight.intensity = lampLvl >= 2 ? 18.0 : lampLvl >= 1 ? 14.0 : 8.5;
    this.headlight.intensity = lampLvl >= 2 ? 36.0 : lampLvl >= 1 ? 26.0 : 18.0;
    this.headlight.distance = lampLvl >= 2 ? 60 : lampLvl >= 1 ? 46 : 34;
  }

  setPosition(x, z, rotY = this.group.rotation.y) {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = rotY;
    this.speed = 0;
    this.angularVel = 0;
    this.lastValid.x = x;
    this.lastValid.z = z;
    this.stuckTimer = 0;
    this.isStuckHint = false;
  }

  updateIdle(dt, time) {
    this._updateWake(dt);
    this.group.position.y = Math.sin(time * 1.9 + 0.5) * 0.06;
    this.group.rotation.z = Math.sin(time * 1.4) * 0.03;
    this.group.rotation.x = Math.cos(time * 1.2) * 0.025;
    this.lampLight.intensity = (this.upgradeMeshes.lamp ? 14 : 8.5) + Math.sin(time * 7.8) * 0.7;
  }

  updateDriving(dt, time, input) {
    this._updateWake(dt);

    if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);

    let throttle = 0;
    let steer = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) throttle += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) throttle -= 0.65;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) steer += 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) steer -= 1;

    this.justBoosted = false;
    if ((input.consumePress('ShiftLeft') || input.consumePress('ShiftRight')) && this.boostCooldown <= 0) {
      this.boostTimer = 0.7;
      this.boostCooldown = 1.9;
      this.justBoosted = true;
    }

    // Inércia angular suave na água
    const turnMul = throttle < -0.1 ? -1 : 1;
    const targetAngVel = steer * 2.35 * turnMul;
    this.angularVel += (targetAngVel - this.angularVel) * Math.min(1, dt * 7.5);
    this.group.rotation.y += this.angularVel * dt;

    const top = this.boostTimer > 0 ? this.maxSpeed * 1.42 : this.maxSpeed;
    const accel = 15.5;
    if (throttle !== 0) {
      this.speed += throttle * accel * dt;
      this.speed = THREE.MathUtils.clamp(this.speed, -top * 0.5, top);
    } else {
      // Arrasto hidrodinâmico suave
      this.speed *= Math.max(0, 1 - dt * 2.6);
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
    }

    const fx = Math.sin(this.group.rotation.y);
    const fz = Math.cos(this.group.rotation.y);
    const dx = fx * this.speed * dt;
    const dz = fz * this.speed * dt;

    if (Math.abs(this.speed) > 0.05) {
      const res = this.navGrid.move(
        this.group.position.x,
        this.group.position.z,
        dx,
        dz,
        'water',
        this.radius,
        this.lastValid.x,
        this.lastValid.z,
      );
      this.group.position.x = res.x;
      this.group.position.z = res.z;
      if (res.collided) this.speed *= 0.65;

      // Emite rastro na água atrás da popa
      this.wakeSpawnTimer += dt * (Math.abs(this.speed) * 0.9);
      if (this.wakeSpawnTimer >= 0.42) {
        this.wakeSpawnTimer = 0;
        const sternX = this.group.position.x - fx * 1.85;
        const sternZ = this.group.position.z - fz * 1.85;
        this._spawnWake(sternX, sternZ, this.boostTimer > 0);
      }
    }

    // Atualiza lastValidPosition
    this.validTimer += dt;
    if (this.validTimer >= 0.5) {
      this.validTimer = 0;
      if (this.navGrid.isValidPosition(this.group.position.x, this.group.position.z, 'water', this.radius)) {
        this.lastValid.x = this.group.position.x;
        this.lastValid.z = this.group.position.z;
      }
    }

    // Detector de travamento
    if (throttle !== 0) {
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

    // Balanço na água + inclinação na curva e aceleração
    this.group.position.y = Math.sin(time * 2.4) * 0.065;
    this.group.rotation.z = Math.sin(time * 1.8) * 0.03 + this.angularVel * 0.05;
    this.group.rotation.x = Math.cos(time * 1.5) * 0.025 - (this.speed / this.maxSpeed) * 0.05;

    if (this.oar) {
      this.oar.rotation.x = -0.95 + Math.sin(time * (Math.abs(this.speed) * 0.9 + 1.5)) * 0.35;
    }
    if (this.propeller) {
      this.propeller.rotation.z += dt * (4 + Math.abs(this.speed) * 3.5);
    }
    this.lampLight.intensity = (this.upgradeMeshes.lamp ? 14 : 8.5) + Math.sin(time * 8.2) * 0.7;
  }
}
