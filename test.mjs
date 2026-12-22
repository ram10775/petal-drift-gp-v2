// Headless race test: AI-brain player races 3 laps; checks for NaN, lap counting, items, finish.
import { createWorld, EV } from './game/src/world.js';
import { STEP } from './game/src/config.js';

const w = createWorld(1);
w.screen = 'race'; w.countdown = 0;
const p = w.karts[0];
let evAll = 0, steps = 0;
const maxSteps = 300 / STEP;
while (steps < maxSteps && !p.finished) {
  evAll |= w.step(STEP, w.aiInput(p));
  steps++;
  for (const k of w.karts) {
    if (!isFinite(k.x) || !isFinite(k.y) || !isFinite(k.speed) || !isFinite(k.heading))
      throw new Error(`NaN kart ${k.name} at step ${steps}`);
  }
}
console.log('steps', steps, 'sim time', w.time.toFixed(1) + 's');
console.log('player finished:', p.finished, '| laps crossed:', p.lap - 1, '| place:', p.place, '| time:', p.finishTime?.toFixed(1));
console.log('standings:', w.standings().map(k => `${k.name}:${k.finished ? k.finishTime.toFixed(1) + 's' : 'prog' + k.prog.toFixed(0)}`).join('  '));
console.log('events seen:', Object.entries(EV).filter(([, v]) => evAll & v).map(([k]) => k).join(',') || '(none)');
console.log('oils:', w.oils.length, '| particles alive:', w.particles.length, '| boxes active:', w.boxes.filter(b => b.active).length, '/9');
if (!p.finished) throw new Error('player never finished in 300s');