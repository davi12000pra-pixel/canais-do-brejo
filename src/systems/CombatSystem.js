import * as THREE from 'three';
import { ENEMY_ACTORS, LAND_Y } from '../world/sectors/mapData.js';

const BOSS_CONFIGS = {
  boss_scrap: {
    id: 'boss_scrap',
    flagKey: 'bossSucateiro',
    name: 'Chefe Sucateiro',
    title: 'Senhor das Docas',
    sectorId: 'zona_docas',
    center: { x: 66, z: 0 },
    maxHp: 180,
    speed: 4.1,
    mistColor: 0x6b7f3a,
    dropName: 'Núcleo Goblin',
    alchemistPts: null,
  },
  boss_alchemist: {
    id: 'boss_alchemist',
    flagKey: 'bossAlquimista',
    name: 'Duende Alquimista',
    title: 'Mestre do Bairro Submerso',
    sectorId: 'bairro_submerso',
    center: { x: 0, z: 71 },
    maxHp: 230,
    speed: 3.4,
    mistColor: 0x6e3ca8,
    dropName: 'Núcleo Goblin',
    alchemistPts: [
      { x: -7.5, z: 68.5 },
      { x: 7.5, z: 68.5 },
      { x: -7.5, z: 78.5 },
      { x: 7.5, z: 78.5 },
    ],
  },
  boss_king: {
    id: 'boss_king',
    flagKey: 'bossReiLodo',
    name: 'Rei do Lodo',
    title: 'Chefão Final · Engenhoca a Vapor',
    sectorId: 'forte_lodo',
    center: { x: 0, z: -71 },
    maxHp: 320,
    speed: 3.1,
    mistColor: 0x4ca832,
    dropName: 'Núcleo Goblin',
    alchemistPts: null,
  },
};

function makeMiniHpBar() {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x111512, side: THREE.DoubleSide }),
  );
  g.add(bg);
  const fillGeo = new THREE.PlaneGeometry(1.07, 0.09);
  fillGeo.translate(0.535, 0, 0);
  const fill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
  );
  fill.position.set(-0.535, 0, 0.01);
  g.add(fill);
  g.position.set(0, 1.95, 0);
  g.visible = false;
  return { group: g, fill };
}

function collectMaterials(obj) {
  const mats = [];
  obj.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    if (Array.isArray(child.material)) {
      child.material = child.material.map((m) => m.clone());
      mats.push(...child.material);
    } else {
      child.material = child.material.clone();
      mats.push(child.material);
    }
  });
  return mats.map((m) => ({
    mat: m,
    baseEmissive: m.emissive ? m.emissive.clone() : new THREE.Color(0),
    baseEmissiveIntensity: m.emissiveIntensity ?? 0,
  }));
}

/**
 * Sistema completo de combate:
 * - Ataques do jogador: Corpo a Corpo (Tecla 1 / Clique Esq, combo x3 + empurrão) e Longo Alcance (Tecla 2 / Clique Dir, projétil com recarga curta)
 * - Goblins patrulheiros (IA, coleira, ataque telegrafado, knockback, flash de dano, mini HP bar e respawn)
 * - 3 Chefões épicos com ataques telegrafados no chão/água, drop de Núcleo Goblin e limpeza da névoa tóxica do setor
 */
export class CombatSystem {
  constructor(scene, assets, navGrid, atmosphere, world, sfx, callbacks) {
    this.scene = scene;
    this.assets = assets;
    this.navGrid = navGrid;
    this.atmosphere = atmosphere;
    this.world = world;
    this.sfx = sfx;
    this.callbacks = callbacks; // { onDamagePlayer, onFloatingText, onScreenShake, onBossDefeated, onEnemyDefeated, getClaraGoblins, onHitClaraGoblin }

    this.group = new THREE.Group();
    this.group.name = 'combat_root';
    scene.add(this.group);

    this.goblins = [];
    this.bosses = [];
    this.mistClouds = new Map();
    this.projectiles = [];
    this.slashes = [];
    this.telegraphs = [];
    this.hazardPools = [];
    this.rings = [];

    // Estado dos ataques do jogador
    this.meleeCooldown = 0;
    this.rangedCooldown = 0;
    this.rangedMaxCooldown = 0.85;
    this.comboStep = 0;
    this.comboResetTimer = 0;

    // Geometrias compartilhadas
    this._projGeo = new THREE.ConeGeometry(0.14, 0.72, 6);
    this._projGeo.rotateX(Math.PI / 2);
    this._ringGeo = new THREE.RingGeometry(0.88, 1.0, 28);
    this._ringGeo.rotateX(-Math.PI / 2);
    this._discGeo = new THREE.CircleGeometry(1, 24);
    this._discGeo.rotateX(-Math.PI / 2);

    this._buildActors();
    this._buildToxicMists();
  }

