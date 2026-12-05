// Main loop for Deadlight Salvage: fixed-timestep simulation, canvas sizing,
// click-to-fly, action keys, screens (title / play / over / win) and the
// ?shot= staging hook used for the entry's screenshots.

import { STEP, MODE_BOARD, MODE_MAP, MODE_SECTOR, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  EVENT_ARTIFACT, EVENT_DOCKED, EVENT_OVER, EVENT_WIN, MYSTERY_END, canDock, createWorld, dockHulk,
  nearestHulk, resetWorld, scanHulk, stepWorld } from './world.js';
import { drawWorld, cameraFor } from './render.js';
import { hideOverlay, showOverlay, showToast, updateHud } from './hud.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = createWorld();
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const ui = { nearHulk: null, canDock: null };

function resize() {
  const stage = document.getElementById('stage');
  const w = Math.max(320, stage.clientWidth);
  const h = Math.max(240, stage.clientHeight);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas._cssW = w;
  canvas._cssH = h;
}
window.addEventListener('resize', resize);
resize();

function titleCard() {
  return `<h1>DEADLIGHT SALVAGE</h1>
  <h3>ASHEN REACH &middot; SECTOR 7 &middot; THE AURELIA FLEET IS DEAD. BOARD IT.</h3>
  <p class="big">Pilot the salvage skiff <b>ISV Petrel</b> through a debris field of derelict
  hulks. <b>Dock</b>, send the rover in, <b>cut out the artifacts</b> and read the crew
  logs. Six artifacts. Six confessions. One answer to what killed the fleet.</p>
  <p><b>WASD / arrows</b> thrust &middot; <b>click a hulk</b> to fly to it &middot; <b>Q</b> scan &middot;
  <b>E</b> dock / cut / return &middot; <b>M</b> sector map &middot; <b>Space</b> brake.</p>
  <p class="logline">Fuel burns on every thrust. Oxygen drains while boarding. Debris and
  sparking conduits eat hull. Salvage pays for fuel; artifacts pay for the truth.</p>
  <p class="big" style="color:#ffb454">CLICK OR PRESS ANY KEY TO LAUNCH</p>`;
}

function overCard() {
  return `<h1 style="color:#ff5a5a">EXPEDITION LOST</h1>
  <h3>${world.oxy <= 0 ? 'OXYGEN RAN OUT INSIDE THE HULK' : 'THE SKIFF BROKE APART'}</h3>
  <p class="big">Artifacts recovered: <b>${world.artifacts}/6</b> &middot; Salvage: <b>${world.salvage}t</b>
  &middot; Science: <b>${world.science}</b> &middot; Score: <b>${world.score}</b></p>
  <p class="logline">The Reach keeps another crew. The hulks are still out there.</p>
  <p class="big" style="color:#ffb454">PRESS R TO TRY AGAIN</p>`;
}

function winCard() {
  const lines = world.log.filter((l) => l.title.startsWith('ARTIFACT'))
    .map((l) => `<div class="logline"><b>${l.title}:</b> ${l.text}</div>`).join('');
  return `<h1>FLEET MYSTERY SOLVED</h1>
  <h3>ALL SIX ARTIFACTS RECOVERED &middot; SCORE ${world.score}</h3>
  <p class="big">${MYSTERY_END}</p>
  ${lines}
  <p class="big" style="color:#7ee2a0">THE AURELIA FLEET, ACCOUNTED FOR. PRESS R TO SALVAGE AGAIN.</p>`;
}

function startGame() {
  resetWorld(world);
  world.screen = SCREEN_PLAY;
  hideOverlay();
  showToast('Expedition begins. Six hulks drift dead in the Reach.');
}

function endRun(screen) {
  world.screen = screen;
  showOverlay(screen === SCREEN_WIN ? winCard() : overCard());
}

function handleAction() {
  if (world.screen !== SCREEN_PLAY) return;
  if (world.mode === MODE_SECTOR) {
    const h = canDock(world);
    if (h) {
      dockHulk(world, h);
      showToast(`Docked with ${h.name}. Rover deployed — oxygen 100s.`);
    } else if (ui.nearHulk) {
      showToast('Too fast to dock — brake (Space) and drift in slow.');
    }
  }
}

