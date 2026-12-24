import * as THREE from 'three';
import { LAND_Y } from '../world/sectors/mapData.js';
import { getNpcQuestStatus, NPC_DEFS } from '../systems/Quests.js';

function makeMarkerTexture(symbol, bgColor, textColor, borderColor) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Halo suave
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 60);
  g.addColorStop(0, bgColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Círculo central
  ctx.beginPath();
  ctx.arc(64, 64, 38, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 18, 14, 0.92)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Símbolo (! ou ? ou …)
  ctx.fillStyle = textColor;
  ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 64, 67);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Gerencia os 3 NPCs interativos (Bento, Clara, Velho Tomé) na Ilha Central,
 * seus ícones flutuantes (! amarelo = missão, ? verde = entregar),
 * animações de humor (triste -> feliz) e os objetos de missão no mundo
 * (Bigorna nas Docas e 2 goblins perto da casa da Clara).
 */
export class NPCSystem {
  constructor(scene, assets, navGrid, atmosphere) {
    this.scene = scene;
    this.assets = assets;
    this.navGrid = navGrid;
    this.atmosphere = atmosphere;
    this.group = new THREE.Group();
    this.group.name = 'npcs_root';
    scene.add(this.group);

    this.textures = {
      available: makeMarkerTexture('!', 'rgba(251,191,36,0.55)', '#fde047', '#fbbf24'),
      ready: makeMarkerTexture('?', 'rgba(74,222,128,0.6)', '#86efac', '#22c55e'),
      active: makeMarkerTexture('…', 'rgba(103,212,255,0.4)', '#bae6fd', '#38bdf8'),
    };

    this.npcs = [];
    this._buildNPCs();
    this._buildQuestObjects();
  }