  _buildActors() {
    let gIdx = 0;
    for (let i = 0; i < ENEMY_ACTORS.length; i++) {
      const a = ENEMY_ACTORS[i];
      const obj = this.assets.instance(a.model);
      obj.position.set(a.x, LAND_Y, a.z);
      obj.rotation.y = a.rotY;
      this.group.add(obj);

      const matData = collectMaterials(obj);
      const parts = {
        head: obj.getObjectByName('head'),
        armL: obj.getObjectByName('arm_L'),
        armR: obj.getObjectByName('arm_R'),
        legL: obj.getObjectByName('leg_L'),
        legR: obj.getObjectByName('leg_R'),
      };

      if (!a.isBoss) {
        const hpBar = makeMiniHpBar();
        obj.add(hpBar.group);
        this.goblins.push({
          id: `goblin_${gIdx++}`,
          obj,
          matData,
          parts,
          hpBar,
          sector: a.sector,
          spawnX: a.x,
          spawnZ: a.z,
          baseRotY: a.rotY,
          x: a.x,
          z: a.z,
          hp: 38,
          maxHp: 38,
          speed: 3.6,
          radius: 0.55,
          state: 'PATROL', // PATROL | CHASE | TELEGRAPH | RETURN | DEAD
          patrolAngle: gIdx * 1.4,
          attackTimer: 0,
          telegraphTimer: 0,
          respawnTimer: 0,
          flashTimer: 0,
          kx: 0,
          kz: 0,
          phase: i * 1.3,
          dropType: a.sector === 'bairro_submerso' ? 'esporo' : a.sector === 'forte_lodo' ? 'engrenagem' : 'sucata',
        });
      } else {
        const cfg = BOSS_CONFIGS[a.model];
        if (!cfg) continue;
        const lantern = a.light ? { x: a.x, y: LAND_Y + 2.2, z: a.z, color: a.light } : null;
        if (lantern) this.atmosphere.registerLantern(lantern.x, lantern.y, lantern.z, lantern.color, 9.5, 20);

        this.bosses.push({
          cfg,
          obj,
          matData,
          parts,
          spawnX: a.x,
          spawnZ: a.z,
          baseRotY: a.rotY,
          x: a.x,
          z: a.z,
          hp: cfg.maxHp,
          maxHp: cfg.maxHp,
          radius: 1.45,
          defeated: false,
          active: false,
          phase2: false,
          attackCooldown: 1.6,
          attackIndex: 0,
          alchSpot: 0,
          chargeDir: { x: 0, z: 0 },
          chargeTimer: 0,
          flashTimer: 0,
          kx: 0,
          kz: 0,
          phase: i * 1.3,
        });
      }
    }
  }

  _buildToxicMists() {
    for (const cfg of Object.values(BOSS_CONFIGS)) {
      const g = new THREE.Group();
      g.position.set(cfg.center.x, 0, cfg.center.z);

      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(20, 22, 6.5, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: cfg.mistColor,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      shell.position.y = 3.2;
      g.add(shell);

      // Partículas de gás tóxico flutuando no setor
      const count = 42;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 4 + Math.random() * 16;
        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = 0.9 + Math.random() * 4.2;
        positions[i * 3 + 2] = Math.sin(a) * r;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pts = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({
          color: cfg.mistColor,
          size: 1.4,
          map: this.atmosphere.glowTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        }),
      );
      g.add(pts);

      this.group.add(g);
      this.mistClouds.set(cfg.flagKey, { group: g, pts, shell });
    }
  }

  syncWithSave(saveState) {
    for (const b of this.bosses) {
      const isDead = Boolean(saveState?.flags?.[b.cfg.flagKey]);
      b.defeated = isDead;
      b.obj.visible = !isDead;
      b.active = false;
      b.chargeTimer = 0;
      if (!isDead) {
        b.x = b.spawnX;
        b.z = b.spawnZ;
        b.hp = b.maxHp;
        b.phase2 = false;
        b.obj.position.set(b.x, LAND_Y, b.z);
        b.obj.rotation.y = b.baseRotY;
      }
      const mist = this.mistClouds.get(b.cfg.flagKey);
      if (mist) mist.group.visible = !isDead;
    }
    this._clearEffects();
  }

  getDefeatedBossCount() {
    return this.bosses.filter((b) => b.defeated).length;
  }

  getRangedCooldownRatio() {
    if (this.rangedMaxCooldown <= 0) return 0;
    return Math.max(0, Math.min(1, this.rangedCooldown / this.rangedMaxCooldown));
  }

  getActiveBossHudInfo(playerX, playerZ) {
    for (const b of this.bosses) {
      if (b.defeated) continue;
      const d = Math.hypot(playerX - b.x, playerZ - b.z);
      if (d <= 22.0) {
        return {
          name: b.cfg.name,
          title: b.cfg.title,
          hp: Math.max(0, Math.ceil(b.hp)),
          maxHp: b.maxHp,
          phase: b.phase2 ? 2 : 1,
        };
      }
    }
    return null;
  }

