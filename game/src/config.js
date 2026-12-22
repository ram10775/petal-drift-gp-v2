// Petal Drift GP — the tuning table. One place for every number the simulation
// reads: kart feel, AI behaviour, item odds, rubber-banding, racer liveries.
export const LAPS = 3;
export const STEP = 1 / 60;

export const KART = {
  len: 46, wid: 26, radius: 21,
  accel: 430, brake: 660, reverse: 150, maxReverse: 140,
  drag: 0.62,                  // proportional coast-down per second
  maxSpeed: 545,
  turn: 2.95,                  // rad/s at a standstill
  turnHigh: 0.55,              // fraction of steering given up at top speed
  grip: 9.2,                   // how fast velocity angle chases heading (1/s)
  driftGrip: 2.1,              // the slide: much looser chase while drifting
  driftMin: 185,               // speed needed to initiate a drift
  driftTurn: 1.6,              // extra rotation multiplier mid-drift
  chargeMini: 1.05,            // seconds of drift before a mini-turbo fires
  miniBoost: 0.9,              // seconds of boost a mini-turbo grants
  offMax: 190,                 // grass caps speed
  sandMax: 118,                // sand traps cap it harder
  boostMul: 1.52, boostAcc: 2.15,
  spinTime: 1.1, shrinkTime: 3.0, shrinkMul: 0.7, shieldTime: 7,
};

export const AI = {
  look: 142,                   // lookahead distance along the spline
  latAmp: 24,                   // per-kart racing-line wobble
  itemDelay: [0.7, 2.6],       // random beat an AI holds an item before use
};

export const ITEM = {
  boxRespawn: 4.6,
  roulette: 1.0,
  rows: [0.17, 0.52, 0.85],    // fractions of a lap where item rows sit
  weights: {                    // pickup odds by place, 1 = leading
    1: { boost: 0.14, shield: 0.36, oil: 0.35, thunder: 0.15 },
    2: { boost: 0.31, shield: 0.29, oil: 0.25, thunder: 0.15 },
    3: { boost: 0.41, shield: 0.19, oil: 0.20, thunder: 0.20 },
    4: { boost: 0.52, shield: 0.11, oil: 0.13, thunder: 0.24 },
  },
  boostTime: 1.75,
};

export const RUBBER = { behind: 330, mul: 1.07, far: 660, farMul: 1.14 };

export const RACERS = [
  { name: 'HANA', body: '#f45d9c', dark: '#c23a72', helmet: '#ffffff', visor: '#38c7f0', ai: false, skill: 1.05 },
  { name: 'KAI',  body: '#3f7ef7', dark: '#2a55c0', helmet: '#ffd94a', visor: '#22304f', ai: true, skill: 1.0 },
  { name: 'MOMO', body: '#ffc93c', dark: '#d99a12', helmet: '#f45d9c', visor: '#5b3d1e', ai: true, skill: 0.965 },
  { name: 'REX',  body: '#43cf6e', dark: '#249a49', helmet: '#22304f', visor: '#c8f05a', ai: true, skill: 0.93 },
];

export const WORLD = { w: 3200, h: 2250 };
export const ROAD = { half: 88, edge: 10 };