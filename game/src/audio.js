// Petal Drift GP — all sound is synthesised with WebAudio, no audio files.
// A sawtooth engine hum pitched by speed, a band-passed noise skid while drifting,
// and one-shot blips for pickups, boosts, laps, the countdown, spins, thunder,
// bumps and the finish fanfare. Created lazily on the first user gesture.
import { EV } from './world.js';

export function createAudio() {
  let ac = null, master = null, engine = null, engineGain = null, skidGain = null;
  let muted = false;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);

    engine = ac.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 70;
    const lowpass = ac.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 420;
    engineGain = ac.createGain();
    engineGain.gain.value = 0;
    engine.connect(lowpass).connect(engineGain).connect(master);
    engine.start();

    const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const skid = ac.createBufferSource();
    skid.buffer = noiseBuf;
    skid.loop = true;
    const bandpass = ac.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 900;
    bandpass.Q.value = 1.2;
    skidGain = ac.createGain();
    skidGain.gain.value = 0;
    skid.connect(bandpass).connect(skidGain).connect(master);
    skid.start();
  }

  function blip(freq, dur, type = 'square', vol = 0.25, slide = 0) {
    if (!ac || muted) return;
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ac.currentTime + dur);
    gain.gain.value = vol;
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, vol = 0.3, cutoff = 800) {
    if (!ac || muted) return;
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoff;
    const gain = ac.createGain();
    gain.gain.value = vol;
    src.connect(lp).connect(gain).connect(master);
    src.start();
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
      if (ev & EV.LAP) { blip(784, 0.12, 'triangle', 0.3); setTimeout(() => blip(1046, 0.2, 'triangle', 0.3), 110); }
      if (ev & EV.SPIN) blip(300, 0.5, 'sawtooth', 0.3, -200);
      if (ev & EV.THUNDER) { noise(0.9, 0.5, 300); blip(70, 0.8, 'sine', 0.4); }
      if (ev & EV.BUMP) noise(0.12, 0.25, 500);
      if (ev & EV.FINISH) [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.3), i * 130));
    },
  };
}