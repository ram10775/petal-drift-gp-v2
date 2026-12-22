// Keyboard + mouse input: WASD/arrows drive, Space/Shift drift, Enter/E/click use item,
// Enter/click starts from the title, R restarts on results, M mutes.
export function createInput(onStart, onRestart, onMute) {
  const keys = new Set();
  const state = { throttle: 0, steer: 0, drift: false, use: false };
  let usePressed = false;

  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    if (k === 'enter' || k === 'e') usePressed = true;
    if (k === 'm') onMute?.();
  };
  const up = (e) => keys.delete(e.key.toLowerCase());

  addEventListener('keydown', down);
  addEventListener('keyup', up);
  addEventListener('blur', () => keys.clear());
  addEventListener('pointerdown', () => { usePressed = true; });

  return {
    state,
    /** Call once per frame; returns true on the frame a use was pressed. */
    poll(screen) {
      const t = keys.has('w') || keys.has('arrowup') ? 1 : 0;
      const b = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
      state.throttle = t - b;
      state.steer = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      state.drift = keys.has(' ') || keys.has('shift');
      const use = usePressed; usePressed = false;
      if (screen === 'title' && (use || keys.has('enter'))) { onStart?.(); return false; }
      if (screen === 'results' && keys.has('r')) { onRestart?.(); return false; }
      return use;
    },
  };
}