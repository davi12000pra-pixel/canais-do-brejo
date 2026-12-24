/**
 * Efeitos sonoros procedurais leves via WebAudio API (sem arquivos externos).
 * Nunca lança erro caso o navegador bloqueie áudio antes de interação do usuário.
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
  }

  _ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  _tone(freq, startOffset, duration, type = 'triangle', gainPeak = 0.12, endFreq = null) {
    const ctx = this._ensure();
    if (!ctx) return;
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
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playPanelOpen() {
    this._tone(420, 0, 0.09, 'sine', 0.07);
    this._tone(620, 0.05, 0.1, 'sine', 0.06);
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

  /** Golpe corpo a corpo (varia o tom nos 3 golpes do combo). */
  playMeleeSwing(comboStep = 1) {
    const base = comboStep === 3 ? 340 : comboStep === 2 ? 290 : 240;
    this._tone(base, 0, 0.12, 'sawtooth', 0.07, 90);
    this._tone(base * 1.6, 0.02, 0.09, 'triangle', 0.05, 140);
  }

  /** Disparo de besta / arpão / canhão de esporos. */
  playRangedShot() {
    this._tone(580, 0, 0.11, 'triangle', 0.09, 190);
    this._tone(920, 0.01, 0.07, 'sine', 0.06, 420);
  }

  /** Impacto em inimigo ou chefão. */
  playHitImpact(isHeavy = false) {
    this._tone(isHeavy ? 150 : 210, 0, 0.11, 'square', isHeavy ? 0.11 : 0.08, 55);
    this._tone(isHeavy ? 420 : 520, 0.01, 0.08, 'triangle', 0.07, 160);
  }

  /** Jogador recebeu dano. */
  playPlayerHurt() {
    this._tone(160, 0, 0.18, 'sawtooth', 0.13, 62);
    this._tone(110, 0.05, 0.22, 'square', 0.08, 48);
  }

  /** Aviso de ataque telegrafado do chefão. */
  playBossTelegraph() {
    this._tone(310, 0, 0.18, 'sine', 0.07, 460);
  }

  /** Impacto pesado do chefão. */
  playBossSlam() {
    this._tone(95, 0, 0.32, 'sawtooth', 0.15, 34);
    this._tone(140, 0.03, 0.26, 'triangle', 0.12, 42);
  }

  /** Chefão derrotado + setor purificado. */
  playBossDefeated() {
    this._tone(261.63, 0.0, 0.25, 'triangle', 0.14);
    this._tone(329.63, 0.12, 0.25, 'triangle', 0.14);
    this._tone(392.0, 0.24, 0.28, 'triangle', 0.15);
    this._tone(523.25, 0.36, 0.55, 'sine', 0.17);
  }

  /** Fanfarra final: Pântano Libertado! */
  playVictoryFanfare() {
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, i * 0.1, 0.45, i % 2 ? 'sine' : 'triangle', 0.14));
  }
}
