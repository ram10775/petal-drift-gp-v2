// Petal Drift GP — bootstrap. Sizes the canvas for the device pixel ratio, runs the
// simulation on a fixed 60 Hz timestep with an accumulator, wires input and audio,
// and handles ?shot=… mode which renders one deterministic frame for screenshots.
import { STEP } from './config.js';
import { createWorld } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');
const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const world = createWorld(seed);
const audio = createAudio();

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

if (shot) {
  stageShot(shot, world);
  render(world, g, innerWidth, innerHeight, 3.7);
} else {
  const beginRace = () => {
    audio.init();
    if (world.screen === 'title') { world.screen = 'count'; world.countdown = 3.6; }
  };
  const restart = () => { world.reset(seed); world.screen = 'count'; world.countdown = 3.6; };
  const input = createInput(beginRace, restart, () => audio.toggle());
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // tab was hidden: don't simulate the gap
    acc += dt;
    while (acc >= STEP) {
      const use = input.poll(world.screen);
      const ev = world.step(STEP, { ...input.state, use });
      if (ev) audio.sfx(ev);
      acc -= STEP;
    }
    audio.update(world.karts[0], world.screen === 'race');
    render(world, g, innerWidth, innerHeight, now / 1000);
  }
  requestAnimationFrame(frame);
}