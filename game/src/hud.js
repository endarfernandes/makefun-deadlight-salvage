// HUD updates for Deadlight Salvage: resource bars, cargo, objectives,
// the discovery log and the minimap. DOM reads/writes only — no game logic.

import { MODE_BOARD, MODE_MAP, MODE_SECTOR, canDock, formatTime, mysteryPercent } from './world.js';
import { drawMinimap } from './render.js';

const $ = (id) => document.getElementById(id);

function setBar(barId, valId, value, max) {
  const bar = $(barId); const val = $(valId);
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  bar.querySelector('i').style.width = pct + '%';
  bar.classList.toggle('low', pct < 25);
  val.textContent = String(Math.ceil(value));
}

function logEntry(item) {
  const li = document.createElement('li');
  const t = document.createElement('div'); t.className = 't'; t.textContent = item.title;
  const d = document.createElement('div'); d.className = 'd'; d.textContent = item.text;
  li.append(t, d);
  return li;
}

/** One locked slot per hulk whose artifact is still aboard — named, not boilerplate. */
function lockedEntries(world) {
  return world.hulks
    .filter((h) => !h.artifactTaken)
    .map((h) => ({ title: `??? — SEALED: ${h.name}`, text: 'Artifact still aboard. Board it to learn more.', sealed: true }));
}

/** Refresh every HUD element from the world state. Call once per frame. */
export function updateHud(world, ui) {
  setBar('bFuel', 'vFuel', world.fuel, 100);
  setBar('bHull', 'vHull', world.hull, 100);
  setBar('bOxy', 'vOxy', world.oxy, 100);
  $('vVel').textContent = Math.round(Math.hypot(world.skiff.vx, world.skiff.vy)) + ' m/s';
  $('vDock').textContent = world.dockedHulk ? world.dockedHulk.name : '—';
  $('vSal').textContent = world.salvage + ' t';
  $('vArt').textContent = world.artifacts + ' / 6';
  $('vSci').textContent = String(world.science);
  $('vChart').textContent = world.charted + ' / 6';
  $('vMyst').textContent = mysteryPercent(world) + '%';
  $('hArt').textContent = world.artifacts + '/6';
  $('hSal').textContent = String(world.salvage);
  $('hSci').textContent = String(world.science);
  $('hScore').textContent = String(world.score);
  $('hTime').textContent = formatTime(world.time);
  $('fMode').textContent = world.mode === MODE_BOARD ? 'BOARDING' : world.mode === MODE_MAP ? 'MAP' : 'SECTOR';
  $('fHulk').textContent = world.dockedHulk ? world.dockedHulk.name : (ui.nearHulk ? ui.nearHulk.name : '—');

  // Objective panel.
  const obj = $('objective');
  const lines = [];
  lines.push(world.artifacts >= 6
    ? '<span class="done">✓ FLEET MYSTERY SOLVED — 6/6 artifacts</span>'
    : `<span class="todo">▸ Recover all 6 artifacts — ${world.artifacts}/6 found</span>`);
  lines.push(world.charted >= 6
    ? '<span class="done">✓ All 6 hulks charted</span>'
    : `<span class="todo">▸ Chart the derelicts — ${world.charted}/6 scanned</span>`);
  if (world.mode === MODE_BOARD && world.board) {
    const h = world.board.hulk;
    lines.push(h.artifactTaken
      ? '<span class="done">✓ Artifact aboard — return to the airlock (E)</span>'
      : '<span class="todo">▸ Reach the glowing artifact — hold E to cut (3s)</span>');
    lines.push(`<span class="todo">▸ Oxygen drains while boarding — ${Math.ceil(world.oxy)}s left</span>`);
  } else if (world.dockedHulk) {
    lines.push(`<span class="todo">▸ Docked with ${world.dockedHulk.name} — rover cutting inside</span>`);
  } else if (world.mode === MODE_MAP) {
    lines.push('<span class="todo">▸ Click a hulk on the map to fly there</span>');
  } else if (ui.nearHulk) {
    lines.push(`<span class="todo">▸ ${ui.nearHulk.name} in range — ${ui.canDock ? 'press E to dock' : 'slow down to dock'}</span>`);
  } else {
    lines.push('<span class="todo">▸ Fly to a hulk — click it, or thrust (WASD)</span>');
  }
  if (world.fuel < 30) lines.push('<span class="todo" style="color:#ff5a5a">▸ FUEL LOW — grab a cyan fuel cache</span>');
  obj.innerHTML = lines.join('<br>');

  // Discovery log: recovered entries first, then one sealed slot per hulk
  // still holding its artifact. Capped at 3 shown + an "…and N more" line so
  // no entry ever clips off the bottom of the panel.
  const list = $('logList');
  const locked = lockedEntries(world);
  const total = world.log.length + locked.length;
  const sig = `${world.log.length}|${world.artifacts}|${locked.map((l) => l.title).join(',')}`;
  if (list.dataset.sig !== sig) {
    list.innerHTML = '';
    const shown = [...world.log, ...locked].slice(0, 3);
    for (const item of shown) {
      const li = logEntry(item);
      if (item.sealed) li.className = 'locked';
      list.appendChild(li);
    }
    if (total > 3) {
      const li = document.createElement('li');
      li.className = 'more';
      li.textContent = `…and ${total - 3} more`;
      list.appendChild(li);
    }
    list.dataset.sig = sig;
  }
  // The header counts artifacts only — scans are discoveries, not recoveries.
  $('logCount').textContent = world.artifacts + '/6';

  // Mode tag (whole line is dynamic — no stale "SECTOR FLIGHT" prefix).
  const tag = $('modeTag');
  if (world.mode === MODE_BOARD) tag.innerHTML = `BOARDING — <b>${world.board ? world.board.hulk.name : ''}</b>`;
  else if (world.mode === MODE_MAP) tag.innerHTML = 'SECTOR MAP — <b>CLICK A HULK TO FLY THERE</b>';
  else tag.innerHTML = ui.nearHulk ? `SECTOR FLIGHT — <b>NEAR ${ui.nearHulk.name}</b>` : 'SECTOR FLIGHT — <b>FIND A HULK</b>';

  // Action buttons.
  $('btnScan').disabled = world.mode !== MODE_SECTOR;
  $('btnDock').disabled = !(world.mode === MODE_SECTOR && ui.canDock);
  $('btnCut').disabled = !(world.mode === MODE_BOARD && world.board && world.board.atArtifact && !world.board.hulk.artifactTaken);
  $('btnReturn').disabled = !(world.mode === MODE_BOARD && world.board && world.board.atAirlock && world.board.hulk.artifactTaken);
  $('btnMap').disabled = world.mode === MODE_BOARD;

  // Minimap.
  const mm = $('minimap');
  drawMinimap(mm.getContext('2d'), world, mm.width, mm.height);

  // Ticker: latest message, or the standing line.
  const last = world.messages[world.messages.length - 1];
  if (last) $('tickText').textContent = last;
}

/** Flash a short toast over the canvas. */
export function showToast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text;
  el.style.display = 'block';
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.style.display = 'none'; }, ms);
}

/** Title / game-over / win overlay card. */
export function showOverlay(html) {
  $('overlayCard').innerHTML = html;
  $('overlay').style.display = 'flex';
}
export function hideOverlay() {
  $('overlay').style.display = 'none';
}
