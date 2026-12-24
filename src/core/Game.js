import * as THREE from 'three';
import { AssetManager } from './AssetManager.js';
import { Input } from './Input.js';
import { createDefaultSave, SaveSystem } from './SaveSystem.js';
import { NavGrid } from '../world/NavGrid.js';
import { SwampWater } from '../world/Water.js';
import { SwampAtmosphere } from '../world/Atmosphere.js';
import { World } from '../world/World.js';
import { DOCKS, getSectorAt } from '../world/sectors/mapData.js';
import { Player } from '../entities/Player.js';
import { Boat } from '../entities/Boat.js';
import { NPCSystem } from '../entities/NPCSystem.js';
import { IntroCutscene } from '../systems/Cutscene.js';
import { ResourceSystem, MATERIALS } from '../systems/Resources.js';
import { SoundFX } from '../systems/SoundFX.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import {
  BOAT_UPGRADES,
  findNearestStation,
  spendResources,
  VILLAGE_UPGRADES,
  WEAPON_TRACKS,
} from '../systems/Upgrades.js';
import { applyBoatDiscount, getNpcQuestStatus, NPC_DEFS } from '../systems/Quests.js';
import { UI } from '../ui/UI.js';
import { ThumbnailRenderer } from '../ui/ThumbnailRenderer.js';

const ALL_MODELS = [
  'player',
  'weapon_melee',
  'weapon_ranged',
  'boat_base',
  'boat_armor',
  'boat_lamp',
  'boat_engine',
  'forge_ruin',
  'forge_rebuilt',
  'shipyard_ruin',
  'shipyard_rebuilt',
  'lighthouse_ruin',
  'lighthouse_rebuilt',
  'npc_house_ruin',
  'npc_house_rebuilt',
  'swamp_tree',
  'glow_mushroom',
  'flooded_building',
  'dock_pier',
  'scrap_pile',
  'goblin_grunt',
  'boss_scrap',
  'boss_alchemist',
  'boss_king',
];

export class Game {
  constructor(container) {
    this.container = container;
    this.state = 'LOADING'; // LOADING | MENU | CUTSCENE | PLAYING | PAUSED
    this.activePanel = null; // null | 'vila' | 'estaleiro' | 'forja'
    this.activeNpc = null; // null | 'bento' | 'clara' | 'tome'
    this.saveState = SaveSystem.load();
    this.inBoat = false;
    this.elapsed = 0;
    this.lastFrameTime = performance.now();
    this.autoSaveTimer = 0;
    this.unstuckCooldown = 0;
    this.lastDockId = this.saveState.lastDockId || 'doca_central';

    // Câmera em terceira pessoa (ângulo alto, orbitável)
    this.camYaw = 0.72;
    this.camPitch = 0.62;
    this.camDist = 14.5;
    this.camTarget = new THREE.Vector3(15, 1.5, 0);
    this._desiredCamPos = new THREE.Vector3();
    this.shakeIntensity = 0;
    this.hurtInvulnTimer = 0;
    this._raycaster = new THREE.Raycaster();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.55);

    this._initRenderer();
    this.input = new Input(this.renderer.domElement);
    this.assets = new AssetManager();
    this.navGrid = new NavGrid(200);
    this.cutscene = new IntroCutscene();
    this.sfx = new SoundFX();

    this.ui = new UI({
      onNewGame: () => this.startNewGame(),
      onContinue: () => this.continueGame(),
      onSkipCutscene: () => this.skipCutscene(),
      onResume: () => this.setPaused(false),
      onSaveNow: () => this.saveProgress(true),
      onMainMenu: () => this.returnToMenu(),
      onCloseStation: () => this.closeStationPanel(),
      onUpgradeVillage: (key) => this.handleVillageUpgrade(key),
      onUpgradeBoat: (key) => this.handleBoatUpgrade(key),
      onUpgradeWeapon: (track) => this.handleWeaponUpgrade(track),
      onEquipWeapon: (track) => this.handleWeaponEquip(track),
      onCloseNpc: () => this.closeNpcDialog(),
      onAcceptQuest: (npcId) => this.handleAcceptQuest(npcId),
      onCompleteQuest: (npcId) => this.handleCompleteQuest(npcId),
      onVictoryContinue: () => this.continueAfterVictory(),
      onToggleMute: () => this.toggleMute(),
    });
    this.ui.setMuted(this.sfx.isMuted());

    // Desbloqueia o áudio no primeiro gesto do usuário e adiciona som de clique global aos botões
    const unlockAudio = () => this.sfx.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    document.addEventListener('click', (e) => {
      this.sfx.unlock();
      if (e.target.closest('button')) this.sfx.playUiClick();
    });

