// Dados declarativos dos 4 setores conectados de "Canais do Brejo".
// Coordenadas em metros no mundo 200x200 (-100..+100).
// Água = y 0 | Ilhas/pisos caminháveis = y 0.55 (compatível com dock_pier).

export const LAND_Y = 0.55;

export const SECTORS = [
  { id: 'ilha_central', name: 'Ilha Central', subtitle: 'Refúgio dos Sucateiros', cx: 0, cz: 0, r: 30 },
  { id: 'zona_docas', name: 'Zona das Docas', subtitle: 'Território do Chefe Sucateiro', cx: 65, cz: 0, r: 28 },
  { id: 'bairro_submerso', name: 'Bairro Submerso', subtitle: 'Domínio do Duende Alquimista', cx: 0, cz: 70, r: 28 },
  { id: 'forte_lodo', name: 'Forte do Lodo', subtitle: 'Cidadela do Rei do Lodo', cx: 0, cz: -70, r: 28 },
];

// 4 docas principais (1 por setor): posições de embarque e desembarque pré-validadas na NavGrid.
export const DOCKS = [
  {
    id: 'doca_central',
    sectorId: 'ilha_central',
    label: 'Doca da Ilha Central',
    // Posição do modelo dock_pier (4m x 6m)
    x: 18.5,
    z: 0,
    rotY: -Math.PI / 2, // píer apontando para Leste (+X)
    footSpawn: { x: 15.0, z: 0 },
    boatSpawn: { x: 23.0, z: 0, rotY: Math.PI / 2 },
    dockZone: { x: 18.5, z: 0, w: 8, d: 6 },
    unlockedByDefault: true,
  },
  {
    id: 'doca_docas',
    sectorId: 'zona_docas',
    label: 'Doca do Porto',
    x: 50.5,
    z: 0,
    rotY: Math.PI / 2, // píer apontando para Oeste (-X)
    footSpawn: { x: 54.0, z: 0 },
    boatSpawn: { x: 45.5, z: 0, rotY: -Math.PI / 2 },
    dockZone: { x: 50.5, z: 0, w: 8, d: 6 },
    unlockedByDefault: true,
  },
  {
    id: 'doca_bairro',
    sectorId: 'bairro_submerso',
    label: 'Doca do Bairro Submerso',
    x: 0,
    z: 54.5,
    rotY: Math.PI, // píer apontando para Norte (-Z)
    footSpawn: { x: 0, z: 58.0 },
    boatSpawn: { x: 0, z: 49.5, rotY: Math.PI },
    dockZone: { x: 0, z: 54.5, w: 6, d: 8 },
    unlockedByDefault: true,
  },
  {
    id: 'doca_forte',
    sectorId: 'forte_lodo',
    label: 'Doca do Forte do Lodo',
    x: 0,
    z: -54.5,
    rotY: 0, // píer apontando para Sul (+Z)
    footSpawn: { x: 0, z: -58.0 },
    boatSpawn: { x: 0, z: -49.5, rotY: 0 },
    dockZone: { x: 0, z: -54.5, w: 6, d: 8 },
    unlockedByDefault: true,
  },
];

// Áreas navegáveis de água (preenchidas primeiro na NavGrid)
export const WATER_ZONES = [
  // Lagoa ao redor da Ilha Central
  { type: 'circle', x: 0, z: 0, r: 32 },
  // Canal Leste -> Zona das Docas
  { type: 'rect', x: 42, z: 0, w: 28, d: 12 },
  // Bacia portuária da Zona das Docas
  { type: 'rect', x: 64, z: 0, w: 38, d: 34 },
  // Canal Sul -> Bairro Submerso
  { type: 'rect', x: 0, z: 42, w: 12, d: 28 },
  // Ruas alagadas do Bairro Submerso
  { type: 'rect', x: 0, z: 68, w: 42, d: 38 },
  // Canal Norte -> Forte do Lodo
  { type: 'rect', x: 0, z: -42, w: 12, d: 28 },
  // Fosso do Forte do Lodo
  { type: 'rect', x: 0, z: -68, w: 40, d: 38 },
];