function handleScan() {
  if (world.screen !== SCREEN_PLAY || world.mode !== MODE_SECTOR) return;
  showToast(scanHulk(world));
}

function handleClick() {
  const c = input.click;
  if (!c || world.screen !== SCREEN_PLAY) return;
  const vw = canvas._cssW; const vh = canvas._cssH;
  const cam = cameraFor(world, vw, vh);
  const wx = cam.x + (c.x - vw / 2) / cam.zoom;
  const wy = cam.y + (c.y - vh / 2) / cam.zoom;
  let best = null; let bd = world.mode === MODE_MAP ? 90 : 220;
  for (const h of world.hulks) {
    const d = Math.hypot(wx - h.x, wy - h.y);
    if (d < bd) { bd = d; best = h; }
  }
  if (best) {
    if (world.mode === MODE_MAP) world.mode = MODE_SECTOR;
    world.autopilot = { tx: best.x, ty: best.y };
    showToast(`Autopilot set — ${best.name}.`);
  } else if (world.mode === MODE_SECTOR) {
    world.autopilot = { tx: wx, ty: wy };
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = STEP;
  // One fixed step per animation frame keeps the sim deterministic at 60 Hz.
  if (world.screen === SCREEN_PLAY && !world.paused) {
    const t = input.thrust();
    const simInput = { ax: t.ax, ay: t.ay, brake: t.brake, action: input.actionPressed || input.keys.has('KeyE') };
    const events = stepWorld(world, simInput, dt);
    if (events & EVENT_OVER) endRun(SCREEN_OVER);
    else if (events & EVENT_WIN) endRun(SCREEN_WIN);
    else if (events & EVENT_ARTIFACT) showToast(world.messages[world.messages.length - 1] || 'Artifact recovered!');
    else if (events & EVENT_DOCKED) showToast(world.messages[world.messages.length - 1] || 'Docked.');
  }
  // Edges, consumed once per frame.
  if (input.actionPressed) { handleAction(); input.actionPressed = false; }
  if (input.scanPressed) { handleScan(); input.scanPressed = false; }
  if (input.mapPressed) {
    if (world.screen === SCREEN_PLAY && world.mode !== MODE_BOARD) {
      world.mode = world.mode === MODE_MAP ? MODE_SECTOR : MODE_MAP;
    }
    input.mapPressed = false;
  }
  if (input.restartPressed) { startGame(); input.restartPressed = false; }
  if (input.pausePressed) {
    if (world.screen === SCREEN_PLAY) { world.paused = !world.paused; showToast(world.paused ? 'Paused.' : 'Resumed.'); }
    input.pausePressed = false;
  }
  if (input.click) { handleClick(); input.click = null; }
  if (world.screen === SCREEN_TITLE && (input.keys.size > 0 || input.actionPressed)) startGame();

  // HUD context for this frame.
  const near = nearestHulk(world, world.skiff.x, world.skiff.y);
  ui.nearHulk = near.gap < 700 ? near.hulk : null;
  ui.canDock = world.mode === MODE_SECTOR ? canDock(world) : null;

  const vw = canvas._cssW; const vh = canvas._cssH;
  drawWorld(ctx, world, vw, vh);
  updateHud(world, ui);
  document.getElementById('status').textContent =
    `Deadlight Salvage. Artifacts ${world.artifacts} of 6. Fuel ${Math.ceil(world.fuel)}. Hull ${Math.ceil(world.hull)}. Oxygen ${Math.ceil(world.oxy)}. Score ${world.score}.`;
}

// Title or staged screenshot scene.
if (shotName) {
  stageShot(shotName, world);
  if (world.screen === SCREEN_WIN) showOverlay(winCard());
  hideOverlayIfNotWin();
} else {
  world.screen = SCREEN_TITLE;
  showOverlay(titleCard());
}
function hideOverlayIfNotWin() {
  if (world.screen !== SCREEN_WIN) hideOverlay();
}

// Start on click/keypress from the title screen.
canvas.addEventListener('mousedown', () => {
  if (world.screen === SCREEN_TITLE) startGame();
});
window.addEventListener('keydown', (e) => {
  if (world.screen === SCREEN_TITLE && !e.repeat) startGame();
});

requestAnimationFrame(frame);