    this.input.onKeyPress((code) => {
      this.sfx.unlock();
      if (code === 'KeyM') {
        this.toggleMute();
      } else if (this.state === 'CUTSCENE' && code === 'Space') {
        this.skipCutscene();
      } else if (this.state === 'PLAYING' && this.activeNpc && code === 'Escape') {
        this.closeNpcDialog();
      } else if (this.state === 'PLAYING' && this.activePanel && code === 'Escape') {
        this.closeStationPanel();
      } else if (this.state === 'PLAYING' && code === 'Escape') {
        this.setPaused(true);
      } else if (this.state === 'PAUSED' && code === 'Escape') {
        this.setPaused(false);
      }
    });

    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('beforeunload', () => {
      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        this.saveProgress(false);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'PLAYING') {
        this.setPaused(true);
      }
    });

    // Referência leve para diagnóstico e testes automatizados
    window.__GAME__ = this;
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 280);
    this.camera.position.set(28, 16, 28);
  }

  async init() {
    this.ui.setState('LOADING');
    await this.assets.preload(ALL_MODELS, (done, total, name) => {
      this.ui.setLoadingProgress(done, total, name);
    });

    // Gera miniaturas 3D reais dos próprios .glb e materiais para a HUD e os 3 painéis
    const thumbRenderer = new ThumbnailRenderer(this.renderer, this.assets);
    this.ui.setThumbnails(thumbRenderer.generateAll());

    this.atmosphere = new SwampAtmosphere(this.scene);
    this.water = new SwampWater(this.atmosphere.fogColor, this.atmosphere.fogDensity);
    this.scene.add(this.water.mesh);

    this.world = new World(this.scene, this.assets, this.navGrid, this.atmosphere);
    this.world.build(this.saveState);

    this.resources = new ResourceSystem(this.scene, this.assets);
    this.npcs = new NPCSystem(this.scene, this.assets, this.navGrid, this.atmosphere);
    this.npcs.syncWithSave(this.saveState);

    this.combat = new CombatSystem(
      this.scene,
      this.assets,
      this.navGrid,
      this.atmosphere,
      this.world,
      this.sfx,
      {
        onDamagePlayer: (dmg, src) => this.damagePlayer(dmg, src),
        onFloatingText: (worldPos, text, color) => this._spawnWorldText(worldPos, text, color),
        onScreenShake: (amp) => {
          this.shakeIntensity = Math.max(this.shakeIntensity, amp);
        },
        onEnemyDefeated: (g) => {
          this.saveState.stats.enemiesDefeated = Number(this.saveState.stats?.enemiesDefeated || 0) + 1;
          this.saveState.inventory[g.dropType] = (this.saveState.inventory[g.dropType] || 0) + 1;
          this.ui.updateInventory(this.saveState.inventory);
          const matDef = MATERIALS[g.dropType];
          const label = matDef ? `+1 ${matDef.name}` : `+1 ${g.dropType}`;
          const color = matDef ? matDef.colorHex : '#86efac';
          this._spawnWorldText(new THREE.Vector3(g.x, 1.9, g.z), label, color);
          this.saveProgress(false);
        },
        onBossDefeated: (b, count) => {
          this.saveState.flags[b.cfg.flagKey] = true;
          this.saveState.inventory.nucleo = (this.saveState.inventory.nucleo || 0) + 2;
          this.ui.updateInventory(this.saveState.inventory);
          this.world.setPurifiedLevel(count);
          this.ui.showToast(`${b.cfg.name} derrotado! +2 Núcleo Goblin · Névoa limpa!`, 4.0);
          this.saveProgress(false);
          if (count >= 3) {
            this.sfx.playVictoryFanfare();
            this.state = 'VICTORY';
            this.ui.setState('VICTORY');
            this.ui.showVictory(this.saveState);
          }
        },
        getClaraGoblins: () => this.npcs.claraGoblins,
        onHitClaraGoblin: (cg) => this._triggerQuestTarget({ kind: 'clara_goblin', x: cg.x, z: cg.z }),
      },
    );
    this.combat.syncWithSave(this.saveState);
    this.world.setPurifiedLevel(this.combat.getDefeatedBossCount());

    this.player = new Player(this.scene, this.assets, this.navGrid);
    this.player.equipWeapon(
      this.saveState.weapons.active,
      this.saveState.weapons.meleeLevel,
      this.saveState.weapons.rangedLevel,
    );
    this.boat = new Boat(this.scene, this.assets, this.navGrid, this.saveState);

    this._spawnAtDock(this.lastDockId);
    this.ui.bakeMinimap(this.navGrid);
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.updateQuestTracker(this.saveState);

    this.state = 'MENU';
    this.ui.setState('MENU', SaveSystem.hasSave());

    this.lastFrameTime = performance.now();
    this.renderer.setAnimationLoop(() => this._tick());
  }

  getLoadedModelStats() {
    let real = 0;
    let placeholders = 0;
    for (const name of ALL_MODELS) {
      const entry = this.assets.cache.get(name);
      if (entry && !entry.placeholder) real++;
      else placeholders++;
    }
    return { total: ALL_MODELS.length, real, placeholders };
  }

  _getDock(id) {
    return DOCKS.find((d) => d.id === id) || DOCKS[0];
  }

  toggleMute() {
    const muted = this.sfx.toggleMute();
    this.ui.setMuted(muted);
    this.ui.showToast(muted ? 'Som desativado [M]' : 'Som ativado [M]', 1.6);
  }

  _attachPlayerToBoat() {
    if (this.player.group.parent !== this.boat.group) {
      this.boat.group.add(this.player.group);
    }
    // Posiciona o explorador bem visível sentado/firme no convés atrás da proa, olhando para +Z
    this.player.group.position.set(0, 0.36, -0.35);
    this.player.group.rotation.set(0, 0, 0);
    this.player.setVisible(true);
  }

  _detachPlayerFromBoat() {
    if (this.player.group.parent !== this.scene) {
      this.scene.add(this.player.group);
    }
    this.player.group.rotation.set(0, this.boat.group.rotation.y, 0);
  }

  _spawnAtDock(dockId) {
    const dock = this._getDock(dockId);
    this.lastDockId = dock.id;
    this.saveState.lastDockId = dock.id;
    this.inBoat = false;
    this._detachPlayerFromBoat();
    this.player.setVisible(true);
    this.player.setPosition(dock.footSpawn.x, dock.footSpawn.z, dock.rotY + Math.PI);
    this.boat.setPosition(dock.boatSpawn.x, dock.boatSpawn.z, dock.boatSpawn.rotY);
    this.camTarget.set(dock.footSpawn.x, 1.8, dock.footSpawn.z);
  }

  startNewGame() {
    this.sfx.playStartGame();
    this.sfx.playCutsceneWhoosh();
    this.saveState = createDefaultSave();
    SaveSystem.save(this.saveState);
    this.activePanel = null;
    this.activeNpc = null;
    this.world.syncHubBuildings(this.saveState);
    this.npcs.syncWithSave(this.saveState);
    this.combat.syncWithSave(this.saveState);
    this.world.setPurifiedLevel(this.combat.getDefeatedBossCount());
    this.boat.applyUpgrades(this.saveState.boatUpgrades, this.saveState.buildings.shipyard);
    this.player.equipWeapon(
      this.saveState.weapons.active,
      this.saveState.weapons.meleeLevel,
      this.saveState.weapons.rangedLevel,
    );
    this._spawnAtDock('doca_central');
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.updateQuestTracker(this.saveState);
    this.state = 'CUTSCENE';
    this.ui.showControls(false);
    this.ui.closeStationPanel();
    this.ui.closeNpcDialog();
    this.ui.setState('CUTSCENE');
    this.cutscene.start(() => this._enterGameplay('Bem-vindo à Ilha Central! Fale com Bento, Clara e Velho Tomé [E].'));
  }

  continueGame() {
    if (!SaveSystem.hasSave()) return;
    this.sfx.playStartGame();
    this.saveState = SaveSystem.load();
    this.activePanel = null;
    this.activeNpc = null;
    this.world.syncHubBuildings(this.saveState);
    this.npcs.syncWithSave(this.saveState);
    this.combat.syncWithSave(this.saveState);
    this.world.setPurifiedLevel(this.combat.getDefeatedBossCount());
    this.boat.applyUpgrades(this.saveState.boatUpgrades, this.saveState.buildings.shipyard);
    this.player.equipWeapon(
      this.saveState.weapons.active,
      this.saveState.weapons.meleeLevel,
      this.saveState.weapons.rangedLevel,
    );
    this._spawnAtDock(this.saveState.lastDockId);
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.updateQuestTracker(this.saveState);
    this.ui.showControls(false);
    this.ui.closeStationPanel();
    this.ui.closeNpcDialog();
    this._enterGameplay('Jogo carregado na última doca segura.');
  }

  skipCutscene() {
    if (this.state !== 'CUTSCENE') return;
    this.sfx.playCutsceneWhoosh();
    this.cutscene.skip();
  }

  _enterGameplay(welcomeToast = '') {
    this.state = 'PLAYING';
    this.ui.setState('PLAYING');
    this.input.clearFrame();
    this._snapCameraToActiveTarget();
    if (welcomeToast) this.ui.showToast(welcomeToast, 3.2);
  }

  setPaused(paused) {
    if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
    this.state = paused ? 'PAUSED' : 'PLAYING';
    this.sfx.playPauseToggle(paused);
    this.ui.setState(this.state);
    if (!paused) this.ui.showControls(false);
  }

  returnToMenu() {
    this.saveProgress(false);
    this.ui.showControls(false);
    this.state = 'MENU';
    this.ui.setState('MENU', SaveSystem.hasSave());
  }

  saveProgress(showFeedback = false) {
    this.saveState.lastDockId = this.lastDockId;
    const ok = SaveSystem.save(this.saveState);
    if (ok && showFeedback) {
      this.sfx.playSave();
      this.ui.flashSaved();
      this.ui.showToast('Progresso salvo!', 1.8);
    } else if (ok) {
      this.ui.flashSaved();
    }
  }

  _findNearestDock(x, z) {
    let best = DOCKS[0];
    let bestD = Infinity;
    for (const d of DOCKS) {
      const dist = Math.hypot(x - d.x, z - d.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return { dock: best, dist: bestD };
  }

  _triggerEmergencyUnstuck(reason = 'Destravado! Retornando à Doca Central.') {
    if (this.unstuckCooldown > 0) return;
    this.sfx.playUnstuck();
    this._spawnAtDock('doca_central');
    this.combat.resetBosses();
    this.unstuckCooldown = 3.0;
    this._snapCameraToActiveTarget();
    this.ui.showToast(reason, 2.6);
  }

  continueAfterVictory() {
    this.state = 'PLAYING';
    this.ui.setState('PLAYING');
    this.input.clearFrame();
  }

  _spawnWorldText(worldPos, text, colorHex) {
    const proj = worldPos.clone().project(this.camera);
    const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
    this.ui.spawnFloatingText(sx, sy, text, colorHex);
  }

  _getAimDirFromNdc(ndcX, ndcY) {
    this._raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const hit = new THREE.Vector3();
    if (!this._raycaster.ray.intersectPlane(this._groundPlane, hit)) return null;
    const dx = hit.x - this.player.group.position.x;
    const dz = hit.z - this.player.group.position.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return null;
    return { x: dx / len, z: dz / len };
  }

  _performMeleeAttack(aimDir = null) {
    if (this.inBoat) return;
    if (this.saveState.weapons.active !== 'melee') {
      this.saveState.weapons.active = 'melee';
      this.player.equipWeapon('melee', this.saveState.weapons.meleeLevel, this.saveState.weapons.rangedLevel);
    }
    const tier = WEAPON_TRACKS.melee.tiers[(this.saveState.weapons.meleeLevel || 1) - 1];
    const res = this.combat.triggerMelee(
      this.player.group.position,
      this.player.group.rotation.y,
      aimDir,
      tier,
      Number(this.saveState.buildings?.forge || 0),
    );
    if (res) {
      this.player.group.rotation.y = res.yaw;
      this.player.triggerMeleeAnim(res.comboStep);
    }
  }

  _performRangedAttack(aimDir = null) {
    if (this.inBoat) return;
    if (this.saveState.weapons.active !== 'ranged') {
      this.saveState.weapons.active = 'ranged';
      this.player.equipWeapon('ranged', this.saveState.weapons.meleeLevel, this.saveState.weapons.rangedLevel);
    }
    const tier = WEAPON_TRACKS.ranged.tiers[(this.saveState.weapons.rangedLevel || 1) - 1];
    const res = this.combat.triggerRanged(
      this.player.group.position,
      this.player.group.rotation.y,
      aimDir,
      tier,
      Number(this.saveState.buildings?.forge || 0),
    );
    if (res) {
      this.player.group.rotation.y = res.yaw;
      this.player.triggerRangedAnim();
    }
  }

  damagePlayer(amount, _sourcePos = null) {
    if (this.state !== 'PLAYING' || this.inBoat) return;
    if (this.player.isInvulnerable() || this.hurtInvulnTimer > 0) return;

    this.hurtInvulnTimer = 0.45;
    this.saveState.hp = Math.max(0, (this.saveState.hp || 100) - amount);
    this.player.triggerHurtFlash();
    this.ui.triggerDamageFlash();
    this.sfx.playPlayerHurt();
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
    this._spawnWorldText(
      new THREE.Vector3(this.player.group.position.x, 2.2, this.player.group.position.z),
      `-${amount} HP`,
      '#ff5c5c',
    );

    if (this.saveState.hp <= 0) {
      // Morte sem perder materiais: ressuscita na Ilha Central!
      this.sfx.playPlayerDeath();
      this.saveState.hp = 100;
      this.combat.resetBosses();
      this._spawnAtDock('doca_central');
      this._snapCameraToActiveTarget();
      this.saveProgress(false);
      setTimeout(() => this.sfx.playRespawn(), 350);
      this.ui.showToast('Você caiu! Ressuscitando na Ilha Central (seus materiais estão seguros).', 3.8);
    }
  }

  openStationPanel(stationId) {
    this.activePanel = stationId;
    this.input.clearFrame();
    this.sfx.playPanelOpen();
    this.ui.renderStationPanel(stationId, this.saveState);
  }

  closeStationPanel() {
    this.activePanel = null;
    this.sfx.playPanelClose();
    this.ui.closeStationPanel();
    this.input.clearFrame();
  }

  openNpcDialog(npcId) {
    this.activeNpc = npcId;
    this.input.clearFrame();
    this.sfx.playPanelOpen();
    this.ui.renderNpcDialog(npcId, this.saveState);
  }

  closeNpcDialog() {
    this.activeNpc = null;
    this.sfx.playPanelClose();
    this.ui.closeNpcDialog();
    this.input.clearFrame();
  }

  handleAcceptQuest(npcId) {
    const npc = NPC_DEFS.find((n) => n.id === npcId);
    if (!npc) return;
    this.saveState.quests[npcId] = 'active';
    this.npcs.syncWithSave(this.saveState);
    this.ui.updateQuestTracker(this.saveState);
    this.sfx.playQuestAccept();
    this.ui.showToast(`Missão aceita: ${npc.questTitle}!`, 2.6);
    this.saveProgress(false);
    this.closeNpcDialog();
  }

  handleCompleteQuest(npcId) {
    const npc = NPC_DEFS.find((n) => n.id === npcId);
    if (!npc) return;
    if (getNpcQuestStatus(npcId, this.saveState) !== 'ready') return;

    this.saveState.quests[npcId] = 'completed';
    for (const [mat, qty] of Object.entries(npc.rewards || {})) {
      this.saveState.inventory[mat] = (this.saveState.inventory[mat] || 0) + qty;
    }
    if (npcId === 'tome') {
      this.world.setGiantLighthouseBeam(true);
      this.saveState.flags.farolAceso = true;
    }

    this.npcs.syncWithSave(this.saveState);
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.updateQuestTracker(this.saveState);
    this.world.spawnGoldenBurst(npc.x, 1.8, npc.z, 34);
    this.sfx.playQuestComplete();
    this.ui.showToast(`Missão concluída: ${npc.questTitle}!`, 3.2);
    this.saveProgress(false);
    this.ui.renderNpcDialog(npcId, this.saveState);
  }

  handleVillageUpgrade(key) {
    const def = VILLAGE_UPGRADES.find((v) => v.key === key);
    if (!def) return;
    const cur = Number(this.saveState.buildings[key] || 0);
    if (cur >= def.maxLevel) return;
    const next = def.levels[cur + 1];
    if (!spendResources(this.saveState.inventory, next.cost)) return;

    const newLvl = cur + 1;
    this.saveState.buildings[key] = newLvl;
    if (key === 'lighthouse') this.saveState.flags.farolAceso = true;

    this.world.rebuildHubBuilding(key, newLvl, true);
    if (key === 'shipyard') {
      this.boat.applyUpgrades(this.saveState.boatUpgrades, newLvl);
    }
    this.npcs.syncWithSave(this.saveState);
    this.ui.updateQuestTracker(this.saveState);
    this.sfx.playBuildSuccess();
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.renderStationPanel('vila', this.saveState);
    this.ui.showToast(`${def.name} → Nível ${newLvl}!`, 2.6);
    this.saveProgress(false);
  }

  handleBoatUpgrade(key) {
    const def = BOAT_UPGRADES.find((b) => b.key === key);
    if (!def) return;
    const cur = Number(this.saveState.boatUpgrades[key] || 0);
    if (cur >= def.maxLevel) return;
    const next = def.levels[cur + 1];
    const hasDiscount = this.saveState.quests?.clara === 'completed';
    const effectiveCost = applyBoatDiscount(next.cost, hasDiscount);
    if (!spendResources(this.saveState.inventory, effectiveCost)) return;

    const newLvl = cur + 1;
    this.saveState.boatUpgrades[key] = newLvl;
    this.boat.applyUpgrades(this.saveState.boatUpgrades, this.saveState.buildings.shipyard);
    this.world.spawnGoldenBurst(this.boat.group.position.x, 1.4, this.boat.group.position.z, 28);
    this.sfx.playUpgradeBoat();
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.renderStationPanel('estaleiro', this.saveState);
    this.ui.showToast(`Barco: ${def.name} Nv. ${newLvl} acoplado!`, 2.6);
    this.saveProgress(false);
  }

  handleWeaponUpgrade(trackId) {
    const track = WEAPON_TRACKS[trackId];
    if (!track) return;
    const field = trackId === 'melee' ? 'meleeLevel' : 'rangedLevel';
    const cur = Number(this.saveState.weapons[field] || 1);
    if (cur === 1 && this.saveState.quests?.bento !== 'completed') return;
    const nextTier = track.tiers[cur];
    if (!nextTier) return;
    if (!spendResources(this.saveState.inventory, nextTier.cost)) return;

    this.saveState.weapons[field] = cur + 1;
    this.saveState.weapons.active = trackId;
    this.player.equipWeapon(
      this.saveState.weapons.active,
      this.saveState.weapons.meleeLevel,
      this.saveState.weapons.rangedLevel,
    );
    this.world.spawnGoldenBurst(this.player.group.position.x, 1.6, this.player.group.position.z, 24);
    this.sfx.playForgeHit();
    this.ui.updateInventory(this.saveState.inventory);
    this.ui.renderStationPanel('forja', this.saveState);
    this.ui.showToast(`Forjado: ${nextTier.name}!`, 2.6);
    this.saveProgress(false);
  }

  handleWeaponEquip(trackId) {
    if (trackId !== 'melee' && trackId !== 'ranged') return;
    this.saveState.weapons.active = trackId;
    this.player.equipWeapon(
      this.saveState.weapons.active,
      this.saveState.weapons.meleeLevel,
      this.saveState.weapons.rangedLevel,
    );
    this.sfx.playPanelOpen();
    this.ui.renderStationPanel('forja', this.saveState);
    this.saveProgress(false);
  }

  _triggerQuestTarget(target) {
    if (target.kind === 'anvil') {
      this.saveState.questProgress.anvilFound = true;
      this.npcs.syncWithSave(this.saveState);
      this.ui.updateQuestTracker(this.saveState);
      this.world.spawnGoldenBurst(target.x, 1.4, target.z, 26);
      this.sfx.playQuestProgress();
      this.ui.showToast('Bigorna do Bento recuperada! Volte à Ilha Central.', 3.0);
      this.saveProgress(false);
    } else if (target.kind === 'clara_goblin') {
      this.saveState.questProgress.claraGoblinsCleared =
        Number(this.saveState.questProgress.claraGoblinsCleared || 0) + 1;
      this.npcs.syncWithSave(this.saveState);
      this.ui.updateQuestTracker(this.saveState);
      this.world.spawnGoldenBurst(target.x, 1.3, target.z, 22);
      this.sfx.playQuestProgress();
      const cnt = Math.min(2, this.saveState.questProgress.claraGoblinsCleared);
      this.ui.showToast(`Goblin espantado! (${cnt}/2 perto da Casa da Clara)`, 2.6);
      this.saveProgress(false);
    }
  }

  _handleInteract() {
    const activePos = this.inBoat ? this.boat.group.position : this.player.group.position;

    // 1. Objetivos de missão no mundo (Bigorna nas Docas / Goblins perto da Clara)
    if (!this.inBoat) {
      const qTarget = this.npcs.findNearestQuestTarget(activePos.x, activePos.z);
      if (qTarget) {
        this._triggerQuestTarget(qTarget);
        return;
      }

      // 2. NPCs interativos (Bento, Clara, Velho Tomé)
      const nearNpc = this.npcs.findNearestNPC(activePos.x, activePos.z);
      if (nearNpc) {
        this.openNpcDialog(nearNpc.def.id);
        return;
      }
    }

    // 3. Coleta de materiais
    const extraWaterRange = this.inBoat ? (this.boat.cargoBonus || 0) * 1.7 : 0;
    const resNode = this.resources.findNearest(activePos.x, activePos.z, this.inBoat, extraWaterRange);
    if (resNode) {
      const npcBonus = Number(this.saveState.buildings?.npc_house || 0);
      const boatCargoBonus = this.inBoat ? (this.boat.cargoBonus || 0) : 0;
      const forgeScrapBonus = resNode.type === 'sucata' && Number(this.saveState.buildings?.forge || 0) >= 2 ? 1 : 0;
      const collected = this.resources.collect(
        resNode,
        this.saveState.inventory,
        npcBonus + boatCargoBonus + forgeScrapBonus,
      );
      if (collected) {
        this.sfx.playCollect(collected.def.rarity);
        this.ui.updateInventory(this.saveState.inventory);
        const proj = collected.worldPos.clone().project(this.camera);
        const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
        this.ui.spawnFloatingText(
          sx,
          sy,
          `+${collected.amount} ${collected.def.name} (${collected.def.rarity})`,
          collected.def.colorHex,
        );
        this.saveProgress(false);
        return;
      }
    }

    // 4. Estações interativas na Ilha Central (a pé)
    if (!this.inBoat) {
      const station = findNearestStation(activePos.x, activePos.z);
      if (station) {
        this.openStationPanel(station.id);
        return;
      }
    }

    // 5. Embarque / Desembarque nas docas
    this._handleDockInteraction();
  }

  _handleDockInteraction() {
    if (!this.inBoat) {
      // Embarcar se estiver perto da jangada ou de uma doca com a jangada próxima
      const distBoat = Math.hypot(
        this.player.group.position.x - this.boat.group.position.x,
        this.player.group.position.z - this.boat.group.position.z,
      );
      const { dock, dist: distDock } = this._findNearestDock(
        this.player.group.position.x,
        this.player.group.position.z,
      );
      if (distBoat <= 6.5 || distDock <= 5.5) {
        // Garante que a jangada esteja ancorada na doca se o jogador embarcar pela doca
        if (distBoat > 6.5) {
          this.boat.setPosition(dock.boatSpawn.x, dock.boatSpawn.z, dock.boatSpawn.rotY);
        }
        this.inBoat = true;
        this._attachPlayerToBoat();
        this.sfx.playBoardBoat();
        this.lastDockId = dock.id;
        this.ui.showToast('Embarcou na jangada! Use W A S D para navegar.', 2.2);
      }
    } else {
      // Desembarcar apenas perto de uma doca (regra 11 do GAME_PLAN)
      const { dock, dist } = this._findNearestDock(
        this.boat.group.position.x,
        this.boat.group.position.z,
      );
      if (dist <= 7.5) {
        this.inBoat = false;
        this._detachPlayerFromBoat();
        this.boat.setPosition(dock.boatSpawn.x, dock.boatSpawn.z, dock.boatSpawn.rotY);
        this.player.setPosition(dock.footSpawn.x, dock.footSpawn.z, dock.rotY + Math.PI);
        this.player.setVisible(true);
        this.sfx.playDisembarkBoat();
        this.lastDockId = dock.id;
        this.saveProgress(false);
        this.ui.showToast(`Desembarcou em ${dock.label}.`, 2.2);
      }
    }
  }

  _snapCameraToActiveTarget() {
    const targetObj = this.inBoat ? this.boat.group : this.player.group;
    this.camTarget.set(targetObj.position.x, targetObj.position.y + 1.4, targetObj.position.z);
    const hDist = Math.cos(this.camPitch) * this.camDist;
    const vDist = Math.sin(this.camPitch) * this.camDist;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * hDist,
      this.camTarget.y + vDist,
      this.camTarget.z + Math.cos(this.camYaw) * hDist,
    );
    this.camera.lookAt(this.camTarget);
  }

  _updateMenuCamera(time) {
    // Câmera cinematográfica ao vivo sobre o pântano e a Ilha Central
    const angle = time * 0.11;
    const radius = 30 + Math.sin(time * 0.17) * 4;
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const cy = 11.5 + Math.sin(time * 0.25) * 1.8;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(2, 2.2, -1);
    return this.camera.position;
  }

  _updateFollowCamera(dt) {
    const { dx, dy, dz } = this.input.consumeOrbit();
    if (dx !== 0 || dy !== 0) {
      this.camYaw -= dx * 0.0065;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005, 0.32, 1.12);
    }
    if (dz !== 0) {
      this.camDist = THREE.MathUtils.clamp(this.camDist + dz * 1.2, 8.5, 24.0);
    }

    const active = this.inBoat ? this.boat.group : this.player.group;
    const desiredTargetX = active.position.x;
    const desiredTargetY = active.position.y + (this.inBoat ? 1.2 : 1.5);
    const desiredTargetZ = active.position.z;

    const lerpK = Math.min(1, dt * 8.0);
    this.camTarget.x += (desiredTargetX - this.camTarget.x) * lerpK;
    this.camTarget.y += (desiredTargetY - this.camTarget.y) * lerpK;
    this.camTarget.z += (desiredTargetZ - this.camTarget.z) * lerpK;

    const hDist = Math.cos(this.camPitch) * this.camDist;
    const vDist = Math.sin(this.camPitch) * this.camDist;
    this._desiredCamPos.set(
      this.camTarget.x + Math.sin(this.camYaw) * hDist,
      this.camTarget.y + vDist,
      this.camTarget.z + Math.cos(this.camYaw) * hDist,
    );

    this.camera.position.lerp(this._desiredCamPos, Math.min(1, dt * 10.0));
    if (this.shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 1.1;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
    } else {
      this.shakeIntensity = 0;
    }
    this.camera.lookAt(this.camTarget);
    return this.camTarget;
  }

  _tick() {
    const now = performance.now();
    // dt limitado a 0.05s (regra 5 anti-travamento)
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    if (this.state !== 'PAUSED') {
      this.elapsed += dt;
    }

    let focusPos = this.camTarget;

    if (this.state === 'MENU') {
      this.water.update(this.elapsed);
      this.world.update(this.elapsed, dt);
      this.resources.update(dt, this.elapsed);
      this.npcs.update(this.elapsed);
      this.combat.updateIdle(this.elapsed);
      this.boat.updateIdle(dt, this.elapsed);
      focusPos = this._updateMenuCamera(this.elapsed);
      this.atmosphere.update(this.elapsed, focusPos);
    } else if (this.state === 'CUTSCENE') {
      this.water.update(this.elapsed);
      this.world.update(this.elapsed, dt);
      this.resources.update(dt, this.elapsed);
      this.npcs.update(this.elapsed);
      this.combat.updateIdle(this.elapsed);
      this.boat.updateIdle(dt, this.elapsed);
      const cs = this.cutscene.update(dt, this.camera);
      this.ui.updateCutscene(cs.progress, cs.subtitle);
      focusPos = cs.focusPos || this.camera.position;
      this.atmosphere.update(this.elapsed, focusPos);
    } else if (this.state === 'PLAYING') {
      this.saveState.playtimeSec += dt;
      if (this.unstuckCooldown > 0) this.unstuckCooldown = Math.max(0, this.unstuckCooldown - dt);
      if (this.hurtInvulnTimer > 0) this.hurtInvulnTimer = Math.max(0, this.hurtInvulnTimer - dt);

      const modalOpen = Boolean(this.activePanel || this.activeNpc);
      if (!modalOpen) {
        // Tecla de emergência R
        if (this.input.consumePress('KeyR')) {
          this._triggerEmergencyUnstuck();
        }
        // Tecla E (objetivo, NPC, material, painel ou doca)
        if (this.input.consumePress('KeyE')) {
          this._handleInteract();
        }

        // Combate: Tecla 1 / Clique Esq = Corpo a Corpo | Tecla 2 / Clique Dir = Longo Alcance
        if (!this.inBoat) {
          if (this.input.consumePress('Digit1')) this._performMeleeAttack();
          if (this.input.consumePress('Digit2')) this._performRangedAttack();
          for (const click of this.input.consumeClicks()) {
            const aimDir = this._getAimDirFromNdc(click.ndcX, click.ndcY);
            if (click.button === 0) this._performMeleeAttack(aimDir);
            else if (click.button === 2) this._performRangedAttack(aimDir);
          }
        } else {
          this.input.consumeClicks();
        }

        // Espaço perto dos goblins da Clara também os espanta
        if (!this.inBoat && this.input.isDown('Space')) {
          const qt = this.npcs.findNearestQuestTarget(this.player.group.position.x, this.player.group.position.z);
          if (qt && qt.kind === 'clara_goblin') {
            this._triggerQuestTarget(qt);
          }
        }

        if (this.inBoat) {
          this.boat.updateDriving(dt, this.elapsed, this.input);
          if (this.boat.justBoosted) this.sfx.playBoatBoost();
          this.player.updateRiding(this.elapsed, this.boat.speed);
        } else {
          this.player.update(dt, this.elapsed, this.input, this.camYaw);
          if (this.player.justJumped) this.sfx.playJumpDodge();
          this.boat.updateIdle(dt, this.elapsed);
        }
      } else {
        this.input.consumeClicks();
        if (this.inBoat) this.player.updateRiding(this.elapsed, 0);
        this.boat.updateIdle(dt, this.elapsed);
      }

      // Guarda automática (regra 10: NaN, fora dos limites ou queda)
      const p = this.inBoat ? this.boat.group.position : this.player.group.position;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.abs(p.x) > 99 || Math.abs(p.z) > 99 || p.y < -5) {
        this._triggerEmergencyUnstuck('Posição corrigida automaticamente.');
      }

      this.water.update(this.elapsed);
      this.world.update(this.elapsed, dt);
      this.resources.update(dt, this.elapsed);
      this.npcs.update(this.elapsed);
      const activePosForCombat = this.inBoat ? this.boat.group.position : this.player.group.position;
      this.combat.update(dt, this.elapsed, activePosForCombat, this.inBoat, this.camera);
      focusPos = this._updateFollowCamera(dt);
      this.atmosphere.update(this.elapsed, focusPos);

      // Prompt contextual (objetivo > NPC > material > painel > doca)
      const activePos = this.inBoat ? this.boat.group.position : this.player.group.position;
      const activeHeading = this.inBoat ? this.boat.group.rotation.y : this.player.group.rotation.y;
      const sector = getSectorAt(activePos.x, activePos.z);

      // Recompensa do Velho Tomé: regeneração de vida na Ilha Central
      const regenActive = this.saveState.quests?.tome === 'completed' && sector.id === 'ilha_central';
      if (regenActive && this.saveState.hp < 100) {
        this.saveState.hp = Math.min(100, this.saveState.hp + dt * 10);
      }

      // Atualiza áudio ambiente e dinâmico (passos, água, motor/remo, cura, fauna)
      this.sfx.updateAmbient(dt, this.elapsed, {
        state: this.state,
        inBoat: this.inBoat,
        boatSpeed: this.boat.speed,
        hasEngine: Number(this.saveState.boatUpgrades?.engine || 0) >= 1,
        boostActive: this.boat.boostTimer > 0,
        movingOnFoot: !this.inBoat && this.player.isMoving,
        sprinting: !this.inBoat && this.player.isSprinting,
        regenActive,
        isDamaged: this.saveState.hp < 100,
        purifiedLevel: this.combat.getDefeatedBossCount(),
      });

      let promptText = '';
      let promptColor = '';
      if (!modalOpen) {
        const qTarget = !this.inBoat ? this.npcs.findNearestQuestTarget(activePos.x, activePos.z) : null;
        const nearNpc = !this.inBoat ? this.npcs.findNearestNPC(activePos.x, activePos.z) : null;
        const extraWaterRange = this.inBoat ? (this.boat.cargoBonus || 0) * 1.7 : 0;
        const nearRes = this.resources.findNearest(activePos.x, activePos.z, this.inBoat, extraWaterRange);
        const nearStation = !this.inBoat ? findNearestStation(activePos.x, activePos.z) : null;

        if (qTarget) {
          promptText =
            qTarget.kind === 'anvil'
              ? '[E] Recuperar Bigorna do Bento'
              : '[E / Espaço] Expulsar Goblin perto da Casa';
          promptColor = qTarget.kind === 'anvil' ? '#fbbf24' : '#f87171';
        } else if (nearNpc) {
          const badge =
            nearNpc.status === 'ready' ? ' (?)' : nearNpc.status === 'available' ? ' (!)' : '';
          promptText = `[E] Falar com ${nearNpc.def.name} (${nearNpc.def.role})${badge}`;
          promptColor = nearNpc.status === 'ready' ? '#4ade80' : nearNpc.def.accentHex;
        } else if (nearRes) {
          promptText = `[E] Coletar ${nearRes.def.name} (${nearRes.def.rarity})`;
          promptColor = nearRes.def.colorHex;
        } else if (nearStation) {
          promptText = `[E] Abrir ${nearStation.label}`;
          promptColor = nearStation.colorHex;
        } else if (!this.inBoat) {
          const distBoat = Math.hypot(
            this.player.group.position.x - this.boat.group.position.x,
            this.player.group.position.z - this.boat.group.position.z,
          );
          const { dist: distDock } = this._findNearestDock(
            this.player.group.position.x,
            this.player.group.position.z,
          );
          if (distBoat <= 6.5 || distDock <= 5.5) {
            promptText = '[E] Embarcar na jangada';
          }
        } else {
          const { dock, dist } = this._findNearestDock(
            this.boat.group.position.x,
            this.boat.group.position.z,
          );
          if (dist <= 7.5) {
            promptText = `[E] Desembarcar em ${dock.label}`;
          }
        }
      }

      this.ui.updateHUD({
        sector,
        inBoat: this.inBoat,
        headingRad: activeHeading,
        inventory: this.saveState.inventory,
        hp: this.saveState.hp,
        maxHp: 100,
        regenActive,
        promptText,
        promptColor,
        showStuck: this.inBoat ? this.boat.isStuckHint : this.player.isStuckHint,
        dt,
      });
      this.ui.updateCombatHUD({
        bossInfo: this.combat.getActiveBossHudInfo(activePos.x, activePos.z),
        activeWeapon: this.saveState.weapons.active,
        meleeName: WEAPON_TRACKS.melee.tiers[(this.saveState.weapons.meleeLevel || 1) - 1].name,
        rangedName: WEAPON_TRACKS.ranged.tiers[(this.saveState.weapons.rangedLevel || 1) - 1].name,
        comboStep: this.combat.comboStep,
        rangedCooldownRatio: this.combat.getRangedCooldownRatio(),
      });
      this.ui.drawMinimap(
        this.navGrid,
        activePos.x,
        activePos.z,
        this.boat.group.position.x,
        this.boat.group.position.z,
        this.inBoat,
        activeHeading,
        this.resources.nodes,
        this.npcs,
        this.combat,
      );

      // Auto-save a cada 30s
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 30.0) {
        this.autoSaveTimer = 0;
        this.saveProgress(false);
      }
    }

    if (this.state !== 'PLAYING') {
      this.sfx.updateAmbient(dt, this.elapsed, {
        state: this.state,
        inBoat: false,
        purifiedLevel: this.combat ? this.combat.getDefeatedBossCount() : 0,
      });
    }

    this.input.clearFrame();
    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
