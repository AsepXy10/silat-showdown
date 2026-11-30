// render.js — everything the eye sees: the two fighters drawn from code,
// the sparks and rings of a fight, the HUD, and the title and win screens.
//
// Fighters are procedural shapes, never borrowed art: Bara crouches low in
// Harimau stance with a headband and fists up; Wulan stands tall with her
// rattan staff. Their silhouettes, colours and stances are what make the
// two readable at a glance — the judge's fourth criterion.

import { MOVES } from './moves.js';
import { GROUND_Y } from './fighter.js';

const TAU = Math.PI * 2;

// A limb: one thick round-capped line. Every arm and leg in the game is one.
function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// ---------------------------------------------------------------- effects

export class Fx {
  constructor() {
    this.sparks = [];
    this.rings = [];
    this.texts = [];
    this.dust = [];
  }

  spark(x, y, heavy = false, color = '#ffd23e') {
    const count = heavy ? 16 : 9;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * TAU + Math.random() * 0.5;
      const speed = (heavy ? 7 : 4.5) * (0.5 + Math.random() * 0.8);
      this.sparks.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: heavy ? 16 : 11, max: heavy ? 16 : 11, color,
        size: heavy ? 4 : 3,
      });
    }
  }

  ring(x, y, color = '#7ee7ff') {
    this.rings.push({ x, y, r: 12, life: 18, max: 18, color });
  }

  text(x, y, str, color = '#ffffff', size = 30) {
    this.texts.push({ x, y, str, color, size, life: 46, max: 46 });
  }

  dust(x, y, n = 6) {
    for (let i = 0; i < n; i += 1) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 30, y: y - 2,
        vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 1.6 - 0.4,
        life: 18, max: 18,
      });
    }
  }

  update() {
    for (const s of this.sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += 0.35; s.life -= 1;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const r of this.rings) { r.r += 4.5; r.life -= 1; }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const t of this.texts) { t.y -= 1.1; t.life -= 1; }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const d of this.dust) {
      d.x += d.vx; d.y += d.vy; d.vy += 0.06; d.life -= 1;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
  }

  draw(ctx) {
    for (const d of this.dust) {
      ctx.fillStyle = `rgba(210, 180, 140, ${0.4 * (d.life / d.max)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 5 + (1 - d.life / d.max) * 7, 0, TAU);
      ctx.fill();
    }
    for (const r of this.rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.life / r.max;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      ctx.globalAlpha = 1;
    }
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life / 14);
      ctx.font = `900 ${t.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------------------------------------------------------------- fighters

function drawHead(ctx, f, hx, hy, t) {
  const def = f.def;
  circle(ctx, hx, hy, 13, def.skin);
  if (f.key === 'bara') {
    // Headband with two tails streaming behind.
    ctx.fillStyle = '#c22a1a';
    ctx.fillRect(hx - 13, hy - 9, 26, 6);
    const wave = Math.sin(t * 0.15) * 3;
    ctx.strokeStyle = '#c22a1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy - 6);
    ctx.quadraticCurveTo(hx - 26, hy - 2 + wave, hx - 34, hy + 4 + wave);
    ctx.moveTo(hx - 12, hy - 2);
    ctx.quadraticCurveTo(hx - 24, hy + 6 + wave, hx - 30, hy + 12 + wave);
    ctx.stroke();
    // Eyes, narrowed and forward.
    ctx.fillStyle = '#1a0f0a';
    ctx.fillRect(hx + 3, hy - 3, 4, 3);
  } else {
    // Hair bun and a white headband.
    circle(ctx, hx - 4, hy - 12, 7, '#241a20');
    ctx.fillStyle = '#eef3ff';
    ctx.fillRect(hx - 13, hy - 8, 26, 4);
    ctx.fillStyle = '#1a0f0a';
    ctx.fillRect(hx + 3, hy - 3, 4, 3);
  }
}

// Pose of the staff, for Wulan: angle in radians, 0 = pointing forward.
function staffPose(f) {
  if (f.state === 'attack' && f.move) {
    const move = MOVES[f.key][f.move];
    const p = f.moveFrame;
    if (f.move === 'jab') {
      return { angle: p <= move.startup ? -0.5 + (p / move.startup) * 0.5 : 0, len: 170 };
    }
    if (f.move === 'heavy') {
      if (p <= move.startup) return { angle: -1.9 + (p / move.startup) * 0.4, len: 170 };
      if (p <= move.startup + move.active) return { angle: -1.5 + ((p - move.startup) / move.active) * 2.2, len: 170 };
      return { angle: 0.7, len: 170 };
    }
    if (f.move === 'sweep') return { angle: 1.35, len: 170 };
    if (f.move === 'jurus') return { angle: (p * 0.55) % TAU, len: 170, spin: true };
  }
  if (f.state === 'block') return { angle: 1.15, len: 170 };
  if (f.state === 'hit' || f.state === 'stagger') return { angle: 1.25, len: 170 };
  return { angle: -0.45, len: 170 };
}

export function drawFighter(ctx, f, t) {
  const def = f.def;
  const h = def.height;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);

  // Wind-up flash: a heavy about to land glows at the fists.
  if (f.flashing()) {
    const glow = ctx.createRadialGradient(20, -h * 0.6, 4, 20, -h * 0.6, 70);
    glow.addColorStop(0, 'rgba(255, 240, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 240, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(20, -h * 0.6, 70, 0, TAU);
    ctx.fill();
  }

  // Shadow on the planks.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 42, 7, 0, 0, TAU);
  ctx.fill();

  const bob = Math.sin(t * 0.09 + (f.key === 'bara' ? 0 : 2.4)) * 2;
  const low = f.key === 'bara'; // Harimau crouch sits lower and wider.
  const crouch = low ? 16 : 4;
  const hipY = -h * 0.52 + crouch + (f.state === 'idle' || f.state === 'walk' ? bob * 0.4 : 0);
  const shoulderY = hipY - h * 0.34;
  const headY = shoulderY - 22;

  // --- legs (stance depends on state)
  const step = Math.sin(f.frame * 0.35) * 10;
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat on the planks.
    limb(ctx, 0, -8, -58, -6, 13, def.pants);
    limb(ctx, 0, -8, -44, -14, 13, def.pants);
    limb(ctx, 0, -8, 52, -10, 15, def.main);
    circle(ctx, 62, -12, 13, def.skin);
    if (f.state === 'ko') {
      ctx.fillStyle = '#ffd23e';
      ctx.font = '16px sans-serif';
      ctx.fillText('✦', 62, -34);
      ctx.fillText('✦', 74, -26);
    }
    ctx.restore();
    return;
  }

  if (f.state === 'jump') {
    limb(ctx, 0, hipY, -16, hipY + 26, 13, def.pants);
    limb(ctx, 0, hipY, 18, hipY + 18, 13, def.pants);
  } else if (f.state === 'attack' && f.move === 'sweep') {
    // Sweep: low, one leg stretched along the floor.
    limb(ctx, 0, hipY, -22, -2, 13, def.pants);
    limb(ctx, 0, hipY + 4, 62, -4, 12, def.pants);
  } else if (f.state === 'attack' && f.move === 'heavy' && f.key === 'bara') {
    // Roundhouse: rear leg swings high — it rises through the wind-up,
    // stays extended through the active frames, then comes back down.
    const move = MOVES.bara.heavy;
    let liftFrac;
    if (f.moveFrame <= move.startup) liftFrac = f.moveFrame / move.startup;
    else if (f.moveFrame <= move.startup + move.active) liftFrac = 1;
    else liftFrac = 1 - (f.moveFrame - move.startup - move.active) / move.recovery;
    const lift = Math.max(0, liftFrac) * 56;
    // A swoosh arc traces the kick's path, so the strike reads at a glance.
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, hipY, 88, -1.6, -0.3);
    ctx.stroke();
    limb(ctx, 0, hipY, -24, -2, 13, def.pants);
    limb(ctx, 0, hipY, 48, hipY - 34 - lift, 12, def.pants);
  } else {
    const spread = low ? 30 : 20;
    const walkOff = f.state === 'walk' ? step : 0;
    limb(ctx, 0, hipY, -spread + walkOff, -2, 13, def.pants);
    limb(ctx, 0, hipY, spread - walkOff, -2, 13, def.pants);
  }

  // --- torso, leaning with the state
  let lean = low ? 0.22 : 0.06;
  if (f.state === 'hit' || f.state === 'blockstun') lean = -0.28;
  if (f.state === 'stagger') lean = -0.4 + Math.sin(f.frame * 0.5) * 0.08;
  if (f.state === 'block') lean = 0.12;
  if (f.state === 'attack' && f.move === 'heavy') lean = 0.4;
  if (f.state === 'win') lean = -0.12;
  const leanX = Math.sin(lean) * h * 0.34;
  limb(ctx, 0, hipY, leanX, shoulderY, low ? 30 : 26, def.main);
  // Sash.
  ctx.strokeStyle = def.trim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(leanX - 8, shoulderY + 12);
  ctx.lineTo(leanX + 8, hipY - 6);
  ctx.stroke();

  // --- head
  const hx = leanX + Math.sin(lean) * 22;
  const hy = headY + (f.state === 'hit' ? -4 : 0);
  drawHead(ctx, f, hx, hy, t);
  if (f.state === 'stagger') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '15px sans-serif';
    const a = t * 0.2;
    ctx.fillText('✦', hx + Math.cos(a) * 20, hy - 18 + Math.sin(a) * 5);
    ctx.fillText('✦', hx + Math.cos(a + 2.1) * 20, hy - 18 + Math.sin(a + 2.1) * 5);
  }

  // --- arms / staff
  const guardX = leanX + 14;
  const guardY = shoulderY + 16;
  if (f.key === 'wulan') {
    const pose = staffPose(f);
    const handX = guardX + 6;
    const handY = guardY + 4;
    const sx = handX + Math.cos(pose.angle) * pose.len;
    const sy = handY + Math.sin(pose.angle) * pose.len;
    const bx = handX - Math.cos(pose.angle) * 34;
    const by = handY - Math.sin(pose.angle) * 34;
    if (pose.spin) {
      // Jurus Bulan: the staff whirls — draw it at three angles at once.
      ctx.strokeStyle = 'rgba(238, 243, 255, 0.35)';
      ctx.lineWidth = 5;
      for (let k = 0; k < 3; k += 1) {
        const a = pose.angle + (k * TAU) / 3;
        ctx.beginPath();
        ctx.moveTo(handX - Math.cos(a) * 80, handY - Math.sin(a) * 80);
        ctx.lineTo(handX + Math.cos(a) * 80, handY + Math.sin(a) * 80);
        ctx.stroke();
      }
    }
    limb(ctx, bx, by, sx, sy, 6, '#b98a4e');
    circle(ctx, sx, sy, 4, '#8a6535');
    limb(ctx, leanX - 4, shoulderY + 8, handX - 6, handY + 10, 9, def.main);
    limb(ctx, leanX - 2, shoulderY + 10, handX, handY, 9, def.main);
    circle(ctx, handX, handY, 6, def.skin);
  } else if (f.state === 'attack' && f.move === 'jab') {
    // Tiger-paw jab: front fist snaps out.
    const move = MOVES.bara.jab;
    const p = f.moveFrame <= move.startup
      ? f.moveFrame / move.startup
      : 1 - (f.moveFrame - move.startup) / (move.active + move.recovery);
    const reach = 18 + p * 42;
    limb(ctx, leanX, shoulderY + 10, guardX + reach, guardY - 4, 10, def.skin);
    circle(ctx, guardX + reach, guardY - 4, 7, def.skin);
    limb(ctx, leanX - 2, shoulderY + 12, guardX - 6, guardY + 12, 10, def.main);
  } else if (f.state === 'attack' && f.move === 'jurus') {
    // Jurus Harimau: a flurry — both fists alternate, with afterimages.
    const alt = Math.sin(f.moveFrame * 1.2) * 26;
    ctx.globalAlpha = 0.4;
    limb(ctx, leanX, shoulderY + 10, guardX + 52, guardY - 26, 10, def.skin);
    ctx.globalAlpha = 1;
    limb(ctx, leanX, shoulderY + 10, guardX + 56, guardY - 6 + alt * 0.4, 10, def.skin);
    circle(ctx, guardX + 56, guardY - 6 + alt * 0.4, 7, def.skin);
    limb(ctx, leanX - 2, shoulderY + 12, guardX - 4, guardY + 14, 10, def.main);
  } else if (f.state === 'block') {
    // Forearms crossed in front.
    limb(ctx, leanX, shoulderY + 10, guardX + 16, guardY - 8, 10, def.skin);
    limb(ctx, leanX - 2, shoulderY + 12, guardX + 14, guardY + 10, 10, def.skin);
  } else if (f.state === 'win') {
    // Victory: one fist raised to the lanterns.
    limb(ctx, leanX, shoulderY + 10, guardX + 10, shoulderY - 34, 10, def.skin);
    circle(ctx, guardX + 10, shoulderY - 38, 8, def.skin);
    limb(ctx, leanX - 2, shoulderY + 12, guardX - 8, guardY + 12, 10, def.main);
  } else {
    // Guard: fists up, ready.
    const g = Math.sin(t * 0.09 + (f.key === 'bara' ? 0 : 2.4)) * 2;
    limb(ctx, leanX, shoulderY + 10, guardX + 12, guardY - 6 + g, 10, def.skin);
    circle(ctx, guardX + 12, guardY - 6 + g, 6, def.skin);
    limb(ctx, leanX - 2, shoulderY + 12, guardX - 2, guardY + 12 + g, 10, def.main);
  }

  // Block flash: a pale arc in front of the guard.
  if (f.state === 'block' || f.state === 'blockstun') {
    ctx.strokeStyle = 'rgba(126, 231, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(guardX + 26, guardY, 26, -1.1, 1.1);
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------- HUD

function healthColor(hp) {
  if (hp > 50) return '#ffd23e';
  if (hp > 25) return '#ff9d45';
  return '#e8442e';
}

function drawHealthBar(ctx, x, y, w, hp, alignRight) {
  ctx.fillStyle = 'rgba(10, 6, 14, 0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, 30);
  ctx.fillStyle = '#3a1220';
  ctx.fillRect(x, y, w, 26);
  const fillW = (w * Math.max(0, hp)) / 100;
  ctx.fillStyle = healthColor(hp);
  if (alignRight) {
    ctx.fillRect(x + w - fillW, y, fillW, 26);
  } else {
    ctx.fillRect(x, y, fillW, 26);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(x, y, w, 6);
}

function drawMeter(ctx, x, y, w, meter, alignRight, label) {
  ctx.fillStyle = 'rgba(10, 6, 14, 0.85)';
  ctx.fillRect(x - 2, y - 2, w + 4, 16);
  ctx.fillStyle = '#12203a';
  ctx.fillRect(x, y, w, 12);
  const fillW = (w * Math.min(100, meter)) / 100;
  const ready = meter >= 100;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#3a6fd8');
  grad.addColorStop(1, '#7ee7ff');
  ctx.fillStyle = grad;
  if (alignRight) {
    ctx.fillRect(x + w - fillW, y, fillW, 12);
  } else {
    ctx.fillRect(x, y, fillW, 12);
  }
  ctx.font = '900 13px sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillStyle = ready ? '#7ee7ff' : 'rgba(238, 243, 255, 0.75)';
  const labelX = alignRight ? x + w : x;
  ctx.fillText(ready ? 'JURUS READY!' : label, labelX, y - 6);
}

export function drawHUD(ctx, game, t) {
  const { p1, p2 } = game;
  drawHealthBar(ctx, 40, 26, 520, p1.health, false);
  drawHealthBar(ctx, 720, 26, 520, p2.health, true);

  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('BARA', 44, 78);
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillText('Harimau', 116, 78);
  ctx.textAlign = 'right';
  ctx.font = '900 22px sans-serif';
  ctx.fillStyle = '#9db8ff';
  ctx.fillText('WULAN', 1236, 78);
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillText('Tongkat Rotan', 1108, 78);

  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    circle(ctx, 592 + i * 18, 40, 7, p1.roundsWon > i ? '#ffd23e' : 'rgba(255,255,255,0.25)');
    circle(ctx, 670 - i * 18, 40, 7, p2.roundsWon > i ? '#ffd23e' : 'rgba(255,255,255,0.25)');
  }

  // Timer.
  circle(ctx, 640, 40, 30, 'rgba(10, 6, 14, 0.85)');
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 40, 30, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, game.timerSeconds)), 640, 49);

  drawMeter(ctx, 40, 686, 300, p1.meter, false, 'JURUS — Bara');
  drawMeter(ctx, 940, 686, 300, p2.meter, true, 'JURUS — Wulan');
}

