// Petal Drift GP — rendering: rotating chase camera over a pre-painted track canvas, chunky
// karts with drift sparks and boost flames, item boxes, oil, HUD (item slot, lap, place, speed,
// minimap), title/countdown/results screens, and ambient blossom petals.
import { LAPS, KART, RACERS, ROAD } from './config.js';
import { clamp } from './random.js';
import { renderTrack, pointAt } from './track.js';

let trackCv = null, trackKey = null;

export function render(world, g, W, H, t) {
  const player = world.karts[0];
  if (!trackCv || trackKey !== world.track) {
    trackCv = document.createElement('canvas');
    trackCv.width = 3200; trackCv.height = 2250;
    renderTrack(world.track, trackCv);
    trackKey = world.track;
  }
  const focus = world.karts[0];
  const zoom = (Math.min(W, H) / 720) * 1.08;

  g.fillStyle = '#5aa653';
  g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, H * 0.6);
  g.scale(zoom, zoom);
  g.rotate(-focus.heading - Math.PI / 2);
  g.translate(-focus.x, -focus.y);
  g.drawImage(trackCv, 0, 0);

  // Oil slicks.
  for (const o of world.oils) {
    g.fillStyle = 'rgba(20,16,26,0.85)';
    g.beginPath(); g.ellipse(o.x, o.y, 30, 22, o.age, 0, 7); g.fill();
    g.fillStyle = 'rgba(150,110,220,0.35)';
    g.beginPath(); g.ellipse(o.x - 6, o.y - 5, 12, 7, o.age, 0, 7); g.fill();
  }
  // Item boxes: spinning gold cubes with a "?".
  for (const b of world.boxes) {
    if (!b.active) continue;
    g.save(); g.translate(b.x, b.y); g.rotate(b.spin);
    g.fillStyle = 'rgba(255,217,74,0.25)';
    g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
    g.fillStyle = '#ffcf3e';
    g.strokeStyle = '#b8860b'; g.lineWidth = 3;
    roundRect(g, -17, -17, 34, 34, 7); g.fill(); g.stroke();
    g.rotate(-b.spin);
    g.fillStyle = '#7a4d00'; g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', 0, 2);
    g.restore();
  }
  // Particles.
  for (const p of world.particles) {
    g.globalAlpha = clamp(p.life / p.max, 0, 1);
    g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  // Karts: player first so the others draw on top when stacked.
  const order = [...world.karts].sort((a, b) => (a === player ? 1 : 0) - (b === player ? 1 : 0));
  for (const k of order) drawKart(g, k, t, world);
  g.restore();

  drawHud(world, g, W, H, t);
  if (world.screen === 'title') drawTitle(world, g, W, H, t);
  if (world.screen === 'count') drawCount(world, g, W, H);
  if (world.screen === 'results') drawResults(world, g, W, H, t);
  drawPetals(g, W, H, t, world.screen === 'results');
}

