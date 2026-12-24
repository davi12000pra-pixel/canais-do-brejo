import * as THREE from 'three';
import { LAND_Y } from '../world/sectors/mapData.js';

/**
 * 5 materiais com raridade por cor, função real no jogo e respawn automático.
 */
export const MATERIALS = {
  madeira: {
    id: 'madeira',
    name: 'Madeira do Brejo',
    short: 'Madeira',
    rarity: 'Comum',
    colorHex: '#7eb886',
    colorInt: 0x7eb886,
    respawnSec: 35,
    purpose: 'Reconstruir prédios da Ilha Central e reforçar o casco da jangada.',
  },
  sucata: {
    id: 'sucata',
    name: 'Sucata Metálica',
    short: 'Sucata',
    rarity: 'Comum',
    colorHex: '#67d4ff',
    colorInt: 0x67d4ff,
    respawnSec: 35,
    purpose: 'Forjar armas na Forja e fabricar a blindagem do barco.',
  },
  engrenagem: {
    id: 'engrenagem',
    name: 'Engrenagem Antiga',
    short: 'Engrenagem',
    rarity: 'Incomum',
    colorHex: '#3b82f6',
    colorInt: 0x3b82f6,
    respawnSec: 50,
    purpose: 'Montar o motor do barco no Estaleiro e mecanismos do Farol.',
  },
  esporo: {
    id: 'esporo',
    name: 'Esporo Brilhante',
    short: 'Esporo',
    rarity: 'Raro',
    colorHex: '#c066ff',
    colorInt: 0xc066ff,
    respawnSec: 75,
    purpose: 'Abastecer o Farol, cura alquímica e armas avançadas.',
  },
  nucleo: {
    id: 'nucleo',
    name: 'Núcleo Goblin',
    short: 'Núcleo',
    rarity: 'Épico',
    colorHex: '#fbbf24',
    colorInt: 0xfbbf24,
    respawnSec: 0, // Drop de chefes (não dá respawn automático em pilhas)
    purpose: 'Drop de chefes — upgrades épicos e energia do Forte do Lodo.',
  },
};

export const MATERIAL_ORDER = ['madeira', 'sucata', 'engrenagem', 'esporo', 'nucleo'];

// Pilhas e caixas coletáveis espalhadas na Ilha Central, nos 3 canais (flutuantes para barco!) e setores.
const RESOURCE_SPAWNS = [
  // Ilha Central (acesso imediato a pé para testar coleta logo no início!)
  { type: 'madeira', x: 10.8, z: -2.2, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'sucata', x: 11.4, z: 3.4, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'madeira', x: -3.2, z: 8.8, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'engrenagem', x: 4.5, z: -8.2, y: LAND_Y, amount: 1, mode: 'land' },
  { type: 'esporo', x: -5.5, z: -9.8, y: LAND_Y, amount: 1, mode: 'land' },

  // Lagoa ao redor da Ilha Central & Canal Leste (caixas flutuantes coletáveis de barco!)
  { type: 'madeira', x: 25.5, z: -5.0, y: 0.08, amount: 2, mode: 'water' },
  { type: 'sucata', x: 33.5, z: 2.2, y: 0.08, amount: 2, mode: 'water' },
  { type: 'engrenagem', x: 41.5, z: -1.8, y: 0.08, amount: 1, mode: 'water' },

  // Zona das Docas (muita sucata + engrenagens)
  { type: 'sucata', x: 56.5, z: -3.2, y: LAND_Y, amount: 3, mode: 'land' },
  { type: 'sucata', x: 63.0, z: 5.5, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'engrenagem', x: 68.5, z: -6.2, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'madeira', x: 58.0, z: 8.5, y: LAND_Y, amount: 2, mode: 'land' },

  // Canal Sul (flutuantes) + Bairro Submerso (madeira + esporos raros)
  { type: 'madeira', x: -2.4, z: 33.0, y: 0.08, amount: 2, mode: 'water' },
  { type: 'esporo', x: 2.6, z: 42.5, y: 0.08, amount: 1, mode: 'water' },
  { type: 'esporo', x: -6.5, z: 66.5, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'esporo', x: 7.2, z: 73.5, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'madeira', x: -8.0, z: 60.5, y: LAND_Y, amount: 3, mode: 'land' },
  { type: 'engrenagem', x: 6.5, z: 62.0, y: LAND_Y, amount: 1, mode: 'land' },

  // Canal Norte (flutuantes) + Forte do Lodo (sucata, engrenagem, esporo)
  { type: 'sucata', x: 2.4, z: -33.5, y: 0.08, amount: 2, mode: 'water' },
  { type: 'engrenagem', x: -2.4, z: -43.0, y: 0.08, amount: 2, mode: 'water' },
  { type: 'engrenagem', x: -7.5, z: -66.0, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'esporo', x: 7.5, z: -66.5, y: LAND_Y, amount: 2, mode: 'land' },
  { type: 'sucata', x: 0.0, z: -62.5, y: LAND_Y, amount: 3, mode: 'land' },
];