// Áreas de terra plana caminhável (sobrepõem a água na NavGrid + geram malha de ilha/piso)
export const LAND_ZONES = [
  // 1. Ilha Central (base segura)
  { type: 'circle', x: 0, z: 0, r: 17.5, color: 0x3a482c, rimColor: 0x4a3d2a, sector: 'ilha_central' },
  // 2. Zona das Docas (plataforma do cais e arena do Chefe Sucateiro)
  { type: 'rect', x: 66, z: 0, w: 27, d: 24, color: 0x47453a, rimColor: 0x3b3328, sector: 'zona_docas' },
  // 3. Bairro Submerso (praça elevada e plataformas interligadas)
  { type: 'rect', x: 0, z: 71, w: 30, d: 26, color: 0x3f4739, rimColor: 0x35372e, sector: 'bairro_submerso' },
  // 4. Forte do Lodo (pátio fortificado e sala do trono)
  { type: 'rect', x: 0, z: -71, w: 28, d: 26, color: 0x3a3b34, rimColor: 0x2c2b26, sector: 'forte_lodo' },
];

// Prédios da Ilha Central (2 estados: *_ruin / *_rebuilt)
export const HUB_BUILDINGS = [
  { key: 'forge', x: -7.5, z: -5.5, rotY: 0.45, collider: { type: 'aabb', w: 5.8, d: 4.8 }, lightColor: 0xff6e24 },
  { key: 'shipyard', x: 7.5, z: 9.5, rotY: -2.4, collider: { type: 'aabb', w: 5.5, d: 5.8 }, lightColor: 0xffb347 },
  { key: 'lighthouse', x: -1.5, z: -11.5, rotY: 0.1, collider: { type: 'circle', r: 2.6 }, lightColor: 0xffeaa0 },
  { key: 'npc_house', x: -8.5, z: 6.5, rotY: 1.05, collider: { type: 'aabb', w: 4.8, d: 4.2 }, lightColor: 0xffbe64 },
];

// Prédios inundados (silhueta da cidade abandonada)
export const FLOODED_BUILDINGS = [
  // Entorno do Canal Leste e Zona das Docas
  { x: 35, z: -12, rotY: 0.15, scale: 1.05, y: 0, collider: { r: 3.8 } },
  { x: 37, z: 12, rotY: -0.25, scale: 0.95, y: 0, collider: { r: 3.5 } },
  { x: 60, z: -9.5, rotY: 0, scale: 0.85, y: LAND_Y, collider: { w: 5.2, d: 4.8 } },
  { x: 76, z: 9.5, rotY: Math.PI, scale: 0.88, y: LAND_Y, collider: { w: 5.2, d: 4.8 } },
  // Bairro Submerso (cidade afundada!)
  { x: -12, z: 42, rotY: 0.3, scale: 1.15, y: 0, collider: { r: 3.8 } },
  { x: 12, z: 44, rotY: -0.4, scale: 1.05, y: 0, collider: { r: 3.6 } },
  { x: -11, z: 63, rotY: 0.2, scale: 0.85, y: LAND_Y, collider: { w: 5.2, d: 4.8 } },
  { x: 11, z: 63, rotY: -0.2, scale: 0.85, y: LAND_Y, collider: { w: 5.2, d: 4.8 } },
  { x: -19, z: 75, rotY: 0.5, scale: 1.2, y: 0, collider: { r: 4.0 } },
  { x: 19, z: 77, rotY: -0.5, scale: 1.1, y: 0, collider: { r: 3.8 } },
  // Forte do Lodo (torres/estruturas sombrias)
  { x: -12, z: -43, rotY: -0.2, scale: 1.1, y: 0, collider: { r: 3.8 } },
  { x: 12, z: -41, rotY: 0.25, scale: 1.15, y: 0, collider: { r: 3.8 } },
  { x: -10.5, z: -63, rotY: Math.PI, scale: 0.85, y: LAND_Y, collider: { w: 5.2, d: 4.8 } },
  { x: 10.5, z: -63, rotY: Math.PI, scale: 0.85, y: LAND_Y, collider: { w: 5.2, d: 4.8 } },
];