function drawKart(g, k, t, world) {
  const scale = k.shrinkT > 0 ? 0.62 : 1;
  g.save();
  g.translate(k.x, k.y);
  // Player highlight ring.
  if (!k.ai) {
    g.fillStyle = 'rgba(244,93,156,0.28)';
    g.beginPath(); g.ellipse(0, 4, 34, 26, 0, 0, 7); g.fill();
  }
  g.rotate(k.heading);
  g.scale(scale, scale);
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.ellipse(2, 5, 26, 17, 0, 0, 7); g.fill();
  // Wheels.
  g.fillStyle = '#1c1e22';
  for (const [wx, wy] of [[15, -14], [15, 14], [-15, -14], [-15, 14]]) {
    roundRect(g, wx - 6, wy - 4.5, 12, 9, 3); g.fill();
  }
  // Body.
  g.fillStyle = k.body;
  roundRect(g, -23, -13, 46, 26, 9); g.fill();
  g.fillStyle = k.dark;
  roundRect(g, 6, -11, 17, 22, 7); g.fill();       // nose
  roundRect(g, -23, -13, 8, 26, 4); g.fill();       // spoiler
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(-8, -2.5, 12, 5);                      // stripe
  // Driver.
  g.fillStyle = k.helmet;
  g.beginPath(); g.arc(-2, 0, 7.5, 0, 7); g.fill();
  g.fillStyle = k.visor;
  g.beginPath(); g.arc(0.5, 0, 5, -0.9, 0.9); g.fill();
  // Boost flame.
  if (k.boostT > 0) {
    const f = 16 + Math.sin(t * 40) * 5;
    g.fillStyle = '#ff8c2e';
    g.beginPath(); g.moveTo(-24, -6); g.lineTo(-24 - f, 0); g.lineTo(-24, 6); g.closePath(); g.fill();
    g.fillStyle = '#ffd94a';
    g.beginPath(); g.moveTo(-24, -3); g.lineTo(-24 - f * 0.55, 0); g.lineTo(-24, 3); g.closePath(); g.fill();
  }
  g.restore();
  // Shield bubble (unrotated).
  if (k.shieldT > 0) {
    g.strokeStyle = 'rgba(120,220,255,0.9)'; g.lineWidth = 3;
    g.fillStyle = 'rgba(120,220,255,0.14)';
    g.beginPath(); g.arc(k.x, k.y, 34, 0, 7); g.fill(); g.stroke();
  }
  // Name tag for AI rivals.
  if (k.ai) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = 'bold 13px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(k.name, k.x, k.y - 30 * scale);
  }
}

function drawHud(world, g, W, H, t) {
  if (world.screen === 'title') return;
  const player = world.karts[0];
  const place = world.standings().indexOf(player) + 1;
  g.textBaseline = 'middle';

  // Item slot.
  chip(g, 16, 16, 74, 74, 'rgba(20,24,32,0.72)');
  g.strokeStyle = '#f5f7f9'; g.lineWidth = 3;
  roundRect(g, 16, 16, 74, 74, 12); g.stroke();
  const icon = player.roulette > 0
    ? ['boost', 'shield', 'oil', 'thunder'][Math.floor(world.time * 12) % 4]
    : player.item;
  if (icon) drawItemIcon(g, icon, 53, 53, 1);

  // Lap counter.
  const lap = Math.min(player.lap, LAPS);
  chip(g, W / 2 - 92, 14, 184, 52, 'rgba(20,24,32,0.72)');
  g.fillStyle = '#f5f7f9'; g.font = 'bold 30px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(`LAP ${lap}/${LAPS}`, W / 2, 41);

  // Place + timer.
  chip(g, W - 176, 14, 160, 84, 'rgba(20,24,32,0.72)');
  g.fillStyle = place === 1 ? '#ffd94a' : '#f5f7f9';
  g.font = 'bold 40px system-ui, sans-serif'; g.textAlign = 'right';
  g.fillText(ordinal(place), W - 32, 44);
  g.fillStyle = 'rgba(245,247,249,0.75)'; g.font = 'bold 17px system-ui, sans-serif';
  g.fillText(`/ ${world.karts.length}`, W - 32, 76);
  g.fillText(fmtTime(world.time), W - 100, 76);

  // Speed.
  chip(g, W - 190, H - 74, 174, 58, 'rgba(20,24,32,0.72)');
  g.fillStyle = '#f5f7f9'; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'right';
  g.fillText(`${Math.round(Math.abs(player.speed) * 0.45)}`, W - 84, H - 45);
  g.font = 'bold 16px system-ui, sans-serif'; g.fillStyle = 'rgba(245,247,249,0.7)';
  g.fillText('km/h', W - 30, H - 42);

  drawMinimap(world, g, W, H);

  // Boost speed lines.
  if (player.boostT > 0) {
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 2;
      const r0 = Math.min(W, H) * 0.42, r1 = r0 + 60;
      g.beginPath();
      g.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
      g.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
      g.stroke();
    }
  }
}