export class ResourceSystem {
  constructor(scene, assets) {
    this.scene = scene;
    this.assets = assets;
    this.group = new THREE.Group();
    this.group.name = 'resources_root';
    scene.add(this.group);
    this.nodes = [];

    // Geometrias compartilhadas para manter draw calls bem baixos
    this._ringGeo = new THREE.RingGeometry(0.68, 0.96, 18);
    this._ringGeo.rotateX(-Math.PI / 2);
    this._beaconGeo = new THREE.OctahedronGeometry(0.22, 0);
    this._crateGeo = new THREE.BoxGeometry(0.95, 0.72, 0.95);
    this._logGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.15, 7);
    this._logGeo.rotateZ(Math.PI / 2);
    this._gearGeo = new THREE.TorusGeometry(0.32, 0.1, 6, 10);

    this._woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4e31, roughness: 0.88 });
    this._crateMat = new THREE.MeshStandardMaterial({ color: 0x7b5b39, roughness: 0.86 });
    this._metalMat = new THREE.MeshStandardMaterial({ color: 0x4c6b7c, roughness: 0.45, metalness: 0.75 });

    this._initNodes();
  }

  _initNodes() {
    for (let i = 0; i < RESOURCE_SPAWNS.length; i++) {
      const sp = RESOURCE_SPAWNS[i];
      const def = MATERIALS[sp.type];

      const root = new THREE.Group();
      root.position.set(sp.x, sp.y, sp.z);

      // Visual 3D temático por tipo de recurso
      const visual = this._buildVisual(sp.type, sp.mode, def.colorInt);
      root.add(visual);

      // Halo circular no chão/água com a cor da raridade
      const ringMat = new THREE.MeshBasicMaterial({
        color: def.colorInt,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this._ringGeo, ringMat);
      ring.position.y = 0.06;
      root.add(ring);

      // Cristal/indicador flutuante acima da pilha com emissão da cor da raridade
      const beaconMat = new THREE.MeshStandardMaterial({
        color: def.colorInt,
        emissive: def.colorInt,
        emissiveIntensity: 3.4,
        roughness: 0.2,
      });
      const beacon = new THREE.Mesh(this._beaconGeo, beaconMat);
      beacon.position.y = 1.25;
      root.add(beacon);

      this.group.add(root);

      this.nodes.push({
        id: `res_${i}`,
        type: sp.type,
        def,
        amount: sp.amount,
        mode: sp.mode, // 'land' ou 'water'
        x: sp.x,
        y: sp.y,
        z: sp.z,
        root,
        ring,
        beacon,
        collected: false,
        respawnTimer: 0,
        phase: i * 0.9,
      });
    }
  }

  _buildVisual(type, mode, colorInt) {
    const g = new THREE.Group();
    if (mode === 'water') {
      // Caixa flutuante amarrada para coletar navegando nos canais!
      const crate = new THREE.Mesh(this._crateGeo, this._crateMat);
      crate.position.y = 0.26;
      crate.rotation.y = 0.4;
      g.add(crate);

      const band = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.14, 1.0),
        new THREE.MeshStandardMaterial({
          color: colorInt,
          emissive: colorInt,
          emissiveIntensity: 1.6,
          roughness: 0.4,
        }),
      );
      band.position.y = 0.34;
      band.rotation.y = 0.4;
      g.add(band);
      return g;
    }

    if (type === 'sucata') {
      const m = this.assets.instance('scrap_pile');
      m.scale.setScalar(0.85);
      g.add(m);
    } else if (type === 'esporo') {
      const m = this.assets.instance('glow_mushroom');
      m.scale.setScalar(0.95);
      g.add(m);
    } else if (type === 'madeira') {
      // Pilha estilizada de toras do brejo
      const offsets = [
        [0, 0.16, -0.18, 0.08],
        [0, 0.16, 0.18, -0.06],
        [0, 0.38, 0.0, 0.12],
      ];
      for (const [ox, oy, oz, ry] of offsets) {
        const log = new THREE.Mesh(this._logGeo, this._woodMat);
        log.position.set(ox, oy, oz);
        log.rotation.y = ry;
        g.add(log);
      }
    } else {
      // Engrenagem Antiga / Núcleo Goblin
      const crate = new THREE.Mesh(this._crateGeo, this._metalMat);
      crate.scale.set(0.78, 0.55, 0.78);
      crate.position.y = 0.22;
      g.add(crate);
      const gear = new THREE.Mesh(
        this._gearGeo,
        new THREE.MeshStandardMaterial({
          color: colorInt,
          emissive: colorInt,
          emissiveIntensity: 1.4,
          metalness: 0.85,
          roughness: 0.25,
        }),
      );
      gear.position.y = 0.62;
      gear.rotation.x = 0.4;
      g.add(gear);
    }
    return g;
  }

  /** Encontra o recurso coletável mais próximo dentro do alcance (a pé ou de barco). */
  findNearest(x, z, inBoat, extraWaterRange = 0) {
    const maxDist = inBoat ? 5.8 + extraWaterRange : 3.2;
    let best = null;
    let bestD = maxDist;
    for (const n of this.nodes) {
      if (n.collected) continue;
      // De barco coleta caixas flutuantes (e pilhas bem na beirada); a pé coleta pilhas em terra
      if (!inBoat && n.mode === 'water') continue;
      const d = Math.hypot(x - n.x, z - n.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  collect(node, inventory, bonusAmount = 0) {
    if (!node || node.collected) return null;
    node.collected = true;
    node.respawnTimer = node.def.respawnSec;
    node.root.visible = false;
    const total = node.amount + bonusAmount;
    inventory[node.type] = (inventory[node.type] || 0) + total;
    return {
      node,
      def: node.def,
      amount: total,
      worldPos: new THREE.Vector3(node.x, node.y + 1.3, node.z),
    };
  }

  update(dt, time) {
    for (const n of this.nodes) {
      if (n.collected) {
        if (n.respawnTimer > 0) {
          n.respawnTimer -= dt;
          if (n.respawnTimer <= 0) {
            n.collected = false;
            n.root.visible = true;
          }
        }
        continue;
      }

      const t = time * 2.4 + n.phase;
      // Flutuação suave para caixas na água
      if (n.mode === 'water') {
        n.root.position.y = 0.08 + Math.sin(t * 0.9) * 0.09;
        n.root.rotation.z = Math.sin(t * 0.7) * 0.07;
      }
      // Cristal indicador gira e pulsa suavemente
      n.beacon.position.y = 1.25 + Math.sin(t) * 0.16;
      n.beacon.rotation.y = time * 1.9 + n.phase;
      const s = 0.92 + Math.sin(t * 1.3) * 0.14;
      n.ring.scale.set(s, s, 1);
      n.ring.material.opacity = 0.45 + Math.sin(t * 1.3) * 0.22;
    }
  }
}
