import * as THREE from 'three';

/**
 * Água escura de pântano com ondas suaves, reflexo especular da lua e brilho âmbar/verde
 * integrado à neblina exponencial (FogExp2). Shader leve (1 draw call).
 */
export class SwampWater {
  constructor(fogColor = 0x16251d, fogDensity = 0.0145) {
    const geometry = new THREE.PlaneGeometry(320, 320, 72, 72);
    geometry.rotateX(-Math.PI / 2);

    this.uniforms = {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x0c1914) },
      uShallowColor: { value: new THREE.Color(0x1f3628) },
      uHighlightColor: { value: new THREE.Color(0x7ca68c) },
      uAmberTint: { value: new THREE.Color(0xc88d3b) },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, -0.52).normalize() },
    };

    const vertexShader = /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      varying float vFogDepth;

      void main() {
        vec3 pos = position;
        float w1 = sin(pos.x * 0.22 + uTime * 1.15) * cos(pos.z * 0.19 - uTime * 0.85) * 0.09;
        float w2 = sin((pos.x * 0.45 - pos.z * 0.38) + uTime * 1.85) * 0.04;
        pos.y += w1 + w2;
        vWave = w1 + w2;

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `;

    const fragmentShader = /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uAmberTint;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;

      varying vec3 vWorldPos;
      varying float vWave;
      varying float vFogDepth;

      void main() {
        vec2 p = vWorldPos.xz;
        // Ondulações finas procedurais para normal sintética
        float nx = cos(p.x * 0.55 + uTime * 1.4) * 0.12 + sin(p.y * 0.9 - uTime * 2.1) * 0.06;
        float nz = sin(p.y * 0.52 - uTime * 1.25) * 0.12 + cos(p.x * 0.85 + uTime * 1.9) * 0.06;
        vec3 normal = normalize(vec3(nx, 1.0, nz));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

        // Cor base escura do pântano com variação orgânica de algas/ondas
        float murk = 0.5 + 0.5 * sin(p.x * 0.08 + p.y * 0.06 + uTime * 0.25);
        vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(vWave * 4.0 + 0.45 + murk * 0.18, 0.0, 1.0));

        // Reflexo especular da lua / céu
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);

        // Reflexo suave verde-âmbar do horizonte (fresnel)
        vec3 skyRefl = mix(uHighlightColor, uAmberTint, 0.35 + 0.25 * sin(p.x * 0.04 + uTime * 0.3));
        vec3 col = mix(baseCol, skyRefl, fresnel * 0.48);
        col += uHighlightColor * spec * 0.65;

        // Filetes claros sutis nas cristas das ondas
        float crest = smoothstep(0.065, 0.12, vWave);
        col += uAmberTint * crest * 0.10;

        // Neblina exponencial quadrática idêntica ao FogExp2 da cena
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.y = 0;
    this.mesh.name = 'swamp_water';
  }

  update(time) {
    this.uniforms.uTime.value = time;
  }
}
