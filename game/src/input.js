// Keyboard + mouse input for Deadlight Salvage. Tracks held keys, click-to-fly
// targets and the single "action" edge (E). No game logic lives here.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    click: null, // { x, y } in canvas CSS pixels, consumed by main.js
    actionPressed: false, // E edge, consumed by main.js
    scanPressed: false,   // Q edge
    mapPressed: false,    // M edge
    restartPressed: false,// R edge
    pausePressed: false,  // P edge
    /** Thrust vector for the current frame, from held keys. */
    thrust() {
      let ax = 0; let ay = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ax += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) ay -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) ay += 1;
      if (ax !== 0 && ay !== 0) { ax *= Math.SQRT1_2; ay *= Math.SQRT1_2; }
      return { ax, ay, brake: keys.has('Space') };
    },
  };
  const EDGE = { KeyE: 'actionPressed', KeyQ: 'scanPressed', KeyM: 'mapPressed', KeyR: 'restartPressed', KeyP: 'pausePressed' };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (EDGE[e.code] && !e.repeat) input[EDGE[e.code]] = true;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });
  return input;
}
