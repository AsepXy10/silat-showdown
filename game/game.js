// game.js — the fight itself: rounds, the timer, hit resolution, parry,
// hitstop, KO slow-mo, and the shot stager that poses the four screenshots.
//
// The loop runs at 60 frames a second. A frame is: read intents, step the
// fighters, resolve any strike that is active, step the effects, then draw
// the stage, the fighters, the effects and the HUD — in that order.

import { Fighter, GROUND_Y } from './fighter.js';
import { MOVES } from './moves.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { drawStage } from './stage.js';
import { Fx, drawFighter, drawHUD, drawBanner, drawTitle, drawWinScreen, drawPaused } from './render.js';

const W = 1280;
const H = 720;
const ROUND_SECONDS = 60;
const FPS = 60;

// Phases: title -> intro -> fight -> roundEnd -> (intro | matchEnd).
// matchEnd -> intro (rematch). Paused overlays fight.
const PHASES = ['title', 'intro', 'fight', 'roundEnd', 'matchEnd'];

export class SilatGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input();
    this.audio = new AudioEngine();
    this.fx = new Fx();
    this.p1 = new Fighter('bara', 430, 1);
    this.p2 = new Fighter('wulan', 850, -1);
    this.phase = 'title';
    this.phaseFrame = 0;
    this.round = 1;
    this.timerFrames = ROUND_SECONDS * FPS;
    this.hitstop = 0;
    this.slowmo = 0;
    this.shake = 0;
    this.paused = false;
    this.frozen = false; // shot staging: pose and hold the frame
    this.banner = null; // { text, sub, color, until }
    this.t = 0; // global frame counter, drives idle motion and lanterns
    this.mouse = { x: 0, y: 0 };
    this.attachMouse(canvas);
    this.shot = new URLSearchParams(window.location.search).get('shot');
    this.shotFreezeAt = 0; // game frame at which a posed shot freezes
    this.shotReadyFn = null;
    this.setupShot();
    this.lastTime = 0;
    this.accumulator = 0;
  }

  get timerSeconds() {
    return Math.ceil(this.timerFrames / FPS);
  }

  attachMouse(canvas) {
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * W;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * H;
    });
    canvas.addEventListener('click', () => {
      this.audio.ensure();
      if (this.phase === 'title') this.startMatch();
      else if (this.phase === 'matchEnd') {
        if (this.mouse.x >= 540 && this.mouse.x <= 740 && this.mouse.y >= 460 && this.mouse.y <= 516) {
          this.startMatch();
        }
      }
    });
  }

  setPhase(next) {
    this.phase = next;
    this.phaseFrame = 0;
  }

  showBanner(text, sub, color, frames) {
    this.banner = { text, sub, color, until: this.t + frames };
  }

  startMatch() {
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.startRound();
    this.audio.ensure();
    this.audio.startMurmur();
  }

  startRound() {
    this.p1.reset(430, 1);
    this.p2.reset(850, -1);
    this.timerFrames = ROUND_SECONDS * FPS;
    this.hitstop = 0;
    this.slowmo = 0;
    this.fx = new Fx();
    this.setPhase('intro');
    this.showBanner(`RONDE ${this.round}`, 'Siap…', '#ffffff', 70);
    this.audio.roundBell();
  }

  endRound(winner, reason) {
    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') return;
    winner.roundsWon += 1;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    if (loser.state !== 'ko') loser.setState('ko');
    winner.setState('win');
    this.slowmo = 45; // KO slow motion on the final hit.
    this.shake = 14;
    this.audio.gong();
    this.showBanner(reason === 'timeout' ? 'WAKTU HABIS' : 'K.O.', `${winner.name} merebut ronde ${this.round}`, '#ffd23e', 110);
    this.setPhase('roundEnd');
  }

  // One strike connecting: parry, block, knockdown or a clean hit.
  resolveStrike(attacker, defender) {
    const move = MOVES[attacker.key][attacker.move];
    if (!move || attacker.moveHitDone) return;
    if (attacker.gapTo(defender) > move.range) return;
    // A strike only lands while the defender is in front of the attacker.
    const facingOk = Math.sign(defender.x - attacker.x) === attacker.facing || defender.x === attacker.x;
    if (!facingOk) return;

    const isJurusHit = attacker.move === 'jurus';
    if (isJurusHit) {
      if (attacker.jurusHits >= move.hits) return;
      if (attacker.moveFrame < attacker.nextJurusHitAt) return;
      attacker.nextJurusHitAt += move.hitEvery;
      attacker.jurusHits += 1;
    } else {
      attacker.moveHitDone = true;
    }

    const defenderFreshBlock = defender.blocking && defender.parryFrames > 0;
    const parryable = move.flash > 0; // only flashed wind-ups can be parried
    if (defenderFreshBlock && parryable) {
      // The defender read the flash and blocked at the right moment: the
      // ATTACKER staggers, the defender keeps the meter and the punish.
      attacker.setState('stagger');
      attacker.move = null;
      defender.gainMeter(20);
      this.fx.ring(defender.x, GROUND_Y - 90, '#7ee7ff');
      this.fx.text(defender.x, GROUND_Y - 170, 'PARRY!', '#7ee7ff', 34);
      this.hitstop = 10;
      this.shake = 6;
      this.audio.parry();
      return;
    }

    if (defender.blocking || defender.state === 'blockstun') {
      const result = defender.applyHit(move, { chip: true });
      if (result === 'block') {
        this.fx.spark(defender.frontEdge(), GROUND_Y - 90, false, '#7ee7ff');
        this.hitstop = 3;
        this.audio.block();
        attacker.gainMeter(move.meter * 0.5);
      }
      return;
    }

    const result = defender.applyHit(move, { knockdown: move.knockdown });
    const heavy = move.damage >= 13 || isJurusHit;
    this.fx.spark(defender.frontEdge(), GROUND_Y - 90, heavy, heavy ? '#ffb347' : '#ffd23e');
    if (result === 'down') this.fx.dust(defender.x, GROUND_Y, 10);
    this.hitstop = heavy ? 8 : 4;
    this.shake = heavy ? 9 : 3;
    this.audio.hit(heavy);
    attacker.gainMeter(move.meter);
    defender.gainMeter(move.meter * 0.6);
    attacker.attackLanded = true;
    if (result === 'ko') {
      this.endRound(attacker, 'ko');
    }
  }

  stepFighters() {
    const i1 = this.input.intent('p1', !this.p1.busy && this.p1.onGround);
    const i2 = this.input.intent('p2', !this.p2.busy && this.p2.onGround);
    this.p1.update(i1, this.p2, this.fx);
    this.p2.update(i2, this.p1, this.fx);
    // Strikes resolve after both bodies moved.
    if (this.p1.striking()) this.resolveStrike(this.p1, this.p2);
    if (this.p2.striking()) this.resolveStrike(this.p2, this.p1);
  }

  step() {
    this.t += 1;
    this.input.tick();

    // Posed screenshot: freeze the simulation at a fixed game frame, so
    // the attack pose and the hit reaction are exactly as staged.
    if (this.shotReadyFn && this.t >= this.shotFreezeAt) {
      const fn = this.shotReadyFn;
      this.shotReadyFn = null;
      fn();
    }

    // Global keys.
    if (this.input.wasPressed('Escape') && (this.phase === 'fight' || this.paused)) {
      this.paused = !this.paused;
    }
    if (this.input.wasPressed('Enter') && this.phase === 'title') this.startMatch();
    if (this.input.wasPressed('KeyR') && this.phase === 'matchEnd') this.startMatch();
    if (this.input.wasPressed('Enter') || this.input.wasPressed('KeyF') || this.input.wasPressed('Comma')) {
      this.audio.ensure();
    }

    if (this.paused) { this.input.endFrame(); return; }
    if (this.frozen) { this.input.endFrame(); return; }

    this.phaseFrame += 1;
    if (this.banner && this.t > this.banner.until) this.banner = null;

    switch (this.phase) {
      case 'title': {
        // The two fighters idle in stance behind the title.
        this.p1.update(this.input.held('p1'), this.p2, this.fx);
        this.p2.update(this.input.held('p2'), this.p1, this.fx);
        break;
      }
      case 'intro': {
        if (this.phaseFrame === 1) this.audio.roundBell();
        if (this.phaseFrame === 40) this.showBanner('BERTARUNG!', '', '#ff5d5d', 40);
        if (this.phaseFrame >= 78) this.setPhase('fight');
        break;
      }
      case 'fight': {
        if (this.hitstop > 0) {
          this.hitstop -= 1;
          break;
        }
        // KO slow motion: step the world every third frame.
        if (this.slowmo > 0) {
          this.slowmo -= 1;
          if (this.slowmo % 3 !== 0) break;
        }
        this.timerFrames -= 1;
        if (this.timerFrames <= 0) {
          const winner = this.p1.health === this.p2.health
            ? (this.p1.x < this.p2.x ? this.p1 : this.p2)
            : (this.p1.health > this.p2.health ? this.p1 : this.p2);
          this.endRound(winner, 'timeout');
          break;
        }
        this.stepFighters();
        break;
      }
      case 'roundEnd': {
        if (this.slowmo > 0) {
          this.slowmo -= 1;
          if (this.slowmo % 3 !== 0) break;
        }
        this.p1.update({ left: false, right: false, jump: false, block: false }, this.p2, this.fx);
        this.p2.update({ left: false, right: false, jump: false, block: false }, this.p1, this.fx);
        if (this.phaseFrame >= 130) {
          if (this.p1.roundsWon >= 2 || this.p2.roundsWon >= 2) {
            this.setPhase('matchEnd');
          } else {
            this.round += 1;
            this.startRound();
          }
        }
        break;
      }
      case 'matchEnd': {
        this.p1.update({ left: false, right: false, jump: false, block: false }, this.p2, this.fx);
        this.p2.update({ left: false, right: false, jump: false, block: false }, this.p1, this.fx);
        break;
      }
      default:
        break;
    }

    this.fx.update();
    if (this.shake > 0) this.shake -= 1;
    this.input.endFrame();
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    drawStage(ctx, this.t);
    if (this.phase !== 'title') {
      drawFighter(ctx, this.p1, this.t);
      drawFighter(ctx, this.p2, this.t);
    } else {
      // Title screen: the fighters stand in the ring behind the text.
      drawFighter(ctx, this.p1, this.t);
      drawFighter(ctx, this.p2, this.t);
    }
    this.fx.draw(ctx);
    ctx.restore();

    if (this.phase !== 'title') drawHUD(ctx, this, this.t);
    if (this.phase === 'title') drawTitle(ctx, this.t);
    if (this.phase === 'matchEnd') drawWinScreen(ctx, this, this.t);
    if (this.paused) drawPaused(ctx);
    if (this.banner && this.phase !== 'title' && this.phase !== 'matchEnd') {
      drawBanner(ctx, this.banner.text, this.banner.sub, this.banner.color);
    }
  }

  frame(now) {
    const dt = Math.min(100, now - (this.lastTime || now));
    this.lastTime = now;
    this.accumulator += dt;
    // Fixed 60 fps steps, so the fight plays the same on any display.
    while (this.accumulator >= 1000 / FPS) {
      this.accumulator -= 1000 / FPS;
      this.step();
    }
    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------------------------------------------------------- shot staging
  // ?shot=start|play|clash|end poses the game for one screenshot, then sets
  // window.__shotReady and freezes the simulation so the capture is stable.
  setupShot() {
    if (!this.shot) return;
    const ready = () => {
      // Re-spawn the posed moment's effects right at the freeze, then step
      // them a few frames so sparks have spread and the ring has opened —
      // the freeze stops the world, so they hold that shape in the capture.
      if (this.shot === 'play') {
        this.fx.spark(640, GROUND_Y - 100, true, '#ffb347');
        this.fx.text(640, GROUND_Y - 200, '13', '#ffd23e', 30);
      } else if (this.shot === 'clash') {
        this.fx.spark(600, GROUND_Y - 100, true, '#7ee7ff');
        this.fx.ring(640, GROUND_Y - 90, '#7ee7ff');
        this.fx.text(640, GROUND_Y - 210, 'JURUS BULAN!', '#7ee7ff', 34);
      }
      for (let i = 0; i < 8; i += 1) this.fx.update();
      window.__shotReady = true;
      this.frozen = true;
    };
    this.shotReadyFn = ready;
    if (this.shot === 'start') {
      this.p1.reset(430, 1);
      this.p2.reset(850, -1);
      this.setPhase('title');
      this.shotFreezeAt = 10;
    } else if (this.shot === 'play') {
      this.startMatch();
      this.setPhase('fight');
      this.banner = null; // no intro banner over the posed moment
      this.p1.health = 72;
      this.p2.health = 64;
      this.p1.x = 560;
      this.p2.x = 660;
      this.p1.meter = 42;
      this.p2.meter = 55;
      // Pose the moment a heavy roundhouse lands: Bara mid-kick, Wulan
      // reeling. (Sparks and the damage number are spawned at the freeze.)
      this.p1.startAttack('heavy');
      this.p1.moveFrame = 18;
      this.p2.setState('hit');
      this.p2.stunFrames = 999; // hold the reaction until the freeze
      this.shotFreezeAt = 6;
    } else if (this.shot === 'clash') {
      this.startMatch();
      this.setPhase('fight');
      this.banner = null; // no intro banner over the posed moment
      this.p1.health = 58;
      this.p2.health = 81;
      this.p1.x = 500;
      this.p2.x = 680;
      this.p1.meter = 30;
      this.p2.meter = 100;
      // Jurus Bulan firing: Wulan's staff whirlwind, Bara caught in it.
      this.p2.startAttack('jurus');
      this.p2.moveFrame = 20;
      this.p2.jurusHits = 1;
      this.p2.meter = 100; // staged: the meter reads full while the Jurus fires
      this.p1.setState('hit');
      this.p1.stunFrames = 999; // hold the reaction until the freeze
      this.shotFreezeAt = 6;
    } else if (this.shot === 'end') {
      this.startMatch();
      this.p1.roundsWon = 2;
      this.p2.roundsWon = 1;
      this.p2.health = 0;
      this.p2.setState('ko');
      this.p2.x = 860;
      this.p1.setState('win');
      this.p1.x = 420;
      this.setPhase('matchEnd');
      this.shotFreezeAt = 10;
    }
  }

  // Readable state for the play-test driver (and for debugging in a console).
  debugState() {
    return {
      phase: this.phase,
      round: this.round,
      timer: this.timerSeconds,
      p1: { hp: this.p1.health, state: this.p1.state, x: Math.round(this.p1.x), meter: Math.round(this.p1.meter), wins: this.p1.roundsWon },
      p2: { hp: this.p2.health, state: this.p2.state, x: Math.round(this.p2.x), meter: Math.round(this.p2.meter), wins: this.p2.roundsWon },
      paused: this.paused,
    };
  }
}
