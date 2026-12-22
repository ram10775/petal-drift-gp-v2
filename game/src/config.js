// Petal Drift GP — tuning constants. World units are ~centimetres; the track spline lives in track.js.
export const LAPS = 3;
export const STEP = 1 / 60;

export const KART = {
  len: 46, wid: 26, radius: 21,
  accel: 420, brake: 640, reverse: 160, maxReverse: 140,
  drag: 0.6,               // proportional speed loss per second off-throttle
  maxSpeed: 540,
  turn: 2.9,               // rad/s at low speed
  turnHigh: 0.55,          // fraction of turn lost at top speed
  grip: 9,                 // how fast velocity angle chases heading (1/s)
  driftGrip: 2.2,          // same while drifting — the slide
  driftMin: 190,           // min speed to start a drift
  driftTurn: 1.55,         // extra turn multiplier while drifting
  chargeMini: 1.1,         // seconds of drift for a mini-turbo
  miniBoost: 0.85,         // seconds of boost from a mini-turbo
  offMax: 185,             // max speed on grass
  sandMax: 120,
  boostMul: 1.5, boostAcc: 2.1,
  spinTime: 1.15, shrinkTime: 3.2, shrinkMul: 0.72, shieldTime: 7,
};

export const AI = {
  look: 130,               // lookahead distance along the spline
  latAmp: 26,              // personal racing-line wobble
  itemDelay: [0.6, 2.4],   // random seconds an AI waits before using an item
};

export const ITEM = {
  boxRespawn: 4.5,
  roulette: 1.0,
  rows: [0.16, 0.5, 0.84], // fractions of the lap where item box rows sit
  weights: {               // pickup odds by place (1 = leading)
    1: { boost: 0.15, shield: 0.35, oil: 0.35, thunder: 0.15 },
    2: { boost: 0.3, shield: 0.3, oil: 0.25, thunder: 0.15 },
    3: { boost: 0.4, shield: 0.2, oil: 0.2, thunder: 0.2 },
    4: { boost: 0.5, shield: 0.12, oil: 0.13, thunder: 0.25 },
  },
  boostTime: 1.7,
};

export const RUBBER = { behind: 320, mul: 1.07, far: 650, farMul: 1.14 };

export const RACERS = [
  { name: 'HANA', body: '#f45d9c', dark: '#c23a72', helmet: '#ffffff', visor: '#38c7f0', ai: false, skill: 1.045 },
  { name: 'KAI',  body: '#3f7ef7', dark: '#2a55c0', helmet: '#ffd94a', visor: '#22304f', ai: true, skill: 1.0 },
  { name: 'MOMO', body: '#ffc93c', dark: '#d99a12', helmet: '#f45d9c', visor: '#5b3d1e', ai: true, skill: 0.965 },
  { name: 'REX',  body: '#43cf6e', dark: '#249a49', helmet: '#22304f', visor: '#c8f05a', ai: true, skill: 0.93 },
];

export const WORLD = { w: 3200, h: 2250 };
export const ROAD = { half: 88, edge: 10 };