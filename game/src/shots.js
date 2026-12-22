// The screenshot scenes behind ?shot=start|play|end. Each replays the real simulation from a fresh
// world with the same seed, steering the player kart with the AI brain, so the frame is what a real
// race looks like and seed=1 always gives the same frame.
import { STEP } from './config.js';

export function stageShot(name, world) {
  world.reset(1);
  if (name === 'start') { world.screen = 'title'; return; }
  world.screen = 'race'; world.countdown = 0;
  let player = world.karts[0];
  if (name === 'play') {
    // The shot's player runs a tuned-up brain so the frame shows a real fight near the front.
    const tune = () => { player.skill = 1.15; };
    tune();
    // Pass 1: find a frame worth photographing — on the road, a rival in shot, drifting or
    // boosting; prefer an item in hand and a place near the front.
    const onRoad = () => Math.abs(player.lat) < 70;
    const rivalNear = () => world.karts.some(k => k !== player && Math.hypot(k.x - player.x, k.y - player.y) < 260);
    const active = () => player.drifting || player.boostT > 0;
    let best = -1, mid = -1, loose = -1;
    for (let i = 0; i < 90 / STEP; i++) {
      world.step(STEP, world.aiInput(player));
      if (world.time < 8 || !active() || !onRoad()) continue;
      const place = world.standings().indexOf(player) + 1;
      const near = rivalNear();
      if (player.item && place <= 3 && near) { best = world.time; break; }
      if (place <= 3 && near && mid < 0) mid = world.time;
      if (near && loose < 0) loose = world.time;
    }
    if (best < 0) best = mid > 0 ? mid : loose > 0 ? loose : bestFallback(world);
    // Pass 2: replay identically up to that moment.
    world.reset(1); world.screen = 'race'; world.countdown = 0;
    player = world.karts[0]; tune();
    while (world.time < best) world.step(STEP, world.aiInput(player));
    return;
  }
  // end: race it out until the player crosses the line.
  for (let i = 0; i < 400 / STEP; i++) {
    world.step(STEP, world.aiInput(player));
    if (world.screen === 'results') break;
  }
}

/** Last-resort play frame: the first moment the player is on the road with a rival in shot. */
function bestFallback(world) {
  world.reset(1); world.screen = 'race'; world.countdown = 0;
  const p = world.karts[0];
  p.skill = 1.15;
  for (let i = 0; i < 90 / STEP; i++) {
    world.step(STEP, world.aiInput(p));
    if (world.time < 10) continue;
    if (Math.abs(p.lat) < 70 && world.karts.some(k => k !== p && Math.hypot(k.x - p.x, k.y - p.y) < 260)) return world.time;
  }
  return 20;
}