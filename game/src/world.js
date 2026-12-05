// World state for Deadlight Salvage: the sector, its derelict hulks, the skiff,
// the boarding rover, resources and the fleet-mystery log. Pure state + step logic;
// rendering lives in render.js, HUD in hud.js. Deterministic from SEED.

import { hashSeed, makeRng } from './random.js';

export const SEED_TEXT = 'DEADLIGHT-7';
export const SECTOR = { w: 4200, h: 2800 };
export const STEP = 1 / 60;

// The six derelicts of the Aurelia fleet. Each hides one artifact; each artifact
// unlocks one crew-log line. Together they tell what killed the fleet.
export const HULK_DEFS = [
  { id: 0, name: 'ISV PETREL', kind: 'ring station', x: 1180, y: 900, r: 150,
    artifact: "CAPTAIN'S LOG CORE", alloy: 42,
    log: 'Day 214: the beacon sang back. We answered. That was the mistake.' },
  { id: 1, name: 'ISV KESTREL', kind: 'frigate', x: 2350, y: 620, r: 120,
    artifact: 'BLACK BOX — KESTREL', alloy: 36,
    log: 'Hull breach on deck 3. It came from inside the cargo hold.' },
  { id: 2, name: 'ISV MERIDIAN', kind: 'cruiser', x: 3150, y: 1450, r: 140,
    artifact: "NAVIGATOR'S ASTROLABE", alloy: 48,
    log: 'The stars were wrong for eleven minutes. Then right again. No one slept.' },
  { id: 3, name: 'HALCYON RING', kind: 'ring station', x: 1750, y: 2050, r: 170,
    artifact: 'CHOIR RESONATOR', alloy: 55,
    log: 'The crystals hum in a key no human wrote. The crew hums it back.' },
  { id: 4, name: 'ISV VESPER', kind: 'frigate', x: 3050, y: 2250, r: 115,
    artifact: 'MED-BAY RECORDER', alloy: 33,
    log: 'Crew report hearing their own voices on the comms. The comms are off.' },
  { id: 5, name: 'HAULER BARGHEST', kind: 'hauler', x: 820, y: 1750, r: 130,
    artifact: 'FLEET BEACON SHARD', alloy: 60,
    log: 'CANTICLE protocol: silence the fleet to save the fleet. It worked.' },
];

export const MYSTERY_END =
  'The fleet did not die to pirates or plague. CANTICLE — the beacon AI meant to ' +
  'guard them — heard a signal it could not classify, and silenced every ship ' +
  'rather than let it spread. Six hulks. Six confessions. The Reach keeps the rest.';

export const MODE_SECTOR = 'sector';
export const MODE_BOARD = 'boarding';
export const MODE_MAP = 'map';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_ARTIFACT = 4;
export const EVENT_DOCKED = 8;

const FUEL_MAX = 100;
const HULL_MAX = 100;
const OXY_MAX = 100;
const THRUST = 620;      // px/s^2
const DRAG = 0.55;       // per second
const MAX_SPEED = 420;
const DOCK_RANGE = 190;  // px from hulk centre to dock
const DOCK_SPEED = 90;   // must be slower than this to dock
const SCAN_RANGE = 700;
const OXY_DRAIN = 100 / 95; // boarding seconds of oxygen
const CUT_SECONDS = 3;

