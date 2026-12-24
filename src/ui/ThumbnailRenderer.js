import * as THREE from 'three';

/**
 * Gera miniaturas PNG reais (dataURL) a partir dos próprios modelos 3D (.glb) e malhas do jogo,
 * reutilizando o mesmo WebGLRenderer durante a tela de carregamento (sem criar contextos extras).
 * Garante que a imagem mostrada na UI (materiais, prédios, peças do barco e armas) seja idêntica ao 3D.
 */
export class ThumbnailRenderer {
  constructor(renderer, assets) {
    this.renderer = renderer;
    this.assets = assets;
    this.thumbs = {};
  }

  _buildMaterialMesh(matId) {
    const g = new THREE.Group();
    if (matId === 'sucata') {
      g.add(this.assets.instance('scrap_pile'));
      return g;
    }
    if (matId === 'esporo') {
      const m = this.assets.instance('glow_mushroom');
      // Realça o tom roxo-ciano da raridade Raro
      const glow = new THREE.PointLight(0xc066ff, 6.0, 6);
      glow.position.set(0.4, 0.9, 0.5);
      g.add(glow);
      g.add(m);
      return g;
    }
    if (matId === 'madeira') {
      const logGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.25, 7);
      logGeo.rotateZ(Math.PI / 2);
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x7b5836, roughness: 0.85 });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x6ea676, roughness: 0.9 });
      const pos = [
        [0, 0.16, -0.2, 0.08],
        [0, 0.16, 0.2, -0.06],
        [0, 0.4, 0.0, 0.14],
      ];
      for (const [x, y, z, ry] of pos) {
        const log = new THREE.Mesh(logGeo, woodMat);
        log.position.set(x, y, z);
        log.rotation.y = ry;
        g.add(log);
      }
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mossMat);
      moss.position.set(0.28, 0.52, 0.06);
      moss.scale.set(1.2, 0.5, 1.0);
      g.add(moss);
      return g;
    }
    if (matId === 'engrenagem') {
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x2563eb,
        emissiveIntensity: 1.4,
        metalness: 0.8,
        roughness: 0.25,
      });
      const toothMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, metalness: 0.85, roughness: 0.25 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 16), ringMat);
      g.add(ring);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.18), toothMat);
        tooth.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
        tooth.rotation.z = a;
        g.add(tooth);
      }
      g.rotation.set(0.28, -0.35, 0.1);
      return g;
    }
    // Núcleo Goblin (Épico - Dourado)
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.6,
      metalness: 0.4,
      roughness: 0.2,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.85, roughness: 0.3 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
    g.add(core);
    const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 6, 16), frameMat);
    halo1.rotation.x = Math.PI / 3;
    g.add(halo1);
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 6, 16), coreMat);
    halo2.rotation.y = Math.PI / 3;
    g.add(halo2);
    return g;
  }

  _buildBoatPreview(upgradeKey) {
    const g = new THREE.Group();
    g.add(this.assets.instance('boat_base'));
    if (upgradeKey === 'engine') g.add(this.assets.instance('boat_engine'));
    else if (upgradeKey === 'armor') g.add(this.assets.instance('boat_armor'));
    else if (upgradeKey === 'lamp') g.add(this.assets.instance('boat_lamp'));
    else if (upgradeKey === 'cargo') {
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x85603a, roughness: 0.85 });
      const strapMat = new THREE.MeshStandardMaterial({ color: 0xd9a24a, roughness: 0.5, metalness: 0.4 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.6), crateMat);
      c1.position.set(-0.5, 0.62, -0.5);
      g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.5), crateMat);
      c2.position.set(0.55, 0.58, -0.65);
      c2.rotation.y = 0.25;
      g.add(c2);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.64), strapMat);
      strap.position.set(-0.5, 0.68, -0.5);
      g.add(strap);
    }
    return g;
  }

  generateAll() {
    const size = 128;
    const prevSize = new THREE.Vector2();
    this.renderer.getSize(prevSize);
    const prevPR = this.renderer.getPixelRatio();

    const thumbScene = new THREE.Scene();
    thumbScene.background = new THREE.Color(0x0f1c16);

    thumbScene.add(new THREE.HemisphereLight(0xbbe0cc, 0x26281c, 1.25));
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(6, 10, 8);
    thumbScene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x67f0e6, 0.75);
    rimLight.position.set(-8, 5, -6);
    thumbScene.add(rimLight);

    const cam = new THREE.PerspectiveCamera(36, 1, 0.05, 120);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = size;
    outCanvas.height = size;
    const outCtx = outCanvas.getContext('2d');

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);

    const renderObj = (key, obj, viewDir = [0.78, 0.52, 0.85], bgHex = 0x0f1c16, rot = null) => {
      thumbScene.background.setHex(bgHex);
      const holder = new THREE.Group();
      if (rot) obj.rotation.set(rot[0], rot[1], rot[2]);
      holder.add(obj);
      thumbScene.add(holder);

      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(holder);
      const center = box.getCenter(new THREE.Vector3());
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const radius = Math.max(0.25, sphere.radius);
      obj.position.sub(center);

      const dir = new THREE.Vector3(...viewDir).normalize();
      const dist = (radius / Math.sin(THREE.MathUtils.degToRad(18))) * 1.08;
      cam.position.copy(dir.multiplyScalar(dist));
      cam.lookAt(0, 0, 0);

      this.renderer.render(thumbScene, cam);
      outCtx.clearRect(0, 0, size, size);
      outCtx.drawImage(this.renderer.domElement, 0, 0, size, size);
      this.thumbs[key] = outCanvas.toDataURL('image/png');

      thumbScene.remove(holder);
    };

    // 1. 5 Materiais (exatamente os modelos/malhas do jogo)
    for (const id of ['madeira', 'sucata', 'engrenagem', 'esporo', 'nucleo']) {
      renderObj(`mat_${id}`, this._buildMaterialMesh(id), [0.72, 0.62, 0.85], 0x101d16);
    }

    // 2. Prédios da Vila: ruína vs reconstruído
    for (const b of ['forge', 'shipyard', 'lighthouse', 'npc_house']) {
      renderObj(`${b}_ruin`, this.assets.instance(`${b}_ruin`), [0.8, 0.5, 0.85], 0x121b17);
      renderObj(`${b}_rebuilt`, this.assets.instance(`${b}_rebuilt`), [0.8, 0.5, 0.85], 0x14261c);
    }

    // 3. Barco base + cada peça 3D acoplada (ângulos destacando cada upgrade)
    renderObj('boat_base', this._buildBoatPreview(null), [0.82, 0.55, 0.82], 0x0e1d1c);
    renderObj('boat_engine', this._buildBoatPreview('engine'), [0.85, 0.5, -0.88], 0x0f2222);
    renderObj('boat_armor', this._buildBoatPreview('armor'), [0.75, 0.48, 0.92], 0x0f2222);
    renderObj('boat_lamp', this._buildBoatPreview('lamp'), [0.82, 0.52, 0.88], 0x0f2222);
    renderObj('boat_cargo', this._buildBoatPreview('cargo'), [-0.85, 0.62, -0.72], 0x0f2222);

    // 4. Armas reais do jogador (weapon_melee.glb & weapon_ranged.glb)
    renderObj('weapon_melee', this.assets.instance('weapon_melee'), [0.92, 0.36, 0.42], 0x1a1714, [0, 0, 0.25]);
    renderObj('weapon_ranged', this.assets.instance('weapon_ranged'), [0.85, 0.45, 0.55], 0x151a1d, [0, 0.15, 0]);

    // Restaura tamanho e DPR originais do renderer
    this.renderer.setPixelRatio(prevPR);
    this.renderer.setSize(prevSize.x, prevSize.y, false);

    return this.thumbs;
  }
}
