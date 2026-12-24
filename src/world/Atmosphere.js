import * as THREE from 'three';

function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.65)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Atmosfera do pântano abandonado:
 * - Neblina exponencial verde-âmbar (FogExp2)
 * - Domo de céu com gradiente noturno + lua nebulosa
 * - Pool leve de PointLights quentes oscilando nas lanternas mais próximas
 * - Sistema de partículas (vaga-lumes âmbar e esporos ciano/verde flutuando)
 */
export class SwampAtmosphere {
  constructor(scene) {
    this.scene = scene;
    this.fogColor = 0x18261d;
    this.fogDensity = 0.0135;

    scene.background = new THREE.Color(this.fogColor);
    scene.fog = new THREE.FogExp2(this.fogColor, this.fogDensity);

    this._setupLights();
    this._setupSky();
    this._setupFireflies();

    // Lista de âncoras de lanternas registradas pelo mapa: { x, y, z, color, baseIntensity, distance, phase }
    this.lanternAnchors = [];
    this.lightPool = [];
    for (let i = 0; i < 8; i++) {
      const pl = new THREE.PointLight(0xffb454, 0, 18, 1.6);
      pl.position.set(0, -100, 0);
      scene.add(pl);
      this.lightPool.push(pl);
    }
  }

  _setupLights() {
    // Luz hemisférica verde-azulada por cima e âmbar/lodo escuro por baixo
    this.hemi = new THREE.HemisphereLight(0x88b49c, 0x262418, 0.95);
    this.scene.add(this.hemi);

    // Luz da lua fria para recortar silhuetas low-poly
    this.moon = new THREE.DirectionalLight(0xc8e4ff, 1.35);
    this.moon.position.set(36, 58, -42);
    this.scene.add(this.moon);

    // Contra-luz âmbar suave do horizonte do pântano
    this.rim = new THREE.DirectionalLight(0xd99b4a, 0.42);
    this.rim.position.set(-40, 18, 35);
    this.scene.add(this.rim);
  }

  _setupSky() {
    // Domo de céu leve com gradiente verde-âmbar no horizonte e azul-petróleo escuro no zênite
    const skyGeo = new THREE.SphereGeometry(220, 24, 14);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x0b161a) },
        uMid: { value: new THREE.Color(0x1b2d22) },
        uHorizon: { value: new THREE.Color(0x2e3724) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
          col = mix(col, uTop, smoothstep(0.22, 0.8, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.name = 'swamp_sky';
    this.scene.add(sky);

    // Lua nebulosa no horizonte norte-leste
    const glowTex = createGlowTexture();
    const moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xd9f0dc,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        fog: false,
        depthWrite: false,
      }),
    );
    moonSprite.position.set(70, 95, -95);
    moonSprite.scale.set(28, 28, 1);
    this.scene.add(moonSprite);
    this.glowTex = glowTex;
  }

  _setupFireflies() {
    const count = 280;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.fireflyMeta = [];

    const cAmber = new THREE.Color(0xffc966);
    const cGreen = new THREE.Color(0x7dff78);
    const cCyan = new THREE.Color(0x5ff3ff);

    for (let i = 0; i < count; i++) {
      // Espalhados pelos 4 setores e canais
      const x = (Math.random() - 0.5) * 185;
      const z = (Math.random() - 0.5) * 185;
      const y = 0.7 + Math.random() * 6.5;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const pick = Math.random();
      const c = pick < 0.55 ? cAmber : pick < 0.8 ? cGreen : cCyan;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      this.fireflyMeta.push({
        bx: x,
        by: y,
        bz: z,
        speed: 0.4 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        amp: 0.45 + Math.random() * 0.85,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.65,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    this.fireflies = new THREE.Points(geo, mat);
    this.fireflies.name = 'swamp_fireflies';
    this.scene.add(this.fireflies);
  }

  setPurifiedLevel(count = 0) {
    const k = Math.max(0, Math.min(3, count)) / 3;
    if (this.hemi) {
      this.hemi.intensity = 0.95 + k * 0.55;
      this.hemi.color.setHex(0x88b49c).lerp(new THREE.Color(0xcff3df), k);
    }
    if (this.moon) {
      this.moon.intensity = 1.35 + k * 0.5;
      this.moon.color.setHex(0xc8e4ff).lerp(new THREE.Color(0xfff1cc), k);
    }
    if (this.rim) {
      this.rim.intensity = 0.42 + k * 0.35;
    }
    const bg = new THREE.Color(0x18261d).lerp(new THREE.Color(0x284738), k);
    this.scene.background.copy(bg);
    if (this.scene.fog) {
      this.scene.fog.color.copy(bg);
      const baseD = 0.0135 - k * 0.0055;
      this.scene.fog.density = Math.min(this.scene.fog.density, baseD);
      this.fogDensity = this.scene.fog.density;
    }
  }

  registerLantern(x, y, z, color = 0xffad42, baseIntensity = 8.5, distance = 18) {
    this.lanternAnchors.push({
      x,
      y,
      z,
      color,
      baseIntensity,
      distance,
      phase: Math.random() * Math.PI * 2,
    });
  }

  update(time, focusPos) {
    // 1. Vaga-lumes e esporos flutuando suavemente
    const posAttr = this.fireflies.geometry.attributes.position;
    for (let i = 0; i < this.fireflyMeta.length; i++) {
      const m = this.fireflyMeta[i];
      const t = time * m.speed + m.phase;
      posAttr.setXYZ(
        i,
        m.bx + Math.sin(t * 0.7) * m.amp,
        m.by + Math.sin(t * 1.15) * 0.45,
        m.bz + Math.cos(t * 0.65) * m.amp,
      );
    }
    posAttr.needsUpdate = true;
    this.fireflies.material.opacity = 0.72 + Math.sin(time * 2.1) * 0.16;

    // 2. Aloca o pool de 8 PointLights às lanternas mais próximas do foco (câmera/jogador) e oscila
    if (this.lanternAnchors.length > 0 && focusPos) {
      const sorted = this.lanternAnchors
        .map((a) => {
          const dx = a.x - focusPos.x;
          const dz = a.z - focusPos.z;
          return { a, d2: dx * dx + dz * dz };
        })
        .sort((u, v) => u.d2 - v.d2);

      for (let i = 0; i < this.lightPool.length; i++) {
        const pl = this.lightPool[i];
        if (i < sorted.length && sorted[i].d2 < 75 * 75) {
          const { a } = sorted[i];
          const flicker =
            1.0 +
            Math.sin(time * 7.3 + a.phase) * 0.11 +
            Math.sin(time * 13.7 + a.phase * 2.1) * 0.06;
          pl.position.set(a.x, a.y, a.z);
          pl.color.setHex(a.color);
          pl.distance = a.distance;
          pl.intensity = a.baseIntensity * flicker;
        } else {
          pl.intensity = 0;
        }
      }
    }
  }
}