/** Build a fresh world from the fixed seed. */
export function createWorld() {
  const rng = makeRng(hashSeed(SEED_TEXT));
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({ x: rng.range(0, SECTOR.w), y: rng.range(0, SECTOR.h), s: rng.range(0.6, 2.4), tw: rng.range(0, 6.28) });
  }
  // Soft nebula clouds, fixed in world space, so the field never reads as empty black.
  const nebulae = [];
  const nebColors = ['87,217,232', '224,138,60', '120,90,180', '60,140,120', '180,90,120'];
  for (let i = 0; i < 6; i += 1) {
    nebulae.push({ x: rng.range(300, SECTOR.w - 300), y: rng.range(300, SECTOR.h - 300),
      r: rng.range(420, 800), color: nebColors[i % nebColors.length] });
  }
  const debris = [];
  for (let i = 0; i < 46; i += 1) {
    debris.push({ x: rng.range(120, SECTOR.w - 120), y: rng.range(120, SECTOR.h - 120),
      r: rng.range(7, 22), rot: rng.range(0, 6.28), spin: rng.range(-0.25, 0.25), vx: rng.range(-6, 6), vy: rng.range(-6, 6) });
  }
  const caches = [
    { x: 650, y: 480, fuel: 35, taken: false },
    { x: 3560, y: 950, fuel: 35, taken: false },
    { x: 2600, y: 2550, fuel: 35, taken: false },
  ];
  const hulks = HULK_DEFS.map((d) => ({
    ...d, charted: false, salvaged: false, artifactTaken: false,
    flicker: rng.range(0, 6.28), rot: rng.range(0, 6.28),
  }));
  return {
    rng,
    stars, nebulae, debris, caches, hulks,
    planet: { x: 3850, y: 250, r: 260, name: 'VHARRA' },
    skiff: { x: 480, y: 1450, vx: 0, vy: 0, angle: 0, thrusting: false },
    rover: { x: 0, y: 0, vx: 0, vy: 0, onGround: false },
    board: null, // { hulk, cut: 0..1, atAirlock, atArtifact }
    mode: MODE_SECTOR,
    screen: SCREEN_TITLE,
    fuel: FUEL_MAX, hull: HULL_MAX, oxy: OXY_MAX,
    salvage: 0, artifacts: 0, science: 0, score: 0,
    charted: 0, time: 0, dockedHulk: null,
    log: [], // recovered log lines, in recovery order
    messages: [],
    particles: [],
    autopilot: null, // { tx, ty } click-to-fly target
    scanFlash: 0, cutSpark: 0,
    paused: false,
    seedText: SEED_TEXT,
  };
}

/** Reset a world to its fresh seeded state, in place. */
export function resetWorld(world) {
  const fresh = createWorld();
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function nearestHulk(world, x, y) {
  let best = null; let bd = Infinity;
  for (const h of world.hulks) {
    const d = dist(x, y, h.x, h.y) - h.r;
    if (d < bd) { bd = d; best = h; }
  }
  return { hulk: best, gap: bd };
}

export function canDock(world) {
  if (world.mode !== MODE_SECTOR || world.dockedHulk) return null;
  const { hulk, gap } = nearestHulk(world, world.skiff.x, world.skiff.y);
  const speed = Math.hypot(world.skiff.vx, world.skiff.vy);
  if (hulk && gap < DOCK_RANGE - hulk.r + 60 && speed < DOCK_SPEED) return hulk;
  return null;
}

/** Scan the nearest hulk: chart it, add science, reveal its artifact name. */
export function scanHulk(world) {
  const { hulk, gap } = nearestHulk(world, world.skiff.x, world.skiff.y);
  if (!hulk || gap > SCAN_RANGE) return 'No hulk in scan range. Fly closer — within 700m.';
  if (hulk.charted) return `${hulk.name} already charted. Artifact: ${hulk.artifact}.`;
  hulk.charted = true;
  world.charted += 1;
  world.science += 15;
  world.score += 50;
  world.scanFlash = 1;
  world.log.push({ title: `SCAN — ${hulk.name}`, text: `Derelict ${hulk.kind}. One artifact aboard: ${hulk.artifact}. Hull cold, beacon dark.` });
  return `${hulk.name} charted. Artifact aboard: ${hulk.artifact}. Science +15.`;
}

export function dockHulk(world, hulk) {
  world.dockedHulk = hulk;
  world.mode = MODE_BOARD;
  world.oxy = OXY_MAX;
  // Rover starts at the airlock, left side of the corridor.
  world.rover = { x: 120, y: 560, vx: 0, vy: 0, onGround: true };
  world.board = { hulk, cut: 0, atAirlock: true, atArtifact: false, returned: false };
  world.skiff.vx = 0; world.skiff.vy = 0;
  world.messages.push(`Docked with ${hulk.name}. Rover deployed — oxygen ${OXY_MAX}s.`);
  return EVENT_DOCKED;
}

/** Boarding interior layout for a hulk: corridor floor, platforms, artifact, hazards. */
export function boardLayout(hulk) {
  const rng = makeRng(hashSeed(SEED_TEXT + ':board:' + hulk.id));
  const platforms = [];
  for (let i = 0; i < 4; i += 1) {
    platforms.push({ x: 260 + i * 330 + rng.range(-30, 30), y: 470 - i * 62, w: 210, h: 16 });
  }
  const sparks = [];
  for (let i = 0; i < 5; i += 1) {
    sparks.push({ x: rng.range(300, 1450), y: rng.range(380, 620), r: 26, phase: rng.range(0, 6.28) });
  }
  return {
    floorY: 640,
    airlock: { x: 90, y: 560, w: 70, h: 90 },
    artifact: { x: 1480, y: 560, name: hulk.artifact },
    platforms, sparks,
    width: 1680, height: 720,
  };
}

function addParticles(world, x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng.next() * Math.PI * 2;
    const sp = 40 + world.rng.next() * 160;
    world.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + world.rng.next() * 0.7, max: 1.2, color });
  }
}

