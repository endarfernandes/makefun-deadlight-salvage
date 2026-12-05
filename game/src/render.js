// Canvas rendering for Deadlight Salvage: the sector, the hulks, the skiff,
// the boarding corridor and the minimap. All art is drawn in code — no images,
// no network. Palette: near-black space, rust-orange derelicts, cyan instruments.

import { SECTOR, MODE_BOARD, MODE_MAP, MODE_SECTOR, boardLayout } from './world.js';

const CYAN = '#57d9e8';
const AMBER = '#ffb454';
const RUST = '#e08a3c';
const BONE = '#e8e6df';
const DIM = '#8fa3bf';
const RED = '#ff5a5a';

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/** Camera for the current view: follows the skiff, or fits the whole sector in map mode. */
export function cameraFor(world, vw, vh) {
  if (world.mode === MODE_MAP) {
    const zoom = Math.min(vw / (SECTOR.w + 200), vh / (SECTOR.h + 200));
    return { x: SECTOR.w / 2, y: SECTOR.h / 2, zoom };
  }
  if (world.mode === MODE_BOARD) {
    // Fill the height; follow the rover horizontally so the artifact and the
    // cutting action stay in frame.
    const zoom = vh / 720;
    const half = vw / (2 * zoom);
    return { x: clamp(world.rover.x, half, 1680 - half), y: 360, zoom };
  }
  const zoom = world.camZoom || clamp(Math.min(vw / 1500, vh / 950), 0.68, 1.05);
  return { x: world.skiff.x, y: world.skiff.y, zoom };
}

