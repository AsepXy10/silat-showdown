// fighter.js — one duellist: body, state machine and physics.
//
// A fighter is always in exactly one state. Attacks, blocks and jumps are
// requests the state machine accepts or refuses; the game loop (game.js)
// owns hit resolution, rounds and the timer. This file only knows how a
// body moves, stands and falls.

import { MOVES, FIGHTER_DEFS } from './moves.js';

export const GROUND_Y = 620;
export const STAGE_LEFT = 70;
export const STAGE_RIGHT = 1210;
const GRAVITY = 0.85;

// States a fighter can be in. 'attack' covers every strike; the move id
// and the frame inside the move say which pose to draw.
export const STATES = [
  'idle', 'walk', 'jump', 'crouch', 'block',
  'attack', 'hit', 'blockstun', 'stagger', 'down', 'ko', 'win',
];

export class Fighter {
  constructor(defKey, x, facing) {
    this.def = FIGHTER_DEFS[defKey];
    this.key = defKey;
    this.name = this.def.name;
    this.spawnX = x;
    this.spawnFacing = facing;
    this.reset(x, facing);
    this.roundsWon = 0;
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = faces right, -1 = faces left
    this.state = 'idle';
    this.frame = 0; // frames spent in the current state
    this.health = 100;
    this.meter = 0;
    this.move = null; // move id while state === 'attack'
    this.moveFrame = 0; // frames spent inside the current move
    this.moveHitDone = false; // single-hit moves land once
    this.jurusHits = 0; // multi-hit specials land several times
    this.nextJurusHitAt = 0;
    this.jurusUsed = false; // one special per round, at most
    this.blockFrame = 0; // frames spent holding block
    this.parryFrames = 0; // fresh-block window: a heavy caught here is parried
    this.attackLanded = false;
    this.airborne = false;
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }
  get onGround() { return this.y >= GROUND_Y; }
  get blocking() { return this.state === 'block'; }
  get busy() {
    return ['attack', 'hit', 'blockstun', 'stagger', 'down', 'ko', 'win'].includes(this.state);
  }

  setState(next) {
    if (this.state === next) return;
    this.state = next;
    this.frame = 0;
    if (next === 'block') this.parryFrames = 10;
  }

  frontEdge() {
    return this.x + this.facing * (this.width / 2);
  }

  // Distance between the two fighters' front edges, always positive.
  gapTo(foe) {
    return Math.abs(this.frontEdge() - foe.frontEdge());
  }

  startAttack(moveId) {
    const move = MOVES[this.key][moveId];
    if (!move) return false;
    if (moveId === 'jurus') {
      if (this.meter < 100 || this.jurusUsed) return false;
      this.meter = 0;
      this.jurusUsed = true;
      this.jurusHits = 0;
      this.nextJurusHitAt = move.startup;
    }
    this.move = moveId;
    this.moveFrame = 0;
    this.moveHitDone = false;
    this.attackLanded = false;
    this.setState('attack');
    return true;
  }

  // Called by the game loop when a strike connects.
  applyHit(move, opts) {
    const { chip = false, knockdown = false } = opts;
    if (chip) {
      this.health = Math.max(0, this.health - move.chip);
      this.setState('blockstun');
      this.frame = 0;
      this.stunFrames = move.blockstun;
      return 'block';
    }
    this.health = Math.max(0, this.health - move.damage);
    this.x += this.facing * -move.knock * 1.6;
    if (this.health <= 0) {
      this.setState('ko');
      return 'ko';
    }
    if (knockdown) {
      this.setState('down');
      this.stunFrames = 52;
      return 'down';
    }
    this.setState('hit');
    this.stunFrames = move.hitstun;
    return 'hit';
  }

  gainMeter(amount) {
    if (this.jurusUsed) return;
    this.meter = Math.min(100, this.meter + amount);
  }

  // One frame of body update. `input` is this fighter's resolved intent for
  // the frame: { left, right, jump, block, jab, heavy, sweep, jurus }.
  // `foe` is the other fighter, for facing and separation.
  update(input, foe, fx) {
    this.frame += 1;
    if (this.parryFrames > 0) this.parryFrames -= 1;

    // Always face the opponent while standing on the ground.
    if (this.onGround && this.state !== 'ko' && this.state !== 'down') {
      this.facing = foe.x >= this.x ? 1 : -1;
    }

    switch (this.state) {
      case 'idle':
      case 'walk': {
        if (input.block) { this.setState('block'); break; }
        if (input.jump && this.onGround) {
          this.vy = this.def.jumpVel;
          this.airborne = true;
          this.setState('jump');
          break;
        }
        if (input.jab) { this.startAttack(input.crouch ? 'sweep' : 'jab'); break; }
        if (input.heavy) { this.startAttack('heavy'); break; }
        if (input.jurus) { this.startAttack('jurus'); break; }
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir !== 0) {
          this.setState('walk');
          this.x += dir * this.def.walkSpeed;
        } else {
          this.setState('idle');
        }
        break;
      }
      case 'block': {
        this.blockFrame += 1;
        if (!input.block) { this.setState('idle'); break; }
        if (input.jab) { this.startAttack('sweep'); break; }
        break;
      }
      case 'jump': {
        // Air control is slight; attacks wait until landing.
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        this.x += dir * this.def.walkSpeed * 0.55;
        break;
      }
      case 'attack': {
        const move = MOVES[this.key][this.move];
        this.moveFrame += 1;
        // Lunge forward during the wind-up and the active frames.
        if (this.moveFrame <= move.startup + move.active) {
          this.x += this.facing * move.lunge * 0.22;
        }
        const total = move.startup + move.active + move.recovery;
        if (this.moveFrame >= total) {
          this.move = null;
          this.setState('idle');
        }
        break;
      }
      case 'hit':
      case 'blockstun': {
        if (this.frame >= this.stunFrames) this.setState('idle');
        break;
      }
      case 'stagger': {
        if (this.frame >= 45) this.setState('idle');
        break;
      }
      case 'down': {
        if (this.frame >= this.stunFrames) this.setState('idle');
        break;
      }
      case 'ko':
      case 'win':
        break;
      default:
        this.setState('idle');
    }

    // Gravity and the floor.
    if (!this.onGround || this.vy !== 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        if (this.airborne) {
          this.airborne = false;
          if (this.state === 'jump') {
            this.setState('idle');
            if (fx) fx.dust(this.x, GROUND_Y, 6);
          }
        }
      }
    }

    // Stay inside the ring, and never walk through the other fighter.
    this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));
    const minGap = (this.width + foe.width) / 2 + 4;
    const gap = foe.x - this.x;
    if (Math.abs(gap) < minGap && this.onGround && foe.onGround) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.x -= dir * push;
      foe.x += dir * push;
    }
  }

  // Pose progress 0..1 through the current attack, for the renderer.
  attackProgress() {
    if (this.state !== 'attack' || !this.move) return 0;
    const move = MOVES[this.key][this.move];
    const total = move.startup + move.active + move.recovery;
    return Math.min(1, this.moveFrame / total);
  }

  // Is the attack in its wind-up flash right now (heavy moves only)?
  flashing() {
    if (this.state !== 'attack' || !this.move) return false;
    const move = MOVES[this.key][this.move];
    if (!move.flash) return false;
    return this.moveFrame > move.startup - move.flash && this.moveFrame <= move.startup;
  }

  // Is the attack in its active (can-hit) frames right now?
  striking() {
    if (this.state !== 'attack' || !this.move) return false;
    const move = MOVES[this.key][this.move];
    return this.moveFrame > move.startup && this.moveFrame <= move.startup + move.active;
  }
}
