// Petal Drift GP — the circuit. A closed Catmull-Rom spline through hand-placed
// control points, resampled to even spacing so arc-length (s) maps linearly to
// samples. Also paints the whole track once into an offscreen canvas.
import { WORLD, ROAD } from './config.js';
import { makeRng } from './random.js';

// Clockwise loop: main straight heading east, sweeper up the right side,
// top-right bend, chicane, west along the top, hairpin down-left, home.
const PTS = [
  [620, 1780], [1400, 1830], [2150, 1720],
  [2560, 1450], [2520, 1050],
  [2680, 680], [2360, 380],
  [1860, 470], [1560, 780], [1240, 620], [860, 420],
  [430, 720], [380, 1150], [540, 1450],
];

const SPACING = 7; // world units between samples

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const mix = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [mix(p0[0], p1[0], p2[0], p3[0]), mix(p0[1], p1[1], p2[1], p3[1])];
}

export function buildTrack() {
  const dense = [];
  const n = PTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = PTS[(i - 1 + n) % n], p1 = PTS[i], p2 = PTS[(i + 1) % n], p3 = PTS[(i + 2) % n];
    for (let j = 0; j < 60; j++) dense.push(catmullRom(p0, p1, p2, p3, j / 60));
  }
  // Walk the dense polyline, emitting a sample every SPACING units.
  const samples = [];
  let carry = 0;
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const segLen = Math.hypot(dx, dy);
    let t = carry;
    while (t < segLen) {
      const f = t / segLen;
      samples.push({ x: a[0] + dx * f, y: a[1] + dy * f });
      t += SPACING;
    }
    carry = t - segLen;
  }
  const m = samples.length;
  // Unit tangents from central differences.
  for (let i = 0; i < m; i++) {
    const p = samples[(i - 1 + m) % m], q = samples[(i + 1) % m];
    const tx = q.x - p.x, ty = q.y - p.y, tl = Math.hypot(tx, ty) || 1;
    samples[i].tx = tx / tl;
    samples[i].ty = ty / tl;
  }
  // Signed curvature over a +-2-sample window, used by the AI to brake and drift.
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 2 + m) % m], b = samples[(i + 2) % m];
    const cross = a.tx * b.ty - a.ty * b.tx;
    const dot = a.tx * b.tx + a.ty * b.ty;
    samples[i].curv = Math.atan2(cross, dot) / (4 * SPACING);
  }
  return { samples, m, L: m * SPACING };
}

/** Point at arc-length s (plus optional lateral offset lat), with unit tangent. */
export function pointAt(track, s, lat = 0) {
  const { samples, m, L } = track;
  s = ((s % L) + L) % L;
  const fi = s / SPACING;
  const i = Math.floor(fi) % m, j = (i + 1) % m, t = fi - Math.floor(fi);
  const a = samples[i], b = samples[j];
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const tx = a.tx + (b.tx - a.tx) * t, ty = a.ty + (b.ty - a.ty) * t;
  const tl = Math.hypot(tx, ty) || 1;
  return { x: x + (-ty / tl) * lat, y: y + (tx / tl) * lat, tx: tx / tl, ty: ty / tl };
}