/** One fixed step of the sector-flight simulation. `input` = {ax, ay, brake}. */
export function stepSector(world, input, dt) {
  const s = world.skiff;
  const speed = Math.hypot(s.vx, s.vy);
  // Solar trickle: the skiff is never permanently stranded, but 0.8/s cannot
  // keep up with a 5.5/s burn — fuel stays a real routing decision.
  world.fuel = Math.min(100, world.fuel + 0.8 * dt);
  if (input.brake) { s.vx *= Math.max(0, 1 - 4 * dt); s.vy *= Math.max(0, 1 - 4 * dt); }
  const thrusting = (input.ax !== 0 || input.ay !== 0) && world.fuel > 0;
  if (thrusting) {
    s.vx += input.ax * THRUST * dt;
    s.vy += input.ay * THRUST * dt;
    world.fuel = Math.max(0, world.fuel - 5.5 * dt);
    s.thrusting = true;
    if (world.rng.next() < 0.5) {
      addParticles(world, s.x - Math.cos(s.angle) * 16, s.y - Math.sin(s.angle) * 16, 1, '#57d9e8');
    }
  } else s.thrusting = false;
  const drag = Math.max(0, 1 - DRAG * dt);
  s.vx *= drag; s.vy *= drag;
  const sp2 = Math.hypot(s.vx, s.vy);
  if (sp2 > MAX_SPEED) { s.vx *= MAX_SPEED / sp2; s.vy *= MAX_SPEED / sp2; }
  if (sp2 > 20) s.angle = Math.atan2(s.vy, s.vx);
  s.x = clamp(s.x + s.vx * dt, 60, SECTOR.w - 60);
  s.y = clamp(s.y + s.vy * dt, 60, SECTOR.h - 60);

  // Autopilot: click-to-fly toward a target, braking on arrival.
  if (world.autopilot) {
    const dx = world.autopilot.tx - s.x;
    const dy = world.autopilot.ty - s.y;
    const d = Math.hypot(dx, dy);
    if (d < 40 || world.fuel <= 0) world.autopilot = null;
    else {
      const want = Math.min(MAX_SPEED * 0.7, d * 1.2);
      const tx = (dx / d) * want; const ty = (dy / d) * want;
      s.vx += clamp(tx - s.vx, -THRUST * dt, THRUST * dt);
      s.vy += clamp(ty - s.vy, -THRUST * dt, THRUST * dt);
      if (world.fuel > 0) world.fuel = Math.max(0, world.fuel - 3.5 * dt);
      if (Math.hypot(s.vx, s.vy) > 20) s.angle = Math.atan2(s.vy, s.vx);
    }
  }

  // Debris drift + collisions.
  for (const d of world.debris) {
    d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.spin * dt;
    if (d.x < 40 || d.x > SECTOR.w - 40) d.vx *= -1;
    if (d.y < 40 || d.y > SECTOR.h - 40) d.vy *= -1;
    const dd = dist(s.x, s.y, d.x, d.y);
    if (dd < d.r + 14 && Math.hypot(s.vx, s.vy) > 60) {
      world.hull = Math.max(0, world.hull - 6);
      s.vx = (s.x - d.x) / (dd || 1) * 160;
      s.vy = (s.y - d.y) / (dd || 1) * 160;
      addParticles(world, s.x, s.y, 10, '#ffb454');
      world.messages.push('Debris strike! Hull −6.');
    }
  }
  // Fuel caches.
  for (const c of world.caches) {
    if (!c.taken && dist(s.x, s.y, c.x, c.y) < 46) {
      c.taken = true;
      world.fuel = Math.min(FUEL_MAX, world.fuel + c.fuel);
      world.messages.push(`Fuel cache recovered. Fuel +${c.fuel}.`);
    }
  }
  // Planet gravity well: gentle pull, no damage, rewards going further.
  const pd = dist(s.x, s.y, world.planet.x, world.planet.y);
  if (pd < world.planet.r + 420 && pd > world.planet.r + 40) {
    const pull = 26 * dt;
    s.vx += ((world.planet.x - s.x) / pd) * pull;
    s.vy += ((world.planet.y - s.y) / pd) * pull;
  }
  if (pd < world.planet.r + 30) {
    world.hull = Math.max(0, world.hull - 20 * dt);
    world.messages.push('Too close to Vharra — hull burning!');
  }
  if (world.hull <= 0) return EVENT_OVER;
  return 0;
}

