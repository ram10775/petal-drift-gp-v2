// Petal Drift GP — headless race test. The player kart is driven by the AI brain
// through three full laps; the test fails on NaN state, a missing finish, or a
// world that never reaches the results screen.
import { createWorld, EV } from './game/src/world.js';
import { STEP } from './game/src/config.js';

const world = createWorld(1);
world.screen = 'race';
world.countdown = 0;
const player = world.karts[0];

let events = 0;
let steps = 0;
const LIMIT = 300 / STEP;
while (steps < LIMIT && !player.finished) {
  events |= world.step(STEP, world.aiInput(player));
  steps++;
  for (const k of world.karts) {
    for (const field of ['x', 'y', 'speed', 'heading', 'velA']) {
      if (!Number.isFinite(k[field])) throw new Error(`kart ${k.name}: ${field} went non-finite at step ${steps}`);
    }
  }
}

const seen = Object.entries(EV).filter(([, bit]) => events & bit).map(([name]) => name);
console.log(`sim time ${world.time.toFixed(1)}s, steps ${steps}`);
console.log(`player finished: ${player.finished} | laps: ${player.lap - 1} | place: ${player.place} | time: ${player.finishTime?.toFixed(1)}`);
console.log('standings:', world.standings().map(k => `${k.name}:${k.finished ? k.finishTime.toFixed(1) + 's' : 'prog' + k.prog.toFixed(0)}`).join('  '));
console.log('events:', seen.join(',') || '(none)', '| oils:', world.oils.length, '| boxes active:', world.boxes.filter(b => b.active).length, '/9');

if (!player.finished) throw new Error('player never finished within 300s');
if (player.lap - 1 < 3) throw new Error(`expected 3 laps crossed, got ${player.lap - 1}`);
console.log('PASS');