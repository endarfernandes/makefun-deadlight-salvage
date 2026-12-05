// Staged screenshot scenes for Deadlight Salvage (?shot=hero|boarding|sector|manifest).
// Each scene sets the world to a state the real game genuinely reaches — a docked
// skiff, a mid-cut boarding run, the sector map, the solved mystery — from the same
// fixed seed, so the same URL always gives the same frame. No mock art: every pixel
// is drawn by the game's own render code from its own state.

import { MODE_BOARD, MODE_MAP, MODE_SECTOR, SCREEN_PLAY, SCREEN_WIN, boardLayout, dockHulk, resetWorld } from './world.js';

function recoverArtifact(world, hulkIndex) {
  const h = world.hulks[hulkIndex];
  h.charted = true;
  h.salvaged = true;
  h.artifactTaken = true;
  world.charted += 1;
  world.artifacts += 1;
  world.salvage += h.alloy;
  world.science += 25;
  world.log.push({ title: `ARTIFACT — ${h.artifact}`, text: h.log });
}

function chartHulk(world, hulkIndex) {
  const h = world.hulks[hulkIndex];
  if (h.charted) return;
  h.charted = true;
  world.charted += 1;
  world.science += 15;
  world.log.push({ title: `SCAN — ${h.name}`, text: `Derelict ${h.kind}. One artifact aboard: ${h.artifact}. Hull cold, beacon dark.` });
}

function tallyScore(world) {
  world.score = world.artifacts * 1000 + world.salvage * 10 + world.science * 50 + world.charted * 50;
}

/** Stage `name` on `world` and return the screen to show. Unknown names stage the hero. */
export function stageShot(name, world) {
  resetWorld(world);
  world.time = 26;
  if (name === 'boarding') {
    // Mid-cut inside the Halcyon Ring: rover at the artifact, torch half done,
    // oxygen ticking down, two artifacts already in the hold.
    recoverArtifact(world, 0);
    recoverArtifact(world, 1);
    chartHulk(world, 3);
    dockHulk(world, world.hulks[3]);
    const layout = boardLayout(world.hulks[3]);
    world.rover.x = layout.artifact.x - 110;
    world.rover.y = layout.floorY - 14;
    world.rover.vx = 0; world.rover.vy = 0;
    world.board.cut = 0.45;
    world.board.atArtifact = true;
    world.oxy = 47;
    world.fuel = 71;
    world.hull = 88;
    world.messages.push('Cutting the Choir Resonator — hold E. Oxygen 47s.');
    tallyScore(world);
    world.screen = SCREEN_PLAY;
    return SCREEN_PLAY;
  }
  if (name === 'sector') {
    // Sector map: route arcs across all six hulks, one artifact home, two charted.
    world.mode = MODE_MAP;
    world.skiff.x = 2100; world.skiff.y = 1400; world.skiff.vx = 0; world.skiff.vy = 0;
    recoverArtifact(world, 0);
    chartHulk(world, 2);
    world.fuel = 82;
    world.hull = 96;
    world.messages.push('Sector map open. Six hulks, one stripped. Plot the next boarding run.');
    tallyScore(world);
    world.screen = SCREEN_PLAY;
    return SCREEN_PLAY;
  }
  if (name === 'manifest') {
    // The solved mystery: all six artifacts, the full crew log, win screen —
    // staged over the sector map with all six hulks stripped (green rings),
    // so the win card sits on proof of the finished run, not an empty sector.
    for (let i = 0; i < 6; i += 1) recoverArtifact(world, i);
    world.mode = MODE_MAP;
    world.skiff.x = 2100; world.skiff.y = 1400; world.skiff.vx = 0; world.skiff.vy = 0;
    world.fuel = 64;
    world.hull = 81;
    world.oxy = 100;
    world.messages.push('FLEET MYSTERY SOLVED — all six artifacts recovered.');
    tallyScore(world);
    world.screen = SCREEN_WIN;
    return SCREEN_WIN;
  }
  // Hero (default): a genuine approach frame — the skiff drifting in slow
  // toward the giant ring station ISV Petrel, dock ring lit, Vharra's glow
  // bleeding in at the top-right edge. This is a state real play reaches
  // (near a hulk, under dock speed, not yet docked); nothing is faked.
  recoverArtifact(world, 1);
  recoverArtifact(world, 2);
  chartHulk(world, 0);
  chartHulk(world, 4);
  const h0 = world.hulks[0];
  world.skiff.x = h0.x + h0.r + 200;
  world.skiff.y = h0.y - 30;
  world.skiff.vx = -12; world.skiff.vy = 0;
  world.skiff.angle = Math.PI;
  world.camZoom = 0.78; // tighter on the ring than the default sector view
  // Vharra looms just inside the top-right corner, disc and label both in
  // frame, so its glow enters the shot without swallowing the ring.
  world.planet = { x: h0.x + 700, y: h0.y - 480, r: 260, name: 'VHARRA' };
  world.fuel = 78;
  world.hull = 92;
  world.oxy = 100;
  world.messages.push('Approaching ISV PETREL — slow down to dock.');
  tallyScore(world);
  world.screen = SCREEN_PLAY;
  return SCREEN_PLAY;
}
