import * as THREE from 'three';
import { CELL_DOCK, CELL_LAND, CELL_WATER } from './NavGrid.js';
import {
  BORDER_TREES,
  DOCKS,
  FLOODED_BUILDINGS,
  HUB_BUILDINGS,
  LAND_Y,
  LAND_ZONES,
  PROPS,
  WATER_ZONES,
} from './sectors/mapData.js';
import { HUB_STATIONS } from '../systems/Upgrades.js';

/**
 * Constrói a cena 3D completa dos 4 setores, preenche a NavGrid e anima elementos vivos do cenário
 * (lâmpada do farol, fogueira central, goblins e chefões respirando/patrulhando).
 */
export class World {
  constructor(scene, assets, navGrid, atmosphere) {
    this.scene = scene;
    this.assets = assets;
    this.navGrid = navGrid;
    this.atmosphere = atmosphere;
    this.group = new THREE.Group();
    this.group.name = 'world_root';
    scene.add(this.group);

    this.hubBuildingNodes = new Map();
    this.hubBuildingLanterns = new Map();
    this.stationMarkers = [];
    this.goldenBursts = [];
    this.animatedActors = [];
    this.lighthouseLamp = null;
    this.giantBeamGroup = null;
    this.campfireFlame = null;
  }

  build(saveState) {
    // 1. Preenche NavGrid: primeiro água, depois terra, depois docas (terra E água)
    for (const wz of WATER_ZONES) {
      if (wz.type === 'circle') this.navGrid.fillCircle(wz.x, wz.z, wz.r, CELL_WATER);
      else this.navGrid.fillRect(wz.x, wz.z, wz.w, wz.d, CELL_WATER);
    }
    for (const lz of LAND_ZONES) {
      if (lz.type === 'circle') this.navGrid.fillCircle(lz.x, lz.z, lz.r, CELL_LAND);
      else this.navGrid.fillRect(lz.x, lz.z, lz.w, lz.d, CELL_LAND);
      this._buildLandSlab(lz);
    }

    // 2. Docas (1 por setor)
    for (const dock of DOCKS) {
      this.navGrid.fillRect(dock.dockZone.x, dock.dockZone.z, dock.dockZone.w, dock.dockZone.d, CELL_DOCK);
      const pier = this.assets.instance('dock_pier');
      pier.position.set(dock.x, 0, dock.z);
      pier.rotation.y = dock.rotY;
      this.group.add(pier);

      // Lanterna quente de cada píer (guia o jogador na neblina!)
      const lx = dock.x + Math.cos(dock.rotY) * 1.4;
      const lz = dock.z - Math.sin(dock.rotY) * 1.4;
      this.atmosphere.registerLantern(lx, 2.9, lz, 0xffb347, 10.5, 22);
    }

    // 3. Fogueira aconchegante no centro da Ilha Central (ponto focal da base segura)
    this._buildCampfire(1.2, 0.8);

    // 4. Prédios da Ilha Central (ruína ou reconstruído conforme save) + 3 estações interativas (E)
    this._buildHubBuildings(saveState);
    this._buildStationMarkers();
    this._buildGiantLighthouseBeam();
    this.setGiantLighthouseBeam(saveState?.quests?.tome === 'completed');

    // 5. Prédios inundados da cidade abandonada
    for (const b of FLOODED_BUILDINGS) {
      const obj = this.assets.instance('flooded_building');
      obj.position.set(b.x, b.y, b.z);
      obj.rotation.y = b.rotY;
      obj.scale.setScalar(b.scale);
      this.group.add(obj);
      if (b.collider) {
        if (b.collider.r) this.navGrid.addCircleCollider(b.x, b.z, b.collider.r, 'both', 'building');
        else this.navGrid.addAABBCollider(b.x, b.z, b.collider.w, b.collider.d, 'both', 'building');
      }
    }

    // 6. Muralha baixa estilizada ao fundo do Forte do Lodo (moldura para o Rei do Lodo)
    this._buildFortressWalls();

    // 7. Props (árvores, cogumelos brilhantes, pilhas de sucata)
    for (const p of PROPS) {
      const obj = this.assets.instance(p.model);
      obj.position.set(p.x, p.y, p.z);
      obj.rotation.y = p.rotY;
      obj.scale.setScalar(p.scale);
      this.group.add(obj);
      if (p.colliderR) {
        this.navGrid.addCircleCollider(p.x, p.z, p.colliderR, 'land', p.model);
      }
      if (p.light) {
        this.atmosphere.registerLantern(p.x, p.y + 0.9, p.z, p.light, 5.0, 12);
      }
    }

    // 8. Árvores da mata fechada ao redor dos canais
    for (let i = 0; i < BORDER_TREES.length; i++) {
      const t = BORDER_TREES[i];
      const obj = this.assets.instance('swamp_tree');
      obj.position.set(t.x, -0.1, t.z);
      obj.rotation.y = (i * 1.37) % (Math.PI * 2);
      obj.scale.setScalar(t.s);
      this.group.add(obj);
    }

    // 9. Postes de lanterna ao longo dos 3 canais para guiar a navegação na neblina
    this._buildCanalBeacons();

    // 10. Valida todos os pontos de spawn das docas contra a NavGrid (regra 16 do GAME_PLAN)
    this._validateSpawns();
  }

