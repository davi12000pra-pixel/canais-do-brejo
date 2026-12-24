import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Carrega modelos .glb de public/models/ com cache e FALLBACK.
 * Se um .glb não existir (ex.: Blender ainda não rodou), devolve um
 * placeholder colorido para o jogo nunca quebrar por falta de asset.
 */
export class AssetManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.baseUrl = `${import.meta.env.BASE_URL}models/`;
  }

  /** Pré-carrega uma lista de nomes (sem extensão). Nunca rejeita. */
  async preload(names, onProgress = () => {}) {
    let done = 0;
    await Promise.all(
      names.map(async (name) => {
        await this.load(name);
        onProgress(++done, names.length, name);
      }),
    );
  }

  /** Retorna o template carregado (ou placeholder). */
  async load(name) {
    if (this.cache.has(name)) return this.cache.get(name);
    let entry;
    try {
      const gltf = await this.loader.loadAsync(`${this.baseUrl}${name}.glb`);
      entry = { scene: gltf.scene, animations: gltf.animations, placeholder: false };
    } catch (err) {
      console.warn(`[AssetManager] "${name}.glb" ausente — usando placeholder.`);
      entry = { scene: AssetManager.makePlaceholder(name), animations: [], placeholder: true };
    }
    this.cache.set(name, entry);
    return entry;
  }

  /** Cria uma instância independente (clone) de um modelo já carregado. */
  instance(name) {
    const entry = this.cache.get(name);
    if (!entry) return AssetManager.makePlaceholder(name);
    return entry.scene.clone(true);
  }

  static makePlaceholder(name) {
    // Cor determinística a partir do nome, para distinguir placeholders.
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const color = new THREE.Color().setHSL((h % 360) / 360, 0.5, 0.45);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    );
    mesh.position.y = 0.5; // origem na base, igual à convenção dos .glb
    const group = new THREE.Group();
    group.name = `placeholder_${name}`;
    group.add(mesh);
    return group;
  }
}
