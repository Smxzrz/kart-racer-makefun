// Keyboard and mouse input: arrows/WASD drive, Shift or Space drifts, E fires the
// item, and dragging the mouse steers for players who prefer a hand on the wheel.

export class KartInput {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseSteer = 0;
    this.mouseDown = false;
    this.pressed = new Set(); // edge-triggered actions, consumed each frame
    this.pointer = { x: 0, y: 0 };
    this.onPointerTap = null;

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    const toCanvas = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) / rect.width * canvas.width,
        y: (e.clientY - rect.top) / rect.height * canvas.height,
      };
    };
    canvas.addEventListener('pointermove', (e) => {
      this.pointer = toCanvas(e);
      if (this.mouseDown) {
        this.mouseSteer = Math.max(-1, Math.min(1, (this.pointer.x - canvas.width / 2) / 260));
      }
    });
    canvas.addEventListener('pointerdown', (e) => {
      this.pointer = toCanvas(e);
      this.mouseDown = true;
      this.mouseSteer = Math.max(-1, Math.min(1, (this.pointer.x - canvas.width / 2) / 260));
      if (this.onPointerTap) this.onPointerTap(this.pointer.x, this.pointer.y);
    });
    window.addEventListener('pointerup', () => {
      this.mouseDown = false;
      this.mouseSteer = 0;
    });
  }

  /** Current driving controls, merged from keyboard and mouse drag. */
  driving() {
    const left = this.keys.has('arrowleft') || this.keys.has('a');
    const right = this.keys.has('arrowright') || this.keys.has('d');
    const steer = (right ? 1 : 0) - (left ? 1 : 0) || this.mouseSteer;
    return {
      steer,
      gas: this.keys.has('arrowup') || this.keys.has('w') || this.mouseDown,
      brake: this.keys.has('arrowdown') || this.keys.has('s'),
      drift: this.keys.has('shift') || this.keys.has(' '),
    };
  }

  /** True once per press of any of `keys`. */
  consumePress(...keys) {
    for (const key of keys) {
      if (this.pressed.has(key)) {
        this.pressed.delete(key);
        return true;
      }
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }
}
