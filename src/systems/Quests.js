/**
 * Sistema de Missões e os 3 NPCs interativos (E) da Ilha Central:
 * 1. Bento (Ferreiro): Bigorna nas Docas + reconstruir Forja -> +3 Engrenagens + libera armas Nv 2
 * 2. Clara (Construtora): limpar 2 goblins perto da casa + reconstruir Casa -> +4 Esporos + 20% desconto no barco
 * 3. Velho Tomé (Farol): restaurar Farol -> feixe giratório gigante + regeneração de vida na ilha + dica do chefão final
 */

export const NPC_DEFS = [
  {
    id: 'bento',
    name: 'Bento',
    role: 'Ferreiro',
    x: -4.6,
    z: 0.4,
    rotY: 1.45,
    interactRadius: 3.4,
    accentHex: '#ff8a3d',
    questTitle: 'A Bigorna Perdida',
    dialog: {
      available:
        'Os goblins das Docas levaram minha Bigorna Antiga e destruíram a Forja! Traga a Bigorna de volta e reconstrua a Forja que eu forjo armas de verdade para você.',
      active:
        'A Bigorna está lá na Zona das Docas (Canal Leste). Assim que recuperá-la e reconstruir a Forja no Painel da Vila, volte aqui!',
      ready:
        'Você conseguiu! A Bigorna brilha de novo e a Forja está acesa! Tome estas Engrenagens — agora posso forjar armas Nível 2 para você!',
      completed:
        'A bigorna canta como nos velhos tempos! Passe no Painel da Forja quando quiser melhorar suas armas.',
    },
    rewardSummary: '+3 Engrenagens Antigas · Libera Armas Nível 2 na Forja',
    rewards: { engrenagem: 3 },
  },
  {
    id: 'clara',
    name: 'Clara',
    role: 'Construtora',
    x: -4.5,
    z: 6.2,
    rotY: 1.15,
    interactRadius: 3.8,
    accentHex: '#67d4ff',
    questTitle: 'Vizinhança Segura',
    dialog: {
      available:
        'Dois goblins bisbilhoteiros invadiram a beira da minha casa e deixaram tudo em ruínas! Espante esses goblins (chegue perto e use E ou Espaço) e reconstrua a Casa dos NPCs.',
      active:
        'Os dois goblins ainda rondam o lado sudoeste da ilha, perto da Casa dos NPCs. Limpe a área e reconstrua a Casa no Painel da Vila!',
      ready:
        'Que alívio, a vila finalmente parece um lar! Fique com estes Esporos Brilhantes e aproveite 20% de desconto em todas as melhorias do barco no Estaleiro!',
      completed:
        'Obrigada por salvar minha casa! Seu desconto de 20% no Estaleiro já está ativo.',
    },
    rewardSummary: '+4 Esporos Brilhantes · 20% de desconto nos upgrades do Barco',
    rewards: { esporo: 4 },
  },
  {
    id: 'tome',
    name: 'Velho Tomé',
    role: 'Guardião do Farol',
    x: 2.2,
    z: -7.8,
    rotY: 0.25,
    interactRadius: 3.8,
    accentHex: '#fde047',
    questTitle: 'Luz Sobre o Brejo',
    dialog: {
      available:
        'O brejo escurece a cada noite… Sem o Farol aceso com Esporos Brilhantes, ninguém enxerga o caminho pelos canais. Restaure o Farol no Painel da Vila!',
      active:
        'Colete Esporos Brilhantes na ilha ou no Bairro Submerso e restaure o Farol no Painel da Vila. Estarei esperando aqui!',
      ready:
        'Pelas marés antigas, o Farol voltou a brilhar! Vou ligar o feixe giratório gigante para cortar toda a neblina. O calor dele vai regenerar sua vida na ilha — e escute: o Rei do Lodo se esconde no Forte do Lodo, ao Norte, numa engenhoca a vapor vulnerável após soltar lodo!',
      completed:
        'Dica do Chefão Final: navegue pelo Canal Norte até o Forte do Lodo. Esquive das ondas do Rei do Lodo e ataque quando a caldeira dele superaquecer!',
    },
    rewardSummary: 'Feixe giratório gigante no Farol · Regeneração de vida na ilha · Dica do Rei do Lodo',
    rewards: {},
  },
];

export function getQuestObjectives(npcId, saveState) {
  const b = saveState.buildings || {};
  const p = saveState.questProgress || {};
  if (npcId === 'bento') {
    return [
      { label: 'Recuperar Bigorna na Zona das Docas', done: Boolean(p.anvilFound) },
      { label: 'Reconstruir a Forja (Painel da Vila)', done: Number(b.forge || 0) >= 1 },
    ];
  }
  if (npcId === 'clara') {
    const cleared = Number(p.claraGoblinsCleared || 0);
    return [
      { label: `Limpar goblins perto da Casa (${Math.min(2, cleared)}/2)`, done: cleared >= 2 },
      { label: 'Reconstruir Casas dos NPCs (Painel da Vila)', done: Number(b.npc_house || 0) >= 1 },
    ];
  }
  if (npcId === 'tome') {
    return [
      { label: 'Restaurar o Farol com Esporos (Painel da Vila)', done: Number(b.lighthouse || 0) >= 1 },
    ];
  }
  return [];
}

/** Retorna estado computado para ícones e diálogo: 'available' | 'active' | 'ready' | 'completed'. */
export function getNpcQuestStatus(npcId, saveState) {
  const raw = saveState.quests?.[npcId] || 'available';
  if (raw === 'completed') return 'completed';
  if (raw === 'available') return 'available';
  const objs = getQuestObjectives(npcId, saveState);
  return objs.length > 0 && objs.every((o) => o.done) ? 'ready' : 'active';
}

export function getActiveTrackedQuests(saveState) {
  const list = [];
  for (const npc of NPC_DEFS) {
    const status = getNpcQuestStatus(npc.id, saveState);
    if (status === 'active' || status === 'ready') {
      list.push({
        npc,
        status,
        objectives: getQuestObjectives(npc.id, saveState),
      });
    }
  }
  return list;
}

export function applyBoatDiscount(cost, hasClaraDiscount) {
  if (!cost || !hasClaraDiscount) return cost;
  const out = {};
  for (const [k, v] of Object.entries(cost)) {
    out[k] = Math.max(1, Math.floor(v * 0.8 + 0.0001));
  }
  return out;
}
