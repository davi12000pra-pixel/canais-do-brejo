/**
 * Catálogo declarativo dos 3 pontos interativos da Ilha Central (1 clique):
 * 1. Painel da Vila (Forja, Estaleiro, Farol, Casas dos NPCs)
 * 2. Painel do Estaleiro (Motor, Casco, Lanterna, Carga)
 * 3. Painel da Forja (Corpo a Corpo & Longo Alcance)
 */

export const HUB_STATIONS = [
  {
    id: 'vila',
    label: 'Painel da Vila',
    subtitle: 'Reconstrua a Ilha Central em 1 clique',
    x: 3.2,
    z: -1.8,
    radius: 4.2,
    colorHex: '#fbbf24',
    colorInt: 0xfbbf24,
  },
  {
    id: 'estaleiro',
    label: 'Painel do Estaleiro',
    subtitle: 'Aprimore sua jangada com peças de sucata',
    x: 5.5,
    z: 4.8,
    radius: 4.2,
    colorHex: '#67d4ff',
    colorInt: 0x67d4ff,
  },
  {
    id: 'forja',
    label: 'Painel da Forja',
    subtitle: 'Forje armas mais fortes para enfrentar os clãs',
    x: -3.2,
    z: -3.6,
    radius: 3.4,
    colorHex: '#ff7b29',
    colorInt: 0xff7b29,
  },
];

export const VILLAGE_UPGRADES = [
  {
    key: 'forge',
    name: 'Forja',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Reconstruir Forja',
        cost: { madeira: 4, sucata: 4 },
        before: 'Em ruínas · +0% bônus de ataque',
        after: 'Reconstruída · Fornalha acesa e +15% dano das armas',
      },
      2: {
        tag: 'Forja Mestre',
        cost: { sucata: 6, engrenagem: 2, esporo: 1 },
        before: 'Forja básica · +15% dano das armas',
        after: 'Forja Mestre · +30% dano e +1 sucata extra em pilhas',
      },
    },
  },
  {
    key: 'shipyard',
    name: 'Estaleiro',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Reconstruir Estaleiro',
        cost: { madeira: 4, sucata: 2, engrenagem: 1 },
        before: 'Rampa quebrada · Velocidade padrão da jangada',
        after: 'Estaleiro ativo · Guindaste +15% velocidade do barco',
      },
      2: {
        tag: 'Estaleiro Naval',
        cost: { madeira: 6, engrenagem: 3, esporo: 1 },
        before: 'Estaleiro ativo · +15% velocidade do barco',
        after: 'Estaleiro Naval · +30% velocidade e curvas mais ágeis',
      },
    },
  },
  {
    key: 'lighthouse',
    name: 'Farol',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Acender o Farol',
        cost: { madeira: 3, engrenagem: 2, esporo: 2 },
        before: 'Torre apagada · Neblina densa nos canais',
        after: 'Farol aceso · Dissipa neblina e guia os 4 setores',
      },
      2: {
        tag: 'Farol Alquímico',
        cost: { engrenagem: 3, esporo: 3, nucleo: 1 },
        before: 'Farol aceso · Visibilidade ampliada',
        after: 'Farol Alquímico · Máxima visibilidade e aura de cura na ilha',
      },
    },
  },
  {
    key: 'npc_house',
    name: 'Casas dos NPCs',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Reconstruir Casas',
        cost: { madeira: 3, sucata: 2 },
        before: 'Abandonadas · Coleta padrão (1x)',
        after: 'Vila habitada · +1 material bônus em toda coleta',
      },
      2: {
        tag: 'Vila Próspera',
        cost: { madeira: 5, sucata: 4, esporo: 2 },
        before: 'Vila habitada · +1 material bônus por coleta',
        after: 'Vila Próspera · +2 materiais bônus por coleta no mapa',
      },
    },
  },
];

