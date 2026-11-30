// input.js — one keyboard, two fighters.
//
// Each player has a key map. This module tracks which keys are down, which
// were pressed on this exact frame, and keeps a short buffer (6 frames) so
// an attack pressed a moment too early still comes out when the fighter is
// free — the difference between a game that feels broken and one that
// feels responsive.

const BUFFER_FRAMES = 6;

export const PLAYER_KEYS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    jab: 'KeyF', heavy: 'KeyG', jurus: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    jab: 'Comma', heavy: 'Period', jurus: 'Slash',
  },
};

export class Input {
  constructor() {
    this.down = new Set(); // key codes currently held
    this.pressed = new Set(); // key codes pressed on this frame
    this.buffer = { p1: [], p2: [] }; // { action, frame } per player
    this.frame = 0;
    this.onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.down.add(e.code);
        this.pressed.add(e.code);
      }
    };
    this.onKeyUp = (e) => this.down.delete(e.code);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  // Called once per game frame, before the fighters update.
  tick() {
    this.frame += 1;
    for (const player of ['p1', 'p2']) {
      const map = PLAYER_KEYS[player];
      for (const action of ['jab', 'heavy', 'jurus']) {
        if (this.pressed.has(map[action])) {
          this.buffer[player].push({ action, frame: this.frame });
        }
      }
      this.buffer[player] = this.buffer[player].filter(
        (entry) => this.frame - entry.frame <= BUFFER_FRAMES,
      );
    }
  }

  // Held keys as a per-player intent object for this frame.
  held(player) {
    const map = PLAYER_KEYS[player];
    return {
      left: this.down.has(map.left),
      right: this.down.has(map.right),
      jump: this.down.has(map.jump),
      block: this.down.has(map.block),
      crouch: this.down.has(map.block),
      jab: false, heavy: false, jurus: false,
    };
  }

  // Resolve one frame of intent: held movement plus the oldest buffered
  // attack press, if any. A buffered press is consumed only when the
  // fighter can act — otherwise it waits out its 6 frames instead of
  // being eaten by hitstun or blockstun.
  intent(player, canAct = true) {
    const out = this.held(player);
    const queue = this.buffer[player];
    if (canAct && queue.length > 0) {
      const next = queue.shift();
      out[next.action] = true;
    }
    return out;
  }

  // One-shot keys that are not attacks: Enter to start, R to rematch,
  // Escape to pause. True only on the frame they were pressed.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Clear the per-frame pressed set. Called at the end of each game frame.
  endFrame() {
    this.pressed.clear();
  }

  // Feed a synthetic key event (used by the shot stager and the play-test).
  feed(code, isDown) {
    if (isDown) {
      if (!this.down.has(code)) this.pressed.add(code);
      this.down.add(code);
    } else {
      this.down.delete(code);
    }
  }
}
