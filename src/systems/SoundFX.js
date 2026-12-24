/**
 * Sistema completo de áudio procedural via WebAudio API (sem arquivos externos):
 * - Ambiência contínua do pântano (vento suave, água nos canais, grilos e sapos distantes)
 * - Áudio dinâmico de movimento (passos a pé, remo/motor do barco conforme velocidade e turbo)
 * - Efeitos sonoros para TODAS as interações (UI, coleta por raridade, embarque/desembarque,
 *   esquiva/pulo, R, missões, construção, forja, estaleiro, combate, chefes, dano, cura, vitória)
 * - Botão/atalho de mudo salvo em localStorage (`canais-do-brejo:muted`)
 */
const MUTE_KEY = 'canais-do-brejo:muted';

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientStarted = false;
    this.muted = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }

    // Nós contínuos
    this._windGain = null;
    this._windFilter = null;
    this._waterGain = null;
    this._waterFilter = null;
    this._motorOsc = null;
    this._motorGain = null;
    this._noiseBuffer = null;

    // Timers de sons periódicos do ambiente e movimento
    this._stepTimer = 0;
    this._oarTimer = 0;
    this._frogTimer = 2.5;
    this._cricketTimer = 0.8;
    this._healTimer = 0;
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(m) {
    this.muted = Boolean(m);
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignora
    }
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.85, now, 0.05);
    }
  }

  /** Destrava o AudioContext no primeiro gesto do usuário e inicia o som ambiente. */
  unlock() {
    const ctx = this._ensure();
    if (ctx && !this.ambientStarted && ctx.state === 'running') {
      this._startAmbient();
    }
  }

  _ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0.0001 : 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambientStarted && this.ctx.state === 'running') {
        this._startAmbient();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  _getNoiseBuffer() {
    if (this._noiseBuffer || !this.ctx) return this._noiseBuffer;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Ruído rosa/marrom suave para vento e água agradáveis
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.6;
    }
    this._noiseBuffer = buf;
    return buf;
  }

  _startAmbient() {
    if (this.ambientStarted || !this.ctx || !this.masterGain) return;
    this.ambientStarted = true;
    try {
      const buf = this._getNoiseBuffer();

      // 1. Brisa contínua do pântano
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      this._windFilter = this.ctx.createBiquadFilter();
      this._windFilter.type = 'lowpass';
      this._windFilter.frequency.value = 340;
      this._windGain = this.ctx.createGain();
      this._windGain.gain.value = 0.055;
      windSrc.connect(this._windFilter);
      this._windFilter.connect(this._windGain);
      this._windGain.connect(this.masterGain);
      windSrc.start();

      // 2. Água dos canais marulhando
      const waterSrc = this.ctx.createBufferSource();
      waterSrc.buffer = buf;
      waterSrc.loop = true;
      this._waterFilter = this.ctx.createBiquadFilter();
      this._waterFilter.type = 'bandpass';
      this._waterFilter.frequency.value = 620;
      this._waterFilter.Q.value = 0.9;
      this._waterGain = this.ctx.createGain();
      this._waterGain.gain.value = 0.035;
      waterSrc.connect(this._waterFilter);
      this._waterFilter.connect(this._waterGain);
      this._waterGain.connect(this.masterGain);
      waterSrc.start();

      // 3. Motor contínuo da jangada/barco (silencioso fora do barco)
      this._motorOsc = this.ctx.createOscillator();
      this._motorOsc.type = 'sawtooth';
      this._motorOsc.frequency.value = 46;
      const motorFilter = this.ctx.createBiquadFilter();
      motorFilter.type = 'lowpass';
      motorFilter.frequency.value = 180;
      this._motorGain = this.ctx.createGain();
      this._motorGain.gain.value = 0.0001;
      this._motorOsc.connect(motorFilter);
      motorFilter.connect(this._motorGain);
      this._motorGain.connect(this.masterGain);
      this._motorOsc.start();
    } catch {
      this.ambientStarted = false;
    }
  }

  /** Atualiza o som ambiente e dinâmico a cada frame. */
  updateAmbient(
    dt,
    time,
    {
      state = 'MENU',
      inBoat = false,
      boatSpeed = 0,
      hasEngine = false,
      boostActive = false,
      movingOnFoot = false,
      sprinting = false,
      regenActive = false,
      isDamaged = false,
      purifiedLevel = 0,
    } = {},
  ) {
    if (!this.ctx) return;
    if (this.ctx.state === 'running' && !this.ambientStarted) {
      this._startAmbient();
    }
    if (this.ctx.state !== 'running' || !this.ambientStarted) return;

    const now = this.ctx.currentTime;
    const paused = state === 'PAUSED';
    const pauseMul = paused ? 0.25 : 1.0;

    // Brisa oscilando suavemente (mais aberta e clara conforme o pântano é libertado)
    if (this._windGain && this._windFilter) {
      const targetWindFreq = 280 + purifiedLevel * 95 + Math.sin(time * 0.23) * 85;
      const targetWindGain = (state === 'CUTSCENE' ? 0.075 : 0.052) * pauseMul;
      this._windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.25);
      this._windGain.gain.setTargetAtTime(targetWindGain, now, 0.25);
    }

    // Água dos canais mais presente ao navegar
    if (this._waterGain && this._waterFilter) {
      const speedNorm = Math.min(1, Math.abs(boatSpeed) / 10);
      const targetWaterFreq = inBoat ? 520 + speedNorm * 680 : 480 + Math.sin(time * 0.6) * 140;
      const targetWaterGain = (inBoat ? 0.055 + speedNorm * 0.095 : 0.03) * pauseMul;
      this._waterFilter.frequency.setTargetAtTime(targetWaterFreq, now, 0.15);
      this._waterGain.gain.setTargetAtTime(targetWaterGain, now, 0.15);
    }

    // Motor do barco (se equipado) ou remada rítmica na água
    if (this._motorGain && this._motorOsc) {
      if (state === 'PLAYING' && inBoat && hasEngine) {
        const speedNorm = Math.min(1, Math.abs(boatSpeed) / 13);
        const freq = 42 + speedNorm * 68 + (boostActive ? 28 : 0);
        const gain = 0.025 + speedNorm * 0.055 + (boostActive ? 0.02 : 0);
        this._motorOsc.frequency.setTargetAtTime(freq, now, 0.08);
        this._motorGain.gain.setTargetAtTime(gain, now, 0.1);
      } else {
        this._motorGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
    }

    if (paused) return;

    // Remada rítmica na água quando navegando sem motor
    if (state === 'PLAYING' && inBoat && !hasEngine && Math.abs(boatSpeed) > 0.8) {
      this._oarTimer -= dt;
      if (this._oarTimer <= 0) {
        this._oarTimer = boostActive ? 0.36 : 0.58;
        this.playOarSplash();
      }
    }

    // Passos suaves ao caminhar/correr a pé
    if (state === 'PLAYING' && !inBoat && movingOnFoot) {
      this._stepTimer -= dt;
      if (this._stepTimer <= 0) {
        this._stepTimer = sprinting ? 0.25 : 0.37;
        this.playFootstep(sprinting);
      }
    } else {
      this._stepTimer = Math.min(this._stepTimer, 0.08);
    }

    // Vida do pântano: sapos e grilos distantes
    this._frogTimer -= dt;
    if (this._frogTimer <= 0) {
      this._frogTimer = 5.5 + Math.random() * 6.5;
      this.playFrogCroak();
    }

    this._cricketTimer -= dt;
    if (this._cricketTimer <= 0) {
      this._cricketTimer = 2.6 + Math.random() * 3.8;
      this.playCricketChirp();
    }

    // Brilho sonoro sutil quando o Farol está curando o jogador na ilha
    if (state === 'PLAYING' && regenActive && isDamaged) {
      this._healTimer -= dt;
      if (this._healTimer <= 0) {
        this._healTimer = 1.4;
        this.playHealTick();
      }
    }
  }

  _tone(freq, startOffset, duration, type = 'triangle', gainPeak = 0.12, endFreq = null) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.025);
  }

  _noiseBurst(startOffset, duration, filterType = 'bandpass', freq = 700, Q = 1.2, gainPeak = 0.08) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const buf = this._getNoiseBuffer();
    if (!buf) return;
    const t0 = ctx.currentTime + startOffset;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = Q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t0);
    src.stop(t0 + duration + 0.03);
  }

  // ==================== AMBIENTE & MOVIMENTO ====================
  playFrogCroak() {
    const base = 92 + Math.random() * 28;
    this._tone(base, 0, 0.11, 'sawtooth', 0.022, base * 0.72);
    this._tone(base * 1.05, 0.14, 0.13, 'sawtooth', 0.02, base * 0.68);
  }

  playCricketChirp() {
    const f = 3200 + Math.random() * 700;
    this._tone(f, 0, 0.04, 'sine', 0.012);
    this._tone(f, 0.07, 0.04, 'sine', 0.011);
    this._tone(f, 0.14, 0.04, 'sine', 0.01);
  }

  playFootstep(sprinting = false) {
    const pitch = 95 + Math.random() * 35;
    this._tone(pitch, 0, 0.06, 'sine', sprinting ? 0.048 : 0.032, 42);
    this._noiseBurst(0, 0.055, 'bandpass', 480 + Math.random() * 220, 1.4, sprinting ? 0.032 : 0.02);
  }

  playOarSplash() {
    this._noiseBurst(0, 0.24, 'bandpass', 520 + Math.random() * 140, 1.0, 0.065);
    this._tone(160, 0.02, 0.14, 'sine', 0.025, 78);
  }

  playBoatBoost() {
    this._noiseBurst(0, 0.36, 'bandpass', 920, 0.8, 0.11);
    this._tone(130, 0, 0.28, 'sawtooth', 0.07, 320);
  }

  playJumpDodge() {
    this._noiseBurst(0, 0.16, 'bandpass', 850, 0.9, 0.06);
    this._tone(190, 0, 0.14, 'triangle', 0.05, 340);
  }

  playBoardBoat() {
    this._tone(140, 0, 0.12, 'triangle', 0.09, 75);
    this._noiseBurst(0.05, 0.22, 'bandpass', 620, 1.1, 0.08);
    this._tone(310, 0.08, 0.12, 'sine', 0.05, 420);
  }

  playDisembarkBoat() {
    this._tone(180, 0, 0.1, 'triangle', 0.08, 95);
    this._noiseBurst(0.02, 0.14, 'lowpass', 420, 1.0, 0.06);
  }

  playUnstuck() {
    this._tone(330, 0, 0.14, 'sine', 0.07, 520);
    this._tone(520, 0.08, 0.2, 'sine', 0.08, 780);
  }

  // ==================== UI & PROGRESSÃO ====================
  playUiClick() {
    this._tone(540, 0, 0.055, 'sine', 0.055, 410);
  }

  playStartGame() {
    this._tone(220, 0, 0.28, 'triangle', 0.11);
    this._tone(329.63, 0.08, 0.3, 'triangle', 0.11);
    this._tone(440, 0.16, 0.42, 'sine', 0.12);
  }

  playCutsceneWhoosh() {
    this._noiseBurst(0, 0.35, 'bandpass', 480, 0.8, 0.06);
    this._tone(260, 0, 0.28, 'sine', 0.06, 420);
  }

  playPauseToggle(paused = true) {
    if (paused) this._tone(480, 0, 0.08, 'sine', 0.06, 320);
    else this._tone(320, 0, 0.08, 'sine', 0.06, 520);
  }

  playSave() {
    this._tone(587.33, 0, 0.11, 'sine', 0.07);
    this._tone(880, 0.09, 0.16, 'sine', 0.065);
  }

  playPanelOpen() {
    this._tone(420, 0, 0.09, 'sine', 0.07);
    this._tone(620, 0.05, 0.1, 'sine', 0.06);
  }

  playPanelClose() {
    this._tone(520, 0, 0.08, 'sine', 0.055, 340);
  }

  playCollect(rarity = 'Comum') {
    const scale =
      rarity === 'Épico' ? 1.5 : rarity === 'Raro' ? 1.32 : rarity === 'Incomum' ? 1.15 : 1.0;
    this._tone(440 * scale, 0, 0.11, 'triangle', 0.09);
    this._tone(660 * scale, 0.06, 0.16, 'sine', 0.09);
    if (rarity === 'Raro' || rarity === 'Épico') {
      this._tone(880 * scale, 0.12, 0.25, 'sine', 0.08);
    }
  }

  playQuestAccept() {
    this._tone(329.63, 0, 0.14, 'triangle', 0.1);
    this._tone(440, 0.09, 0.16, 'triangle', 0.1);
    this._tone(554.37, 0.18, 0.26, 'sine', 0.11);
  }

  playQuestProgress() {
    this._tone(523.25, 0, 0.12, 'triangle', 0.1);
    this._tone(659.25, 0.08, 0.18, 'sine', 0.1);
  }

  playQuestComplete() {
    this._tone(392, 0, 0.18, 'triangle', 0.12);
    this._tone(493.88, 0.08, 0.2, 'triangle', 0.12);
    this._tone(587.33, 0.16, 0.24, 'triangle', 0.12);
    this._tone(783.99, 0.24, 0.45, 'sine', 0.14);
  }

  playHealTick() {
    this._tone(660, 0, 0.18, 'sine', 0.04, 990);
  }

  playBuildSuccess() {
    this._tone(261.63, 0.0, 0.22, 'triangle', 0.14);
    this._tone(329.63, 0.08, 0.24, 'triangle', 0.14);
    this._tone(392.0, 0.16, 0.28, 'triangle', 0.14);
    this._tone(523.25, 0.24, 0.42, 'sine', 0.16);
    this._tone(783.99, 0.3, 0.45, 'sine', 0.1);
  }

  playUpgradeBoat() {
    this._tone(190, 0.0, 0.12, 'sawtooth', 0.08);
    this._tone(310, 0.08, 0.16, 'triangle', 0.11);
    this._tone(466.16, 0.16, 0.28, 'triangle', 0.13);
    this._tone(622.25, 0.24, 0.35, 'sine', 0.12);
  }

  playForgeHit() {
    this._tone(880, 0.0, 0.18, 'square', 0.06);
    this._tone(1320, 0.02, 0.32, 'triangle', 0.12);
    this._tone(1760, 0.06, 0.38, 'sine', 0.09);
    this._tone(660, 0.14, 0.35, 'triangle', 0.11);
  }

  // ==================== COMBATE ====================
  playMeleeSwing(comboStep = 1) {
    const base = comboStep === 3 ? 340 : comboStep === 2 ? 290 : 240;
    this._tone(base, 0, 0.12, 'sawtooth', 0.07, 90);
    this._tone(base * 1.6, 0.02, 0.09, 'triangle', 0.05, 140);
    this._noiseBurst(0, 0.1, 'bandpass', 1100, 1.3, 0.045);
  }

  playRangedShot() {
    this._tone(580, 0, 0.11, 'triangle', 0.09, 190);
    this._tone(920, 0.01, 0.07, 'sine', 0.06, 420);
  }

  playHitImpact(isHeavy = false) {
    this._tone(isHeavy ? 150 : 210, 0, 0.11, 'square', isHeavy ? 0.11 : 0.08, 55);
    this._tone(isHeavy ? 420 : 520, 0.01, 0.08, 'triangle', 0.07, 160);
  }

  playPlayerHurt() {
    this._tone(160, 0, 0.18, 'sawtooth', 0.13, 62);
    this._tone(110, 0.05, 0.22, 'square', 0.08, 48);
  }

  playPlayerDeath() {
    this._tone(220, 0, 0.28, 'sawtooth', 0.11, 140);
    this._tone(165, 0.2, 0.32, 'sawtooth', 0.11, 95);
    this._tone(110, 0.42, 0.55, 'triangle', 0.12, 55);
  }

  playRespawn() {
    this._tone(261.63, 0, 0.22, 'sine', 0.09);
    this._tone(392.0, 0.12, 0.26, 'sine', 0.09);
    this._tone(523.25, 0.24, 0.38, 'sine', 0.1);
  }

  playBossTelegraph() {
    this._tone(310, 0, 0.18, 'sine', 0.07, 460);
  }

  playBossSlam() {
    this._tone(95, 0, 0.32, 'sawtooth', 0.15, 34);
    this._tone(140, 0.03, 0.26, 'triangle', 0.12, 42);
    this._noiseBurst(0, 0.25, 'lowpass', 360, 1.0, 0.11);
  }

  playBossDefeated() {
    this._tone(261.63, 0.0, 0.25, 'triangle', 0.14);
    this._tone(329.63, 0.12, 0.25, 'triangle', 0.14);
    this._tone(392.0, 0.24, 0.28, 'triangle', 0.15);
    this._tone(523.25, 0.36, 0.55, 'sine', 0.17);
  }

  playVictoryFanfare() {
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, i * 0.1, 0.45, i % 2 ? 'sine' : 'triangle', 0.14));
  }
}