  _buildNPCModel(id) {
    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdba37c, roughness: 0.78 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x382417, roughness: 0.85 });

    const clothesColor = id === 'bento' ? 0x6b3a24 : id === 'clara' ? 0x2b6e6c : 0x2f435a;
    const accentColor = id === 'bento' ? 0x3b281c : id === 'clara' ? 0xd99c38 : 0xd4a428;
    const clothMat = new THREE.MeshStandardMaterial({ color: clothesColor, roughness: 0.85 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.75 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.6 });

    // Pernas
    const legGeo = new THREE.BoxGeometry(0.18, 0.56, 0.18);
    const legL = new THREE.Mesh(legGeo, bootMat);
    legL.position.set(0.13, 0.28, 0);
    root.add(legL);
    const legR = new THREE.Mesh(legGeo, bootMat);
    legR.position.set(-0.13, 0.28, 0);
    root.add(legR);

    // Tronco
    const body = new THREE.Group();
    body.position.set(0, 0.92, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.34), clothMat);
    body.add(torso);

    // Avental / Colete / Capa específica do NPC
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.37), accentMat);
    vest.position.set(0, -0.05, 0.01);
    body.add(vest);
    root.add(body);

    // Cabeça (pivô no pescoço para expressar tristeza ou alegria!)
    const head = new THREE.Group();
    head.position.set(0, 1.32, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), skinMat);
    skull.position.y = 0.18;
    head.add(skull);

    // Olhos
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), darkMat);
      eye.position.set(0.07 * sx, 0.2, 0.185);
      head.add(eye);
    }

    // Identidade visual marcante de cada NPC
    if (id === 'bento') {
      // Barba grossa escura + boina de ferreiro
      const beard = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.18, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 }),
      );
      beard.position.set(0, 0.05, 0.13);
      head.add(beard);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.12, 10), accentMat);
      cap.position.y = 0.36;
      head.add(cap);
    } else if (id === 'clara') {
      // Chapéu de palha/construtora largo
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 12), accentMat);
      brim.position.y = 0.34;
      head.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.16, 10), accentMat);
      crown.position.y = 0.42;
      head.add(crown);
    } else {
      // Velho Tomé: barba branca longa + quepe de faroleiro
      const beard = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.32, 7),
        new THREE.MeshStandardMaterial({ color: 0xeae6da, roughness: 0.9 }),
      );
      beard.rotation.x = Math.PI;
      beard.position.set(0, -0.02, 0.14);
      head.add(beard);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.14, 10), clothMat);
      hat.position.y = 0.36;
      head.add(hat);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.16), darkMat);
      visor.position.set(0, 0.31, 0.16);
      head.add(visor);
    }
    root.add(head);

    // Braços (pivô no ombro)
    const armGeo = new THREE.BoxGeometry(0.14, 0.48, 0.14);
    const armL = new THREE.Group();
    armL.position.set(0.34, 1.18, 0);
    const armLMesh = new THREE.Mesh(armGeo, clothMat);
    armLMesh.position.y = -0.2;
    armL.add(armLMesh);
    if (id === 'tome') {
      // Lampião brilhante do Velho Tomé
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffe899,
          emissive: 0xffc14d,
          emissiveIntensity: 4.5,
        }),
      );
      lamp.position.set(0, -0.48, 0.08);
      armL.add(lamp);
    }
    root.add(armL);

    const armR = new THREE.Group();
    armR.position.set(-0.34, 1.18, 0);
    const armRMesh = new THREE.Mesh(armGeo, clothMat);
    armRMesh.position.y = -0.2;
    armR.add(armRMesh);
    if (id === 'bento') {
      // Martelo do ferreiro na mão direita
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), bootMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(0, -0.42, 0.16);
      armR.add(handle);
      const headM = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.12, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.8, roughness: 0.35 }),
      );
      headM.position.set(0, -0.42, 0.34);
      armR.add(headM);
    }
    root.add(armR);

    return { root, body, head, armL, armR, legL, legR };
  }

  _buildNPCs() {
    const ringGeo = new THREE.RingGeometry(0.68, 0.86, 20);
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < NPC_DEFS.length; i++) {
      const def = NPC_DEFS[i];
      const parts = this._buildNPCModel(def.id);
      parts.root.position.set(def.x, LAND_Y, def.z);
      parts.root.rotation.y = def.rotY;

      // Aro discreto no chão
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: def.accentHex,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.position.y = 0.04;
      parts.root.add(ring);

      // Ícone flutuante (! amarelo = missão, ? verde = entregar)
      const iconMat = new THREE.SpriteMaterial({
        map: this.textures.available,
        transparent: true,
        depthWrite: false,
      });
      const iconSprite = new THREE.Sprite(iconMat);
      iconSprite.position.set(0, 2.38, 0);
      iconSprite.scale.set(0.82, 0.82, 1);
      parts.root.add(iconSprite);

      this.group.add(parts.root);
      this.navGrid.addCircleCollider(def.x, def.z, 0.55, 'land', `npc_${def.id}`);
      this.atmosphere.registerLantern(def.x, LAND_Y + 2.0, def.z, new THREE.Color(def.accentHex).getHex(), 5.0, 10);

      this.npcs.push({
        def,
        parts,
        iconSprite,
        status: 'available',
        phase: i * 1.7,
      });
    }
  }

  _buildQuestObjects() {
    // 1. Bigorna Antiga do Bento na Zona das Docas
    const anvilGroup = new THREE.Group();
    anvilGroup.position.set(62.5, LAND_Y, -2.2);
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.85, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.52), ironMat);
    base.position.y = 0.18;
    anvilGroup.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.3, 0.56), ironMat);
    top.position.y = 0.52;
    anvilGroup.add(top);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 6), ironMat);
    horn.rotation.z = -Math.PI / 2;
    horn.position.set(0.75, 0.52, 0);
    anvilGroup.add(horn);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.position.y = 0.05;
    anvilGroup.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 3.5 }),
    );
    beacon.position.y = 1.35;
    anvilGroup.add(beacon);

    anvilGroup.visible = false;
    this.group.add(anvilGroup);
    this.anvilObj = { group: anvilGroup, beacon, x: 62.5, z: -2.2, visible: false };

    // 2. Dois goblins intrusos perto da Casa da Clara (sudoeste da Ilha Central)
    const goblinCoords = [
      { x: -11.4, z: 8.8, rotY: 0.8 },
      { x: -9.4, z: 11.2, rotY: 0.4 },
    ];
    this.claraGoblins = goblinCoords.map((c, idx) => {
      const g = new THREE.Group();
      g.position.set(c.x, LAND_Y, c.z);
      g.rotation.y = c.rotY;
      const model = this.assets.instance('goblin_grunt');
      g.add(model);
      const alertRing = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.9, 16).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
      );
      alertRing.position.y = 0.05;
      g.add(alertRing);
      g.visible = false;
      this.group.add(g);
      return {
        index: idx,
        group: g,
        x: c.x,
        z: c.z,
        cleared: false,
        phase: idx * 2.1,
      };
    });
  }

  syncWithSave(saveState) {
    for (const n of this.npcs) {
      const st = getNpcQuestStatus(n.def.id, saveState);
      n.status = st;
      if (st === 'completed') {
        n.iconSprite.visible = false;
      } else {
        n.iconSprite.visible = true;
        n.iconSprite.material.map = this.textures[st] || this.textures.available;
        n.iconSprite.material.needsUpdate = true;
      }
    }

    // Bigorna visível nas Docas enquanto a missão do Bento está ativa e ainda não recuperada
    const bentoActive = saveState.quests?.bento === 'active' && !saveState.questProgress?.anvilFound;
    this.anvilObj.visible = bentoActive;
    this.anvilObj.group.visible = bentoActive;

    // 2 Goblins da Clara visíveis enquanto a missão da Clara está ativa e restam goblins
    const claraActive = saveState.quests?.clara === 'active';
    const cleared = Number(saveState.questProgress?.claraGoblinsCleared || 0);
    for (let i = 0; i < this.claraGoblins.length; i++) {
      const g = this.claraGoblins[i];
      g.cleared = i < cleared;
      g.group.visible = claraActive && !g.cleared;
    }
  }

  findNearestNPC(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const n of this.npcs) {
      const d = Math.hypot(x - n.def.x, z - n.def.z);
      if (d <= n.def.interactRadius && d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  findNearestQuestTarget(x, z) {
    if (this.anvilObj.visible) {
      const d = Math.hypot(x - this.anvilObj.x, z - this.anvilObj.z);
      if (d <= 3.6) return { kind: 'anvil', x: this.anvilObj.x, z: this.anvilObj.z };
    }
    for (const g of this.claraGoblins) {
      if (!g.group.visible || g.cleared) continue;
      const d = Math.hypot(x - g.x, z - g.z);
      if (d <= 3.8) return { kind: 'clara_goblin', goblin: g, x: g.x, z: g.z };
    }
    return null;
  }

  update(time) {
    for (const n of this.npcs) {
      const { root, body, head, armL, armR } = n.parts;
      const t = time + n.phase;

      // Ícone flutuando suavemente
      if (n.iconSprite.visible) {
        n.iconSprite.position.y = 2.38 + Math.sin(t * 3.4) * 0.14;
      }

      if (n.status === 'completed') {
        // FELIZ: pulinhos alegres, cabeça erguida e braços acenando!
        root.position.y = LAND_Y + Math.abs(Math.sin(t * 4.2)) * 0.16;
        head.rotation.x = -0.06 + Math.sin(t * 4.2) * 0.08;
        head.rotation.y = Math.sin(t * 2.2) * 0.18;
        body.rotation.x = 0;
        armL.rotation.x = -2.35 + Math.sin(t * 6.5) * 0.35;
        armR.rotation.x = -2.35 - Math.sin(t * 6.5) * 0.35;
      } else if (n.status === 'ready') {
        // EMPOLGADO PARA ENTREGAR: acena com a mão direita chamando o jogador!
        root.position.y = LAND_Y + Math.abs(Math.sin(t * 3.0)) * 0.06;
        head.rotation.x = -0.04;
        head.rotation.y = Math.sin(t * 2.6) * 0.22;
        body.rotation.x = 0;
        armL.rotation.x = -0.2;
        armR.rotation.x = -2.4 + Math.sin(t * 7.5) * 0.42;
      } else {
        // TRISTE / PREOCUPADO: ombros caídos, cabeça abaixada balançando devagar
        root.position.y = LAND_Y;
        head.rotation.x = 0.28 + Math.sin(t * 1.4) * 0.05;
        head.rotation.y = Math.sin(t * 1.1) * 0.24;
        body.rotation.x = 0.09 + Math.sin(t * 1.4) * 0.025;
        armL.rotation.x = 0.12;
        armR.rotation.x = 0.12;
      }
    }

    if (this.anvilObj.visible) {
      this.anvilObj.beacon.position.y = 1.35 + Math.sin(time * 3.0) * 0.18;
      this.anvilObj.beacon.rotation.y = time * 2.2;
    }

    for (const g of this.claraGoblins) {
      if (!g.group.visible) continue;
      g.group.position.y = LAND_Y + Math.abs(Math.sin(time * 4.0 + g.phase)) * 0.08;
    }
  }
}