  _buildLandSlab(lz) {
    const topMat = new THREE.MeshStandardMaterial({ color: lz.color, roughness: 0.94, metalness: 0.0 });
    const rimMat = new THREE.MeshStandardMaterial({ color: lz.rimColor, roughness: 0.96, metalness: 0.0 });

    if (lz.type === 'circle') {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(lz.r, lz.r + 1.1, LAND_Y + 0.6, 28), rimMat);
      top.position.set(lz.x, (LAND_Y - 0.6) / 2, lz.z);
      this.group.add(top);

      const grass = new THREE.Mesh(new THREE.CylinderGeometry(lz.r - 0.4, lz.r, 0.14, 28), topMat);
      grass.position.set(lz.x, LAND_Y - 0.05, lz.z);
      this.group.add(grass);
    } else {
      const base = new THREE.Mesh(new THREE.BoxGeometry(lz.w + 1.2, LAND_Y + 0.6, lz.d + 1.2), rimMat);
      base.position.set(lz.x, (LAND_Y - 0.6) / 2, lz.z);
      this.group.add(base);

      const top = new THREE.Mesh(new THREE.BoxGeometry(lz.w, 0.14, lz.d), topMat);
      top.position.set(lz.x, LAND_Y - 0.05, lz.z);
      this.group.add(top);
    }
  }

  _buildCampfire(x, z) {
    const g = new THREE.Group();
    g.position.set(x, LAND_Y, z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x565952, roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b311d, roughness: 0.9 });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: 0xff5a12,
      emissiveIntensity: 3.5,
      roughness: 0.4,
    });

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
      rock.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
      rock.scale.set(1.1, 0.7, 1.0);
      g.add(rock);
    }
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 6), woodMat);
      log.position.y = 0.14;
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 3;
      g.add(log);
    }

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 6), flameMat);
    flame.position.y = 0.55;
    g.add(flame);
    this.campfireFlame = flame;

    this.group.add(g);
    this.navGrid.addCircleCollider(x, z, 1.0, 'land', 'campfire');
    this.atmosphere.registerLantern(x, LAND_Y + 1.3, z, 0xff8c38, 12.0, 20);
  }

  _buildHubBuildings(saveState) {
    for (const hb of HUB_BUILDINGS) {
      const level = Number(saveState?.buildings?.[hb.key] || 0);
      const rebuilt = level >= 1;
      const modelName = `${hb.key}_${rebuilt ? 'rebuilt' : 'ruin'}`;
      const obj = this.assets.instance(modelName);
      obj.position.set(hb.x, LAND_Y, hb.z);
      obj.rotation.y = hb.rotY;
      obj.userData.modelName = modelName;
      this.group.add(obj);
      this.hubBuildingNodes.set(hb.key, obj);

      if (hb.key === 'lighthouse') {
        this.lighthouseLamp = obj.getObjectByName('lamp');
        this._applyLighthouseFog(level);
      }

      if (hb.collider.type === 'circle') {
        this.navGrid.addCircleCollider(hb.x, hb.z, hb.collider.r, 'land', hb.key);
      } else {
        this.navGrid.addAABBCollider(hb.x, hb.z, hb.collider.w, hb.collider.d, 'land', hb.key);
      }

      const idx = this.atmosphere.lanternAnchors.length;
      this.atmosphere.registerLantern(
        hb.x,
        LAND_Y + (hb.key === 'lighthouse' ? 9.2 : 2.6),
        hb.z,
        hb.lightColor,
        rebuilt ? 12.0 : 4.2,
        rebuilt ? 28 : 14,
      );
      this.hubBuildingLanterns.set(hb.key, this.atmosphere.lanternAnchors[idx]);
    }
  }

  _applyLighthouseFog(level) {
    if (!this.scene.fog) return;
    // Farol aceso dissipa a neblina nos canais!
    const density = level >= 2 ? 0.0085 : level >= 1 ? 0.0108 : 0.0135;
    this.scene.fog.density = density;
    this.atmosphere.fogDensity = density;
  }

  /** Troca em tempo real *_ruin.glb <-> *_rebuilt.glb com partículas douradas. */
  rebuildHubBuilding(key, level, withBurst = true) {
    const hb = HUB_BUILDINGS.find((b) => b.key === key);
    if (!hb) return null;

    const oldObj = this.hubBuildingNodes.get(key);
    if (oldObj) {
      this.group.remove(oldObj);
    }

    const rebuilt = level >= 1;
    const modelName = `${hb.key}_${rebuilt ? 'rebuilt' : 'ruin'}`;
    const obj = this.assets.instance(modelName);
    obj.position.set(hb.x, LAND_Y, hb.z);
    obj.rotation.y = hb.rotY;
    obj.userData.modelName = modelName;
    this.group.add(obj);
    this.hubBuildingNodes.set(key, obj);

    if (key === 'lighthouse') {
      this.lighthouseLamp = obj.getObjectByName('lamp');
      this._applyLighthouseFog(level);
    }

    const anchor = this.hubBuildingLanterns.get(key);
    if (anchor) {
      anchor.baseIntensity = rebuilt ? (level >= 2 ? 15.0 : 12.0) : 4.2;
      anchor.distance = rebuilt ? (level >= 2 ? 36 : 28) : 14;
    }

    if (withBurst) {
      this.spawnGoldenBurst(hb.x, LAND_Y + 1.8, hb.z, 36);
    }
    return { x: hb.x, y: LAND_Y + 2.5, z: hb.z, modelName };
  }

  _buildGiantLighthouseBeam() {
    const lh = HUB_BUILDINGS.find((b) => b.key === 'lighthouse');
    if (!lh) return;

    const pivot = new THREE.Group();
    pivot.position.set(lh.x, LAND_Y + 8.95, lh.z);
    pivot.visible = false;

    const beamGeo = new THREE.ConeGeometry(8.5, 62, 16, 1, true);
    // Ponta do cone na lâmpada, abrindo ao longo de +Z
    beamGeo.translate(0, -31, 0);
    beamGeo.rotateX(Math.PI / 2);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b3,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const coneA = new THREE.Mesh(beamGeo, beamMat);
    coneA.rotation.x = 0.08;
    pivot.add(coneA);

    const coneB = new THREE.Mesh(beamGeo, beamMat);
    coneB.rotation.y = Math.PI;
    coneB.rotation.x = 0.08;
    pivot.add(coneB);

    const spot = new THREE.SpotLight(0xffeaa0, 42.0, 95, Math.PI / 5.2, 0.65, 1.1);
    spot.position.set(0, 0, 0);
    const target = new THREE.Object3D();
    target.position.set(0, -6, 48);
    pivot.add(target);
    spot.target = target;
    pivot.add(spot);

    this.group.add(pivot);
    this.giantBeamGroup = pivot;
  }

  setGiantLighthouseBeam(enabled) {
    if (!this.giantBeamGroup) return;
    this.giantBeamGroup.visible = Boolean(enabled);
    if (enabled && this.scene.fog) {
      this.scene.fog.density = Math.min(this.scene.fog.density, 0.0082);
      this.atmosphere.fogDensity = this.scene.fog.density;
    }
  }

  setPurifiedLevel(count = 0) {
    this.atmosphere.setPurifiedLevel(count);
  }

  syncHubBuildings(saveState) {
    for (const hb of HUB_BUILDINGS) {
      const level = Number(saveState?.buildings?.[hb.key] || 0);
      const cur = this.hubBuildingNodes.get(hb.key);
      const want = `${hb.key}_${level >= 1 ? 'rebuilt' : 'ruin'}`;
      if (!cur || cur.userData.modelName !== want) {
        this.rebuildHubBuilding(hb.key, level, false);
      } else if (hb.key === 'lighthouse') {
        this._applyLighthouseFog(level);
      }
    }
    this.setGiantLighthouseBeam(saveState?.quests?.tome === 'completed');
  }

  _buildStationMarkers() {
    const ringGeo = new THREE.RingGeometry(1.15, 1.48, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.15, 7);
    const gemGeo = new THREE.OctahedronGeometry(0.32, 0);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3522, roughness: 0.88 });

    for (let i = 0; i < HUB_STATIONS.length; i++) {
      const st = HUB_STATIONS[i];
      const g = new THREE.Group();
      g.position.set(st.x, LAND_Y, st.z);

      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.y = 0.57;
      g.add(post);

      const ringMat = new THREE.MeshBasicMaterial({
        color: st.colorInt,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.05;
      g.add(ring);

      const gemMat = new THREE.MeshStandardMaterial({
        color: st.colorInt,
        emissive: st.colorInt,
        emissiveIntensity: 3.6,
        roughness: 0.2,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.y = 1.65;
      g.add(gem);

      this.group.add(g);
      this.stationMarkers.push({ ring, gem, phase: i * 1.4 });
      this.atmosphere.registerLantern(st.x, LAND_Y + 1.8, st.z, st.colorInt, 6.5, 12);
    }
  }

  /** Explosão leve de partículas douradas ao reconstruir prédio ou fazer upgrade. */
  spawnGoldenBurst(x, y, z, count = 28) {
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * 2.1;
      positions[i * 3] = x + Math.cos(a) * r;
      positions[i * 3 + 1] = y + Math.random() * 1.2;
      positions[i * 3 + 2] = z + Math.sin(a) * r;
      velocities.push({
        vx: Math.cos(a) * (1.2 + Math.random() * 2.4),
        vy: 2.2 + Math.random() * 3.8,
        vz: Math.sin(a) * (1.2 + Math.random() * 2.4),
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffd666,
      size: 0.72,
      map: this.atmosphere.glowTex,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    this.group.add(points);
    this.goldenBursts.push({ points, velocities, life: 1.35, maxLife: 1.35 });
  }

  _buildFortressWalls() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3f433b, roughness: 0.92 });
    const segments = [
      { x: 0, z: -83.2, w: 26, h: 4.2, d: 1.8 },
      { x: -13.2, z: -72.5, w: 1.8, h: 3.6, d: 20 },
      { x: 13.2, z: -72.5, w: 1.8, h: 3.6, d: 20 },
    ];
    for (const s of segments) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), wallMat);
      mesh.position.set(s.x, LAND_Y + s.h / 2 - 0.2, s.z);
      this.group.add(mesh);
      this.navGrid.addAABBCollider(s.x, s.z, s.w, s.d, 'land', 'fort_wall');
    }
  }

  _buildCanalBeacons() {
    // Boias/postes iluminados simples nas entradas dos canais (3 draw calls leves por boia)
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3e2d1d, roughness: 0.9 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffd17a,
      emissive: 0xffa638,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    });
    const spots = [
      { x: 31, z: -6.2, c: 0xffad42 },
      { x: 41, z: 6.2, c: 0xffad42 },
      { x: -6.2, z: 34, c: 0x5ff3ff },
      { x: 6.2, z: 45, c: 0x5ff3ff },
      { x: -6.2, z: -34, c: 0x7dff6a },
      { x: 6.2, z: -45, c: 0x7dff6a },
    ];
    for (const s of spots) {
      const g = new THREE.Group();
      g.position.set(s.x, 0, s.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.0, 6), postMat);
      pole.position.y = 1.2;
      g.add(pole);
      const bulb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        s.c === 0xffad42
          ? lampMat
          : new THREE.MeshStandardMaterial({ color: s.c, emissive: s.c, emissiveIntensity: 3.2 }),
      );
      bulb.position.y = 2.85;
      g.add(bulb);
      this.group.add(g);
      this.atmosphere.registerLantern(s.x, 2.9, s.z, s.c, 7.5, 16);
    }
  }

  _validateSpawns() {
    for (const dock of DOCKS) {
      if (!this.navGrid.isValidPosition(dock.footSpawn.x, dock.footSpawn.z, 'land', 0.45)) {
        console.error(`[World] footSpawn inválido na doca ${dock.id}:`, dock.footSpawn);
      }
      if (!this.navGrid.isValidPosition(dock.boatSpawn.x, dock.boatSpawn.z, 'water', 1.1)) {
        console.error(`[World] boatSpawn inválido na doca ${dock.id}:`, dock.boatSpawn);
      }
    }
  }

  update(time, dt = 0.016) {
    // Chama da fogueira
    if (this.campfireFlame) {
      const s = 1 + Math.sin(time * 9.5) * 0.14;
      this.campfireFlame.scale.set(1, s, 1);
      this.campfireFlame.rotation.y = time * 1.4;
    }

    // Lâmpada do farol e feixe giratório gigante (recompensa do Velho Tomé)
    if (this.lighthouseLamp) {
      this.lighthouseLamp.rotation.y = time * 1.2;
    }
    if (this.giantBeamGroup && this.giantBeamGroup.visible) {
      this.giantBeamGroup.rotation.y = time * 0.55;
    }

    // Marcadores das 3 estações interativas na Ilha Central
    for (const sm of this.stationMarkers) {
      const t = time * 2.2 + sm.phase;
      sm.gem.position.y = 1.65 + Math.sin(t) * 0.18;
      sm.gem.rotation.y = time * 1.6 + sm.phase;
      const rs = 0.94 + Math.sin(t * 1.2) * 0.08;
      sm.ring.scale.set(rs, rs, 1);
      sm.ring.material.opacity = 0.48 + Math.sin(t * 1.2) * 0.2;
    }

    // Partículas douradas de construção/upgrade
    for (let i = this.goldenBursts.length - 1; i >= 0; i--) {
      const b = this.goldenBursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.group.remove(b.points);
        b.points.geometry.dispose();
        b.points.material.dispose();
        this.goldenBursts.splice(i, 1);
        continue;
      }
      const posAttr = b.points.geometry.attributes.position;
      for (let k = 0; k < b.velocities.length; k++) {
        const v = b.velocities[k];
        v.vy -= 2.4 * dt;
        posAttr.setXYZ(
          k,
          posAttr.getX(k) + v.vx * dt,
          posAttr.getY(k) + v.vy * dt,
          posAttr.getZ(k) + v.vz * dt,
        );
      }
      posAttr.needsUpdate = true;
      b.points.material.opacity = Math.max(0, b.life / b.maxLife);
    }

    // Animação idle viva para goblins e chefões (respiração, olhar ao redor, braços)
    for (const a of this.animatedActors) {
      const t = time * (a.isBoss ? 1.8 : 3.2) + a.phase;
      a.obj.position.y = LAND_Y + Math.abs(Math.sin(t * 0.7)) * (a.isBoss ? 0.04 : 0.06);
      if (a.head) {
        a.head.rotation.y = Math.sin(t * 0.6) * 0.25;
      }
      if (a.armL) {
        a.armL.rotation.x = Math.sin(t) * (a.isBoss ? 0.16 : 0.22);
      }
      if (a.armR) {
        a.armR.rotation.x = -Math.sin(t) * (a.isBoss ? 0.18 : 0.24);
      }
    }
  }
}