/** Nearest sample to (x,y) searched in a window around lastIdx. Returns arc position and lateral offset. */
export function project(track, x, y, lastIdx) {
  const { samples, m } = track;
  const win = 40;
  let best = lastIdx ?? 0, bestD = Infinity;
  const from = lastIdx == null ? 0 : lastIdx - win;
  for (let k = 0; k < win * 2 + 1; k++) {
    const i = (((from + k) % m) + m) % m;
    const d = (samples[i].x - x) ** 2 + (samples[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = samples[best];
  const dx = x - p.x, dy = y - p.y;
  const along = dx * p.tx + dy * p.ty;
  const lat = dx * -p.ty + dy * p.tx;
  return { idx: best, dist: Math.sqrt(bestD), lat, s: (best * SPACING + along + track.L) % track.L };
}

// Hazards and decor, kept clear of the road surface.
export const SANDS = [
  { x: 505, y: 1310, r: 95 },
  { x: 1400, y: 545, r: 75 },
  { x: 2350, y: 1560, r: 80 },
];
export const TREES = [
  [950, 1150, 46], [1150, 1300, 38], [2050, 1050, 50], [1800, 1250, 40],
  [2950, 1900, 44], [300, 350, 42], [2950, 250, 38], [1050, 2080, 40],
  [2200, 2050, 36], [150, 1900, 44], [3080, 1150, 40],
];

/** Paint grass, sand, road, curbs, centre dashes, start line and blossom trees into cv. */
export function renderTrack(track, cv) {
  const g = cv.getContext('2d');
  const rng = makeRng(20261222);
  const { samples, m } = track;

  g.fillStyle = '#5aa653';
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    g.fillStyle = rng() < 0.5 ? 'rgba(74,150,70,0.35)' : 'rgba(110,180,95,0.3)';
    g.beginPath(); g.arc(x, y, 6 + rng() * 26, 0, 7); g.fill();
  }

  for (const s of SANDS) {
    g.fillStyle = '#e8d59a';
    g.beginPath(); g.ellipse(s.x, s.y, s.r * 1.25, s.r, 0.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(200,175,120,0.5)';
    for (let i = 0; i < 40; i++) {
      const a = rng() * 7, rr = rng() * s.r;
      g.beginPath(); g.arc(s.x + Math.cos(a) * rr * 1.2, s.y + Math.sin(a) * rr, 2 + rng() * 3, 0, 7); g.fill();
    }
  }

  const road = new Path2D();
  road.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < m; i++) road.lineTo(samples[i].x, samples[i].y);
  road.closePath();

  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = '#3d4148'; g.lineWidth = ROAD.half * 2 + ROAD.edge * 2; g.stroke(road);
  g.strokeStyle = '#4a4f57'; g.lineWidth = ROAD.half * 2; g.stroke(road);
  g.strokeStyle = 'rgba(90,96,105,0.5)'; g.lineWidth = ROAD.half * 0.9; g.stroke(road);
  for (let i = 0; i < m; i += 3) {
    const p = samples[i];
    for (let k = 0; k < 3; k++) {
      const lat = (rng() * 2 - 1) * ROAD.half;
      g.fillStyle = rng() < 0.5 ? 'rgba(30,32,36,0.35)' : 'rgba(120,126,135,0.25)';
      g.fillRect(p.x - p.ty * lat, p.y + p.tx * lat, 2.4, 2.4);
    }
  }
  g.strokeStyle = '#e8ecef'; g.lineWidth = 3.5;
  for (const side of [-1, 1]) {
    g.beginPath();
    for (let i = 0; i <= m; i++) {
      const p = samples[i % m];
      const x = p.x - p.ty * ROAD.half * side * 0.94, y = p.y + p.tx * ROAD.half * side * 0.94;
      i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  // Red/white kerb blocks wherever the spline bends.
  for (let i = 0; i < m; i++) {
    const p = samples[i];
    if (Math.abs(p.curv) < 0.0035) continue;
    const on = Math.floor(i / 3) % 2 === 0;
    g.strokeStyle = on ? '#e23b3b' : '#f2f4f6';
    g.lineWidth = 9;
    const q = samples[(i + 3) % m];
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(p.x - p.ty * (ROAD.half + 3) * side, p.y + p.tx * (ROAD.half + 3) * side);
      g.lineTo(q.x - q.ty * (ROAD.half + 3) * side, q.y + q.tx * (ROAD.half + 3) * side);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(240,242,245,0.75)'; g.lineWidth = 3; g.setLineDash([26, 34]);
  g.stroke(road);
  g.setLineDash([]);

  drawStartLine(g, samples[0]);

  for (const [x, y, r] of TREES) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.ellipse(x + 6, y + 8, r, r * 0.8, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5230';
    g.fillRect(x - 5, y - 4, 10, 18);
    const canopy = [[0, -r * 0.5, r], [-r * 0.6, -r * 0.2, r * 0.7], [r * 0.6, -r * 0.2, r * 0.7], [0, -r * 1.1, r * 0.6]];
    for (const [bx, by, br] of canopy) {
      g.fillStyle = '#f2a7c3';
      g.beginPath(); g.arc(x + bx, y + by, br, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(x + bx - br * 0.3, y + by - br * 0.3, br * 0.45, 0, 7); g.fill();
    }
  }
  return cv;
}

function drawStartLine(g, p) {
  const nx = -p.ty, ny = p.tx;
  const cell = 11, cols = Math.floor((ROAD.half * 2) / cell);
  const rot = Math.atan2(p.ty, p.tx);
  for (let row = 0; row < 2; row++) {
    for (let c = 0; c < cols; c++) {
      const lat = -ROAD.half + c * cell + cell / 2;
      const x = p.x + nx * lat + p.tx * row * cell;
      const y = p.y + ny * lat + p.ty * row * cell;
      g.fillStyle = (row + c) % 2 === 0 ? '#f5f7f9' : '#23262b';
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillRect(-cell / 2, -cell / 2, cell, cell);
      g.restore();
    }
  }
}