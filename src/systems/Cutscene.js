import * as THREE from 'three';

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Cutscene 3D inicial (~20s) passeando pela cidade abandonada, canais, goblins e chefões,
 * com legendas curtas e encerramento direto no explorador na Ilha Central.
 */
export class IntroCutscene {
  constructor() {
    this.active = false;
    this.elapsed = 0;
    this.duration = 20.0;
    this._onComplete = null;
    this.currentSubtitle = '';

    // 4 tomadas suaves cobrindo os 4 setores (5s cada = 20s)
    this.shots = [
      {
        start: 0.0,
        end: 5.0,
        camFrom: new THREE.Vector3(-24, 14, 24),
        camTo: new THREE.Vector3(22, 10, 18),
        lookFrom: new THREE.Vector3(0, 2.2, -3),
        lookTo: new THREE.Vector3(10, 1.6, 0),
        subtitle: 'Outrora uma cidade próspera… hoje engolida pelo brejo e pela neblina.',
      },
      {
        start: 5.0,
        end: 10.0,
        camFrom: new THREE.Vector3(38, 8.5, 11),
        camTo: new THREE.Vector3(62, 6.2, -10),
        lookFrom: new THREE.Vector3(62, 1.8, 0),
        lookTo: new THREE.Vector3(73, 2.2, 0),
        subtitle: 'Nas Docas, goblins saqueadores obedecem ao blindado Chefe Sucateiro.',
      },
      {
        start: 10.0,
        end: 15.0,
        camFrom: new THREE.Vector3(-15, 9.5, 48),
        camTo: new THREE.Vector3(11, 5.8, 66),
        lookFrom: new THREE.Vector3(0, 2.0, 68),
        lookTo: new THREE.Vector3(0, 2.2, 78),
        subtitle: 'Pelo Bairro Submerso, o Duende Alquimista destila esporos brilhantes nas ruínas.',
      },
      {
        start: 15.0,
        end: 20.0,
        camFrom: new THREE.Vector3(-14, 10.5, -54),
        camTo: new THREE.Vector3(9, 6.5, -63),
        lookFrom: new THREE.Vector3(0, 2.4, -74),
        lookTo: new THREE.Vector3(0, 2.6, -76),
        subtitle: 'E no Forte do Lodo, o Rei do Lodo guarda os canais… hora de retomar o brejo!',
      },
    ];

    this._tmpPos = new THREE.Vector3();
    this._tmpLook = new THREE.Vector3();
  }

  start(onComplete) {
    this.active = true;
    this.elapsed = 0;
    this._onComplete = onComplete;
    this.currentSubtitle = this.shots[0].subtitle;
  }

  skip() {
    if (!this.active) return;
    this.active = false;
    const cb = this._onComplete;
    this._onComplete = null;
    if (cb) cb();
  }

  update(dt, camera) {
    if (!this.active) return { progress: 1, subtitle: '' };
    this.elapsed += dt;
    if (this.elapsed >= this.duration) {
      this.skip();
      return { progress: 1, subtitle: '' };
    }

    const shot =
      this.shots.find((s) => this.elapsed >= s.start && this.elapsed < s.end) ||
      this.shots[this.shots.length - 1];

    const localT = THREE.MathUtils.clamp((this.elapsed - shot.start) / (shot.end - shot.start), 0, 1);
    const k = easeInOut(localT);

    this._tmpPos.lerpVectors(shot.camFrom, shot.camTo, k);
    this._tmpLook.lerpVectors(shot.lookFrom, shot.lookTo, k);
    camera.position.copy(this._tmpPos);
    camera.lookAt(this._tmpLook);

    this.currentSubtitle = shot.subtitle;
    return {
      progress: this.elapsed / this.duration,
      subtitle: shot.subtitle,
      focusPos: this._tmpLook,
    };
  }
}