// Recursos e cenários (árvores, cogumelos brilhantes, pilhas de sucata)
export const PROPS = [
  // Ilha Central
  { model: 'swamp_tree', x: 7.0, z: -9.5, rotY: 0.4, scale: 1.05, y: LAND_Y, colliderR: 0.9 },
  { model: 'swamp_tree', x: -13.5, z: -0.5, rotY: 2.1, scale: 1.1, y: LAND_Y, colliderR: 0.9 },
  { model: 'swamp_tree', x: 1.0, z: 12.5, rotY: 1.1, scale: 0.95, y: LAND_Y, colliderR: 0.8 },
  { model: 'glow_mushroom', x: 3.5, z: -6.0, rotY: 0.5, scale: 1.1, y: LAND_Y, light: 0x4ef5b2 },
  { model: 'glow_mushroom', x: -4.2, z: 10.2, rotY: 1.8, scale: 0.95, y: LAND_Y, light: 0x4ef5ff },
  { model: 'scrap_pile', x: 9.2, z: -3.8, rotY: 0.9, scale: 1.0, y: LAND_Y, colliderR: 0.9 },
  { model: 'scrap_pile', x: -2.0, z: 5.8, rotY: 2.3, scale: 0.9, y: LAND_Y, colliderR: 0.8 },

  // Zona das Docas (muita sucata)
  { model: 'scrap_pile', x: 58, z: 5.5, rotY: 0.4, scale: 1.15, y: LAND_Y, colliderR: 1.0 },
  { model: 'scrap_pile', x: 64, z: -6.0, rotY: 1.7, scale: 1.05, y: LAND_Y, colliderR: 0.9 },
  { model: 'scrap_pile', x: 67, z: 8.5, rotY: 2.8, scale: 1.2, y: LAND_Y, colliderR: 1.0 },
  { model: 'scrap_pile', x: 75, z: -8.0, rotY: 0.2, scale: 1.1, y: LAND_Y, colliderR: 1.0 },
  { model: 'glow_mushroom', x: 56, z: -7.5, rotY: 0.3, scale: 1.0, y: LAND_Y, light: 0x6bff78 },
  { model: 'swamp_tree', x: 76, z: -11, rotY: 1.4, scale: 1.1, y: LAND_Y, colliderR: 0.9 },

  // Bairro Submerso (cogumelos bioluminescentes + árvores)
  { model: 'glow_mushroom', x: -5.5, z: 68, rotY: 0.6, scale: 1.35, y: LAND_Y, light: 0x5ff3ff },
  { model: 'glow_mushroom', x: 6.5, z: 70, rotY: 2.2, scale: 1.25, y: LAND_Y, light: 0x7dff6a },
  { model: 'glow_mushroom', x: -8.0, z: 79, rotY: 1.4, scale: 1.4, y: LAND_Y, light: 0x5ff3ff },
  { model: 'glow_mushroom', x: 8.5, z: 79, rotY: 3.0, scale: 1.3, y: LAND_Y, light: 0x7dff6a },
  { model: 'swamp_tree', x: -12, z: 76, rotY: 0.8, scale: 1.2, y: LAND_Y, colliderR: 0.95 },
  { model: 'swamp_tree', x: 12, z: 75, rotY: 2.5, scale: 1.15, y: LAND_Y, colliderR: 0.95 },
  { model: 'scrap_pile', x: -4.5, z: 62, rotY: 1.2, scale: 0.95, y: LAND_Y, colliderR: 0.85 },

  // Forte do Lodo (sombrio, sucata e esporos)
  { model: 'scrap_pile', x: -8.5, z: -70, rotY: 0.3, scale: 1.15, y: LAND_Y, colliderR: 1.0 },
  { model: 'scrap_pile', x: 8.5, z: -70, rotY: 2.1, scale: 1.15, y: LAND_Y, colliderR: 1.0 },
  { model: 'glow_mushroom', x: -6.5, z: -79, rotY: 1.0, scale: 1.25, y: LAND_Y, light: 0x7dff6a },
  { model: 'glow_mushroom', x: 6.5, z: -79, rotY: 2.7, scale: 1.25, y: LAND_Y, light: 0x7dff6a },
  { model: 'swamp_tree', x: -12, z: -78, rotY: 0.9, scale: 1.25, y: LAND_Y, colliderR: 0.95 },
  { model: 'swamp_tree', x: 12, z: -78, rotY: 2.6, scale: 1.25, y: LAND_Y, colliderR: 0.95 },
];