  resetBosses() {
    for (const b of this.bosses) {
      if (b.defeated) continue;
      b.active = false;
      b.chargeTimer = 0;
      b.hp = b.maxHp;
      b.phase2 = false;
      b.x = b.spawnX;
      b.z = b.spawnZ;
      b.attackCooldown = 1.4;
      b.obj.position.set(b.x, LAND_Y, b.z);
      b.obj.rotation.y = b.baseRotY;
    }
    for (const g of this.goblins) {
      if (g.state === 'DEAD') continue;
      g.state = 'PATROL';
      g.telegraphTimer = 0;
      g.kx = 0;
      g.kz = 0;
    }
    this._clearEffects();
  }

  _clearEffects() {
    for (const t of this.telegraphs) this.group.remove(t.mesh);
    this.telegraphs.length = 0;
    for (const p of this.hazardPools) this.group.remove(p.mesh);
    this.hazardPools.length = 0;
    for (const r of this.rings) this.group.remove(r.mesh);
    this.rings.length = 0;
    for (const pr of this.projectiles) this.group.remove(pr.mesh);
    this.projectiles.length = 0;
  }

  _flashEntity(entity, duration = 0.14, colorHex = 0xffffff) {
    entity.flashTimer = duration;
    const c = new THREE.Color(colorHex);
    for (const md of entity.matData) {
      if (!md.mat.emissive) continue;
      md.mat.emissive.copy(c);
      md.mat.emissiveIntensity = 1.8;
    }
  }

  _updateFlash(entity, dt) {
    if (entity.flashTimer <= 0) return;
    entity.flashTimer -= dt;
    if (entity.flashTimer <= 0) {
      for (const md of entity.matData) {
        if (!md.mat.emissive) continue;
        md.mat.emissive.copy(md.baseEmissive);
        md.mat.emissiveIntensity = md.baseEmissiveIntensity;
      }
    }
  }

  // ==================== ATAQUES DO JOGADOR ====================

  triggerMelee(playerPos, facingYaw, aimDir, weaponTier, forgeLevel) {
    if (this.meleeCooldown > 0) return false;
    const level = weaponTier?.level || 1;
    this.meleeCooldown = level === 3 ? 0.30 : level === 2 ? 0.36 : 0.42;

    this.comboStep = this.comboResetTimer > 0 ? (this.comboStep % 3) + 1 : 1;
    this.comboResetTimer = 1.15;

    const forgeMult = forgeLevel >= 2 ? 1.3 : forgeLevel >= 1 ? 1.15 : 1.0;
    const comboMult = this.comboStep === 3 ? 1.45 : this.comboStep === 2 ? 1.18 : 1.0;
    const dmg = Math.round((weaponTier?.damage || 12) * forgeMult * comboMult);
    const range = (level === 3 ? 3.8 : level === 2 ? 3.2 : 2.7) + (this.comboStep === 3 ? 0.5 : 0);
    const knock = this.comboStep === 3 ? 9.5 : 5.8;

    const yaw = aimDir ? Math.atan2(aimDir.x, aimDir.z) : facingYaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);

    // Arco luminoso de corte 3D
    const slashColor = this.comboStep === 3 ? 0xfbbf24 : level === 3 ? 0x5ff3ff : 0xffe4a8;
    const slashGeo = new THREE.RingGeometry(range * 0.45, range * 0.98, 16, 1, -Math.PI * 0.38, Math.PI * 0.76);
    slashGeo.rotateX(-Math.PI / 2);
    const slashMat = new THREE.MeshBasicMaterial({
      color: slashColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const slash = new THREE.Mesh(slashGeo, slashMat);
    slash.position.set(playerPos.x, LAND_Y + 0.95, playerPos.z);
    // RingGeometry abre em +X; ajusta para apontar para (fx, fz)
    slash.rotation.y = Math.atan2(fx, fz) - Math.PI / 2;
    this.group.add(slash);
    this.slashes.push({ mesh: slash, life: 0.18, maxLife: 0.18 });

    this.sfx.playMeleeSwing(this.comboStep);

    let hitSomething = false;
    // Acerto em goblins
    for (const g of this.goblins) {
      if (g.state === 'DEAD') continue;
      const dx = g.x - playerPos.x;
      const dz = g.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + g.radius) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot > 0.15 || dist < 1.3) {
        this._damageGoblin(g, dmg, (dx / (dist || 1)) * knock, (dz / (dist || 1)) * knock, this.comboStep === 3);
        hitSomething = true;
      }
    }

