import { CELL_DOCK, CELL_LAND, CELL_WATER } from '../world/NavGrid.js';
import { DOCKS } from '../world/sectors/mapData.js';
import { MATERIALS, MATERIAL_ORDER } from '../systems/Resources.js';
import {
  BOAT_UPGRADES,
  canAfford,
  HUB_STATIONS,
  VILLAGE_UPGRADES,
  WEAPON_TRACKS,
} from '../systems/Upgrades.js';
import {
  applyBoatDiscount,
  getActiveTrackedQuests,
  getNpcQuestStatus,
  getQuestObjectives,
  NPC_DEFS,
} from '../systems/Quests.js';

function headingToCompass(rad) {
  const fx = Math.sin(rad);
  const fz = Math.cos(rad);
  const deg = (Math.atan2(fx, -fz) * 180) / Math.PI;
  const norm = ((deg % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  const idx = Math.round(norm / 45) % 8;
  return { cardinal: dirs[idx], deg: Math.round(norm) };
}

function renderMatIcon(thumbs, matId, colorHex, alt) {
  const src = thumbs?.[`mat_${matId}`];
  if (src) {
    return `<img class="mat-thumb" src="${src}" alt="${alt}" style="--mat-color:${colorHex}" />`;
  }
  return `<span class="mat-dot" style="--mat-color:${colorHex}"></span>`;
}

function renderCostPills(inventory, cost, thumbs) {
  if (!cost) return '';
  return Object.entries(cost)
    .map(([matId, need]) => {
      const m = MATERIALS[matId];
      const have = inventory[matId] || 0;
      const ok = have >= need;
      const missing = Math.max(0, need - have);
      return `
        <span class="cost-pill ${ok ? 'ok' : 'missing'}" title="${m.name} (${m.rarity})">
          ${renderMatIcon(thumbs, matId, m.colorHex, m.short)}
          <span class="cost-label">${m.short}</span>
          <span class="cost-num">${have}/${need}</span>
          ${ok ? '<span class="cost-status">✓</span>' : `<span class="cost-status">falta ${missing}</span>`}
        </span>`;
    })
    .join('');
}

/**
 * Interface completa do jogo:
 * - Loading, Menu Principal, Cutscene, Pausa, Controles
 * - HUD em jogo (5 materiais, bússola, minimapa com estações + recursos, prompt E, feedback flutuante)
 * - 3 Painéis Interativos 1-clique na Ilha Central: Vila, Estaleiro e Forja
 */
export class UI {
  constructor({
    onNewGame,
    onContinue,
    onSkipCutscene,
    onResume,
    onSaveNow,
    onMainMenu,
    onCloseStation,
    onUpgradeVillage,
    onUpgradeBoat,
    onUpgradeWeapon,
    onEquipWeapon,
    onCloseNpc,
    onAcceptQuest,
    onCompleteQuest,
    onVictoryContinue,
    onToggleMute,
  }) {
    this.callbacks = {
      onNewGame,
      onContinue,
      onSkipCutscene,
      onResume,
      onSaveNow,
      onMainMenu,
      onCloseStation,
      onUpgradeVillage,
      onUpgradeBoat,
      onUpgradeWeapon,
      onEquipWeapon,
      onCloseNpc,
      onAcceptQuest,
      onCompleteQuest,
      onVictoryContinue,
      onToggleMute,
    };

    const matSlotsHtml = MATERIAL_ORDER.map((id) => {
      const m = MATERIALS[id];
      return `
        <div class="mat-slot" title="${m.name} (${m.rarity}) — ${m.purpose}">
          <span id="mat-icon-${id}" class="mat-icon-wrap" style="--mat-color:${m.colorHex}">
            <span class="mat-dot" style="--mat-color:${m.colorHex}"></span>
          </span>
          <span class="mat-name">${m.short}</span>
          <span id="mat-count-${id}" class="mat-count">0</span>
        </div>`;
    }).join('');

    this.root = document.getElementById('ui-root');
    this.root.innerHTML = `
      <!-- BOTÃO GLOBAL DE ÁUDIO (MUDO/SOM) -->
      <button id="btn-audio-toggle" class="audio-toggle" type="button" title="Ligar/Desligar som [M]" aria-label="Alternar som">🔊</button>

      <!-- FLASH DE DANO -->
      <div id="damage-flash" class="damage-flash"></div>

      <!-- CAMADA DE FEEDBACK FLUTUANTE -->
      <div id="floating-layer" class="floating-layer"></div>

      <!-- LOADING -->
      <div id="screen-loading" class="overlay screen-loading">
        <div class="loading-box">
          <div class="game-kicker">PÂNTANO ABANDONADO</div>
          <h1 class="game-title">Canais do Brejo</h1>
          <div class="loading-bar-track"><div id="loading-bar-fill" class="loading-bar-fill"></div></div>
          <p id="loading-text" class="loading-text">Carregando modelos 3D…</p>
        </div>
      </div>

      <!-- MENU PRINCIPAL -->
      <div id="screen-menu" class="overlay screen-menu hidden">
        <div class="menu-panel">
          <div class="game-kicker">EXPLORAÇÃO &amp; SUCATA 3D</div>
          <h1 class="game-title">Canais do Brejo</h1>
          <p class="menu-tagline">Navegue pelos canais nebulosos, reconstrua a Ilha Central e expulse os clãs de goblins.</p>
          <div class="menu-actions">
            <button id="btn-new-game" class="btn btn-primary" type="button">Novo Jogo</button>
            <button id="btn-continue" class="btn btn-secondary" type="button">Continuar</button>
            <button id="btn-controls" class="btn btn-ghost" type="button">Controles</button>
          </div>
          <div id="menu-save-hint" class="menu-hint"></div>
        </div>
      </div>

      <!-- MODAL DE CONTROLES -->
      <div id="modal-controls" class="overlay modal-backdrop hidden">
        <div class="modal-card">
          <h2>Controles</h2>
          <div class="controls-grid">
            <div><kbd>W A S D</kbd></div><div>Andar / Navegar na jangada</div>
            <div><kbd>Shift</kbd></div><div>Correr a pé / Turbo no barco</div>
            <div><kbd>Espaço</kbd></div><div>Esquiva / Pulo (i-frames) / Pular cutscene</div>
            <div><kbd>1</kbd> / <kbd>Clique Esq.</kbd></div><div>Ataque Corpo a Corpo (combo x3 + empurrão)</div>
            <div><kbd>2</kbd> / <kbd>Clique Dir.</kbd></div><div>Ataque Longo Alcance (mira + recarga curta)</div>
            <div><kbd>E</kbd></div><div>Coletar / NPCs / Painéis / Doca</div>
            <div><kbd>Mouse (arrastar)</kbd></div><div>Orbitar câmera · Roda ajusta zoom</div>
            <div><kbd>R</kbd></div><div><strong>Emergência:</strong> voltar à Doca Central</div>
            <div><kbd>Esc</kbd></div><div>Fechar painel / Pausar</div>
          </div>
          <button id="btn-close-controls" class="btn btn-primary" type="button">Fechar</button>
        </div>
      </div>

      <!-- MODAL DOS 3 PAINÉIS INTERATIVOS (VILA / ESTALEIRO / FORJA) -->
      <div id="modal-station" class="overlay modal-backdrop hidden">
        <div class="station-modal">
          <div class="station-header">
            <div>
              <div id="station-kicker" class="game-kicker">ILHA CENTRAL</div>
              <h2 id="station-title" class="station-title">Painel da Vila</h2>
              <p id="station-subtitle" class="station-subtitle"></p>
            </div>
            <button id="btn-close-station" class="btn btn-ghost btn-close-station" type="button">Fechar [Esc]</button>
          </div>
          <div id="station-stock" class="station-stock"></div>
          <div id="station-body" class="station-body"></div>
        </div>
      </div>

      <!-- MODAL DE DIÁLOGO DOS NPCs -->
      <div id="modal-npc" class="overlay modal-backdrop hidden">
        <div class="npc-modal">
          <div class="npc-header">
            <div>
              <div id="npc-role" class="game-kicker">FERREIRO</div>
              <h2 id="npc-name" class="station-title">Bento</h2>
            </div>
            <span id="npc-mood" class="npc-mood-pill">Triste</span>
          </div>
          <div id="npc-quest-title" class="npc-quest-title"></div>
          <p id="npc-dialog-text" class="npc-dialog-text"></p>
          <div id="npc-checklist" class="npc-checklist"></div>
          <div id="npc-reward-box" class="npc-reward-box"></div>
          <div class="npc-actions">
            <button id="btn-npc-action" class="btn btn-primary" type="button">Aceitar Missão</button>
            <button id="btn-npc-close" class="btn btn-ghost" type="button">Fechar [Esc]</button>
          </div>
        </div>
      </div>

      <!-- CUTSCENE OVERLAY -->
      <div id="screen-cutscene" class="overlay screen-cutscene hidden">
        <div class="letterbox top"></div>
        <div class="letterbox bottom">
          <div class="cutscene-progress-track"><div id="cutscene-progress-fill" class="cutscene-progress-fill"></div></div>
          <p id="cutscene-subtitle" class="cutscene-subtitle"></p>
          <button id="btn-skip-cutscene" class="btn btn-skip" type="button">Pular Cutscene [Espaço]</button>
        </div>
      </div>

      <!-- HUD IN-GAME -->
      <div id="screen-hud" class="hud-layer hidden">
        <div class="hud-top-left">
          <div class="hud-header-row">
            <div>
              <div id="hud-sector" class="sector-name">Ilha Central</div>
              <div id="hud-sector-sub" class="sector-sub">Refúgio dos Sucateiros</div>
            </div>
            <div id="hud-mode" class="mode-pill">A pé · Explorando</div>
          </div>
          <div class="hp-row" aria-label="Vida do jogador">
            <div class="hp-track"><div id="hud-hp-fill" class="hp-fill" style="width:100%"></div></div>
            <span id="hud-hp-text" class="hp-text">10/10 HP</span>
            <span id="hud-regen-pill" class="regen-pill hidden">+Regen Farol</span>
          </div>
          <div id="hud-quest-tracker" class="quest-tracker" aria-label="Rastreador de Missões"></div>
          <div class="materials-bar" aria-label="Inventário de materiais">
            ${matSlotsHtml}
          </div>
        </div>

        <div class="hud-top-right">
          <div class="compass-pill" aria-label="Bússola">
            <span id="hud-compass-cardinal" class="compass-cardinal">N</span>
            <span id="hud-compass-deg" class="compass-deg">000°</span>
          </div>
          <div class="minimap-frame">
            <canvas id="minimap-canvas" width="150" height="150"></canvas>
            <span class="minimap-compass">N</span>
          </div>
          <div id="hud-save-badge" class="save-badge hidden">Salvo ✓</div>
        </div>

        <div class="hud-top-center">
          <div id="boss-hud" class="boss-hud hidden">
            <div class="boss-hud-top">
              <div>
                <span id="boss-name" class="boss-name">Chefe Sucateiro</span>
                <span id="boss-title" class="boss-title">Senhor das Docas</span>
              </div>
              <span id="boss-phase" class="boss-phase">FASE 1</span>
            </div>
            <div class="boss-hp-track">
              <div id="boss-hp-fill" class="boss-hp-fill" style="width:100%"></div>
            </div>
            <div id="boss-hp-text" class="boss-hp-text">180 / 180</div>
          </div>
        </div>

        <div class="hud-bottom-center">
          <div id="hud-prompt" class="prompt-pill hidden"></div>
          <div id="hud-stuck" class="stuck-pill hidden">Preso? Aperte <kbd>R</kbd> para voltar à Doca Central</div>
          <div id="hud-toast" class="toast-pill hidden"></div>
          <div id="combat-hotbar" class="combat-hotbar">
            <div id="slot-melee" class="weapon-slot-hud active">
              <span class="slot-key">1 / Esq</span>
              <span id="slot-melee-name" class="slot-name">Facão de Sucata</span>
              <span id="slot-combo" class="slot-combo">x1</span>
            </div>
            <div id="slot-ranged" class="weapon-slot-hud">
              <span class="slot-key">2 / Dir</span>
              <span id="slot-ranged-name" class="slot-name">Besta de Sucata</span>
              <div class="reload-track"><div id="slot-ranged-reload" class="reload-fill" style="width:0%"></div></div>
            </div>
          </div>
        </div>

        <div class="hud-bottom-left">
          <span><kbd>WASD</kbd> Mover</span>
          <span><kbd>1/Esq</kbd> Corpo a Corpo</span>
          <span><kbd>2/Dir</kbd> Longo Alcance</span>
          <span><kbd>Espaço</kbd> Esquiva</span>
          <span><kbd>E</kbd> Interagir</span>
          <span><kbd>R</kbd> Doca</span>
        </div>
      </div>

      <!-- TELA DE VITÓRIA -->
      <div id="screen-victory" class="overlay modal-backdrop hidden">
        <div class="victory-modal">
          <div class="game-kicker victory-kicker">FIM DA JORNADA</div>
          <h2 class="victory-title">Pântano Libertado!</h2>
          <p class="victory-sub">A névoa tóxica se dissipou sobre os Canais do Brejo. Todos os 3 chefes foram derrotados e a Ilha Central brilha livre novamente!</p>
          <div id="victory-stats" class="victory-stats"></div>
          <div class="npc-actions">
            <button id="btn-victory-continue" class="btn btn-primary" type="button">Continuar Explorando</button>
            <button id="btn-victory-menu" class="btn btn-ghost" type="button">Menu Principal</button>
          </div>
        </div>
      </div>

      <!-- PAUSA -->
      <div id="screen-pause" class="overlay modal-backdrop hidden">
        <div class="modal-card">
          <h2>Pausa</h2>
          <div class="menu-actions">
            <button id="btn-pause-resume" class="btn btn-primary" type="button">Continuar</button>
            <button id="btn-pause-save" class="btn btn-secondary" type="button">Salvar Agora</button>
            <button id="btn-pause-controls" class="btn btn-ghost" type="button">Controles</button>
            <button id="btn-pause-menu" class="btn btn-ghost" type="button">Menu Principal</button>
          </div>
        </div>
      </div>
    `;

    this.el = {
      damageFlash: document.getElementById('damage-flash'),
      floatingLayer: document.getElementById('floating-layer'),
      bossHud: document.getElementById('boss-hud'),
      bossName: document.getElementById('boss-name'),
      bossTitle: document.getElementById('boss-title'),
      bossPhase: document.getElementById('boss-phase'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossHpText: document.getElementById('boss-hp-text'),
      slotMelee: document.getElementById('slot-melee'),
      slotMeleeName: document.getElementById('slot-melee-name'),
      slotCombo: document.getElementById('slot-combo'),
      slotRanged: document.getElementById('slot-ranged'),
      slotRangedName: document.getElementById('slot-ranged-name'),
      slotRangedReload: document.getElementById('slot-ranged-reload'),
      screenVictory: document.getElementById('screen-victory'),
      victoryStats: document.getElementById('victory-stats'),
      btnVictoryContinue: document.getElementById('btn-victory-continue'),
      btnVictoryMenu: document.getElementById('btn-victory-menu'),
      btnAudioToggle: document.getElementById('btn-audio-toggle'),
      loading: document.getElementById('screen-loading'),
      loadingFill: document.getElementById('loading-bar-fill'),
      loadingText: document.getElementById('loading-text'),
      menu: document.getElementById('screen-menu'),
      btnNew: document.getElementById('btn-new-game'),
      btnContinue: document.getElementById('btn-continue'),
      btnControls: document.getElementById('btn-controls'),
      menuHint: document.getElementById('menu-save-hint'),
      modalControls: document.getElementById('modal-controls'),
      btnCloseControls: document.getElementById('btn-close-controls'),
      modalStation: document.getElementById('modal-station'),
      stationKicker: document.getElementById('station-kicker'),
      stationTitle: document.getElementById('station-title'),
      stationSubtitle: document.getElementById('station-subtitle'),
      stationStock: document.getElementById('station-stock'),
      stationBody: document.getElementById('station-body'),
      btnCloseStation: document.getElementById('btn-close-station'),
      modalNpc: document.getElementById('modal-npc'),
      npcRole: document.getElementById('npc-role'),
      npcName: document.getElementById('npc-name'),
      npcMood: document.getElementById('npc-mood'),
      npcQuestTitle: document.getElementById('npc-quest-title'),
      npcDialogText: document.getElementById('npc-dialog-text'),
      npcChecklist: document.getElementById('npc-checklist'),
      npcRewardBox: document.getElementById('npc-reward-box'),
      btnNpcAction: document.getElementById('btn-npc-action'),
      btnNpcClose: document.getElementById('btn-npc-close'),
      cutscene: document.getElementById('screen-cutscene'),
      cutsceneFill: document.getElementById('cutscene-progress-fill'),
      cutsceneSub: document.getElementById('cutscene-subtitle'),
      btnSkip: document.getElementById('btn-skip-cutscene'),
      hud: document.getElementById('screen-hud'),
      sector: document.getElementById('hud-sector'),
      sectorSub: document.getElementById('hud-sector-sub'),
      mode: document.getElementById('hud-mode'),
      hpFill: document.getElementById('hud-hp-fill'),
      hpText: document.getElementById('hud-hp-text'),
      regenPill: document.getElementById('hud-regen-pill'),
      questTracker: document.getElementById('hud-quest-tracker'),
      compassCardinal: document.getElementById('hud-compass-cardinal'),
      compassDeg: document.getElementById('hud-compass-deg'),
      prompt: document.getElementById('hud-prompt'),
      stuck: document.getElementById('hud-stuck'),
      toast: document.getElementById('hud-toast'),
      saveBadge: document.getElementById('hud-save-badge'),
      minimap: document.getElementById('minimap-canvas'),
      pause: document.getElementById('screen-pause'),
      btnPauseResume: document.getElementById('btn-pause-resume'),
      btnPauseSave: document.getElementById('btn-pause-save'),
      btnPauseControls: document.getElementById('btn-pause-controls'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
    };

    this.thumbs = {};
    this.matCounts = {};
    this.matIcons = {};
    for (const id of MATERIAL_ORDER) {
      this.matCounts[id] = document.getElementById(`mat-count-${id}`);
      this.matIcons[id] = document.getElementById(`mat-icon-${id}`);
    }

    this.el.btnNew.addEventListener('click', () => this.callbacks.onNewGame());
    this.el.btnContinue.addEventListener('click', () => this.callbacks.onContinue());
    this.el.btnControls.addEventListener('click', () => this.showControls(true));
    this.el.btnCloseControls.addEventListener('click', () => this.showControls(false));
    this.el.btnCloseStation.addEventListener('click', () => this.callbacks.onCloseStation?.());
    this.el.btnNpcClose.addEventListener('click', () => this.callbacks.onCloseNpc?.());
    this.el.btnNpcAction.addEventListener('click', () => {
      const mode = this.el.btnNpcAction.dataset.mode;
      const npcId = this.el.btnNpcAction.dataset.npcId;
      if (mode === 'accept') this.callbacks.onAcceptQuest?.(npcId);
      else if (mode === 'complete') this.callbacks.onCompleteQuest?.(npcId);
      else this.callbacks.onCloseNpc?.();
    });
    this.el.btnSkip.addEventListener('click', () => this.callbacks.onSkipCutscene());
    this.el.btnPauseResume.addEventListener('click', () => this.callbacks.onResume());
    this.el.btnPauseSave.addEventListener('click', () => this.callbacks.onSaveNow());
    this.el.btnPauseControls.addEventListener('click', () => this.showControls(true));
    this.el.btnPauseMenu.addEventListener('click', () => this.callbacks.onMainMenu());
    this.el.btnVictoryContinue.addEventListener('click', () => this.callbacks.onVictoryContinue?.());
    this.el.btnVictoryMenu.addEventListener('click', () => this.callbacks.onMainMenu());
    this.el.btnAudioToggle.addEventListener('click', () => this.callbacks.onToggleMute?.());

    // Delegação de clique dentro dos 3 painéis interativos
    this.el.stationBody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn || btn.disabled) return;
      const action = btn.dataset.action;
      const key = btn.dataset.key;
      if (action === 'upgrade-village') this.callbacks.onUpgradeVillage?.(key);
      else if (action === 'upgrade-boat') this.callbacks.onUpgradeBoat?.(key);
      else if (action === 'upgrade-weapon') this.callbacks.onUpgradeWeapon?.(key);
      else if (action === 'equip-weapon') this.callbacks.onEquipWeapon?.(key);
    });

    this._toastTimer = 0;
    this._saveTimer = 0;
    this._minimapBg = null;
  }

  setThumbnails(thumbs) {
    this.thumbs = thumbs || {};
    for (const id of MATERIAL_ORDER) {
      const wrap = this.matIcons[id];
      const src = this.thumbs[`mat_${id}`];
      const m = MATERIALS[id];
      if (wrap && src) {
        wrap.innerHTML = `<img class="mat-thumb hud-thumb" src="${src}" alt="${m.short}" style="--mat-color:${m.colorHex}" />`;
      }
    }
  }

  setMuted(muted) {
    if (!this.el.btnAudioToggle) return;
    this.el.btnAudioToggle.textContent = muted ? '🔇' : '🔊';
    this.el.btnAudioToggle.classList.toggle('is-muted', Boolean(muted));
    this.el.btnAudioToggle.title = muted ? 'Ativar som [M]' : 'Desativar som [M]';
  }

  setLoadingProgress(done, total, name) {
    const pct = Math.round((done / Math.max(1, total)) * 100);
    this.el.loadingFill.style.width = `${pct}%`;
    this.el.loadingText.textContent = `Carregando modelos 3D (${done}/${total}): ${name}.glb`;
  }

  setState(state, hasSave = false) {
    this.el.loading.classList.toggle('hidden', state !== 'LOADING');
    this.el.menu.classList.toggle('hidden', state !== 'MENU');
    this.el.cutscene.classList.toggle('hidden', state !== 'CUTSCENE');
    this.el.hud.classList.toggle('hidden', state !== 'PLAYING' && state !== 'PAUSED');
    this.el.pause.classList.toggle('hidden', state !== 'PAUSED');

    if (state !== 'PLAYING') {
      this.el.modalStation.classList.add('hidden');
      this.el.modalNpc.classList.add('hidden');
      if (state !== 'VICTORY') this.el.screenVictory.classList.add('hidden');
    }
    this.el.screenVictory.classList.toggle('hidden', state !== 'VICTORY');

    if (state === 'MENU') {
      this.el.btnContinue.disabled = !hasSave;
      this.el.menuHint.textContent = hasSave
        ? 'Progresso salvo encontrado no navegador.'
        : 'Nenhum save anterior — clique em Novo Jogo para começar.';
    }
  }

  showControls(visible) {
    this.el.modalControls.classList.toggle('hidden', !visible);
  }

  closeStationPanel() {
    this.el.modalStation.classList.add('hidden');
  }

  closeNpcDialog() {
    this.el.modalNpc.classList.add('hidden');
  }

  renderNpcDialog(npcId, saveState) {
    const npc = NPC_DEFS.find((n) => n.id === npcId);
    if (!npc) return;
    const status = getNpcQuestStatus(npcId, saveState);
    const objs = getQuestObjectives(npcId, saveState);

    this.el.npcRole.textContent = npc.role.toUpperCase();
    this.el.npcRole.style.color = npc.accentHex;
    this.el.npcName.textContent = npc.name;

    const moodLabel = status === 'completed' ? 'Feliz!' : status === 'ready' ? 'Animado!' : 'Triste';
    this.el.npcMood.textContent = moodLabel;
    this.el.npcMood.className = `npc-mood-pill mood-${status}`;

    this.el.npcQuestTitle.textContent = `Missão: ${npc.questTitle}`;
    this.el.npcDialogText.textContent = npc.dialog[status];

    this.el.npcChecklist.innerHTML = objs
      .map(
        (o) => `
          <div class="quest-check-row ${o.done ? 'done' : ''}">
            <span class="check-icon">${o.done ? '☑' : '☐'}</span>
            <span>${o.label}</span>
          </div>`,
      )
      .join('');

    this.el.npcRewardBox.innerHTML = `
      <span class="reward-kicker">RECOMPENSA:</span>
      <span>${npc.rewardSummary}</span>
    `;

    this.el.btnNpcAction.dataset.npcId = npcId;
    if (status === 'available') {
      this.el.btnNpcAction.dataset.mode = 'accept';
      this.el.btnNpcAction.textContent = 'Aceitar Missão';
      this.el.btnNpcAction.className = 'btn btn-primary';
      this.el.btnNpcAction.classList.remove('hidden');
    } else if (status === 'ready') {
      this.el.btnNpcAction.dataset.mode = 'complete';
      this.el.btnNpcAction.textContent = 'Entregar Missão e Receber Recompensa!';
      this.el.btnNpcAction.className = 'btn btn-success';
      this.el.btnNpcAction.classList.remove('hidden');
    } else {
      this.el.btnNpcAction.dataset.mode = 'close';
      this.el.btnNpcAction.classList.add('hidden');
    }

    this.el.modalNpc.classList.remove('hidden');
  }

  updateQuestTracker(saveState) {
    const active = getActiveTrackedQuests(saveState);
    const allDone = NPC_DEFS.every((n) => saveState.quests?.[n.id] === 'completed');

    if (allDone) {
      this.el.questTracker.innerHTML = `
        <div class="qt-header">MISSÕES DA ILHA ✓</div>
        <div class="qt-empty">Todas concluídas! Dica do Tomé: siga ao Norte até o Forte do Lodo.</div>
      `;
      return;
    }

    if (active.length === 0) {
      this.el.questTracker.innerHTML = `
        <div class="qt-header">MISSÕES</div>
        <div class="qt-empty">Fale com Bento, Clara ou Velho Tomé (<strong>!</strong>) na Ilha Central.</div>
      `;
      return;
    }

    this.el.questTracker.innerHTML = `
      <div class="qt-header">MISSÕES ATIVAS (${active.length})</div>
      ${active
        .map(
          ({ npc, status, objectives }) => `
            <div class="qt-item ${status === 'ready' ? 'qt-ready' : ''}">
              <div class="qt-title">${npc.name}: ${npc.questTitle}</div>
              ${
                status === 'ready'
                  ? `<div class="qt-ready-msg">? Volte e entregue para ${npc.name}!</div>`
                  : objectives
                      .map(
                        (o) =>
                          `<div class="qt-obj ${o.done ? 'done' : ''}">${o.done ? '☑' : '☐'} ${o.label}</div>`,
                      )
                      .join('')
              }
            </div>`,
        )
        .join('')}
    `;
  }

  /** Renderiza o painel interativo selecionado ('vila' | 'estaleiro' | 'forja'). */
  renderStationPanel(stationId, saveState) {
    const st = HUB_STATIONS.find((s) => s.id === stationId);
    if (!st) return;

    this.el.stationKicker.textContent = 'ILHA CENTRAL · 1 CLIQUE';
    this.el.stationKicker.style.color = st.colorHex;
    this.el.stationTitle.textContent = st.label;
    this.el.stationSubtitle.textContent = st.subtitle;

    // Estoque atual dos 5 materiais no topo do painel (com imagem 3D real!)
    const inv = saveState.inventory || {};
    this.el.stationStock.innerHTML = MATERIAL_ORDER.map((id) => {
      const m = MATERIALS[id];
      return `
        <div class="stock-chip" title="${m.name} (${m.rarity}) — ${m.purpose}">
          ${renderMatIcon(this.thumbs, id, m.colorHex, m.short)}
          <span>${m.short}</span>
          <strong>${inv[id] || 0}</strong>
        </div>`;
    }).join('');

    if (stationId === 'vila') {
      this.el.stationBody.innerHTML = `<div class="upgrade-grid">${this._renderVillageCards(saveState)}</div>`;
    } else if (stationId === 'estaleiro') {
      this.el.stationBody.innerHTML = `<div class="upgrade-grid">${this._renderBoatCards(saveState)}</div>`;
    } else if (stationId === 'forja') {
      this.el.stationBody.innerHTML = `<div class="upgrade-grid forge-grid">${this._renderForgeCards(saveState)}</div>`;
    }

    this.el.modalStation.classList.remove('hidden');
  }

  _renderVillageCards(saveState) {
    const inv = saveState.inventory;
    return VILLAGE_UPGRADES.map((item) => {
      const lvl = Number(saveState.buildings?.[item.key] || 0);
      const isMax = lvl >= item.maxLevel;
      const next = !isMax ? item.levels[lvl + 1] : null;
      const affordable = next ? canAfford(inv, next.cost) : false;
      const stateLabel = lvl === 0 ? 'Em Ruínas' : lvl === 1 ? 'Reconstruído' : 'Nível Máximo';

      const beforeImg = this.thumbs[`${item.key}_${lvl === 0 ? 'ruin' : 'rebuilt'}`];
      const afterImg = this.thumbs[`${item.key}_rebuilt`];
      const previewHtml = beforeImg && afterImg
        ? `
          <div class="visual-preview">
            <figure class="preview-slot">
              <img src="${beforeImg}" alt="${item.name} antes" />
              <figcaption>${lvl === 0 ? 'Ruína Atual' : 'Atual (Nv. ' + lvl + ')'}</figcaption>
            </figure>
            <div class="preview-arrow">➜</div>
            <figure class="preview-slot after">
              <img src="${afterImg}" alt="${item.name} reconstruído" />
              <figcaption>${isMax ? 'Reconstruído ✓' : 'Resultado 3D'}</figcaption>
            </figure>
          </div>`
        : '';

      return `
        <article class="upgrade-card ${lvl > 0 ? 'is-built' : ''}">
          <div class="card-top">
            <h3 class="card-name">${item.name}</h3>
            <span class="level-badge ${lvl > 0 ? 'built' : ''}">Nv. ${lvl}/${item.maxLevel} · ${stateLabel}</span>
          </div>
          ${previewHtml}
          ${
            isMax
              ? `<div class="before-after max-box">
                   <div class="ba-label after">STATUS ATUAL</div>
                   <div class="ba-text">${item.levels[item.maxLevel].after}</div>
                 </div>`
              : `<div class="before-after">
                   <div class="ba-row">
                     <span class="ba-label before">ANTES</span>
                     <span class="ba-text">${next.before}</span>
                   </div>
                   <div class="ba-arrow">↓</div>
                   <div class="ba-row">
                     <span class="ba-label after">DEPOIS</span>
                     <span class="ba-text highlight">${next.after}</span>
                   </div>
                 </div>
                 <div class="cost-row">${renderCostPills(inv, next.cost, this.thumbs)}</div>`
          }
          <button
            class="btn ${isMax ? 'btn-max' : affordable ? 'btn-primary' : 'btn-ghost'} card-btn"
            type="button"
            data-action="upgrade-village"
            data-key="${item.key}"
            ${isMax || !affordable ? 'disabled' : ''}
          >
            ${isMax ? 'Construção Completa ✓' : affordable ? `${next.tag} (1 clique)` : 'Materiais Insuficientes'}
          </button>
        </article>`;
    }).join('');
  }

  _renderBoatCards(saveState) {
    const inv = saveState.inventory;
    const hasDiscount = saveState.quests?.clara === 'completed';
    const discountBanner = hasDiscount
      ? `<div class="discount-banner">✓ Desconto da Clara ativo: <strong>-20%</strong> em todos os upgrades do barco!</div>`
      : '';

    const cards = BOAT_UPGRADES.map((item) => {
      const lvl = Number(saveState.boatUpgrades?.[item.key] || 0);
      const isMax = lvl >= item.maxLevel;
      const next = !isMax ? item.levels[lvl + 1] : null;
      const effectiveCost = next ? applyBoatDiscount(next.cost, hasDiscount) : null;
      const affordable = effectiveCost ? canAfford(inv, effectiveCost) : false;

      const baseImg = this.thumbs.boat_base;
      const upgImg = this.thumbs[`boat_${item.key}`];
      const previewHtml = baseImg && upgImg
        ? `
          <div class="visual-preview">
            <figure class="preview-slot">
              <img src="${lvl === 0 ? baseImg : upgImg}" alt="Barco antes" />
              <figcaption>${lvl === 0 ? 'Jangada Base' : 'Atual (Nv. ' + lvl + ')'}</figcaption>
            </figure>
            <div class="preview-arrow">➜</div>
            <figure class="preview-slot after">
              <img src="${upgImg}" alt="Barco com ${item.name}" />
              <figcaption>Com ${item.name} 3D</figcaption>
            </figure>
          </div>`
        : '';

      return `
        <article class="upgrade-card ${lvl > 0 ? 'is-built' : ''}">
          <div class="card-top">
            <h3 class="card-name">${item.name}</h3>
            <span class="level-badge ${lvl > 0 ? 'built' : ''}">Nv. ${lvl}/${item.maxLevel}</span>
          </div>
          ${previewHtml}
          ${
            isMax
              ? `<div class="before-after max-box">
                   <div class="ba-label after">EQUIPADO NO BARCO</div>
                   <div class="ba-text">${item.levels[item.maxLevel].after}</div>
                 </div>`
              : `<div class="before-after">
                   <div class="ba-row">
                     <span class="ba-label before">ANTES</span>
                     <span class="ba-text">${next.before}</span>
                   </div>
                   <div class="ba-arrow">↓</div>
                   <div class="ba-row">
                     <span class="ba-label after">DEPOIS</span>
                     <span class="ba-text highlight">${next.after}</span>
                   </div>
                 </div>
                 <div class="cost-row">${renderCostPills(inv, effectiveCost, this.thumbs)}</div>`
          }
          <button
            class="btn ${isMax ? 'btn-max' : affordable ? 'btn-primary' : 'btn-ghost'} card-btn"
            type="button"
            data-action="upgrade-boat"
            data-key="${item.key}"
            ${isMax || !affordable ? 'disabled' : ''}
          >
            ${isMax ? 'Peça no Máximo ✓' : affordable ? `${next.tag} (1 clique)` : 'Materiais Insuficientes'}
          </button>
        </article>`;
    }).join('');
    return discountBanner + cards;
  }

  _renderForgeCards(saveState) {
    const inv = saveState.inventory;
    const weapons = saveState.weapons || { meleeLevel: 1, rangedLevel: 1, active: 'melee' };
    const bentoDone = saveState.quests?.bento === 'completed';

    return ['melee', 'ranged'].map((trackId) => {
      const track = WEAPON_TRACKS[trackId];
      const curLvl = trackId === 'melee' ? weapons.meleeLevel || 1 : weapons.rangedLevel || 1;
      const curTier = track.tiers[curLvl - 1];
      const nextTier = track.tiers[curLvl] || null;
      const isMax = !nextTier;
      const isEquipped = weapons.active === trackId;
      const lockedByBento = !isMax && curLvl === 1 && !bentoDone;
      const affordable = nextTier && !lockedByBento ? canAfford(inv, nextTier.cost) : false;

      const statsHtml = isMax
        ? `
          <div class="stat-table">
            <div class="stat-row"><span>Dano</span><strong class="stat-after">${curTier.damage}</strong></div>
            <div class="stat-row"><span>Velocidade</span><strong class="stat-after">${curTier.speed}</strong></div>
            <div class="stat-row"><span>Alcance</span><strong class="stat-after">${curTier.range}</strong></div>
          </div>`
        : `
          <div class="stat-table">
            <div class="stat-row">
              <span>Dano</span>
              <span class="stat-cmp"><span class="stat-before">${curTier.damage}</span> → <strong class="stat-after">${nextTier.damage}</strong></span>
            </div>
            <div class="stat-row">
              <span>Velocidade</span>
              <span class="stat-cmp"><span class="stat-before">${curTier.speed}</span> → <strong class="stat-after">${nextTier.speed}</strong></span>
            </div>
            <div class="stat-row">
              <span>Alcance</span>
              <span class="stat-cmp"><span class="stat-before">${curTier.range}</span> → <strong class="stat-after">${nextTier.range}</strong></span>
            </div>
          </div>`;

      const weaponImg = this.thumbs[trackId === 'melee' ? 'weapon_melee' : 'weapon_ranged'];
      const weaponPreviewHtml = weaponImg
        ? `
          <div class="visual-preview single-preview">
            <figure class="preview-slot after weapon-slot">
              <img src="${weaponImg}" alt="${curTier.name}" />
              <figcaption>Modelo 3D equipado na mão</figcaption>
            </figure>
          </div>`
        : '';

      return `
        <article class="upgrade-card ${isEquipped ? 'is-built' : ''}">
          <div class="card-top">
            <div>
              <div class="weapon-cat">${track.category}</div>
              <h3 class="card-name">${curTier.name}</h3>
            </div>
            <span class="level-badge built">Nv. ${curLvl}/3</span>
          </div>
          ${weaponPreviewHtml}

          <div class="before-after">
            <div class="weapon-evo">
              ${isMax ? 'Evolução máxima alcançada ✓' : `<span>${curTier.name}</span> → <strong>${nextTier.name}</strong>`}
            </div>
            ${statsHtml}
          </div>

          ${isMax ? '' : `<div class="cost-row">${renderCostPills(inv, nextTier.cost, this.thumbs)}</div>`}
          ${lockedByBento ? '<div class="lock-hint">🔒 Conclua a missão do Bento (Ferreiro) para liberar armas Nv. 2.</div>' : ''}

          <div class="forge-actions">
            <button
              class="btn ${isMax ? 'btn-max' : affordable ? 'btn-primary' : 'btn-ghost'} card-btn"
              type="button"
              data-action="upgrade-weapon"
              data-key="${trackId}"
              ${isMax || lockedByBento || !affordable ? 'disabled' : ''}
            >
              ${
                isMax
                  ? 'Arma no Máximo ✓'
                  : lockedByBento
                    ? 'Bloqueado (Missão do Bento)'
                    : affordable
                      ? `Forjar ${nextTier.name}`
                      : 'Materiais Insuficientes'
              }
            </button>
            <button
              class="btn ${isEquipped ? 'btn-secondary' : 'btn-ghost'} btn-equip"
              type="button"
              data-action="equip-weapon"
              data-key="${trackId}"
              ${isEquipped ? 'disabled' : ''}
            >
              ${isEquipped ? 'Equipada ✓' : 'Equipar na Mão'}
            </button>
          </div>
        </article>`;
    }).join('');
  }

  updateCutscene(progress, subtitle) {
    this.el.cutsceneFill.style.width = `${Math.round(progress * 100)}%`;
    this.el.cutsceneSub.textContent = subtitle;
  }

  updateInventory(inventory) {
    if (!inventory) return;
    for (const id of MATERIAL_ORDER) {
      const el = this.matCounts[id];
      if (!el) continue;
      const val = String(inventory[id] ?? 0);
      if (el.textContent !== val) {
        el.textContent = val;
        const slot = el.closest('.mat-slot');
        if (slot) {
          slot.classList.remove('mat-pulse');
          void slot.offsetWidth;
          slot.classList.add('mat-pulse');
        }
      }
    }
  }

  spawnFloatingText(screenX, screenY, text, colorHex = '#ffe5b3') {
    const node = document.createElement('div');
    node.className = 'floating-badge';
    node.textContent = text;
    node.style.left = `${Math.max(80, Math.min(window.innerWidth - 80, screenX))}px`;
    node.style.top = `${Math.max(70, Math.min(window.innerHeight - 90, screenY))}px`;
    node.style.color = colorHex;
    node.style.borderColor = colorHex;
    this.el.floatingLayer.appendChild(node);
    setTimeout(() => node.remove(), 1450);
  }

  triggerDamageFlash() {
    this.el.damageFlash.classList.remove('active');
    void this.el.damageFlash.offsetWidth;
    this.el.damageFlash.classList.add('active');
  }

  showVictory(saveState) {
    const secs = Math.floor(saveState.playtimeSec || 0);
    const mins = Math.floor(secs / 60);
    const rem = String(secs % 60).padStart(2, '0');
    const builtCount = Object.values(saveState.buildings || {}).filter((v) => Number(v) >= 1).length;
    const defeated = saveState.stats?.enemiesDefeated || 0;

    this.el.victoryStats.innerHTML = `
      <div class="vstat"><span>Chefes Derrotados</span><strong>3 / 3</strong></div>
      <div class="vstat"><span>Prédios Reconstruídos</span><strong>${builtCount} / 4</strong></div>
      <div class="vstat"><span>Inimigos Derrotados</span><strong>${defeated}</strong></div>
      <div class="vstat"><span>Tempo Total</span><strong>${mins}:${rem}</strong></div>
    `;
    this.el.screenVictory.classList.remove('hidden');
  }

  updateCombatHUD({ bossInfo, activeWeapon, meleeName, rangedName, comboStep, rangedCooldownRatio }) {
    if (bossInfo) {
      this.el.bossHud.classList.remove('hidden');
      this.el.bossName.textContent = bossInfo.name;
      this.el.bossTitle.textContent = bossInfo.title;
      this.el.bossPhase.textContent = `FASE ${bossInfo.phase}`;
      this.el.bossPhase.classList.toggle('phase-2', bossInfo.phase >= 2);
      const pct = Math.max(0, Math.min(100, (bossInfo.hp / bossInfo.maxHp) * 100));
      this.el.bossHpFill.style.width = `${pct}%`;
      this.el.bossHpText.textContent = `${bossInfo.hp} / ${bossInfo.maxHp}`;
    } else {
      this.el.bossHud.classList.add('hidden');
    }

    this.el.slotMelee.classList.toggle('active', activeWeapon === 'melee');
    this.el.slotRanged.classList.toggle('active', activeWeapon === 'ranged');
    this.el.slotMeleeName.textContent = meleeName;
    this.el.slotRangedName.textContent = rangedName;
    this.el.slotCombo.textContent = comboStep > 0 ? `x${comboStep}` : 'x1';
    this.el.slotRangedReload.style.width = `${Math.round(rangedCooldownRatio * 100)}%`;
  }

  updateHUD({ sector, inBoat, headingRad, inventory, hp = 100, maxHp = 100, regenActive = false, promptText, promptColor, showStuck, dt }) {
    this.el.sector.textContent = sector.name;
    this.el.sectorSub.textContent = sector.subtitle;
    this.el.mode.textContent = inBoat ? 'Na jangada · Navegando' : 'A pé · Explorando';

    const clampedHp = Math.max(0, Math.min(maxHp, Math.round(hp * 10) / 10));
    this.el.hpFill.style.width = `${Math.round((clampedHp / maxHp) * 100)}%`;
    this.el.hpText.textContent = `${Math.ceil(clampedHp)}/${maxHp} HP`;
    this.el.regenPill.classList.toggle('hidden', !regenActive);

    if (inventory) this.updateInventory(inventory);

    const comp = headingToCompass(headingRad || 0);
    this.el.compassCardinal.textContent = comp.cardinal;
    this.el.compassDeg.textContent = `${String(comp.deg).padStart(3, '0')}°`;

    if (promptText) {
      this.el.prompt.textContent = promptText;
      this.el.prompt.style.borderColor = promptColor || 'var(--accent-amber)';
      this.el.prompt.style.color = promptColor || '#ffe5b3';
      this.el.prompt.classList.remove('hidden');
    } else {
      this.el.prompt.classList.add('hidden');
    }

    this.el.stuck.classList.toggle('hidden', !showStuck);

    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) this.el.toast.classList.add('hidden');
    }
    if (this._saveTimer > 0) {
      this._saveTimer -= dt;
      if (this._saveTimer <= 0) this.el.saveBadge.classList.add('hidden');
    }
  }

  showToast(msg, seconds = 2.6) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    this._toastTimer = seconds;
  }

  flashSaved() {
    this.el.saveBadge.classList.remove('hidden');
    this._saveTimer = 2.2;
  }

  bakeMinimap(navGrid) {
    const off = document.createElement('canvas');
    off.width = 150;
    off.height = 150;
    const ctx = off.getContext('2d');
    ctx.fillStyle = '#0c1510';
    ctx.fillRect(0, 0, 150, 150);

    const scale = 150 / navGrid.size;
    for (let gz = 0; gz < navGrid.size; gz += 2) {
      for (let gx = 0; gx < navGrid.size; gx += 2) {
        const c = navGrid.cells[gz * navGrid.size + gx];
        if (c === 0) continue;
        if (c === CELL_WATER) ctx.fillStyle = '#1d3c34';
        else if (c === CELL_LAND) ctx.fillStyle = '#4e633c';
        else if (c === CELL_DOCK) ctx.fillStyle = '#c89b52';
        ctx.fillRect(gx * scale, gz * scale, scale * 2.1, scale * 2.1);
      }
    }

    // Marca docas
    ctx.fillStyle = '#ffcf6e';
    for (const d of DOCKS) {
      const mx = (d.x + navGrid.half) * scale;
      const mz = (d.z + navGrid.half) * scale;
      ctx.beginPath();
      ctx.arc(mx, mz, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Marca os 3 painéis interativos da Ilha Central (Vila, Estaleiro, Forja)
    for (const st of HUB_STATIONS) {
      const sx = (st.x + navGrid.half) * scale;
      const sz = (st.z + navGrid.half) * scale;
      ctx.fillStyle = st.colorHex;
      ctx.fillRect(sx - 2.3, sz - 2.3, 4.6, 4.6);
    }

    this._minimapBg = off;
  }

  drawMinimap(navGrid, playerX, playerZ, boatX, boatZ, inBoat, headingRad = 0, resourceNodes = [], npcSystem = null, combatSystem = null) {
    if (!this._minimapBg) return;
    const ctx = this.el.minimap.getContext('2d');
    ctx.drawImage(this._minimapBg, 0, 0);

    const scale = 150 / navGrid.size;

    for (const n of resourceNodes) {
      if (n.collected) continue;
      const rx = (n.x + navGrid.half) * scale;
      const rz = (n.z + navGrid.half) * scale;
      ctx.fillStyle = n.def.colorHex;
      ctx.beginPath();
      ctx.arc(rx, rz, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // NPCs e objetivos ativos no minimapa
    if (npcSystem) {
      for (const n of npcSystem.npcs) {
        const nx = (n.def.x + navGrid.half) * scale;
        const nz = (n.def.z + navGrid.half) * scale;
        ctx.fillStyle = n.status === 'ready' ? '#4ade80' : n.status === 'available' ? '#fde047' : '#93c5fd';
        ctx.beginPath();
        ctx.arc(nx, nz, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (npcSystem.anvilObj?.visible) {
        const ax = (npcSystem.anvilObj.x + navGrid.half) * scale;
        const az = (npcSystem.anvilObj.z + navGrid.half) * scale;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(ax - 3, az - 3, 6, 6);
      }
      for (const g of npcSystem.claraGoblins || []) {
        if (!g.group.visible) continue;
        const gx = (g.x + navGrid.half) * scale;
        const gz = (g.z + navGrid.half) * scale;
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(gx, gz, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Inimigos patrulheiros e os 3 Chefões vivos no minimapa
    if (combatSystem) {
      for (const g of combatSystem.goblins) {
        if (g.state === 'DEAD') continue;
        const gx = (g.x + navGrid.half) * scale;
        const gz = (g.z + navGrid.half) * scale;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(gx, gz, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const b of combatSystem.bosses) {
        if (b.defeated) continue;
        const bx2 = (b.x + navGrid.half) * scale;
        const bz2 = (b.z + navGrid.half) * scale;
        ctx.fillStyle = '#ff3b30';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx2, bz2 - 4.5);
        ctx.lineTo(bx2 + 4.5, bz2);
        ctx.lineTo(bx2, bz2 + 4.5);
        ctx.lineTo(bx2 - 4.5, bz2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    const bx = (boatX + navGrid.half) * scale;
    const bz = (boatZ + navGrid.half) * scale;
    ctx.fillStyle = '#5ff3ff';
    ctx.beginPath();
    ctx.arc(bx, bz, 3.0, 0, Math.PI * 2);
    ctx.fill();

    const px = (playerX + navGrid.half) * scale;
    const pz = (playerZ + navGrid.half) * scale;
    const fx = Math.sin(headingRad);
    const fz = Math.cos(headingRad);
    const angle = Math.atan2(fz, fx);

    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(angle);
    ctx.fillStyle = inBoat ? '#ffe082' : '#ffffff';
    ctx.strokeStyle = '#0c1510';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6.0, 0);
    ctx.lineTo(-4.0, -3.8);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-4.0, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
