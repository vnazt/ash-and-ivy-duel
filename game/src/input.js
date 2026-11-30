// ASH & IVY — the single source of input state. The game loop reads the
// keyboard and the mouse from here and nowhere else: held keys as a mask per
// player, and title-screen button clicks as named actions. Key handling is
// edge-safe (the sim detects rising edges itself from the held masks).
import { IN } from './combat.js';

// Player 1: A/D move, W jump, S block, F jab, G heavy, H special.
// Player 2: arrows move/jump, Down block, K jab, L heavy, ; special.
const KEYMAP = {
  KeyA: [0, IN.LEFT], KeyD: [0, IN.RIGHT], KeyW: [0, IN.JUMP], KeyS: [0, IN.BLOCK],
  KeyF: [0, IN.JAB], KeyG: [0, IN.HEAVY], KeyH: [0, IN.SPECIAL],
  ArrowLeft: [1, IN.LEFT], ArrowRight: [1, IN.RIGHT], ArrowUp: [1, IN.JUMP], ArrowDown: [1, IN.BLOCK],
  KeyK: [1, IN.JAB], KeyL: [1, IN.HEAVY], Semicolon: [1, IN.SPECIAL],
};

export class Input {
  constructor(canvas) {
    this.held = [0, 0];
    this.pressedKeys = new Set();
    this.clicks = []; // {x, y} in canvas pixels, consumed by the loop
    this.onKey = null; // (code) => void, for UI keys (Enter, Escape)
    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') e.preventDefault();
      const map = KEYMAP[e.code];
      if (map) this.held[map[0]] |= map[1];
      if (!e.repeat) {
        this.pressedKeys.add(e.code);
        if (this.onKey) this.onKey(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      const map = KEYMAP[e.code];
      if (map) this.held[map[0]] &= ~map[1];
      this.pressedKeys.delete(e.code);
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
    });
    window.addEventListener('blur', () => { this.held = [0, 0]; });
  }

  mask(player) { return this.held[player]; }

  /** Take and clear the queued clicks. */
  takeClicks() {
    const c = this.clicks;
    this.clicks = [];
    return c;
  }
}