function drawStars(ctx, world, cam, vw, vh) {
  ctx.save();
  for (const n of world.nebulae) {
    const nx = (n.x - cam.x) * cam.zoom + vw / 2;
    const ny = (n.y - cam.y) * cam.zoom + vh / 2;
    const nr = n.r * cam.zoom;
    if (nx + nr < 0 || nx - nr > vw || ny + nr < 0 || ny - nr > vh) continue;
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
    // A touch brighter in map mode so the route reads over space, not void.
    const a = world.mode === MODE_MAP ? 0.16 : 0.10;
    g.addColorStop(0, `rgba(${n.color},${a})`);
    g.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(nx, ny, nr, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of world.stars) {
    const sx = (s.x - cam.x) * cam.zoom + vw / 2;
    const sy = (s.y - cam.y) * cam.zoom + vh / 2;
    if (sx < -4 || sx > vw + 4 || sy < -4 || sy > vh + 4) continue;
    const tw = 0.6 + 0.4 * Math.sin(world.time * 1.4 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.s > 1.6 ? BONE : DIM;
    ctx.fillRect(sx, sy, s.s, s.s);
  }
  ctx.restore();
}

function drawPlanet(ctx, world, cam, vw, vh) {
  const p = world.planet;
  const x = (p.x - cam.x) * cam.zoom + vw / 2;
  const y = (p.y - cam.y) * cam.zoom + vh / 2;
  const r = p.r * cam.zoom;
  if (x + r < -50 || x - r > vw + 50 || y + r < -50 || y - r > vh + 50) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.45);
  glow.addColorStop(0, 'rgba(87,217,232,0.20)');
  glow.addColorStop(1, 'rgba(87,217,232,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, Math.PI * 2); ctx.fill();
  // Body: banded gas giant, rust + teal.
  const body = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  body.addColorStop(0, '#3d2c1e'); body.addColorStop(0.35, '#8a5a2e');
  body.addColorStop(0.55, '#c98a4a'); body.addColorStop(0.75, '#5e7d84'); body.addColorStop(1, '#2c3a44');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Bands.
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#e8e6df';
  for (let i = 0; i < 5; i += 1) ctx.fillRect(x - r, y - r * 0.6 + i * r * 0.32, r * 2, r * 0.07);
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffb454';
  ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.22, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Ring.
  ctx.save();
  ctx.strokeStyle = 'rgba(232,230,223,0.35)'; ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath(); ctx.ellipse(x, y, r * 1.55, r * 0.32, -0.25, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = BONE; ctx.font = `700 ${Math.max(11, 13 * cam.zoom)}px ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('VHARRA — GAS GIANT', x, y + r + 20);
}

function drawHulk(ctx, world, h, cam, vw, vh) {
  const x = (h.x - cam.x) * cam.zoom + vw / 2;
  const y = (h.y - cam.y) * cam.zoom + vh / 2;
  const r = h.r * cam.zoom;
  if (x + r < -80 || x - r > vw + 80 || y + r < -80 || y - r > vh + 80) return;
  const flick = 0.55 + 0.45 * Math.sin(world.time * 2.1 + h.flicker);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(h.rot * 0.05);
  if (h.kind === 'ring station') {
    // Broken ring: thick arc segments with gaps, rust plating, amber lights.
    // Bright rim so the station reads against black at thumbnail size.
    ctx.lineWidth = Math.max(6, r * 0.22);
    ctx.strokeStyle = '#6b3d18';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#a86a2e';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0.3, 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 2.7, 4.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 5.0, 5.9); ctx.stroke();
    // Lit outer rim.
    ctx.strokeStyle = 'rgba(255,180,84,0.55)'; ctx.lineWidth = Math.max(1.5, r * 0.02);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.stroke();
    // Spokes.
    ctx.strokeStyle = '#7a4a20'; ctx.lineWidth = Math.max(3, r * 0.06);
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78); ctx.stroke();
    }
    // Hub.
    ctx.fillStyle = '#3a2412';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = RUST; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.stroke();
    // Flickering amber windows along the ring — bigger and brighter.
    ctx.fillStyle = AMBER;
    for (let i = 0; i < 10; i += 1) {
      const a = i * 0.63 + 0.2;
      if (i % 3 === 0 && Math.sin(world.time * 3 + i * 2) > 0.2) continue; // dead lights
      ctx.globalAlpha = flick * (0.75 + (i % 2) * 0.25);
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, Math.max(2.5, r * 0.05), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Frigate / hauler / cruiser: long broken hull with spine and pods.
    const len = r * 1.5; const wid = r * 0.42;
    ctx.fillStyle = '#3a2412';
    ctx.beginPath();
    ctx.moveTo(-len / 2, -wid / 2); ctx.lineTo(len * 0.35, -wid / 2);
    ctx.lineTo(len / 2, 0); ctx.lineTo(len * 0.35, wid / 2);
    ctx.lineTo(-len / 2, wid / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = RUST; ctx.lineWidth = 2; ctx.stroke();
    // Broken bow: jagged gap.
    ctx.fillStyle = '#05070d';
    ctx.beginPath(); ctx.moveTo(len * 0.35, -wid / 2); ctx.lineTo(len / 2, 0); ctx.lineTo(len * 0.35, wid / 2);
    ctx.lineTo(len * 0.22, wid * 0.2); ctx.lineTo(len * 0.3, 0); ctx.lineTo(len * 0.22, -wid * 0.2); ctx.closePath(); ctx.fill();
    // Spine + pods.
    ctx.fillStyle = '#5e3a1c';
    ctx.fillRect(-len * 0.3, -wid * 0.14, len * 0.55, wid * 0.28);
    ctx.fillStyle = '#2c1c0e';
    ctx.beginPath(); ctx.arc(-len * 0.32, 0, wid * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(len * 0.05, 0, wid * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = AMBER; ctx.globalAlpha = flick;
    for (let i = 0; i < 6; i += 1) {
      ctx.fillRect(-len * 0.25 + i * len * 0.1, -wid * 0.08, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // Salvaged marker.
  if (h.salvaged) {
    ctx.strokeStyle = '#7ee2a0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r + 10, 0, Math.PI * 2); ctx.stroke();
  }
  // Label.
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.max(11, 13 * cam.zoom)}px ui-monospace, monospace`;
  ctx.fillStyle = h.salvaged ? '#7ee2a0' : AMBER;
  ctx.fillText(h.name + (h.salvaged ? ' — STRIPPED' : ''), x, y - r - 12);
  ctx.font = `${Math.max(10, 11 * cam.zoom)}px ui-monospace, monospace`;
  ctx.fillStyle = DIM;
  const dist = Math.round(Math.hypot(world.skiff.x - h.x, world.skiff.y - h.y));
  ctx.fillText(h.charted ? `ARTIFACT: ${h.artifact} · ${dist}m` : `DERELICT ${h.kind.toUpperCase()} · ${dist}m — SCAN (Q)`, x, y - r + 4);
  // Dock ring when in range.
  if (world.mode === MODE_SECTOR && !world.dockedHulk) {
    const gap = Math.hypot(world.skiff.x - h.x, world.skiff.y - h.y) - h.r;
    if (gap < 260) {
      ctx.strokeStyle = 'rgba(87,217,232,0.7)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r + 22, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawSkiff(ctx, world, cam, vw, vh) {
  const s = world.skiff;
  const x = (s.x - cam.x) * cam.zoom + vw / 2;
  const y = (s.y - cam.y) * cam.zoom + vh / 2;
  const z = cam.zoom * 2.0; // the skiff must read at screenshot scale
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  // Hull: angular salvage skiff with claw arm and amber running lights.
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(18 * z, 0); ctx.lineTo(-10 * z, -9 * z); ctx.lineTo(-16 * z, -4 * z);
  ctx.lineTo(-16 * z, 4 * z); ctx.lineTo(-10 * z, 9 * z); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a3c5e'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#1d2b45';
  ctx.fillRect(-6 * z, -5 * z, 10 * z, 10 * z);
  ctx.fillStyle = CYAN;
  ctx.beginPath(); ctx.arc(2 * z, 0, 2.4 * z, 0, Math.PI * 2); ctx.fill();
  // Claw arm.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2 * z;
  ctx.beginPath(); ctx.moveTo(14 * z, -6 * z); ctx.lineTo(24 * z, -10 * z); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14 * z, 6 * z); ctx.lineTo(24 * z, 10 * z); ctx.stroke();
  // Thrust flame.
  if (s.thrusting) {
    const fl = (14 + 8 * Math.sin(world.time * 40)) * z;
    const grad = ctx.createLinearGradient(-16 * z, 0, -16 * z - fl, 0);
    grad.addColorStop(0, 'rgba(255,180,84,0.95)'); grad.addColorStop(1, 'rgba(255,180,84,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(-16 * z, -4 * z); ctx.lineTo(-16 * z - fl, 0); ctx.lineTo(-16 * z, 4 * z); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Autopilot target line.
  if (world.autopilot) {
    const tx = (world.autopilot.tx - cam.x) * cam.zoom + vw / 2;
    const ty = (world.autopilot.ty - cam.y) * cam.zoom + vh / 2;
    ctx.strokeStyle = 'rgba(87,217,232,0.6)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = CYAN; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, Math.PI * 2); ctx.stroke();
  }
  // Docked skiff: draw the torch arc to the hulk.
  if (world.dockedHulk) {
    const h = world.dockedHulk;
    const hx = (h.x - cam.x) * cam.zoom + vw / 2;
    const hy = (h.y - cam.y) * cam.zoom + vh / 2;
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y);
    const mx = (x + hx) / 2; const my = (y + hy) / 2 - 30;
    ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.font = '700 11px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillText('DOCKED — ROVER INSIDE', (x + hx) / 2, (y + hy) / 2 - 36);
  }
}

const DEBRIS_SHADES = ['#4a3a28', '#5e4630', '#3a2f22', '#6b4a26', '#54402c'];

function drawDebrisAndCaches(ctx, world, cam, vw, vh) {
  // In map mode the field is a backdrop, not the subject: half the pieces,
  // faded, so the route and hulks lead.
  const mapMode = world.mode === MODE_MAP;
  for (let i = 0; i < world.debris.length; i += 1) {
    if (mapMode && i % 2 === 1) continue;
    const d = world.debris[i];
    const x = (d.x - cam.x) * cam.zoom + vw / 2;
    const y = (d.y - cam.y) * cam.zoom + vh / 2;
    if (x < -30 || x > vw + 30 || y < -30 || y > vh + 30) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(d.rot);
    if (mapMode) ctx.globalAlpha = 0.55;
    ctx.fillStyle = DEBRIS_SHADES[i % DEBRIS_SHADES.length];
    ctx.beginPath();
    ctx.moveTo(-d.r, -d.r * 0.4); ctx.lineTo(-d.r * 0.3, -d.r); ctx.lineTo(d.r, -d.r * 0.5);
    ctx.lineTo(d.r * 0.7, d.r * 0.7); ctx.lineTo(-d.r * 0.6, d.r * 0.8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2c2114'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  for (const c of world.caches) {
    if (c.taken) continue;
    const x = (c.x - cam.x) * cam.zoom + vw / 2;
    const y = (c.y - cam.y) * cam.zoom + vh / 2;
    if (x < -30 || x > vw + 30 || y < -30 || y > vh + 30) continue;
    const pulse = 0.6 + 0.4 * Math.sin(world.time * 3);
    ctx.strokeStyle = `rgba(87,217,232,${pulse})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = CYAN; ctx.font = '700 10px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillText('FUEL', x, y - 22);
    ctx.fillText('+35', x, y + 4);
  }
}

function drawParticles(ctx, world, cam, vw, vh) {
  for (const p of world.particles) {
    const x = (p.x - cam.x) * cam.zoom + vw / 2;
    const y = (p.y - cam.y) * cam.zoom + vh / 2;
    if (x < 0 || x > vw || y < 0 || y > vh) continue;
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function drawScanFlash(ctx, world, vw, vh) {
  if (world.scanFlash <= 0) return;
  ctx.save();
  ctx.globalAlpha = world.scanFlash * 0.25;
  ctx.strokeStyle = CYAN; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(vw / 2, vh / 2, 120 + (1 - world.scanFlash) * 260, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** The boarding interior: a dark hulk corridor, platforms, sparks, the artifact. */
function drawBoarding(ctx, world, cam, vw, vh) {
  const b = world.board;
  if (!b) return;
  const layout = boardLayout(b.hulk);
  const toX = (x) => (x - cam.x) * cam.zoom + vw / 2;
  const toY = (y) => (y - cam.y) * cam.zoom + vh / 2;
  const z = cam.zoom;
  // Corridor shell: a lit interior, not a void — subtle vertical gradient so the
  // upper half never reads as dead black.
  const shell = ctx.createLinearGradient(0, toY(0), 0, toY(layout.height));
  shell.addColorStop(0, '#0e1626'); shell.addColorStop(0.55, '#0a101d'); shell.addColorStop(1, '#080d18');
  ctx.fillStyle = shell;
  ctx.fillRect(toX(0), toY(0), layout.width * z, layout.height * z);
  ctx.strokeStyle = '#2a3c5e'; ctx.lineWidth = 2;
  ctx.strokeRect(toX(0), toY(0), layout.width * z, layout.height * z);
  // Wall ribs with amber edge light — vertical structure across the full height.
  for (let i = 0; i < 13; i += 1) {
    const rx = 60 + i * 128;
    ctx.fillStyle = '#101a30';
    ctx.fillRect(toX(rx), toY(0), 26 * z, layout.height * z);
    ctx.fillStyle = 'rgba(255,180,84,0.4)';
    ctx.fillRect(toX(rx), toY(0), 2 * z, layout.height * z);
    ctx.fillStyle = 'rgba(87,217,232,0.14)';
    ctx.fillRect(toX(rx + 24), toY(0), 2 * z, layout.height * z);
  }
  // Wall panels + pipes.
  ctx.fillStyle = '#16233c';
  for (let i = 0; i < 14; i += 1) {
    ctx.fillRect(toX(40 + i * 120), toY(30), 100 * z, 60 * z);
    ctx.strokeStyle = '#2a3c5e'; ctx.strokeRect(toX(40 + i * 120), toY(30), 100 * z, 60 * z);
  }
  ctx.strokeStyle = '#5e4a22'; ctx.lineWidth = 5 * z;
  ctx.beginPath(); ctx.moveTo(toX(0), toY(110)); ctx.lineTo(toX(layout.width), toY(110)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(toX(0), toY(130)); ctx.lineTo(toX(layout.width), toY(130)); ctx.stroke();
  // Hanging cables in the mid-field so the middle band is not empty.
  ctx.strokeStyle = 'rgba(120,90,40,0.7)'; ctx.lineWidth = 2 * z;
  for (let i = 0; i < 6; i += 1) {
    const cx = 220 + i * 260;
    ctx.beginPath(); ctx.moveTo(toX(cx), toY(150));
    ctx.quadraticCurveTo(toX(cx + 60), toY(300), toX(cx + 130), toY(210)); ctx.stroke();
  }
  // Flickering ceiling lights.
  for (let i = 0; i < 8; i += 1) {
    const on = Math.sin(world.time * 2 + i * 1.7) > -0.4;
    ctx.fillStyle = on ? 'rgba(255,180,84,0.9)' : 'rgba(120,90,40,0.3)';
    ctx.fillRect(toX(120 + i * 200), toY(150), 60 * z, 6 * z);
  }
  // Platforms: lighter tops with amber hazard striping.
  for (const p of layout.platforms) {
    ctx.fillStyle = '#2c3f63';
    ctx.fillRect(toX(p.x), toY(p.y), p.w * z, p.h * z);
    ctx.strokeStyle = '#3d5a8a'; ctx.lineWidth = 1;
    ctx.strokeRect(toX(p.x), toY(p.y), p.w * z, p.h * z);
    for (let s = 0; s < Math.floor(p.w / 24); s += 1) {
      ctx.fillStyle = s % 2 === 0 ? AMBER : '#1a2438';
      ctx.fillRect(toX(p.x + s * 24), toY(p.y), 12 * z, 4 * z);
    }
  }
  // Floor: lighter, with a hazard-striped amber edge.
  ctx.fillStyle = '#22304a';
  ctx.fillRect(toX(0), toY(layout.floorY), layout.width * z, (layout.height - layout.floorY) * z);
  for (let s = 0; s < Math.floor(layout.width / 36); s += 1) {
    ctx.fillStyle = s % 2 === 0 ? AMBER : '#101a30';
    ctx.fillRect(toX(s * 36), toY(layout.floorY), 18 * z, 4 * z);
  }
  // Airlock door.
  const al = layout.airlock;
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(toX(al.x), toY(al.y), al.w * z, al.h * z);
  ctx.strokeStyle = '#7ee2a0'; ctx.lineWidth = 2;
  ctx.strokeRect(toX(al.x), toY(al.y), al.w * z, al.h * z);
  ctx.fillStyle = '#7ee2a0'; ctx.font = `700 ${Math.max(10, 11 * z)}px ui-monospace, monospace`; ctx.textAlign = 'center';
  ctx.fillText('AIRLOCK', toX(al.x + al.w / 2), toY(al.y - 10));
  ctx.fillText('RETURN (E)', toX(al.x + al.w / 2), toY(al.y + al.h + 16));
  // Artifact: glowing cradle at the far end — big glow and crystal so it reads
  // at contact-sheet size.
  const art = layout.artifact;
  const ax = toX(art.x); const ay = toY(art.y);
  const glow = ctx.createRadialGradient(ax, ay, 4, ax, ay, 150 * z);
  glow.addColorStop(0, 'rgba(255,180,84,0.75)'); glow.addColorStop(1, 'rgba(255,180,84,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ax, ay, 150 * z, 0, Math.PI * 2); ctx.fill();
  if (!b.hulk.artifactTaken) {
    ctx.fillStyle = AMBER;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(world.time * 0.8);
    ctx.beginPath();
    ctx.moveTo(0, -28 * z); ctx.lineTo(19 * z, 0); ctx.lineTo(0, 28 * z); ctx.lineTo(-19 * z, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = BONE; ctx.font = `700 ${Math.max(12, 13 * z)}px ui-monospace, monospace`; ctx.textAlign = 'center';
    ctx.fillText(b.hulk.artifact, ax, ay - 44 * z);
    if (b.cut <= 0) {
      ctx.fillStyle = DIM; ctx.font = `${Math.max(11, 12 * z)}px ui-monospace, monospace`;
      ctx.fillText('HOLD E TO CUT — 3s', ax, ay + 52 * z);
    }
  } else {
    ctx.fillStyle = '#7ee2a0'; ctx.font = `700 ${Math.max(11, 12 * z)}px ui-monospace, monospace`; ctx.textAlign = 'center';
    ctx.fillText('ARTIFACT RECOVERED — RETURN TO AIRLOCK', ax, ay - 26 * z);
  }
  // Cut progress ring.
  if (b.cut > 0 && b.cut < 1) {
    ctx.strokeStyle = AMBER; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(ax, ay, 52 * z, -Math.PI / 2, -Math.PI / 2 + b.cut * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = AMBER; ctx.font = `700 ${Math.max(13, 16 * z)}px ui-monospace, monospace`; ctx.textAlign = 'center';
    ctx.fillText(`CUTTING ${Math.round(b.cut * 100)}%`, ax, ay + 78 * z);
    // Torch sparks.
    for (let i = 0; i < 6; i += 1) {
      const a = world.time * 9 + i;
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(ax + Math.cos(a) * 30 * z, ay + Math.sin(a * 1.3) * 26 * z, 4, 4);
    }
  }
  // Spark hazards.
  for (const sp of layout.sparks) {
    const sx = toX(sp.x); const sy = toY(sp.y);
    const on = Math.sin(world.time * 5 + sp.phase) > -0.2;
    ctx.fillStyle = on ? RED : 'rgba(255,90,90,0.25)';
    ctx.beginPath(); ctx.arc(sx, sy, 5 * z, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,90,90,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx, sy, sp.r * z, 0, Math.PI * 2); ctx.stroke();
  }
  // Second light source: the rover's work lamp, so the rover and its patch of
  // floor read even at small size.
  const r = world.rover;
  const rx = toX(r.x); const ry = toY(r.y);
  const lamp = ctx.createRadialGradient(rx, ry, 4, rx, ry, 260 * z);
  lamp.addColorStop(0, 'rgba(255,180,84,0.20)'); lamp.addColorStop(1, 'rgba(255,180,84,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(rx, ry, 260 * z, 0, Math.PI * 2); ctx.fill();
  // Rover — drawn ~1.6x so it reads at contact-sheet size.
  const rz = z * 1.6;
  ctx.save(); ctx.translate(rx, ry);
  ctx.fillStyle = '#c8ccd4';
  ctx.fillRect(-13 * rz, -10 * rz, 26 * rz, 14 * rz);
  ctx.fillStyle = '#1d2b45';
  ctx.fillRect(-4 * rz, -16 * rz, 12 * rz, 8 * rz);
  ctx.fillStyle = CYAN;
  ctx.beginPath(); ctx.arc(6 * rz, -12 * rz, 2.5 * rz, 0, Math.PI * 2); ctx.fill();
  // Wheels + torch arm.
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(-8 * rz, 6 * rz, 5 * rz, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8 * rz, 6 * rz, 5 * rz, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2 * rz;
  ctx.beginPath(); ctx.moveTo(12 * rz, -6 * rz); ctx.lineTo(20 * rz, -12 * rz); ctx.stroke();
  if (world.cutSpark > 0) {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(20 * rz, -12 * rz, 4 * rz, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Oxygen vignette when low.
  if (world.oxy < 30) {
    const a = (30 - world.oxy) / 30 * 0.35 * (0.7 + 0.3 * Math.sin(world.time * 6));
    ctx.fillStyle = `rgba(255,60,60,${a})`;
    ctx.fillRect(0, 0, vw, vh);
  }
  drawParticles(ctx, world, cam, vw, vh);
}

/** Main draw: sector / map / boarding, plus screen-space captions. */
export function drawWorld(ctx, world, vw, vh) {
  ctx.clearRect(0, 0, vw, vh);
  ctx.fillStyle = '#03050a';
  ctx.fillRect(0, 0, vw, vh);
  const cam = cameraFor(world, vw, vh);
  if (world.mode === MODE_BOARD) {
    drawBoarding(ctx, world, cam, vw, vh);
  } else {
    drawStars(ctx, world, cam, vw, vh);
    drawPlanet(ctx, world, cam, vw, vh);
    // Sector boundary.
    ctx.strokeStyle = 'rgba(42,60,94,0.8)'; ctx.lineWidth = 2;
    const bx = (0 - cam.x) * cam.zoom + vw / 2;
    const by = (0 - cam.y) * cam.zoom + vh / 2;
    ctx.strokeRect(bx, by, SECTOR.w * cam.zoom, SECTOR.h * cam.zoom);
    drawDebrisAndCaches(ctx, world, cam, vw, vh);
    for (const h of world.hulks) drawHulk(ctx, world, h, cam, vw, vh);
    drawSkiff(ctx, world, cam, vw, vh);
    drawParticles(ctx, world, cam, vw, vh);
    drawScanFlash(ctx, world, vw, vh);
    if (world.mode === MODE_MAP) {
      // Faint nebula wash behind the route so the map reads as space.
      const cx = (SECTOR.w / 2 - cam.x) * cam.zoom + vw / 2;
      const cy = (SECTOR.h / 2 - cam.y) * cam.zoom + vh / 2;
      const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(vw, vh) * 0.6);
      wash.addColorStop(0, 'rgba(255,180,84,0.05)');
      wash.addColorStop(1, 'rgba(255,180,84,0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, vw, vh);
      // Route arcs between hulks, in visit order.
      ctx.strokeStyle = 'rgba(255,180,84,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]);
      ctx.beginPath();
      const pts = world.hulks.map((h) => [(h.x - cam.x) * cam.zoom + vw / 2, (h.y - cam.y) * cam.zoom + vh / 2]);
      for (let i = 0; i < pts.length; i += 1) {
        if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = AMBER; ctx.font = '700 13px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('SALVAGE ROUTE — 6 HULKS · CLICK A HULK TO FLY THERE', 14, 52);
    }
  }
  return cam;
}

/** The small sector map in the right panel. */
export function drawMinimap(ctx, world, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#04060c'; ctx.fillRect(0, 0, w, h);
  const sx = w / SECTOR.w; const sy = h / SECTOR.h;
  // Planet.
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath(); ctx.arc(world.planet.x * sx, world.planet.y * sy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232,230,223,0.5)';
  ctx.beginPath(); ctx.ellipse(world.planet.x * sx, world.planet.y * sy, 15, 4, -0.25, 0, Math.PI * 2); ctx.stroke();
  // Hulks.
  for (const hk of world.hulks) {
    ctx.fillStyle = hk.salvaged ? '#7ee2a0' : AMBER;
    ctx.beginPath(); ctx.arc(hk.x * sx, hk.y * sy, hk.salvaged ? 4 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hk.salvaged ? '#7ee2a0' : 'rgba(255,180,84,0.7)';
    ctx.beginPath(); ctx.arc(hk.x * sx, hk.y * sy, 8, 0, Math.PI * 2); ctx.stroke();
  }
  // Fuel caches.
  ctx.fillStyle = CYAN;
  for (const c of world.caches) {
    if (!c.taken) ctx.fillRect(c.x * sx - 2, c.y * sy - 2, 4, 4);
  }
  // Skiff + view.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(world.skiff.x * sx, world.skiff.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = CYAN; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(world.skiff.x * sx, world.skiff.y * sy, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = DIM; ctx.font = '9px ui-monospace, monospace'; ctx.textAlign = 'left';
  const px = world.planet.x * sx;
  ctx.fillText('VHARRA', px > w - 52 ? px - 52 : px + 12, world.planet.y * sy + 3);
  ctx.fillText('YOU', world.skiff.x * sx + 10, world.skiff.y * sy + 3);
}
