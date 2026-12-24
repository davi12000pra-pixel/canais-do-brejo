// Grade de navegação 2D (200x200, 1 célula = 1m) + colisores simples (círculos e AABBs).
// Segue todas as regras anti-travamento do GAME_PLAN.md:
//   0 = bloqueado | 1 = terra | 2 = água | 3 = doca (terra E água)
//   Movimento por eixo com deslizamento, sub-passos <= 0.25m, depenetração até 3 iterações.

export const CELL_BLOCKED = 0;
export const CELL_LAND = 1;
export const CELL_WATER = 2;
export const CELL_DOCK = 3;

export class NavGrid {
  constructor(size = 200) {
    this.size = size;
    this.half = size / 2;
    this.cells = new Uint8Array(size * size); // inicia tudo 0 (bloqueado)
    this.circles = []; // { x, z, r, mode: 'both'|'land'|'water', tag }
    this.aabbs = [];   // { minX, maxX, minZ, maxZ, mode: 'both'|'land'|'water', tag }
  }

  _idx(gx, gz) {
    return gz * this.size + gx;
  }

  worldToGrid(x, z) {
    return {
      gx: Math.floor(x + this.half),
      gz: Math.floor(z + this.half),
    };
  }

  inBounds(gx, gz) {
    return gx >= 0 && gx < this.size && gz >= 0 && gz < this.size;
  }

  getCell(x, z) {
    const { gx, gz } = this.worldToGrid(x, z);
    if (!this.inBounds(gx, gz)) return CELL_BLOCKED;
    return this.cells[this._idx(gx, gz)];
  }

  setCell(gx, gz, val) {
    if (this.inBounds(gx, gz)) this.cells[this._idx(gx, gz)] = val;
  }

  fillRect(cx, cz, w, d, val) {
    const x0 = Math.floor(cx - w / 2 + this.half);
    const x1 = Math.ceil(cx + w / 2 + this.half);
    const z0 = Math.floor(cz - d / 2 + this.half);
    const z1 = Math.ceil(cz + d / 2 + this.half);
    for (let gz = z0; gz < z1; gz++) {
      for (let gx = x0; gx < x1; gx++) {
        this.setCell(gx, gz, val);
      }
    }
  }

  fillCircle(cx, cz, r, val) {
    const r2 = r * r;
    const x0 = Math.floor(cx - r + this.half);
    const x1 = Math.ceil(cx + r + this.half);
    const z0 = Math.floor(cz - r + this.half);
    const z1 = Math.ceil(cz + r + this.half);
    for (let gz = z0; gz <= z1; gz++) {
      const wz = gz - this.half + 0.5;
      for (let gx = x0; gx <= x1; gx++) {
        const wx = gx - this.half + 0.5;
        const dx = wx - cx;
        const dz = wz - cz;
        if (dx * dx + dz * dz <= r2) this.setCell(gx, gz, val);
      }
    }
  }

  addCircleCollider(x, z, r, mode = 'both', tag = '') {
    this.circles.push({ x, z, r, mode, tag });
  }

  addAABBCollider(cx, cz, w, d, mode = 'both', tag = '') {
    this.aabbs.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      mode,
      tag,
    });
  }

  _cellAllowed(cell, mode) {
    if (mode === 'land') return cell === CELL_LAND || cell === CELL_DOCK;
    if (mode === 'water') return cell === CELL_WATER || cell === CELL_DOCK;
    return cell !== CELL_BLOCKED;
  }

  /** Verifica se um círculo (x, z, radius) é totalmente válido na grade + colisores. */
  isValidPosition(x, z, mode, radius = 0.45) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (Math.abs(x) >= this.half - 2 || Math.abs(z) >= this.half - 2) return false;

    // Amostra o centro e 4 pontos cardinais na borda do raio
    const r = radius * 0.8;
    const samples = [
      [x, z],
      [x + r, z],
      [x - r, z],
      [x, z + r],
      [x, z - r],
    ];
    for (const [sx, sz] of samples) {
      if (!this._cellAllowed(this.getCell(sx, sz), mode)) return false;
    }

    // Círculos obstáculos
    for (const c of this.circles) {
      if (c.mode !== 'both' && c.mode !== mode) continue;
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = radius + c.r;
      if (dx * dx + dz * dz < minD * minD) return false;
    }

    // AABBs obstáculos
    for (const b of this.aabbs) {
      if (b.mode !== 'both' && b.mode !== mode) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return true;
  }

  /** Empurra o ponto para fora de colisores sobrepostos (até 3 iterações). */
  depenetrate(x, z, mode, radius = 0.45) {
    let px = x;
    let pz = z;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.circles) {
        if (c.mode !== 'both' && c.mode !== mode) continue;
        const dx = px - c.x;
        const dz = pz - c.z;
        const distSq = dx * dx + dz * dz;
        const minD = radius + c.r;
        if (distSq < minD * minD) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = minD - dist + 0.01;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
          moved = true;
        }
      }
      for (const b of this.aabbs) {
        if (b.mode !== 'both' && b.mode !== mode) continue;
        const cx = Math.max(b.minX, Math.min(px, b.maxX));
        const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
        const dx = px - cx;
        const dz = pz - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist + 0.01;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            // Dentro da caixa: empurra pela borda mais próxima
            const dl = Math.abs(px - b.minX);
            const dr = Math.abs(b.maxX - px);
            const dt = Math.abs(pz - b.minZ);
            const db = Math.abs(b.maxZ - pz);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) px = b.minX - radius - 0.01;
            else if (m === dr) px = b.maxX + radius + 0.01;
            else if (m === dt) pz = b.minZ - radius - 0.01;
            else pz = b.maxZ + radius + 0.01;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
    return { x: px, z: pz };
  }

  /**
   * Movimento seguro com sub-passos (<= 0.25m), deslizamento por eixo e depenetração.
   */
  move(startX, startZ, dx, dz, mode, radius = 0.45, fallbackX = startX, fallbackZ = startZ) {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-6) return { x: startX, z: startZ, collided: false };

    const steps = Math.max(1, Math.ceil(dist / 0.22));
    const sx = dx / steps;
    const sz = dz / steps;

    let x = startX;
    let z = startZ;
    let collided = false;

    for (let i = 0; i < steps; i++) {
      // Testa eixo X separado (deslizamento em paredes)
      if (this.isValidPosition(x + sx, z, mode, radius)) {
        x += sx;
      } else {
        collided = true;
      }
      // Testa eixo Z separado
      if (this.isValidPosition(x, z + sz, mode, radius)) {
        z += sz;
      } else {
        collided = true;
      }
    }

    // Depenetração de segurança
    if (!this.isValidPosition(x, z, mode, radius)) {
      const dep = this.depenetrate(x, z, mode, radius);
      if (this.isValidPosition(dep.x, dep.z, mode, radius)) {
        return { x: dep.x, z: dep.z, collided: true };
      }
      return { x: fallbackX, z: fallbackZ, collided: true };
    }

    return { x, z, collided };
  }
}