export const BOAT_UPGRADES = [
  {
    key: 'engine',
    name: 'Motor',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Acoplar Motor a Sucata',
        cost: { sucata: 4, engrenagem: 2 },
        before: 'Apenas remo · Velocidade 10 m/s',
        after: 'Motor + hélice 3D · Velocidade 13 m/s (+30%)',
      },
      2: {
        tag: 'Motor Turbo',
        cost: { sucata: 6, engrenagem: 4, esporo: 1 },
        before: 'Motor a sucata · Velocidade 13 m/s',
        after: 'Motor Turbo · Velocidade 15,5 m/s e turbo rápido',
      },
    },
  },
  {
    key: 'armor',
    name: 'Casco',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Blindar Casco + Aríete',
        cost: { madeira: 4, sucata: 4 },
        before: 'Toras simples · Blindagem 0 · Sem aríete',
        after: 'Chapas + aríete 3D · Blindagem +50 · Quebra barreiras',
      },
      2: {
        tag: 'Casco Reforçado',
        cost: { madeira: 5, sucata: 6, engrenagem: 2 },
        before: 'Blindagem +50 · Absorção básica',
        after: 'Blindagem +100 · Impacto mínimo contra margens',
      },
    },
  },
  {
    key: 'lamp',
    name: 'Lanterna',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Instalar Holofote',
        cost: { sucata: 3, esporo: 1 },
        before: 'Lampião simples · Alcance 34 m',
        after: 'Holofote 3D na proa · Alcance 46 m (+35% luz)',
      },
      2: {
        tag: 'Holofote Alquímico',
        cost: { engrenagem: 2, esporo: 3 },
        before: 'Holofote na proa · Alcance 46 m',
        after: 'Feixe duplo brilhante · Alcance 60 m corta-neblina',
      },
    },
  },
  {
    key: 'cargo',
    name: 'Carga',
    maxLevel: 2,
    levels: {
      1: {
        tag: 'Caixas de Carga',
        cost: { madeira: 4, sucata: 2 },
        before: 'Convés vazio · Alcance coleta 5,8 m · +0 bônus',
        after: 'Carga 3D no convés · Alcance 7,5 m · +1 material na água',
      },
      2: {
        tag: 'Porão Expandido',
        cost: { madeira: 6, engrenagem: 2, esporo: 1 },
        before: 'Alcance coleta 7,5 m · +1 material na água',
        after: 'Porão completo · Alcance 9,2 m · +2 materiais na água',
      },
    },
  },
];

export const WEAPON_TRACKS = {
  melee: {
    id: 'melee',
    category: 'Corpo a Corpo',
    tiers: [
      {
        level: 1,
        name: 'Facão de Sucata',
        damage: 12,
        speed: '1.2/s',
        range: '2.2m',
        cost: null,
      },
      {
        level: 2,
        name: 'Espada de Engrenagem',
        damage: 22,
        speed: '1.5/s',
        range: '2.7m',
        cost: { sucata: 4, engrenagem: 2 },
      },
      {
        level: 3,
        name: 'Lâmina do Brejo',
        damage: 36,
        speed: '1.8/s',
        range: '3.2m',
        cost: { sucata: 6, engrenagem: 3, esporo: 2, nucleo: 1 },
      },
    ],
  },
  ranged: {
    id: 'ranged',
    category: 'Longo Alcance',
    tiers: [
      {
        level: 1,
        name: 'Besta de Sucata',
        damage: 10,
        speed: '1.0/s',
        range: '14m',
        cost: null,
      },
      {
        level: 2,
        name: 'Arpão Reforçado',
        damage: 20,
        speed: '1.3/s',
        range: '20m',
        cost: { madeira: 4, sucata: 4, engrenagem: 2 },
      },
      {
        level: 3,
        name: 'Canhão de Esporos',
        damage: 34,
        speed: '1.6/s',
        range: '26m',
        cost: { sucata: 5, engrenagem: 3, esporo: 3, nucleo: 1 },
      },
    ],
  },
};

export function canAfford(inventory, cost) {
  if (!cost) return false;
  for (const [mat, qty] of Object.entries(cost)) {
    if ((inventory[mat] || 0) < qty) return false;
  }
  return true;
}

export function spendResources(inventory, cost) {
  if (!canAfford(inventory, cost)) return false;
  for (const [mat, qty] of Object.entries(cost)) {
    inventory[mat] = (inventory[mat] || 0) - qty;
  }
  return true;
}

export function findNearestStation(x, z) {
  let best = null;
  let bestD = Infinity;
  for (const st of HUB_STATIONS) {
    const d = Math.hypot(x - st.x, z - st.z);
    if (d <= st.radius && d < bestD) {
      bestD = d;
      best = st;
    }
  }
  return best;
}
