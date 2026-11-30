// stage.js — the pasar malam at dusk.
//
// One fixed backdrop, drawn fresh every frame so lanterns can flicker and
// the crowd can sway: a purple-orange dusk sky, a low moon, the twin-peaked
// silhouette of Merapi, strings of warm bulbs over the ring, paper lanterns
// at the edges, stall awnings in shadow, and a wooden floor lit by pools of
// lamplight. Dark and muted on purpose — the fighters must read against it,
// never fight it.

// Positions are fixed (seeded by hand, not random) so every screenshot of
// the same moment looks the same.
const BULB_STRINGS = [
  { x0: 40, y0: 96, x1: 640, y1: 66, x2: 1240, y1: 96, bulbs: 15 },
  { x0: 90, y0: 150, x1: 640, y1: 122, x2: 1190, y1: 150, bulbs: 13 },
];
const LANTERNS = [
  { x: 96, y: 168, r: 30, hue: '#ff9d45' },
  { x: 1184, y: 168, r: 30, hue: '#ff5d5d' },
  { x: 210, y: 210, r: 22, hue: '#ffd166' },
  { x: 1070, y: 210, r: 22, hue: '#ff9d45' },
];
const CROWD = [
  { x: 60, h: 74, w: 30 }, { x: 120, h: 62, w: 26 }, { x: 178, h: 80, w: 32 },
  { x: 1100, h: 70, w: 28 }, { x: 1156, h: 82, w: 32 }, { x: 1214, h: 64, w: 26 },
];