// Árvores na margem dos canais e contorno da mata fechada (apenas visual na borda)
export const BORDER_TREES = [
  // Margens da lagoa central
  { x: -29, z: -18, s: 1.3 }, { x: -34, z: 2, s: 1.5 }, { x: -28, z: 20, s: 1.35 },
  { x: -19, z: -29, s: 1.4 }, { x: 19, z: -29, s: 1.25 },
  { x: -19, z: 29, s: 1.3 }, { x: 19, z: 29, s: 1.4 },
  { x: 27, z: -16, s: 1.3 }, { x: 27, z: 16, s: 1.35 },
  // Margens dos canais
  { x: 44, z: -11, s: 1.25 }, { x: 44, z: 11, s: 1.3 },
  { x: -11, z: 34, s: 1.3 }, { x: 11, z: 34, s: 1.25 },
  { x: -11, z: -34, s: 1.35 }, { x: 11, z: -34, s: 1.3 },
  // Entorno externo dos 3 setores
  { x: 86, z: -14, s: 1.5 }, { x: 88, z: 0, s: 1.6 }, { x: 86, z: 14, s: 1.45 },
  { x: -24, z: 86, s: 1.5 }, { x: 0, z: 90, s: 1.6 }, { x: 24, z: 86, s: 1.45 },
  { x: -24, z: -86, s: 1.5 }, { x: 0, z: -90, s: 1.6 }, { x: 24, z: -86, s: 1.5 },
];

// Inimigos e Chefões visíveis no mundo (animados na cena + cutscene; combate completo no Prompt 5)
export const ENEMY_ACTORS = [
  // Zona das Docas
  { model: 'goblin_grunt', x: 59, z: -3.2, rotY: -Math.PI / 2, isBoss: false, sector: 'zona_docas' },
  { model: 'goblin_grunt', x: 61, z: 4.0, rotY: -1.9, isBoss: false, sector: 'zona_docas' },
  { model: 'goblin_grunt', x: 67, z: -4.5, rotY: -1.2, isBoss: false, sector: 'zona_docas' },
  { model: 'boss_scrap', x: 73, z: 0, rotY: -Math.PI / 2, isBoss: true, sector: 'zona_docas', light: 0xff5a1a },

  // Bairro Submerso
  { model: 'goblin_grunt', x: -5.5, z: 65, rotY: Math.PI, isBoss: false, sector: 'bairro_submerso' },
  { model: 'goblin_grunt', x: 5.5, z: 66, rotY: 2.8, isBoss: false, sector: 'bairro_submerso' },
  { model: 'goblin_grunt', x: 0, z: 71, rotY: Math.PI, isBoss: false, sector: 'bairro_submerso' },
  { model: 'boss_alchemist', x: 0, z: 78, rotY: Math.PI, isBoss: true, sector: 'bairro_submerso', light: 0x5ff3ff },

  // Forte do Lodo
  { model: 'goblin_grunt', x: -6.0, z: -64, rotY: 0, isBoss: false, sector: 'forte_lodo' },
  { model: 'goblin_grunt', x: 6.0, z: -64, rotY: 0.2, isBoss: false, sector: 'forte_lodo' },
  { model: 'goblin_grunt', x: -5.0, z: -72, rotY: 0.4, isBoss: false, sector: 'forte_lodo' },
  { model: 'goblin_grunt', x: 5.0, z: -72, rotY: -0.4, isBoss: false, sector: 'forte_lodo' },
  { model: 'boss_king', x: 0, z: -76, rotY: 0, isBoss: true, sector: 'forte_lodo', light: 0x7dff6a },
];

export function getSectorAt(x, z) {
  let best = SECTORS[0];
  let bestD = Infinity;
  for (const s of SECTORS) {
    const d = Math.hypot(x - s.cx, z - s.cz);
    if (d < s.r && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  if (bestD === Infinity) {
    return { id: 'canais', name: 'Canais do Brejo', subtitle: 'Águas Nebulosas' };
  }
  return best;
}
