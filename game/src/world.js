// Petal Drift GP — the simulation core. Kart physics (drift charging, mini-turbo,
// surface grip), spline progress and lap counting, AI racers with personalities and
// rubber-banding, item boxes with a place-weighted roulette, oil slicks, thunder,
// shields, soft kart-vs-kart bumps and particles. Fully deterministic per seed.
import { LAPS, KART, AI, ITEM, RUBBER, RACERS, ROAD } from './config.js';
import { makeRng, clamp, shortAngle } from './random.js';
import { buildTrack, pointAt, project, SANDS } from './track.js';

export const EV = { LAP: 1, BOOST: 2, PICKUP: 4, SPIN: 8, THUNDER: 16, COUNT: 32, GO: 64, FINISH: 128, BUMP: 256, MINI: 512 };

// Player (index 0) starts last on the grid; the three AI fill the rows ahead.
const GRID_ORDER = [1, 2, 3, 0];

export function createWorld(seed = 1) {
  const track = buildTrack();
  const world = {
    track, seed, time: 0, screen: 'title', countdown: 0,
    karts: [], boxes: [], oils: [], particles: [], finishCount: 0, _prevS: [],
    rng: makeRng(seed),
    reset(s) {
      world.seed = s ?? world.seed;
      world.rng = makeRng(world.seed);
      world.time = 0; world.screen = 'title'; world.countdown = 3.6;
      world.oils = []; world.particles = []; world.finishCount = 0; world._prevS = [];
      world.karts = RACERS.map((racer, i) => {
        const slot = GRID_ORDER.indexOf(i);
        const row = Math.floor(slot / 2), col = slot % 2;
        const s = track.L - 80 - row * 62;
        const p = pointAt(track, s, col === 0 ? -36 : 36);
        return {
          ...racer, idx: i, s, lat: 0, x: p.x, y: p.y,
          heading: Math.atan2(p.ty, p.tx), velA: Math.atan2(p.ty, p.tx),
          speed: 0, lap: 1, cp: false, prog: 0, lastIdx: 0,
          finished: false, finishTime: 0, place: 0,
          item: null, roulette: 0, itemT: 0, boostT: 0, shieldT: 0, spinT: 0, shrinkT: 0,
          drifting: false, driftDir: 0, driftCharge: 0, offroad: false,
          phase: world.rng() * 7,
        };
      });
      world.boxes = [];
      for (const frac of ITEM.rows) {
        for (const lat of [-52, 0, 52]) {
          const p = pointAt(track, frac * track.L, lat);
          world.boxes.push({ x: p.x, y: p.y, lat, active: true, respawn: 0, spin: world.rng() * 7 });
        }
      }
      return world;
    },
  };
  world.reset(seed);

  world.standings = () => [...world.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });

  function rubberMul(k) {
    if (!k.ai) return 1;
    const gap = world.karts[0].prog - k.prog;
    if (gap > RUBBER.far) return RUBBER.farMul;
    if (gap > RUBBER.behind) return RUBBER.mul;
    return 1;
  }

  function burst(x, y, n, color, spd) {
    for (let i = 0; i < n; i++) {
      const a = world.rng() * Math.PI * 2, v = spd * (0.4 + world.rng() * 0.8);
      world.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.5 + world.rng() * 0.4, max: 0.9, color, size: 2 + world.rng() * 3,
      });
    }
  }

  function spinOut(k) {
    if (k.shieldT > 0) { k.shieldT = 0; return 0; }
    k.spinT = KART.spinTime; k.drifting = false; k.driftCharge = 0;
    burst(k.x, k.y, 14, '#2b2118', 90);
    return EV.SPIN;
  }

  function applyItem(k) {
    const it = k.item; k.item = null;
    if (it === 'boost') { k.boostT = ITEM.boostTime; return EV.BOOST; }
    if (it === 'shield') { k.shieldT = ITEM.shieldTime; return 0; }
    if (it === 'oil') {
      world.oils.push({ x: k.x - Math.cos(k.heading) * 46, y: k.y - Math.sin(k.heading) * 46, age: 0 });
      return 0;
    }
    if (it === 'thunder') {
      const leader = world.standings()[0];
      for (const o of world.karts) {
        if (o === leader) continue;
        if (o.shieldT > 0) { o.shieldT = 0; continue; }
        o.shrinkT = KART.shrinkTime;
      }
      return EV.THUNDER;
    }
    return 0;
  }

  /** The AI brain: chase a wobbling point on the racing line, brake for curvature, dodge oil. */
  world.aiInput = (k) => {
    const tr = world.track;
    const look = AI.look * (0.7 + (k.speed / KART.maxSpeed) * 0.8);
    let latBias = Math.sin(k.prog * 0.004 + k.phase) * AI.latAmp * (k.skill ?? 1);
    for (const o of world.oils) {
      const d = Math.hypot(o.x - k.x, o.y - k.y);
      if (d < 170) {
        const p = project(tr, o.x, o.y, k.lastIdx);
        latBias += (p.lat > 0 ? -1 : 1) * (170 - d) * 0.5;
      }
    }
    const ahead = pointAt(tr, k.s + look, clamp(latBias, -ROAD.half + 20, ROAD.half - 20));
    const want = Math.atan2(ahead.y - k.y, ahead.x - k.x);
    const steer = clamp(shortAngle(k.heading, want) * 2.4, -1, 1);

    let curv = 0;
    for (let d = 30; d < 160; d += 21) {
      const c = Math.abs(tr.samples[(Math.round((k.s + d) / 7) % tr.m + tr.m) % tr.m].curv);
      if (c > curv) curv = c;
    }
    const target = KART.maxSpeed * (k.skill ?? 1) * clamp(1 - curv * 46, 0.42, 1) * rubberMul(k);
    let throttle = k.speed < target ? 1 : k.speed > target * 1.12 ? -0.4 : 0;
    if (k.spinT > 0) throttle = 0;
    const drifting = curv > 0.0055 && k.speed > KART.driftMin + 60;

    if (k.item && k.roulette <= 0) {
      k.itemT -= 1 / 60;
      if (k.itemT <= 0) {
        if (k.item === 'boost' && curv > 0.004) k.itemT = 0.4; // save boost for the straight
        else return { throttle: 1, steer, drift: drifting, use: true };
      }
    }
    return { throttle, steer, drift: drifting, use: false };
  };

  function stepKart(k, dt, inp) {
    const tr = world.track;
    if (world.screen === 'count') { k.speed = 0; return; }

    if (k.spinT > 0) {
      k.spinT -= dt;
      k.heading += 13 * dt;
      k.speed *= 1 - 1.9 * dt;
    } else {
      const pr = project(tr, k.x, k.y, k.lastIdx);
      k.lastIdx = pr.idx; k.s = pr.s; k.lat = pr.lat;
      k.offroad = pr.dist > ROAD.half + 4;
      let surf = KART.maxSpeed;
      if (k.offroad) {
        surf = KART.offMax;
        for (const sand of SANDS) {
          if (Math.hypot(sand.x - k.x, sand.y - k.y) < sand.r) { surf = KART.sandMax; break; }
        }
        if (k.speed > surf && world.rng() < 0.5) {
          world.particles.push({
            x: k.x, y: k.y, vx: (world.rng() - 0.5) * 60, vy: (world.rng() - 0.5) * 60,
            life: 0.4, max: 0.4, color: k.offroad ? '#6b4f2a' : '#8a8f96', size: 2.5,
          });
        }
      }
      const boosting = k.boostT > 0;
      const maxS = surf * (k.skill ?? 1) * (boosting ? KART.boostMul : 1)
        * (k.shrinkT > 0 ? KART.shrinkMul : 1) * (k.ai ? rubberMul(k) : 1);
      if (inp.throttle > 0) k.speed += KART.accel * (boosting ? KART.boostAcc : 1) * inp.throttle * dt;
      else if (inp.throttle < 0) k.speed -= (k.speed > 0 ? KART.brake : KART.reverse) * -inp.throttle * dt;
      else k.speed -= k.speed * KART.drag * dt;
      k.speed = clamp(k.speed, -KART.maxReverse, maxS);
      if (boosting) k.boostT -= dt;

      // Drift: hold through a bend at speed, charge, release for a mini-turbo.
      const wantDrift = inp.drift && Math.abs(k.speed) > KART.driftMin && Math.abs(inp.steer) > 0.15;
      if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(inp.steer); k.driftCharge = 0; }
      if (!wantDrift && k.drifting) {
        k.drifting = false;
        if (k.driftCharge > KART.chargeMini) k.boostT = Math.max(k.boostT, KART.miniBoost);
        k.driftCharge = 0;
      }
      if (k.drifting) {
        k.driftCharge += dt;
        const tier = k.driftCharge > KART.chargeMini ? 2 : k.driftCharge > 0.55 ? 1 : 0;
        if (tier && world.rng() < 0.7) {
          world.particles.push({
            x: k.x - Math.cos(k.heading) * 20, y: k.y - Math.sin(k.heading) * 20,
            vx: (world.rng() - 0.5) * 90, vy: (world.rng() - 0.5) * 90,
            life: 0.3, max: 0.3, color: tier === 2 ? '#c46bff' : '#ffb340', size: 2.5,
          });
        }
      }

      const speedFrac = clamp(Math.abs(k.speed) / KART.maxSpeed, 0, 1.4);
      let turn = KART.turn * (1 - KART.turnHigh * speedFrac) * (k.drifting ? KART.driftTurn : 1);
      if (k.drifting && inp.steer !== 0 && k.driftDir !== Math.sign(inp.steer)) turn *= 0.55;
      k.heading += inp.steer * turn * dt * (k.speed < 0 ? -1 : 1);
      const grip = k.drifting ? KART.driftGrip : KART.grip;
      k.velA += shortAngle(k.velA, k.heading) * Math.min(1, grip * dt);
    }

    k.x += Math.cos(k.velA) * k.speed * dt;
    k.y += Math.sin(k.velA) * k.speed * dt;
    if (k.boostT > 0 && world.rng() < 0.8) {
      world.particles.push({
        x: k.x - Math.cos(k.heading) * 26, y: k.y - Math.sin(k.heading) * 26,
        vx: -Math.cos(k.heading) * 120 + (world.rng() - 0.5) * 40,
        vy: -Math.sin(k.heading) * 120 + (world.rng() - 0.5) * 40,
        life: 0.28, max: 0.28, color: world.rng() < 0.5 ? '#ff8c2e' : '#ffd94a', size: 3.5,
      });
    }
    if (k.shieldT > 0) k.shieldT -= dt;
    if (k.shrinkT > 0) k.shrinkT -= dt;

    // Lap progress: must pass the far-side checkpoint before the line counts.
    const pr = project(tr, k.x, k.y, k.lastIdx);
    k.lastIdx = pr.idx; k.s = pr.s; k.lat = pr.lat;
    const L = tr.L;
    if (pr.s > L * 0.42 && pr.s < L * 0.58) k.cp = true;
    const prev = world._prevS[k.idx] ?? k.s;
    world._prevS[k.idx] = k.s;
    if (prev > L * 0.88 && k.s < L * 0.12 && k.cp && !k.finished) {
      k.cp = false; k.lap++;
      if (k.lap > LAPS) { k.finished = true; k.finishTime = world.time; k.place = ++world.finishCount; }
    } else if (prev < L * 0.12 && k.s > L * 0.88) {
      k.lap = Math.max(1, k.lap - 1);
    }
    k.prog = (k.lap - 1) * L + k.s;
  }

  world.step = (dt, input) => {
    world.time += dt;
    let ev = 0;
    if (world.screen === 'count') {
      const before = Math.ceil(world.countdown);
      world.countdown -= dt;
      const after = Math.ceil(world.countdown);
      if (after < before && after > 0) ev |= EV.COUNT;
      if (world.countdown <= 0) { world.screen = 'race'; ev |= EV.GO; }
    }
    if (world.screen === 'race' || world.screen === 'results') {
      const player = world.karts[0];
      for (const k of world.karts) {
        const inp = (!k.ai && k === player && world.screen === 'race') ? input : world.aiInput(k);
        stepKart(k, dt, inp);
      }
      for (const b of world.boxes) {
        b.spin += dt * 2.4;
        if (!b.active) { b.respawn -= dt; if (b.respawn <= 0) b.active = true; continue; }
        for (const k of world.karts) {
          if (k.finished || k.item || k.roulette > 0) continue;
          if (Math.hypot(b.x - k.x, b.y - k.y) < 34) {
            b.active = false; b.respawn = ITEM.boxRespawn; k.roulette = ITEM.roulette;
            burst(b.x, b.y, 10, '#ffd94a', 120);
            ev |= EV.PICKUP;
            break;
          }
        }
      }
      for (const k of world.karts) {
        if (k.roulette <= 0) continue;
        k.roulette -= dt;
        if (k.roulette > 0) continue;
        k.roulette = 0;
        const place = clamp(world.standings().indexOf(k) + 1, 1, 4);
        const r = world.rng();
        let acc = 0;
        for (const [name, p] of Object.entries(ITEM.weights[place])) {
          acc += p;
          if (r <= acc) { k.item = name; break; }
        }
        k.item ??= 'boost';
        k.itemT = AI.itemDelay[0] + world.rng() * (AI.itemDelay[1] - AI.itemDelay[0]);
      }
      for (const k of world.karts) {
        const wantsUse = !k.item || k.roulette > 0 || k.finished ? false
          : k.ai ? k.itemT <= 0 : Boolean(input?.use);
        if (wantsUse) ev |= applyItem(k);
      }
      for (let i = world.oils.length - 1; i >= 0; i--) {
        const o = world.oils[i];
        o.age += dt;
        if (o.age > 14) { world.oils.splice(i, 1); continue; }
        for (const k of world.karts) {
          if (k.finished || k.spinT > 0) continue;
          if (Math.hypot(o.x - k.x, o.y - k.y) < 30) ev |= spinOut(k);
        }
      }
      const ks = world.karts;
      for (let i = 0; i < ks.length; i++) {
        for (let j = i + 1; j < ks.length; j++) {
          const a = ks[i], b = ks[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d > 0 && d < KART.radius * 2) {
            const push = (KART.radius * 2 - d) / 2, nx = dx / d, ny = dy / d;
            a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
            a.speed *= 0.965; b.speed *= 0.965;
            if (world.screen === 'race') ev |= EV.BUMP;
          }
        }
      }
      for (let i = world.particles.length - 1; i >= 0; i--) {
        const p = world.particles[i];
        p.life -= dt;
        if (p.life <= 0) { world.particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 1 - 2.4 * dt; p.vy *= 1 - 2.4 * dt;
      }
      if (world.screen === 'race' && (player.finished || world.karts.every(k => k.finished))) {
        world.screen = 'results';
        ev |= EV.FINISH;
      }
    }
    return ev;
  };

  return world;
}