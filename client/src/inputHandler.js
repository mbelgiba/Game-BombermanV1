/* Input handler — keyboard for local 1 or 2 players + sends to server */
import { network } from './network.js';

// Key bindings per player slot
const BINDINGS = [
  // P1: WASD + Space
  { up:'KeyW', down:'KeyS', left:'KeyA', right:'KeyD', bomb:'Space' },
  // P2: Arrow keys + Enter
  { up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight', bomb:'Enter' },
  // P3: IJKL + U
  { up:'KeyI', down:'KeyK', left:'KeyJ', right:'KeyL', bomb:'KeyU' },
  // P4: Numpad 8456 + 5
  { up:'Numpad8', down:'Numpad2', left:'Numpad4', right:'Numpad6', bomb:'Numpad5' },
];

export class InputHandler {
  constructor() {
    this.pressed = new Set();
    this.playerIds = [];     // which player IDs this client controls
    this.localCount = 1;     // 1 or 2 players on this machine
    this.active = false;
    this.tickInterval = null;
    this.lastKeys = [];

    this._onKey = (e) => {
      if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.type === 'keydown') this.pressed.add(e.code);
      else this.pressed.delete(e.code);
    };
  }

  start(playerIds, localCount = 1) {
    this.playerIds = playerIds;
    this.localCount = localCount;
    this.active = true;
    this.lastKeys = playerIds.map(() => ({}));

    document.addEventListener('keydown', this._onKey, { passive: false });
    document.addEventListener('keyup',   this._onKey, { passive: false });

    // Send input at ~60fps
    this.tickInterval = setInterval(() => this._sendInputs(), 16);
  }

  stop() {
    this.active = false;
    document.removeEventListener('keydown', this._onKey);
    document.removeEventListener('keyup',   this._onKey);
    clearInterval(this.tickInterval);
  }

  _sendInputs() {
    if (!this.active) return;
    const inputs = [];

    for (let i = 0; i < this.localCount && i < this.playerIds.length; i++) {
      const binding = BINDINGS[i];
      const keys = {
        up:    this.pressed.has(binding.up),
        down:  this.pressed.has(binding.down),
        left:  this.pressed.has(binding.left),
        right: this.pressed.has(binding.right),
        bomb:  this.pressed.has(binding.bomb),
      };
      // Only send if changed
      const last = this.lastKeys[i] || {};
      const changed = Object.keys(keys).some(k => keys[k] !== last[k]);
      if (changed) {
        this.lastKeys[i] = { ...keys };
        inputs.push({ playerId: this.playerIds[i], keys });
      }
    }

    if (inputs.length > 0) {
      network.send({ type: 'INPUT', inputs });
    }
  }
}

export const inputHandler = new InputHandler();