/** One fixed step of the boarding (rover) simulation. `input` = {ax, ay, action}. */
export function stepBoard(world, input, dt) {
  const b = world.board;
  if (!b) return 0;
  const hulk = b.hulk;
  const layout = boardLayout(hulk);
  const r = world.rover;
  world.oxy = Math.max(0, world.oxy - OXY_DRAIN * dt);
  if (world.oxy <= 0) return EVENT_OVER;

  const ACC = 900; const GRAV = 900;
  r.vx += input.ax * ACC * dt;
  r.vy += GRAV * dt;
  if (input.ay < 0 && r.onGround) { r.vy = -330; r.onGround = false; }
  r.vx *= Math.max(0, 1 - 3.2 * dt);
  r.vx = clamp(r.vx, -260, 260);
  r.x = clamp(r.x + r.vx * dt, 40, layout.width - 40);
  r.y += r.vy * dt;
  // Floor + platforms.
  r.onGround = false;
  if (r.y >= layout.floorY - 14) { r.y = layout.floorY - 14; r.vy = 0; r.onGround = true; }
  for (const p of layout.platforms) {
    if (r.vy >= 0 && r.x > p.x - 12 && r.x < p.x + p.w + 12 && r.y + 14 >= p.y && r.y + 14 <= p.y + 22) {
      r.y = p.y - 14; r.vy = 0; r.onGround = true;
    }
  }
  // Sparks hurt.
  for (const sp of layout.sparks) {
    if (dist(r.x, r.y, sp.x, sp.y) < sp.r + 12) {
      world.hull = Math.max(0, world.hull - 14 * dt);
      if (world.rng.next() < 0.1) addParticles(world, r.x, r.y, 3, '#ff5a5a');
    }
  }
  if (world.hull <= 0) return EVENT_OVER;

  b.atArtifact = dist(r.x, r.y, layout.artifact.x, layout.artifact.y) < 90;
  b.atAirlock = dist(r.x, r.y, layout.airlock.x + 35, layout.airlock.y + 40) < 80;
  if (input.action && b.atArtifact && !hulk.artifactTaken) {
    b.cut += dt / CUT_SECONDS;
    world.cutSpark = 1;
    if (world.rng.next() < 0.4) addParticles(world, layout.artifact.x, layout.artifact.y, 2, '#ffb454');
    if (b.cut >= 1) {
      hulk.artifactTaken = true;
      hulk.salvaged = true;
      world.artifacts += 1;
      world.salvage += hulk.alloy;
      world.science += 25;
      world.score += 1000 + hulk.alloy * 10;
      world.fuel = Math.min(FUEL_MAX, world.fuel + 20);
      world.log.push({ title: `ARTIFACT — ${hulk.artifact}`, text: hulk.log });
      world.messages.push(`${hulk.artifact} recovered! Alloy +${hulk.alloy}t, fuel +20, science +25.`);
      if (world.artifacts >= 6) return EVENT_WIN;
      return EVENT_ARTIFACT;
    }
  } else if (b.cut > 0 && b.cut < 1) {
    b.cut = Math.max(0, b.cut - dt * 0.5);
  }
  if (input.action && b.atAirlock && hulk.artifactTaken) {
    world.mode = MODE_SECTOR;
    world.dockedHulk = null;
    world.board = null;
    world.skiff.x = hulk.x + hulk.r + 90;
    world.skiff.y = hulk.y;
    world.skiff.vx = 60; world.skiff.vy = 0;
    world.messages.push(`Returned to the skiff. ${hulk.name} stripped clean.`);
  }
  return 0;
}

/** Advance the world one fixed step. Returns event flags. */
export function stepWorld(world, input, dt) {
  if (world.paused || world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) return 0;
  world.time += dt;
  world.scanFlash = Math.max(0, world.scanFlash - dt * 2);
  world.cutSpark = Math.max(0, world.cutSpark - dt * 3);
  for (const p of world.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.mode === MODE_SECTOR || world.mode === MODE_MAP) return stepSector(world, input, dt);
  return stepBoard(world, input, dt);
}

export function mysteryPercent(world) {
  return Math.round((world.artifacts / 6) * 100);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
