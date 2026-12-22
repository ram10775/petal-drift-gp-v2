// Petal Drift GP — bootstrap: canvas sizing, fixed-step simulation loop, input, audio, and the
// ?shot= screenshot mode that renders one deterministic frame.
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
  const toCount = () => { audio.init(); if (world.screen === 'title') { world.screen = 'count'; world.countdown = 3.6; } };
  const input = createInput(
    toCount,
    () => { world.reset(seed); world.screen = 'count'; world.countdown = 3.6; },
    () => audio.toggle(),
  );
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.25) dt = 0.25;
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