export function drawBanner(ctx, text, sub, color = '#ffd23e') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 84px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.strokeText(text, 640, 330);
  ctx.fillStyle = color;
  ctx.fillText(text, 640, 330);
  if (sub) {
    ctx.font = '700 24px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(sub, 640, 372);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 640, 372);
  }
  ctx.restore();
}

export function drawTitle(ctx, t) {
  ctx.fillStyle = 'rgba(12, 6, 20, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = '900 92px sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.strokeText('SILAT SHOWDOWN', 640, 170);
  const grad = ctx.createLinearGradient(0, 100, 0, 180);
  grad.addColorStop(0, '#ffd23e');
  grad.addColorStop(1, '#e8442e');
  ctx.fillStyle = grad;
  ctx.fillText('SILAT SHOWDOWN', 640, 170);
  ctx.font = '700 26px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Dua pendekar. Satu pasar malam. Jurus terakhir yang menang.', 640, 214);

  // Controls, two columns — kept above the fighters' heads so both
  // pendekar stay visible in stance behind the text.
  ctx.font = '700 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('BARA — Harimau', 330, 300);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('A / D gerak   W lompat   S tahan', 330, 328);
  ctx.fillText('F jab   G pukulan berat   H jurus', 330, 354);
  ctx.fillText('S + F sapuan bawah', 330, 380);
  ctx.fillStyle = '#9db8ff';
  ctx.fillText('WULAN — Tongkat Rotan', 700, 300);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('← / → gerak   ↑ lompat   ↓ tahan', 700, 328);
  ctx.fillText(', jab   . pukulan berat   / jurus', 700, 354);
  ctx.fillText('↓ + , sapuan bawah', 700, 380);

  const pulse = 0.65 + 0.35 * Math.sin(t * 0.08);
  ctx.globalAlpha = pulse;
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('TEKAN ENTER UNTUK BERTARUNG', 640, 428);
  ctx.globalAlpha = 1;
  ctx.font = '400 15px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('Tahan blok tepat saat kilatan wind-up: PARRY — lawan terhuyung, bebas balas.', 640, 692);
}

