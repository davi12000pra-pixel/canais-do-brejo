// Auto-save seguro em localStorage (nunca salva posição bruta, apenas lastDockId).
const SAVE_KEY = 'canais-do-brejo:save:v1';
const BACKUP_KEY = 'canais-do-brejo:save:v1:backup';

export function createDefaultSave() {
  return {
    version: 1,
    hp: 100,
    maxHp: 100,
    inventory: {
      madeira: 0,     // Madeira do Brejo (Comum)
      sucata: 0,      // Sucata Metálica (Comum)
      engrenagem: 0,  // Engrenagem Antiga (Incomum)
      esporo: 0,      // Esporo Brilhante (Raro)
      nucleo: 0,      // Núcleo Goblin (Épico - drop de chefes)
    },
    keyItems: { engrenagem: false, frasco: false, coroa: false },
    weapons: {
      meleeLevel: 1,  // 1: Facão de Sucata -> 2: Espada de Engrenagem -> 3: Lâmina do Brejo
      rangedLevel: 1, // 1: Besta de Sucata -> 2: Arpão Reforçado -> 3: Canhão de Esporos
      active: 'melee',
    },
    boatUpgrades: {
      engine: 0,      // 0..2
      armor: 0,       // 0..2
      lamp: 0,        // 0..2
      cargo: 0,       // 0..2
    },
    buildings: {
      forge: 0,       // 0: ruína, 1: reconstruído, 2: aprimorado
      shipyard: 0,
      lighthouse: 0,
      npc_house: 0,
    },
    flags: {
      bossSucateiro: false,
      bossAlquimista: false,
      bossReiLodo: false,
      barreiraQuebrada: false,
      farolAceso: false,
    },
    quests: {
      bento: 'available', // 'available' | 'active' | 'completed'
      clara: 'available',
      tome: 'available',
    },
    questProgress: {
      anvilFound: false,
      claraGoblinsCleared: 0,
    },
    stats: {
      enemiesDefeated: 0,
    },
    lastDockId: 'doca_central',
    playtimeSec: 0,
  };
}

function normalizeLevelMap(defaults, saved) {
  const out = { ...defaults };
  if (!saved || typeof saved !== 'object') return out;
  for (const k of Object.keys(defaults)) {
    const v = saved[k];
    if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(0, Math.floor(v));
  }
  return out;
}

export class SaveSystem {
  static hasSave() {
    try {
      return localStorage.getItem(SAVE_KEY) !== null;
    } catch {
      return false;
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
        throw new Error('Versão ou formato de save inválido');
      }
      const def = createDefaultSave();
      const loadedHp = typeof parsed.hp === 'number' && parsed.hp > 0
        ? (parsed.hp <= 10 ? parsed.hp * 10 : parsed.hp)
        : 100;
      return {
        ...def,
        ...parsed,
        hp: Math.min(100, loadedHp),
        maxHp: 100,
        inventory: { ...def.inventory, ...(parsed.inventory || {}) },
        keyItems: { ...def.keyItems, ...(parsed.keyItems || {}) },
        weapons: { ...def.weapons, ...(parsed.weapons || {}) },
        boatUpgrades: normalizeLevelMap(def.boatUpgrades, parsed.boatUpgrades),
        buildings: normalizeLevelMap(def.buildings, parsed.buildings),
        flags: { ...def.flags, ...(parsed.flags || {}) },
        quests: { ...def.quests, ...(parsed.quests || {}) },
        questProgress: { ...def.questProgress, ...(parsed.questProgress || {}) },
        stats: { ...def.stats, ...(parsed.stats || {}) },
        lastDockId: typeof parsed.lastDockId === 'string' ? parsed.lastDockId : 'doca_central',
      };
    } catch (err) {
      console.warn('[SaveSystem] Save corrompido; movendo para backup e iniciando novo.', err);
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) localStorage.setItem(BACKUP_KEY, raw);
        localStorage.removeItem(SAVE_KEY);
      } catch {
        // localStorage indisponível
      }
      return createDefaultSave();
    }
  }

  static save(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: 1 }));
      return true;
    } catch (err) {
      console.warn('[SaveSystem] Falha ao salvar:', err);
      return false;
    }
  }

  static clear() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignora
    }
  }
}
