// Petal Drift GP — the ?shot=start|play|end screenshot scenes. Each one replays the
// real simulation from a fresh world with the same seed, steering the player kart with
// the AI brain, so every frame is a genuine race moment and seed=1 is reproducible.
import { STEP } from './config.js';

export function stageShot(name, world) {
  world.reset(1);
  if (name === 'start') { world.screen = 'title'; return; }
  world.screen = 'race';
  world.countdown = 0;
  const player = world.karts[0];
  player.skill = 1.15; // a tuned-up brain so the frame shows a real fight near the front

  if (name === 'play') {
    // Pass 1: hunt for a frame worth photographing — on the road, a rival in shot,
    // drifting or boosting, item in hand and a top-three place if possible.
    let best = -1, fallback = -1;
    for (let i = 0; i < 90 / STEP; i++) {
      world.step(STEP, world.aiInput(player));
      if (world.time < 8) continue;
      const onRoad = Math.abs(player.lat) < 70;
      const rivalNear = world.karts.some(k => k !== player && Math.hypot(k.x - player.x, k.y - player.y) < 260);
      if (!onRoad || !rivalNear) continue;
      const active = player.drifting || player.boostT > 0;
      const place = world.standings().indexOf(player) + 1;
      if (fallback < 0) fallback = world.time;
      if (active && place <= 3 && player.item) { best = world.time; break; }
    }
    const target = best >= 0 ? best : fallback > 0 ? fallback : 20;
    // Pass 2: replay identically up to that moment.
    world.reset(1);
    world.screen = 'race';
    world.countdown = 0;
    const p = world.karts[0];
    p.skill = 1.15;
    while (world.time < target) world.step(STEP, world.aiInput(p));
    return;
  }
  // end: race it out until the player crosses the line.
  for (let i = 0; i < 400 / STEP; i++) {
    world.step(STEP, world.aiInput(player));
    if (world.screen === 'results') break;
  }
}