    // Acerto em chefões
    for (const b of this.bosses) {
      if (b.defeated) continue;
      const dx = b.x - playerPos.x;
      const dz = b.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + b.radius) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot > 0.05 || dist < 2.2) {
        this._damageBoss(b, dmg, (dx / (dist || 1)) * (knock * 0.35), (dz / (dist || 1)) * (knock * 0.35), this.comboStep === 3);
        hitSomething = true;
      }
    }

    // Acerto nos goblins da missão da Clara
    const claraGoblins = this.callbacks.getClaraGoblins?.() || [];
    for (const cg of claraGoblins) {
      if (!cg.group.visible || cg.cleared) continue;
      const dist = Math.hypot(cg.x - playerPos.x, cg.z - playerPos.z);
      if (dist <= range + 0.8) {
        this.callbacks.onHitClaraGoblin?.(cg);
        hitSomething = true;
      }
    }

    if (hitSomething) {
      this.callbacks.onScreenShake?.(this.comboStep === 3 ? 0.38 : 0.2);
    }
    return { comboStep: this.comboStep, yaw };
  }

  triggerRanged(playerPos, facingYaw, aimDir, weaponTier, forgeLevel) {
    if (this.rangedCooldown > 0) return false;
    const level = weaponTier?.level || 1;
    const cd = level === 3 ? 0.55 : level === 2 ? 0.68 : 0.85;
    this.rangedCooldown = cd;
    this.rangedMaxCooldown = cd;

    const forgeMult = forgeLevel >= 2 ? 1.3 : forgeLevel >= 1 ? 1.15 : 1.0;
    const dmg = Math.round((weaponTier?.damage || 10) * forgeMult);
    const maxDist = level === 3 ? 26 : level === 2 ? 20 : 14;
    const speed = level === 3 ? 28 : 24;

    const yaw = aimDir ? Math.atan2(aimDir.x, aimDir.z) : facingYaw;
    const vx = Math.sin(yaw) * speed;
    const vz = Math.cos(yaw) * speed;

    const color = level === 3 ? 0xc066ff : level === 2 ? 0x67d4ff : 0xfde047;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 3.8,
      roughness: 0.2,
    });
    const mesh = new THREE.Mesh(this._projGeo, mat);
    mesh.position.set(playerPos.x + Math.sin(yaw) * 0.7, LAND_Y + 1.1, playerPos.z + Math.cos(yaw) * 0.7);
    mesh.rotation.y = yaw;
    this.group.add(mesh);

    this.projectiles.push({
      mesh,
      vx,
      vz,
      dmg,
      traveled: 0,
      maxDist,
      life: 2.5,
      colorHex: level === 3 ? '#c066ff' : level === 2 ? '#67d4ff' : '#fde047',
    });

    this.sfx.playRangedShot();
    return { yaw };
  }

  _damageGoblin(g, dmg, kx, kz, isHeavy) {
    g.hp -= dmg;
    g.kx += kx;
    g.kz += kz;
    g.hpBar.group.visible = true;
    this._flashEntity(g, 0.14, 0xffffff);
    this.sfx.playHitImpact(isHeavy);
    this.callbacks.onFloatingText?.(
      new THREE.Vector3(g.x, LAND_Y + 2.0, g.z),
      isHeavy ? `-${dmg}!` : `-${dmg}`,
      isHeavy ? '#fbbf24' : '#ffffff',
    );

    if (g.state === 'PATROL' || g.state === 'RETURN') g.state = 'CHASE';

    if (g.hp <= 0) {
      g.state = 'DEAD';
      g.obj.visible = false;
      g.respawnTimer = 40.0;
      g.hpBar.group.visible = false;
      this.world.spawnGoldenBurst(g.x, LAND_Y + 1.0, g.z, 16);
      this.callbacks.onEnemyDefeated?.(g);
    } else {
      g.hpBar.fill.scale.x = Math.max(0.02, g.hp / g.maxHp);
    }
  }

  _damageBoss(b, dmg, kx, kz, isHeavy) {
    b.hp -= dmg;
    b.active = true;
    b.kx += kx;
    b.kz += kz;
    this._flashEntity(b, 0.12, 0xffffff);
    this.sfx.playHitImpact(true);
    this.callbacks.onFloatingText?.(
      new THREE.Vector3(b.x, LAND_Y + 3.2, b.z),
      isHeavy ? `-${dmg}!` : `-${dmg}`,
      isHeavy ? '#fbbf24' : '#ffe08a',
    );

    if (!b.phase2 && b.hp > 0 && b.hp <= b.maxHp * 0.5) {
      b.phase2 = true;
      this.sfx.playBossTelegraph();
      this.callbacks.onScreenShake?.(0.45);
      this.callbacks.onFloatingText?.(
        new THREE.Vector3(b.x, LAND_Y + 4.1, b.z),
        'FASE 2!',
        '#ff6b4a',
      );
    }

    if (b.hp <= 0) {
      b.hp = 0;
      b.defeated = true;
      b.active = false;
      b.obj.visible = false;
      const mist = this.mistClouds.get(b.cfg.flagKey);
      if (mist) mist.group.visible = false;
      this._clearEffects();
      this.world.spawnGoldenBurst(b.x, LAND_Y + 2.0, b.z, 52);
      this.sfx.playBossDefeated();
      this.callbacks.onScreenShake?.(0.65);
      this.callbacks.onBossDefeated?.(b, this.getDefeatedBossCount());
    }
  }

  // ==================== ATAQUES TELEGRAFADOS DOS CHEFÕES ====================

  _spawnTelegraphCircle(x, z, radius, duration, color, onTrigger) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._discGeo, mat);
    mesh.position.set(x, LAND_Y + 0.08, z);
    mesh.scale.setScalar(radius);
    this.group.add(mesh);

    this.telegraphs.push({ mesh, x, z, radius, elapsed: 0, duration, onTrigger });
  }

  _spawnHazardPool(x, z, radius, duration = 3.5) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7dff4a,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._discGeo, mat);
    mesh.position.set(x, LAND_Y + 0.07, z);
    mesh.scale.setScalar(radius);
    this.group.add(mesh);
    this.hazardPools.push({ mesh, x, z, radius, life: duration, maxLife: duration, tick: 0.4 });
  }

  _spawnShockRing(x, z, maxRadius, dmg) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7dff6a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._ringGeo, mat);
    mesh.position.set(x, LAND_Y + 0.35, z);
    mesh.scale.setScalar(1.8);
    this.group.add(mesh);
    this.rings.push({ mesh, x, z, radius: 1.8, maxRadius, speed: 12.5, dmg, hitPlayer: false });
  }

  // ==================== LOOP PRINCIPAL ====================

  updateIdle(time) {
    for (const g of this.goblins) {
      if (g.state === 'DEAD') continue;
      const t = time * 3.2 + g.phase;
      g.obj.position.y = LAND_Y + Math.abs(Math.sin(t * 0.7)) * 0.06;
      if (g.parts.head) g.parts.head.rotation.y = Math.sin(t * 0.6) * 0.25;
      if (g.parts.armL) g.parts.armL.rotation.x = Math.sin(t) * 0.22;
      if (g.parts.armR) g.parts.armR.rotation.x = -Math.sin(t) * 0.24;
    }
    for (const b of this.bosses) {
      if (b.defeated) continue;
      const t = time * 1.8 + b.phase;
      b.obj.position.y = LAND_Y + Math.abs(Math.sin(t * 0.7)) * 0.04;
      if (b.parts.head) b.parts.head.rotation.y = Math.sin(t * 0.6) * 0.22;
      if (b.parts.armL) b.parts.armL.rotation.x = Math.sin(t) * 0.16;
      if (b.parts.armR) b.parts.armR.rotation.x = -Math.sin(t) * 0.18;
    }
  }

  update(dt, time, playerPos, inBoat, camera) {
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    if (this.rangedCooldown > 0) this.rangedCooldown = Math.max(0, this.rangedCooldown - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    // Névoa tóxica gira lentamente nos setores ainda dominados por chefes
    for (const mist of this.mistClouds.values()) {
      if (mist.group.visible) mist.pts.rotation.y = time * 0.08;
    }

    // Atualiza arcos de corte corpo a corpo
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.slashes.splice(i, 1);
      } else {
        s.mesh.material.opacity = (s.life / s.maxLife) * 0.85;
        s.mesh.scale.setScalar(1 + (1 - s.life / s.maxLife) * 0.18);
      }
    }

    // Atualiza projéteis do jogador
    this._updateProjectiles(dt);

    // Atualiza telegraphs dos chefes (executa callbacks após remover para evitar erro se resetBosses limpar o array)
    const triggeredTelegraphs = [];
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      if (!t) continue;
      t.elapsed += dt;
      const k = Math.min(1, t.elapsed / t.duration);
      t.mesh.material.opacity = 0.22 + k * 0.52;
      if (t.elapsed >= t.duration) {
        this.group.remove(t.mesh);
        t.mesh.material.dispose();
        this.telegraphs.splice(i, 1);
        if (t.onTrigger) triggeredTelegraphs.push(t.onTrigger);
      }
    }
    for (const fn of triggeredTelegraphs) fn();

    // Poças tóxicas (Alquimista)
    const poolHits = [];
    for (let i = this.hazardPools.length - 1; i >= 0; i--) {
      const p = this.hazardPools[i];
      if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
        this.hazardPools.splice(i, 1);
        continue;
      }
      p.mesh.material.opacity = Math.min(0.4, (p.life / p.maxLife) * 0.5);
      p.tick -= dt;
      if (p.tick <= 0 && !inBoat) {
        p.tick = 0.55;
        if (Math.hypot(playerPos.x - p.x, playerPos.z - p.z) <= p.radius) {
          poolHits.push({ dmg: 9, src: { x: p.x, z: p.z } });
        }
      }
    }
    for (const h of poolHits) this.callbacks.onDamagePlayer?.(h.dmg, h.src);

    // Ondas de lodo expansivas (Rei do Lodo)
    const ringHits = [];
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (!r) continue;
      r.radius += r.speed * dt;
      r.mesh.scale.setScalar(r.radius);
      r.mesh.material.opacity = Math.max(0, 1 - r.radius / r.maxRadius) * 0.85;
      if (!r.hitPlayer && !inBoat) {
        const d = Math.hypot(playerPos.x - r.x, playerPos.z - r.z);
        if (Math.abs(d - r.radius) < 1.15) {
          r.hitPlayer = true;
          ringHits.push({ dmg: r.dmg, src: { x: r.x, z: r.z } });
        }
      }
      if (r.radius >= r.maxRadius) {
        this.group.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
      }
    }
    for (const h of ringHits) this.callbacks.onDamagePlayer?.(h.dmg, h.src);

    // Atualiza goblins patrulheiros
    this._updateGoblins(dt, time, playerPos, inBoat, camera);

    // Atualiza os 3 chefões
    this._updateBosses(dt, time, playerPos, inBoat);
  }

  _updateProjectiles(dt) {
    const claraGoblins = this.callbacks.getClaraGoblins?.() || [];
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      const stepX = p.vx * dt;
      const stepZ = p.vz * dt;
      p.mesh.position.x += stepX;
      p.mesh.position.z += stepZ;
      p.traveled += Math.hypot(stepX, stepZ);

      let remove = p.life <= 0 || p.traveled >= p.maxDist;

      if (!remove) {
        for (const g of this.goblins) {
          if (g.state === 'DEAD') continue;
          if (Math.hypot(p.mesh.position.x - g.x, p.mesh.position.z - g.z) <= g.radius + 0.55) {
            const len = Math.hypot(p.vx, p.vz) || 1;
            this._damageGoblin(g, p.dmg, (p.vx / len) * 4.5, (p.vz / len) * 4.5, false);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const b of this.bosses) {
          if (b.defeated) continue;
          if (Math.hypot(p.mesh.position.x - b.x, p.mesh.position.z - b.z) <= b.radius + 0.65) {
            this._damageBoss(b, p.dmg, 0, 0, false);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const cg of claraGoblins) {
          if (!cg.group.visible || cg.cleared) continue;
          if (Math.hypot(p.mesh.position.x - cg.x, p.mesh.position.z - cg.z) <= 1.2) {
            this.callbacks.onHitClaraGoblin?.(cg);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateGoblins(dt, time, playerPos, inBoat, camera) {
    for (const g of this.goblins) {
      if (g.state === 'DEAD') {
        g.respawnTimer -= dt;
        const dPlayer = Math.hypot(playerPos.x - g.spawnX, playerPos.z - g.spawnZ);
        if (g.respawnTimer <= 0 && dPlayer > 25) {
          g.state = 'PATROL';
          g.hp = g.maxHp;
          g.x = g.spawnX;
          g.z = g.spawnZ;
          g.obj.position.set(g.x, LAND_Y, g.z);
          g.obj.visible = true;
          g.hpBar.fill.scale.x = 1;
          g.hpBar.group.visible = false;
        }
        continue;
      }

      this._updateFlash(g, dt);
      if (g.hpBar.group.visible && camera) {
        g.hpBar.group.lookAt(camera.position);
      }

      // Knockback decai suavemente
      if (Math.hypot(g.kx, g.kz) > 0.15) {
        const res = this.navGrid.move(g.x, g.z, g.kx * dt, g.kz * dt, 'land', g.radius, g.x, g.z);
        g.x = res.x;
        g.z = res.z;
        g.kx *= Math.max(0, 1 - dt * 9.0);
        g.kz *= Math.max(0, 1 - dt * 9.0);
      }

      const dPlayer = Math.hypot(playerPos.x - g.x, playerPos.z - g.z);
      const dSpawn = Math.hypot(g.x - g.spawnX, g.z - g.spawnZ);

      if (g.attackTimer > 0) g.attackTimer -= dt;

      if (g.state === 'PATROL') {
        g.patrolAngle += dt * 0.65;
        const tx = g.spawnX + Math.cos(g.patrolAngle) * 2.2;
        const tz = g.spawnZ + Math.sin(g.patrolAngle) * 2.2;
        const dx = tx - g.x;
        const dz = tz - g.z;
        const dist = Math.hypot(dx, dz) || 1;
        const step = Math.min(dist, g.speed * 0.4 * dt);
        const res = this.navGrid.move(g.x, g.z, (dx / dist) * step, (dz / dist) * step, 'land', g.radius, g.x, g.z);
        g.x = res.x;
        g.z = res.z;
        g.obj.rotation.y = Math.atan2(dx, dz);

        if (!inBoat && dPlayer < 12.5) g.state = 'CHASE';
      } else if (g.state === 'CHASE') {
        if (inBoat || dSpawn > 16.0 || dPlayer > 17.5) {
          g.state = 'RETURN';
        } else if (dPlayer <= 2.2 && g.attackTimer <= 0) {
          g.state = 'TELEGRAPH';
          g.telegraphTimer = 0.42;
          this._spawnTelegraphCircle(playerPos.x, playerPos.z, 1.5, 0.42, 0xff4b4b, () => {
            if (g.state === 'DEAD' || inBoat) return;
            if (Math.hypot(playerPos.x - g.x, playerPos.z - g.z) <= 2.8) {
              this.callbacks.onDamagePlayer?.(12, { x: g.x, z: g.z });
            }
          });
        } else {
          const dx = playerPos.x - g.x;
          const dz = playerPos.z - g.z;
          const dist = Math.hypot(dx, dz) || 1;
          const res = this.navGrid.move(g.x, g.z, (dx / dist) * g.speed * dt, (dz / dist) * g.speed * dt, 'land', g.radius, g.x, g.z);
          g.x = res.x;
          g.z = res.z;
          g.obj.rotation.y = Math.atan2(dx, dz);
        }
      } else if (g.state === 'TELEGRAPH') {
        g.telegraphTimer -= dt;
        g.obj.rotation.y = Math.atan2(playerPos.x - g.x, playerPos.z - g.z);
        if (g.telegraphTimer <= 0) {
          g.attackTimer = 1.15;
          g.state = 'CHASE';
        }
      } else if (g.state === 'RETURN') {
        const dx = g.spawnX - g.x;
        const dz = g.spawnZ - g.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.8) {
          g.state = 'PATROL';
          g.hp = g.maxHp;
          g.hpBar.group.visible = false;
        } else {
          const res = this.navGrid.move(g.x, g.z, (dx / dist) * g.speed * dt, (dz / dist) * g.speed * dt, 'land', g.radius, g.x, g.z);
          g.x = res.x;
          g.z = res.z;
          g.obj.rotation.y = Math.atan2(dx, dz);
        }
      }

      const t = time * 4.2 + g.phase;
      g.obj.position.set(g.x, LAND_Y + Math.abs(Math.sin(t)) * 0.07, g.z);
      if (g.parts.armL) g.parts.armL.rotation.x = Math.sin(t) * 0.28;
      if (g.parts.armR) g.parts.armR.rotation.x = -Math.sin(t) * 0.35;
    }
  }

  _updateBosses(dt, time, playerPos, inBoat) {
    for (const b of this.bosses) {
      if (b.defeated) continue;
      this._updateFlash(b, dt);

      if (Math.hypot(b.kx, b.kz) > 0.1) {
        const res = this.navGrid.move(b.x, b.z, b.kx * dt, b.kz * dt, 'land', b.radius, b.x, b.z);
        b.x = res.x;
        b.z = res.z;
        b.kx *= Math.max(0, 1 - dt * 10);
        b.kz *= Math.max(0, 1 - dt * 10);
      }

      const dPlayer = Math.hypot(playerPos.x - b.x, playerPos.z - b.z);
      const dCenter = Math.hypot(playerPos.x - b.cfg.center.x, playerPos.z - b.cfg.center.z);

      if (!inBoat && dPlayer <= 16.5 && dCenter <= 22.0) {
        b.active = true;
      } else if (dCenter > 28.0 && b.active) {
        b.active = false;
        b.chargeTimer = 0;
        b.hp = b.maxHp;
        b.phase2 = false;
        b.x = b.spawnX;
        b.z = b.spawnZ;
        b.obj.position.set(b.x, LAND_Y, b.z);
      }

      if (b.active && !inBoat) {
        const dx = playerPos.x - b.x;
        const dz = playerPos.z - b.z;
        const dist = Math.hypot(dx, dz) || 1;
        b.obj.rotation.y = Math.atan2(dx, dz);

        if (b.chargeTimer > 0) {
          b.chargeTimer -= dt;
          const res = this.navGrid.move(b.x, b.z, b.chargeDir.x * 13.5 * dt, b.chargeDir.z * 13.5 * dt, 'land', b.radius, b.x, b.z);
          b.x = res.x;
          b.z = res.z;
          if (Math.hypot(playerPos.x - b.x, playerPos.z - b.z) <= b.radius + 0.9) {
            this.callbacks.onDamagePlayer?.(22, { x: b.x, z: b.z });
            b.chargeTimer = 0;
          }
        } else {
          // Aproxima lentamente do jogador
          if (dist > 4.2 && b.cfg.id !== 'boss_alchemist') {
            const res = this.navGrid.move(b.x, b.z, (dx / dist) * b.cfg.speed * dt, (dz / dist) * b.cfg.speed * dt, 'land', b.radius, b.x, b.z);
            b.x = res.x;
            b.z = res.z;
          }

          b.attackCooldown -= dt;
          if (b.attackCooldown <= 0) {
            this._performBossAttack(b, playerPos);
          }
        }
      }

      const t = time * 2.0 + b.phase;
      b.obj.position.set(b.x, LAND_Y + Math.abs(Math.sin(t * 0.7)) * 0.05, b.z);
      if (b.parts.head) b.parts.head.rotation.y = Math.sin(t * 0.6) * 0.2;
      if (b.parts.armL) b.parts.armL.rotation.x = Math.sin(t) * 0.22;
      if (b.parts.armR) b.parts.armR.rotation.x = -Math.sin(t) * 0.24;
    }
  }

  _performBossAttack(b, playerPos) {
    const step = b.attackIndex++;
    if (b.cfg.id === 'boss_scrap') {
      b.attackCooldown = b.phase2 ? 2.1 : 2.8;
      this.sfx.playBossTelegraph();
      if (step % 2 === 0) {
        // Chuva de 3 placas de sucata telegrafadas no chão
        for (let i = 0; i < 3; i++) {
          const ox = (i - 1) * 3.0 + (Math.random() - 0.5) * 1.4;
          const oz = (Math.random() - 0.5) * 2.8;
          const tx = playerPos.x + ox;
          const tz = playerPos.z + oz;
          this._spawnTelegraphCircle(tx, tz, 2.2, 0.95, 0xff4b3a, () => {
            this.sfx.playBossSlam();
            this.callbacks.onScreenShake?.(0.28);
            if (Math.hypot(playerPos.x - tx, playerPos.z - tz) <= 2.2) {
              this.callbacks.onDamagePlayer?.(16, { x: tx, z: tz });
            }
          });
        }
      } else {
        // Investida blindada
        const dx = playerPos.x - b.x;
        const dz = playerPos.z - b.z;
        const len = Math.hypot(dx, dz) || 1;
        this._spawnTelegraphCircle(b.x + (dx / len) * 5, b.z + (dz / len) * 5, 2.5, 0.85, 0xff8c24, () => {
          b.chargeDir = { x: dx / len, z: dz / len };
          b.chargeTimer = 0.55;
        });
      }
    } else if (b.cfg.id === 'boss_alchemist') {
      b.attackCooldown = b.phase2 ? 2.2 : 2.9;
      this.sfx.playBossTelegraph();
      if (step % 2 === 0) {
        // 3 frascos tóxicos com poças
        for (let i = 0; i < 3; i++) {
          const tx = playerPos.x + (Math.random() - 0.5) * 6.0;
          const tz = playerPos.z + (Math.random() - 0.5) * 6.0;
          this._spawnTelegraphCircle(tx, tz, 2.5, 0.95, 0xa855f7, () => {
            this.sfx.playBossSlam();
            this._spawnHazardPool(tx, tz, 2.5, 3.6);
            if (Math.hypot(playerPos.x - tx, playerPos.z - tz) <= 2.5) {
              this.callbacks.onDamagePlayer?.(18, { x: tx, z: tz });
            }
          });
        }
      } else {
        // Teleporte alquímico entre 4 pontos da arena
        const pts = b.cfg.alchemistPts;
        b.alchSpot = (b.alchSpot + 1) % pts.length;
        this.world.spawnGoldenBurst(b.x, LAND_Y + 1.4, b.z, 18);
        b.x = pts[b.alchSpot].x;
        b.z = pts[b.alchSpot].z;
        b.obj.position.set(b.x, LAND_Y, b.z);
        this.world.spawnGoldenBurst(b.x, LAND_Y + 1.4, b.z, 18);
      }
    } else if (b.cfg.id === 'boss_king') {
      b.attackCooldown = b.phase2 ? 2.0 : 2.7;
      this.sfx.playBossTelegraph();
      if (step % 2 === 0) {
        // Esmagamento a vapor + onda de lodo expansiva
        const bx = b.x;
        const bz = b.z;
        this._spawnTelegraphCircle(bx, bz, 5.2, 1.0, 0xff3b30, () => {
          this.sfx.playBossSlam();
          this.callbacks.onScreenShake?.(0.5);
          this._spawnShockRing(bx, bz, 16.0, 20);
          if (Math.hypot(playerPos.x - bx, playerPos.z - bz) <= 5.2) {
            this.callbacks.onDamagePlayer?.(26, { x: bx, z: bz });
          }
        });
      } else {
        // Canhão de Lodo (mais impactos na Fase 2)
        const count = b.phase2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const tx = playerPos.x + (Math.random() - 0.5) * 6.5;
          const tz = playerPos.z + (Math.random() - 0.5) * 6.5;
          this._spawnTelegraphCircle(tx, tz, 2.6, 0.95, 0x7dff4a, () => {
            this.sfx.playBossSlam();
            this._spawnHazardPool(tx, tz, 2.2, 3.0);
            if (Math.hypot(playerPos.x - tx, playerPos.z - tz) <= 2.6) {
              this.callbacks.onDamagePlayer?.(20, { x: tx, z: tz });
            }
          });
        }
      }
    }
  }
}