function drawMinimap(world, g, W, H) {
  const mw = 168, mh = 128, mx = 16, my = H - mh - 16;
  chip(g, mx, my, mw, mh, 'rgba(20,24,32,0.6)');
  const { samples, m } = world.track;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of samples) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const sc = Math.min((mw - 20) / (maxX - minX), (mh - 20) / (maxY - minY));
  const ox = mx + (mw - (maxX - minX) * sc) / 2, oy = my + (mh - (maxY - minY) * sc) / 2;
  const px = (x) => ox + (x - minX) * sc, py = (y) => oy + (y - minY) * sc;
  g.strokeStyle = 'rgba(245,247,249,0.8)'; g.lineWidth = 4; g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i <= m; i += 4) {
    const p = samples[i % m];
    i === 0 ? g.moveTo(px(p.x), py(p.y)) : g.lineTo(px(p.x), py(p.y));
  }
  g.closePath(); g.stroke();
  for (const k of world.karts) {
    g.fillStyle = k.ai ? k.body : '#ff5da2';
    g.beginPath(); g.arc(px(k.x), py(k.y), k.ai ? 4 : 5.5, 0, 7); g.fill();
    if (!k.ai) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
  }
}

function drawItemIcon(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (kind === 'boost') {
    g.fillStyle = '#ff8c2e';
    g.beginPath(); g.moveTo(-4, -18); g.quadraticCurveTo(14, -4, 6, 16); g.quadraticCurveTo(2, 4, -6, 10); g.quadraticCurveTo(-14, -4, -4, -18); g.fill();
    g.fillStyle = '#ffd94a';
    g.beginPath(); g.moveTo(-2, -8); g.quadraticCurveTo(7, 0, 3, 10); g.quadraticCurveTo(-4, 2, -2, -8); g.fill();
  } else if (kind === 'shield') {
    g.strokeStyle = '#78dcff'; g.lineWidth = 5; g.fillStyle = 'rgba(120,220,255,0.25)';
    g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill(); g.stroke();
  } else if (kind === 'oil') {
    g.fillStyle = '#2b2118';
    g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(14, 4, 0, 14); g.quadraticCurveTo(-14, 4, 0, -16); g.fill();
    g.fillStyle = 'rgba(150,110,220,0.6)';
    g.beginPath(); g.ellipse(-3, 2, 4, 6, 0.4, 0, 7); g.fill();
  } else if (kind === 'thunder') {
    g.fillStyle = '#ffd94a';
    g.beginPath(); g.moveTo(4, -18); g.lineTo(-10, 2); g.lineTo(-1, 2); g.lineTo(-4, 18); g.lineTo(10, -4); g.lineTo(1, -4); g.closePath(); g.fill();
  }
  g.restore();
}

function drawTitle(world, g, W, H, t) {
  g.fillStyle = 'rgba(16,20,30,0.55)';
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const bob = Math.sin(t * 1.6) * 6;
  g.font = `900 ${Math.min(W, H) * 0.13}px system-ui, sans-serif`;
  g.fillStyle = '#f45d9c';
  g.fillText('PETAL', W / 2 + 4, H * 0.3 + bob + 4);
  g.fillStyle = '#ffffff';
  g.fillText('PETAL', W / 2, H * 0.3 + bob);
  g.font = `900 ${Math.min(W, H) * 0.085}px system-ui, sans-serif`;
  g.fillStyle = '#ffd94a';
  g.fillText('DRIFT GP', W / 2, H * 0.44 + bob);
  g.font = `bold ${Math.min(W, H) * 0.032}px system-ui, sans-serif`;
  g.fillStyle = `rgba(255,255,255,${0.6 + Math.sin(t * 3) * 0.35})`;
  g.fillText('CLICK OR PRESS ENTER TO RACE', W / 2, H * 0.62);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.font = `${Math.min(W, H) * 0.026}px system-ui, sans-serif`;
  g.fillText('WASD / arrows drive  ·  SPACE drift  ·  ENTER use item  ·  M mute', W / 2, H * 0.7);
  g.fillText('3 laps — grab item boxes, drift for mini-turbo, finish first', W / 2, H * 0.75);
}

