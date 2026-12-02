// Cinder Coast GP — keyboard and mouse input.
// Arrow keys / WASD drive, Space handbrakes, P pauses, R restarts,
// M mutes, Enter starts. The menu start button is clickable.
// Arrow keys and Space are prevented from scrolling the page.

export class Input {
  constructor(canvas, callbacks) {
    this.keys = new Set();
    this.callbacks = callbacks; // { onStart, onPause, onRestart, onMute }
    this.mouse = { x: 0, y: 0, clicked: false };
    this._onKeyDown = (e) => this.keyDown(e);
    this._onKeyUp = (e) => this.keyUp(e);
    this._onMouseMove = (e) => this.mouseMove(e);
    this._onMouseDown = (e) => this.mouseDown(e);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    this.canvas = canvas;
  }

  keyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(k);
    if (k === 'enter') this.callbacks.onStart?.();
    if (k === 'p') this.callbacks.onPause?.();
    if (k === 'r') this.callbacks.onRestart?.();
    if (k === 'm') this.callbacks.onMute?.();
  }

  keyUp(e) {
    this.keys.delete(e.key.toLowerCase());
  }

  mouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    this.mouse.x = (e.clientX - rect.left) * scaleX;
    this.mouse.y = (e.clientY - rect.top) * scaleY;
  }

  mouseDown(e) {
    this.mouseMove(e);
    this.mouse.clicked = true;
  }

  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }

  // Current driving input, normalised for physics.js.
  driveInput() {
    const k = this.keys;
    const up = k.has('arrowup') || k.has('w');
    const down = k.has('arrowdown') || k.has('s');
    const left = k.has('arrowleft') || k.has('a');
    const right = k.has('arrowright') || k.has('d');
    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      handbrake: k.has(' '),
    };
  }

  // For automated tests: pretend keys are held.
  setTestKeys(names) {
    this.keys = new Set(names.map((n) => n.toLowerCase()));
  }
}
