// Petal Drift GP — input. WASD and the arrow keys drive, Space (or Shift) drifts,
// Enter / E / pointer-down uses an item and starts the race from the title screen,
// R restarts from the results, M mutes. Poll is called once per simulation frame;
// "use" is edge-triggered so one press fires exactly once.
export function createInput(onStart, onRestart, onMute) {
  const keys = new Set();
  const state = { throttle: 0, steer: 0, drift: false, use: false };
  let useQueued = false;

  const PREVENT = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ']);

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (PREVENT.has(k)) e.preventDefault();
    keys.add(k);
    if (k === 'enter' || k === 'e') useQueued = true;
    if (k === 'm') onMute?.();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  addEventListener('pointerdown', () => { useQueued = true; });

  return {
    state,
    poll(screen) {
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      state.throttle = (up ? 1 : 0) - (down ? 1 : 0);
      state.steer = (right ? 1 : 0) - (left ? 1 : 0);
      state.drift = keys.has(' ') || keys.has('shift');
      const use = useQueued;
      useQueued = false;
      if (screen === 'title' && use) { onStart?.(); return false; }
      if (screen === 'results' && keys.has('r')) { onRestart?.(); return false; }
      return use;
    },
  };
}