function drawCount(world, g, W, H) {
  const n = Math.ceil(world.countdown);
  const frac = world.countdown - Math.floor(world.countdown);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = Math.min(W, H) * (0.16 + (1 - frac) * 0.05);
  g.font = `900 ${size}px system-ui, sans-serif`;
  g.fillStyle = n === 1 ? '#43cf6e' : n === 2 ? '#ffd94a' : '#ff5d5d';
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 8;
  g.strokeText(String(n), W / 2, H * 0.4);
  g.fillText(String(n), W / 2, H * 0.4);
}

function drawResults(world, g, W, H, t) {
  g.fillStyle = 'rgba(16,20,30,0.62)';
  g.fillRect(0, 0, W, H);
  const rows = world.standings();
  const pw = Math.min(W * 0.62, 620), ph = 120 + rows.length * 64;
  const px = (W - pw) / 2, py = (H - ph) / 2;
  chip(g, px, py, pw, ph, 'rgba(24,28,40,0.92)');
  g.strokeStyle = '#ffd94a'; g.lineWidth = 3;
  roundRect(g, px, py, pw, ph, 18); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffd94a'; g.font = `900 ${Math.min(W, H) * 0.055}px system-ui, sans-serif`;
  const playerWon = rows[0] === world.karts[0];
  g.fillText(playerWon ? 'VICTORY!' : 'RESULTS', W / 2, py + 52);
  const medals = ['#ffd94a', '#c9ced6', '#d98d4a'];
  rows.forEach((k, i) => {
    const y = py + 116 + i * 64;
    if (i === 0) { g.fillStyle = 'rgba(255,217,74,0.12)'; roundRect(g, px + 14, y - 26, pw - 28, 52, 10); g.fill(); }
    g.fillStyle = medals[i] ?? 'rgba(245,247,249,0.4)';
    g.beginPath(); g.arc(px + 48, y, 17, 0, 7); g.fill();
    g.fillStyle = '#1c2028'; g.font = 'bold 19px system-ui, sans-serif';
    g.fillText(String(i + 1), px + 48, y + 1);
    g.textAlign = 'left';
    g.fillStyle = k.body; g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(k.name + (k.ai ? '' : ' (you)'), px + 80, y);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(245,247,249,0.85)'; g.font = 'bold 20px system-ui, sans-serif';
    g.fillText(k.finished ? fmtTime(k.finishTime) : 'racing…', px + pw - 30, y);
    g.textAlign = 'center';
  });
  g.fillStyle = `rgba(255,255,255,${0.6 + Math.sin(t * 3) * 0.35})`;
  g.font = `bold ${Math.min(W, H) * 0.028}px system-ui, sans-serif`;
  g.fillText('PRESS R TO RACE AGAIN', W / 2, py + ph + 40);
}

function drawPetals(g, W, H, t, festive) {
  for (let i = 0; i < 26; i++) {
    const sp = 26 + (i % 5) * 9, fall = 34 + (i % 7) * 8;
    const x = ((i * 137.5 + t * sp) % (W + 80)) - 40;
    const y = ((i * 89.7 + t * fall) % (H + 60)) - 30;
    const rot = t * (1 + (i % 3)) + i;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = festive && i % 3 === 0 ? ['#ffd94a', '#78dcff', '#ff8c2e'][i % 3] : 'rgba(246,178,207,0.85)';
    g.beginPath(); g.ellipse(0, 0, 7, 3.6, 0, 0, 7); g.fill();
    g.restore();
  }
}

function chip(g, x, y, w, h, fill) {
  g.fillStyle = fill;
  roundRect(g, x, y, w, h, 12); g.fill();
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] ?? ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'); }
function fmtTime(s) {
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}