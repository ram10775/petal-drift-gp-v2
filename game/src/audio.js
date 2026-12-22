// Procedural WebAudio: engine hum pitched by speed, drift skid, and one-shot SFX (pickup,
// boost, lap chime, countdown, spin, thunder, bump, victory). No audio files — everything synthesized.
import { EV } from './world.js';

export function createAudio() {
  let ac = null, master = null, engine = null, engineGain = null, skid = null, skidGain = null;
  let muted = false;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    // Engine: sawtooth through a lowpass, pitch follows speed.
    engine = ac.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 70;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ac.createGain(); engineGain.gain.value = 0;
    engine.connect(lp).connect(engineGain).connect(master);
    engine.start();
    // Skid: looped noise through a bandpass, gain follows drifting.
    const buf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    skid = ac.createBufferSource(); skid.buffer = buf; skid.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
    skidGain = ac.createGain(); skidGain.gain.value = 0;
    skid.connect(bp).connect(skidGain).connect(master);
    skid.start();
  }

  function blip(freq, dur, type = 'square', vol = 0.25, slide = 0) {
    if (!ac || muted) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(master);
    o.start(); o.stop(ac.currentTime + dur);
  }

  function noise(dur, vol = 0.3, freq = 800) {
    if (!ac || muted) return;
    const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ac.createBufferSource(); s.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = vol;
    s.connect(f).connect(g).connect(master); s.start();
  }

  return {
    init,
    toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    update(player, racing) {
      if (!ac) return;
      const spd = Math.abs(player.speed);
      engine.frequency.setTargetAtTime(60 + spd * 0.32 + (player.boostT > 0 ? 40 : 0), ac.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(racing ? 0.12 + spd / 4000 : 0, ac.currentTime, 0.1);
      skidGain.gain.setTargetAtTime(racing && player.drifting ? 0.1 : 0, ac.currentTime, 0.05);
    },
    sfx(ev) {
      if (!ac || muted) return;
      if (ev & EV.COUNT) blip(440, 0.15, 'square', 0.3);
      if (ev & EV.GO) blip(880, 0.4, 'square', 0.35);
      if (ev & EV.PICKUP) { blip(660, 0.08, 'square', 0.22); setTimeout(() => blip(990, 0.1, 'square', 0.22), 70); }
      if (ev & EV.BOOST) { noise(0.5, 0.35, 1600); blip(220, 0.4, 'sawtooth', 0.2, 440); }
      if (ev & EV.MINI) blip(1200, 0.12, 'triangle', 0.25);
      if (ev & EV.LAP) { blip(784, 0.12, 'triangle', 0.3); setTimeout(() => blip(1046, 0.2, 'triangle', 0.3), 110); }
      if (ev & EV.SPIN) blip(300, 0.5, 'sawtooth', 0.3, -200);
      if (ev & EV.THUNDER) { noise(0.9, 0.5, 300); blip(70, 0.8, 'sine', 0.4); }
      if (ev & EV.BUMP) noise(0.12, 0.25, 500);
      if (ev & EV.FINISH) [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.3), i * 130));
    },
  };
}