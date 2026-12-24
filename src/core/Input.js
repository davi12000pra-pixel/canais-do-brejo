// Gerenciador de teclado e mouse:
// - Arrastar com botão esquerdo/direito orbita a câmera
// - Clique rápido (<8px) esquerdo = ataque Corpo a Corpo | direito = disparo Longo Alcance
// - Rastreia posição normalizada do mouse (NDC) para mira direcional
export class Input {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.justPressed = new Set();
    this.dragging = false;
    this.dragMoved = 0;
    this.downButton = -1;
    this.lastX = 0;
    this.lastY = 0;
    this.orbitDeltaX = 0;
    this.orbitDeltaY = 0;
    this.zoomDelta = 0;
    this.mouseNdc = { x: 0, y: 0 };
    this.pendingClicks = []; // { button: 0|2, ndcX, ndcY }
    this._listeners = [];

    this._onKeyDown = (e) => {
      if (e.repeat) return;
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        if (document.activeElement?.tagName !== 'BUTTON') e.preventDefault();
      }
      this.keys.add(code);
      this.justPressed.add(code);
      for (const fn of this._listeners) fn(code, e);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this.justPressed.clear();
      this.pendingClicks.length = 0;
      this.dragging = false;
    };

    this._updateMouseNdc = (e) => {
      const rect = domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }
    };

    this._onPointerDown = (e) => {
      this._updateMouseNdc(e);
      if (e.button === 0 || e.button === 2) {
        this.dragging = true;
        this.downButton = e.button;
        this.dragMoved = 0;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    };

    this._onPointerMove = (e) => {
      this._updateMouseNdc(e);
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.dragMoved += Math.hypot(dx, dy);
      this.orbitDeltaX += dx;
      this.orbitDeltaY += dy;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };

    this._onPointerUp = (e) => {
      this._updateMouseNdc(e);
      if (this.dragging && this.dragMoved < 8 && (this.downButton === 0 || this.downButton === 2)) {
        this.pendingClicks.push({
          button: this.downButton,
          ndcX: this.mouseNdc.x,
          ndcY: this.mouseNdc.y,
        });
      }
      this.dragging = false;
      this.downButton = -1;
    };

    this._onWheel = (e) => {
      this.zoomDelta += Math.sign(e.deltaY);
    };

    this._onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onBlur);
    domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    domElement.addEventListener('wheel', this._onWheel, { passive: true });
    domElement.addEventListener('contextmenu', this._onContextMenu);
  }

  onKeyPress(fn) {
    this._listeners.push(fn);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumePress(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  consumeClicks() {
    if (this.pendingClicks.length === 0) return [];
    const copy = this.pendingClicks.slice();
    this.pendingClicks.length = 0;
    return copy;
  }

  consumeOrbit() {
    const dx = this.orbitDeltaX;
    const dy = this.orbitDeltaY;
    const dz = this.zoomDelta;
    this.orbitDeltaX = 0;
    this.orbitDeltaY = 0;
    this.zoomDelta = 0;
    return { dx, dy, dz };
  }

  clearFrame() {
    this.justPressed.clear();
    this.pendingClicks.length = 0;
  }
}