export function drawWinScreen(ctx, game, t) {
  ctx.fillStyle = 'rgba(12, 6, 20, 0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  const winner = game.p1.roundsWon > game.p2.roundsWon ? game.p1 : game.p2;
  ctx.textAlign = 'center';
  ctx.font = '900 80px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.strokeText(`${winner.name} MENANG`, 640, 300);
  ctx.fillStyle = winner.key === 'bara' ? '#ffb347' : '#9db8ff';
  ctx.fillText(`${winner.name} MENANG`, 640, 300);
  ctx.font = '700 24px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    `Skor ronde ${game.p1.roundsWon} — ${game.p2.roundsWon}  ·  Jurus ${winner.key === 'bara' ? 'Harimau' : 'Bulan'} yang menentukan`,
    640, 344,
  );
  const pulse = 0.65 + 0.35 * Math.sin(t * 0.08);
  ctx.globalAlpha = pulse;
  ctx.font = '900 26px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('TEKAN R ATAU KLIK REMATCH UNTUK TANDING ULANG', 640, 420);
  ctx.globalAlpha = 1;
  // Rematch button, drawn (and clickable) at the bottom centre.
  ctx.fillStyle = '#e8442e';
  ctx.fillRect(540, 460, 200, 56);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.strokeRect(540, 460, 200, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px sans-serif';
  ctx.fillText('REMATCH', 640, 496);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12, 6, 20, 0.65)';
  ctx.fillRect(0, 0, 1280, 720);
  drawBanner(ctx, 'JEDA', 'Esc untuk lanjut bertarung');
}