function quadCurvePoint(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

// The mountain: two peaks, the taller one smoking faintly.
function drawMerapi(ctx, t) {
  ctx.fillStyle = '#241a33';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(300, 330);
  ctx.lineTo(430, 400);
  ctx.lineTo(560, 262);
  ctx.lineTo(700, 392);
  ctx.lineTo(830, 330);
  ctx.lineTo(1010, 470);
  ctx.lineTo(1280, 430);
  ctx.lineTo(1280, 470);
  ctx.closePath();
  ctx.fill();
  // A thin wisp of smoke over the tall peak, drifting with time.
  ctx.strokeStyle = 'rgba(200, 190, 220, 0.25)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const sway = Math.sin(t * 0.008) * 14;
  ctx.moveTo(560 + sway, 262);
  ctx.quadraticCurveTo(575 + sway, 228, 600 + sway, 214);
  ctx.stroke();
  // A faint warm rim where the dusk catches the ridge.
  ctx.strokeStyle = 'rgba(255, 150, 90, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(430, 400);
  ctx.lineTo(560, 262);
  ctx.lineTo(700, 392);
  ctx.stroke();
}

function drawBulbString(ctx, spec, t) {
  const p0 = { x: spec.x0, y: spec.y0 };
  const p1 = { x: spec.x1, y: spec.y1 };
  const p2 = { x: spec.x2, y: spec.y1 };
  ctx.strokeStyle = 'rgba(20, 12, 24, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  ctx.stroke();
  for (let i = 0; i < spec.bulbs; i += 1) {
    const pos = quadCurvePoint(p0, p1, p2, (i + 0.5) / spec.bulbs);
    const flicker = 0.82 + 0.18 * Math.sin(t * 0.05 + i * 1.7);
    const glow = ctx.createRadialGradient(pos.x, pos.y + 8, 1, pos.x, pos.y + 8, 22);
    glow.addColorStop(0, `rgba(255, 190, 90, ${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y + 8, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 214, 130, ${flicker})`;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLantern(ctx, spec, t) {
  const sway = Math.sin(t * 0.012 + spec.x) * 3;
  const x = spec.x + sway;
  const flicker = 0.85 + 0.15 * Math.sin(t * 0.06 + spec.x * 0.3);
  const glow = ctx.createRadialGradient(x, spec.y, 4, x, spec.y, spec.r * 2.4);
  glow.addColorStop(0, `rgba(255, 170, 80, ${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, spec.y, spec.r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Paper lantern: ribbed ellipse with caps.
  ctx.fillStyle = spec.hue;
  ctx.beginPath();
  ctx.ellipse(x, spec.y, spec.r * 0.72, spec.r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 40, 20, 0.55)';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x, spec.y, spec.r * 0.72 - Math.abs(i) * 4, spec.r - Math.abs(i) * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9402e';
  ctx.fillRect(x - 8, spec.y - spec.r - 6, 16, 7);
  ctx.fillRect(x - 8, spec.y + spec.r - 1, 16, 7);
  // A short tassel.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, spec.y + spec.r + 6);
  ctx.lineTo(x + sway * 0.6, spec.y + spec.r + 22);
  ctx.stroke();
}

function drawStall(ctx, x, w, color) {
  // A stall awning in silhouette, with a warm counter glow beneath it.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, 470);
  ctx.lineTo(x, 430);
  ctx.lineTo(x + w, 430);
  ctx.lineTo(x + w, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2030';
  for (let i = 0; i < 5; i += 1) {
    const sx = x + (i * w) / 5;
    ctx.beginPath();
    ctx.moveTo(sx, 430);
    ctx.lineTo(sx + w / 10, 430);
    ctx.lineTo(sx + w / 10, 452);
    ctx.lineTo(sx, 452);
    ctx.closePath();
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(x + w / 2, 500, 4, x + w / 2, 500, 90);
  glow.addColorStop(0, 'rgba(255, 170, 80, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 40, 440, w + 80, 130);
}

export function drawStage(ctx, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 620);
  sky.addColorStop(0, '#241633');
  sky.addColorStop(0.45, '#4a2547');
  sky.addColorStop(0.75, '#8a3f4d');
  sky.addColorStop(1, '#c96a45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 620);

  // Low moon, Wulan's namesake.
  const moon = ctx.createRadialGradient(1050, 130, 8, 1050, 130, 90);
  moon.addColorStop(0, 'rgba(255, 244, 214, 0.9)');
  moon.addColorStop(0.25, 'rgba(255, 236, 190, 0.35)');
  moon.addColorStop(1, 'rgba(255, 236, 190, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(1050, 130, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedbe';
  ctx.beginPath();
  ctx.arc(1050, 130, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 190, 140, 0.5)';
  ctx.beginPath();
  ctx.arc(1040, 122, 7, 0, Math.PI * 2);
  ctx.arc(1062, 140, 5, 0, Math.PI * 2);
  ctx.fill();

  drawMerapi(ctx, t);

  // Far stalls, barely more than shadow.
  drawStall(ctx, 30, 190, '#2c1b2e');
  drawStall(ctx, 1060, 190, '#2c1b2e');

  for (const spec of BULB_STRINGS) drawBulbString(ctx, spec, t);
  for (const spec of LANTERNS) drawLantern(ctx, spec, t);

  // The ring floor: worn wooden planks catching the lamplight.
  const floor = ctx.createLinearGradient(0, 620, 0, 720);
  floor.addColorStop(0, '#4a2c22');
  floor.addColorStop(1, '#241610');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 620, 1280, 100);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 640; y < 720; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }
  // Pools of warm light on the floor.
  for (const lx of [180, 640, 1100]) {
    const pool = ctx.createRadialGradient(lx, 640, 4, lx, 640, 190);
    pool.addColorStop(0, 'rgba(255, 180, 90, 0.16)');
    pool.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lx - 190, 620, 380, 100);
  }
  // The fighting line, chalked on the planks.
  ctx.strokeStyle = 'rgba(255, 230, 180, 0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(640, 624);
  ctx.lineTo(640, 716);
  ctx.stroke();
  ctx.setLineDash([]);

  // The crowd at the edges, watching: dark shapes that sway a little.
  ctx.fillStyle = '#160d18';
  for (const person of CROWD) {
    const sway = Math.sin(t * 0.02 + person.x) * 3;
    const x = person.x + sway;
    ctx.beginPath();
    ctx.arc(x, 620 - person.h - 12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - person.w / 2, 620);
    ctx.quadraticCurveTo(x - person.w / 2, 620 - person.h, x, 620 - person.h - 8);
    ctx.quadraticCurveTo(x + person.w / 2, 620 - person.h, x + person.w / 2, 620);
    ctx.closePath();
    ctx.fill();
  }
}
