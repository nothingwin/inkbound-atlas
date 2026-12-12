// INKBOUND ATLAS — game state, input and simulation.
// A cartographer trapped in a living atlas: ink the fog-of-war map in as
// you run, gather 3 Compass Seals to unseal the golden EXIT, dodge the
// ink-moth wardens that hunt by shortest path, ride portals, burn torches
// to widen the drawn world, and mind the shifting ink gates.
import { makeRng, hashSeed } from './engine/rng.js';
import { CHARTS, endlessChart, gradeFor } from './sim/charts.js';
import { generateMaze, bfs, pathTo, farthestCell, chooseGates, closedGateSet, gateSealIsSafe, spreadCells, DIRS } from './sim/maze.js';
import { createSynth } from './audio/synth.js';
import { draw, VIEW, MAZE_RECT, cellSize, fmtTime } from './render/draw.js';
import { achievementInk, nextAchievement } from './sim/achievements.js';
import { makePowerups, emptySatchel, collectPowerup, needleRevealCells, bombTargets, nextStreak, liveScore, wardenKind } from './sim/powerups.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const synth = createSynth();

const store = {
  get(k, d) { try { const v = localStorage.getItem(`inkbound:${k}`); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`inkbound:${k}`, JSON.stringify(v)); } catch { /* private mode */ } },
};

const G = {
  mode: 'title', chart: CHARTS[2], maze: null, now: 0, time: 0, steps: 0,
  player: { x: 0, y: 0, rx: 0, ry: 0, moving: false }, queue: [], clickPath: [],
  seals: [], sealsGot: 0, exit: { x: 0, y: 0 }, portals: [], torches: [], wardens: [],
  powerups: [], satchel: emptySatchel(), streak: 0, bestStreak: 0, liveScore: 0, particles: [], trailOrder: [],
  revealed: new Set(), trail: new Set(), mappedPct: 0, hearts: 3, caught: 0,
  torchLeft: 0, invuln: 0, gateIn: 9, danger: false, journal: [], achievements: store.get('achievements', []),
  callout: '', calloutUntil: 0, result: null, muted: false, endlessDepth: 0, seed: 1, shot: params.get('shot'),
};
let wardenTimer = 0, portalCooldown = 0, lastTs = 0;

function log(line) { G.journal.push(line); if (G.journal.length > 8) G.journal.shift(); }
function callout(text, secs = 2.2) { G.callout = text; G.calloutUntil = G.now + secs; }
function award(name) {
  if (!G.achievements.includes(name)) {
    G.achievements.push(name); store.set('achievements', G.achievements);
    log(`Achievement: ${name}`);
  }
}

function reveal(cx, cy, radius) {
  const m = G.maze;
  for (let y = cy - radius; y <= cy + radius; y++) for (let x = cx - radius; x <= cx + radius; x++) {
    if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) continue;
    if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) G.revealed.add(y * m.cols + x);
  }
  G.mappedPct = Math.round((G.revealed.size / (m.cols * m.rows)) * 100);
  if (G.mappedPct >= 80) award('Cartographer 80%');
}

function startChart(chart, seed) {
  const rng = makeRng(seed);
  G.chart = chart; G.seed = seed;
  G.maze = generateMaze(chart.cols, chart.rows, rng, chart.loops);
  const start = { x: 0, y: chart.rows - 1 };
  const far = farthestCell(G.maze, start.x, start.y);
  G.exit = { x: far.x, y: far.y };
  const taken = [start, G.exit];
  G.seals = spreadCells(G.maze, rng, 3, start, Math.floor(chart.cols * 0.55), taken)
    .map(c => ({ ...c, taken: false }));
  taken.push(...G.seals);
  G.portals = spreadCells(G.maze, rng, 2, start, Math.floor(chart.cols * 0.8), taken);
  taken.push(...G.portals);
  G.torches = spreadCells(G.maze, rng, 2, start, 6, taken).map(c => ({ ...c, taken: false }));
  taken.push(...G.torches);
  G.powerups = makePowerups(spreadCells(G.maze, rng, 3, start, 7, taken));
  taken.push(...G.powerups);
  G.satchel = emptySatchel(); G.streak = 0; G.bestStreak = 0; G.particles = [];
  chooseGates(G.maze, rng, chart.gates, [start, G.exit, ...G.seals, ...G.portals]);
  const wardenCells = spreadCells(G.maze, rng, chart.wardens, start, Math.floor(chart.cols * 0.9), taken);
  G.wardens = wardenCells.map((c, i) => ({ x: c.x, y: c.y, phase: i * 1.7, kind: wardenKind(i, chart.id), stun: 0 }));
  G.player = { x: start.x, y: start.y, rx: start.x, ry: start.y, moving: false };
  G.queue = []; G.clickPath = [];
  G.time = 0; G.steps = 0; G.sealsGot = 0; G.hearts = 3; G.caught = 0;
  G.torchLeft = 0; G.invuln = 0; G.gateIn = 9; G.result = null; G.danger = false;
  G.revealed = new Set(); G.trail = new Set([start.y * chart.cols + start.x]); G.trailOrder = [{ ...start }];
  G.journal = [`${chart.name} — ${chart.note}`];
  reveal(start.x, start.y, 3);
  // The exit is always marked, even through fog.
  reveal(G.exit.x, G.exit.y, 1);
  log('Find 3 Compass Seals to unseal the EXIT.');
  G.mode = 'play';
}

function keyCells() {
  return [{ x: G.player.x, y: G.player.y }, G.exit, ...G.seals.filter(s => !s.taken), ...G.portals];
}

function tryStep(dir) {
  const p = G.player, m = G.maze;
  const nx = p.x + dir.dx, ny = p.y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows) return false;
  if (m.walls[p.y * m.cols + p.x] & dir.bit) return false;
  const blocked = closedGateSet(m);
  const key = `${Math.min(p.x, nx)},${Math.min(p.y, ny)},${dir.dx !== 0 ? 'h' : 'v'}`;
  if (blocked.has(key)) { log('An ink gate seals that corridor.'); return false; }
  p.x = nx; p.y = ny; p.moving = true;
  G.steps++;
  const fresh = !G.trail.has(ny * m.cols + nx);
  G.streak = nextStreak(G.streak, fresh);
  if (G.streak > G.bestStreak) G.bestStreak = G.streak;
  if (G.streak === 25) { callout('INK STREAK x25!'); award('Ink Streak 25'); }
  G.trail.add(ny * m.cols + nx);
  G.trailOrder.push({ x: nx, y: ny });
  reveal(nx, ny, G.torchLeft > 0 ? 5 : 3);
  synth.step();
  onEnterCell();
  return true;
}

function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    G.particles.push({ x: x + Math.cos(a) * 0.3, y: y + Math.sin(a) * 0.3, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6 - 0.5, life: 1, color });
  }
}
function onEnterCell() {
  for (const pu of G.powerups) {
    if (!pu.taken && pu.x === G.player.x && pu.y === G.player.y) {
      const eff = collectPowerup(pu, G.satchel);
      if (eff) {
        if (eff.kind === 'hourglass') G.time = Math.max(0, G.time + eff.seconds);
        callout(eff.callout, 1.5); synth.seal(); burst(pu.x, pu.y, '#38bdf8', 12);
        log(`Power-up: ${eff.callout.toLowerCase()}.`);
      }
    }
  }
  const p = G.player;
  for (const seal of G.seals) {
    if (!seal.taken && seal.x === p.x && seal.y === p.y) {
      seal.taken = true; G.sealsGot++; synth.seal(); burst(seal.x, seal.y, '#f5b921', 22);
      award('First Seal');
      if (G.sealsGot >= 3) { callout('EXIT OPEN — RUN!'); synth.unlock(); log('All 3 seals! The golden gate is open.'); }
      else { callout(`SEAL ${G.sealsGot}/3`); log(`Compass Seal ${G.sealsGot}/3 inked in.`); }
    }
  }
  for (const t of G.torches) {
    if (!t.taken && t.x === p.x && t.y === p.y) {
      t.taken = true; G.torchLeft = 14; synth.torch();
      reveal(p.x, p.y, 6); callout('TORCH LIT', 1.4); log('Torch lit — the drawn world widens.');
    }
  }
  if (portalCooldown <= 0) {
    const i = G.portals.findIndex(pt => pt.x === p.x && pt.y === p.y);
    if (i >= 0 && G.portals.length === 2) {
      const dest = G.portals[1 - i];
      p.x = dest.x; p.y = dest.y; p.rx = dest.x; p.ry = dest.y;
      portalCooldown = 1.2; synth.portal(); callout('PORTAL!', 1.2);
      G.trail.add(dest.y * G.maze.cols + dest.x);
      reveal(dest.x, dest.y, 3);
      log('The page folds — portal crossing.');
      award('Page Folder');
    }
  }
  if (p.x === G.exit.x && p.y === G.exit.y) {
    if (G.sealsGot >= 3) finishChart();
    else { callout(`SEALED — ${3 - G.sealsGot} SEALS LEFT`, 1.6); log('The EXIT gate is sealed. Seals first.'); }
  }
}

function finishChart() {
  // Finishing inks the whole chart in.
  for (let i = 0; i < G.maze.cols * G.maze.rows; i++) G.revealed.add(i);
  G.mappedPct = 100;
  const { grade, score } = gradeFor(G.time, G.steps, G.chart, G.mappedPct, G.caught);
  const bestKey = `best:${G.chart.id}`;
  const prev = store.get(bestKey, null);
  const best = (!prev || G.time < prev.time) ? { time: Math.round(G.time), steps: G.steps, grade } : prev;
  store.set(bestKey, best);
  if (grade === 'S') award('S-Grade Cartographer');
  if (G.caught === 0) award('Untouched');
  G.result = { grade, score, best };
  G.mode = 'complete';
  synth.win();
  if (G.mappedPct >= 100) award('Full Atlas');
  log(`Chart complete in ${fmtTime(G.time)} — grade ${grade}, +${achievementInk(G.achievements)} achievement ink.`);
  const next = nextAchievement(G.achievements);
  if (next) log(`Next achievement: ${next.name} — ${next.hint}.`);
}

function caughtByWarden() {
  G.hearts--; G.caught++; G.time += 5; synth.caught();
  if (G.hearts <= 0) { G.mode = 'gameover'; synth.lose(); return; }
  callout('CAUGHT! +5s', 1.8);
  log(`A warden caught you — ${G.hearts} hearts left, +5s.`);
  G.player.x = 0; G.player.y = G.maze.rows - 1;
  G.player.rx = G.player.x; G.player.ry = G.player.y;
  G.clickPath = []; G.invuln = 2.5;
  reveal(G.player.x, G.player.y, 3);
}

function updateWardens() {
  const blocked = closedGateSet(G.maze);
  const { parent } = bfs(G.maze, G.player.x, G.player.y, blocked);
  for (const w of G.wardens) {
    if ((w.stun ?? 0) > 0) continue;
    const path = pathTo(G.maze, parent, w.x, w.y);
    // path runs player -> ... -> warden; step toward the player
    if (path.length > 1) { const next = path[path.length - 2]; w.x = next.x; w.y = next.y; }
    if (w.x === G.player.x && w.y === G.player.y && G.invuln <= 0 && G.mode === 'play') caughtByWarden();
  }
  const { dist } = bfs(G.maze, G.player.x, G.player.y, blocked);
  G.danger = G.wardens.some(w => dist[w.y * G.maze.cols + w.x] >= 0 && dist[w.y * G.maze.cols + w.x] <= 4);
}

function shiftGates() {
  let changed = 0;
  for (const gate of G.maze.gates) {
    if (gate.closed) { gate.closed = false; changed++; }
    else if (gateSealIsSafe(G.maze, gate, G.player, keyCells())) { gate.closed = true; changed++; }
  }
  if (changed) { synth.gate(); log('The ink gates shift — corridors reseal.'); }
  G.gateIn = 9;
}

function update(dt) {
  G.now += dt;
  if (G.mode !== 'play') return;
  G.time += dt;
  if (G.torchLeft > 0) G.torchLeft -= dt;
  for (const w of G.wardens) if ((w.stun ?? 0) > 0) w.stun -= dt;
  for (const pt of G.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 1.2 * dt; pt.life -= dt * 1.1; }
  G.particles = G.particles.filter(pt => pt.life > 0);
  G.liveScore = liveScore(G);
  if (G.invuln > 0) G.invuln -= dt;
  if (portalCooldown > 0) portalCooldown -= dt;
  G.gateIn -= dt;
  if (G.gateIn <= 0) shiftGates();
  // smooth player glide toward the logical cell
  const p = G.player, speed = 9 * dt;
  const dx = p.x - p.rx, dy = p.y - p.ry;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.001) {
    const move = Math.min(dist, speed);
    p.rx += (dx / dist) * move; p.ry += (dy / dist) * move;
    p.moving = true;
  } else {
    p.rx = p.x; p.ry = p.y; p.moving = false;
    if (G.clickPath.length) {
      const next = G.clickPath[0];
      const dir = DIRS.find(d => p.x + d.dx === next.x && p.y + d.dy === next.y);
      if (dir && tryStep(dir)) G.clickPath.shift(); else G.clickPath = [];
    } else if (G.queue.length) {
      tryStep(G.queue.shift());
    } else if (heldDir) {
      tryStep(heldDir);
    }
  }
  wardenTimer -= dt;
  if (wardenTimer <= 0) { wardenTimer = G.chart.wardenEvery; updateWardens(); }
  synth.tick(true, G.danger);
}

// ---- input ---------------------------------------------------------------
let heldDir = null;
const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0], ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2], ArrowLeft: DIRS[3], KeyA: DIRS[3],
};
function nextChart() {
  if (G.endlessDepth > 0) { G.endlessDepth++; startChart(endlessChart(G.endlessDepth), hashSeed(`endless-${G.endlessDepth}-${Date.now() % 100000}`)); return; }
  const idx = CHARTS.findIndex(c => c.id === G.chart.id);
  const next = CHARTS[(idx + 1) % CHARTS.length];
  startChart(next, hashSeed(`chart-${next.id}`));
}
window.addEventListener('keydown', (e) => {
  synth.start();
  if (KEY_DIRS[e.code]) {
    e.preventDefault();
    heldDir = KEY_DIRS[e.code];
    if (G.mode === 'play' && !G.player.moving) { G.clickPath = []; tryStep(heldDir); }
    else if (G.mode === 'play') G.queue = [heldDir];
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    if (G.mode === 'title') startChart(G.chart, hashSeed(`chart-${G.chart.id}`));
    else if (G.mode === 'complete') nextChart();
    else if (G.mode === 'gameover') startChart(G.chart, G.seed);
    else if (G.mode === 'pause') G.mode = 'play';
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G.mode === 'play') G.mode = 'pause'; else if (G.mode === 'pause') G.mode = 'play';
  }
  if (e.code === 'KeyR' && G.mode !== 'title') startChart(G.chart, G.seed);
  if (e.code === 'KeyM') { G.muted = synth.toggleMute(); }
  if (e.code === 'KeyQ' && G.mode === 'play' && G.satchel.needle > 0) {
    G.satchel.needle--;
    const target = G.sealsGot >= 3 ? G.exit : (G.seals.find(s2 => !s2.taken) || G.exit);
    for (const c of needleRevealCells(G.maze.cols, G.maze.rows, target)) G.revealed.add(c.y * G.maze.cols + c.x);
    G.mappedPct = Math.round((G.revealed.size / (G.maze.cols * G.maze.rows)) * 100);
    callout('NEEDLE — SEAL REVEALED', 1.6); synth.portal(); award('Needlework'); log('The compass needle inks the seal in.');
  }
  if (e.code === 'KeyF' && G.mode === 'play' && G.satchel.bomb > 0) {
    G.satchel.bomb--;
    const hit = bombTargets(G.wardens, G.player);
    for (const w of hit) w.stun = 4;
    burst(G.player.x, G.player.y, '#fb923c', 26);
    callout(hit.length ? `INK BOMB — ${hit.length} STUNNED` : 'INK BOMB — NO WARDEN NEAR', 1.6);
    synth.caught(); if (hit.length >= 2) award('Bombardier'); log(`Ink bomb: ${hit.length} warden(s) stunned.`);
  }
  if (e.code === 'KeyE') { G.endlessDepth = 1; startChart(endlessChart(1), hashSeed('endless-1')); }
  if (e.code === 'KeyD') {
    const day = new Date().toISOString().slice(0, 10);
    G.endlessDepth = 0; startChart(CHARTS[3], hashSeed(`daily-${day}`));
    log(`Daily chart ${day}.`);
  }
  const num = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
  if (num >= 0) { G.endlessDepth = 0; startChart(CHARTS[num], hashSeed(`chart-${num + 1}`)); }
});
window.addEventListener('keyup', (e) => { if (KEY_DIRS[e.code] === heldDir) heldDir = null; });

function canvasCell(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = (clientX - rect.left) * (VIEW.w / rect.width);
  const y = (clientY - rect.top) * (VIEW.h / rect.height);
  const m = G.maze, s = cellSize(m);
  const ox = MAZE_RECT.x + (MAZE_RECT.w - s * m.cols) / 2;
  const oy = MAZE_RECT.y + (MAZE_RECT.h - s * m.rows) / 2;
  const cx = Math.floor((x - ox) / s), cy = Math.floor((y - oy) / s);
  return (cx >= 0 && cy >= 0 && cx < m.cols && cy < m.rows) ? { x: cx, y: cy } : null;
}
canvas.addEventListener('pointerdown', (e) => {
  synth.start();
  if (G.mode === 'title') { startChart(G.chart, hashSeed(`chart-${G.chart.id}`)); return; }
  if (G.mode === 'complete') { nextChart(); return; }
  if (G.mode === 'gameover') { startChart(G.chart, G.seed); return; }
  if (G.mode !== 'play') return;
  const cell = canvasCell(e.clientX, e.clientY);
  if (!cell) return;
  const { parent, dist } = bfs(G.maze, G.player.x, G.player.y, closedGateSet(G.maze));
  if (dist[cell.y * G.maze.cols + cell.x] < 0) return;
  G.clickPath = pathTo(G.maze, parent, cell.x, cell.y).slice(1);
  log(`Walking the ink to (${cell.x + 1}, ${cell.y + 1}).`);
});
// touch swipe = direction steps
let touchStart = null;
canvas.addEventListener('touchstart', (e) => { touchStart = e.touches[0]; }, { passive: true });
canvas.addEventListener('touchend', (e) => {
  if (!touchStart || G.mode !== 'play') return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.clientX, dy = t.clientY - touchStart.clientY;
  if (Math.hypot(dx, dy) > 24) {
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS[1] : DIRS[3]) : (dy > 0 ? DIRS[2] : DIRS[0]);
    G.clickPath = []; tryStep(dir);
  }
  touchStart = null;
}, { passive: true });
// gamepad d-pad / stick
let padCooldown = 0;
function pollGamepad(dt) {
  padCooldown -= dt;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = [...pads].find(Boolean);
  if (!pad || G.mode !== 'play' || padCooldown > 0) return;
  const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
  let dir = null;
  if (pad.buttons[14]?.pressed || ax < -0.5) dir = DIRS[3];
  else if (pad.buttons[15]?.pressed || ax > 0.5) dir = DIRS[1];
  else if (pad.buttons[12]?.pressed || ay < -0.5) dir = DIRS[0];
  else if (pad.buttons[13]?.pressed || ay > 0.5) dir = DIRS[2];
  if (dir) { G.clickPath = []; tryStep(dir); padCooldown = 0.16; }
}

// ---- staged screenshot scenes (?shot=1..4) --------------------------------
// Peak-moment staging for the entry screenshots: real game state, seeded
// charts, fog mostly inked in, wardens mid-hunt. The simulation is frozen
// except for animation time so the render is a true frame of the game.
function stageShot(n) {
  const scenes = {
    1: { chart: CHARTS[2], seed: 'shot-seal-hunt', mapped: 0.81, sealsGot: 2, time: 74, steps: 168, callout: 'SEAL 2/3 — ONE LEFT' },
    2: { chart: CHARTS[3], seed: 'shot-exit-open', mapped: 0.83, sealsGot: 3, time: 96, steps: 204, callout: 'EXIT OPEN — RUN!' },
    3: { chart: CHARTS[4], seed: 'shot-last-chart', mapped: 0.84, sealsGot: 2, time: 121, steps: 247, callout: 'FOUR WARDENS HUNT' },
    4: { chart: CHARTS[4], seed: 'shot-complete', mapped: 1, sealsGot: 3, time: 132, steps: 286, callout: '' },
  };
  const sc = scenes[n] || scenes[1];
  startChart(sc.chart, hashSeed(sc.seed));
  const m = G.maze, rng = makeRng(hashSeed(sc.seed + '-stage'));
  // ink in most of the chart, leaving a fog frontier
  const order = [];
  for (let i = 0; i < m.cols * m.rows; i++) order.push(i);
  order.sort((a, b) => {
    const da = Math.abs((a % m.cols) - m.cols * 0.72) + Math.abs(((a / m.cols) | 0) - m.rows * 0.25);
    const db = Math.abs((b % m.cols) - m.cols * 0.72) + Math.abs(((b / m.cols) | 0) - m.rows * 0.25);
    return db - da + (rng() - 0.5) * 6;
  });
  const target = Math.floor(m.cols * m.rows * sc.mapped);
  G.revealed = new Set(order.slice(0, target));
  G.mappedPct = Math.round((G.revealed.size / (m.cols * m.rows)) * 100);
  // a walked ink trail from start toward the middle of the chart
  const mid = { x: Math.floor(m.cols * 0.55), y: Math.floor(m.rows * 0.45) };
  const { parent } = bfs(m, 0, m.rows - 1);
  const route = pathTo(m, parent, mid.x, mid.y);
  G.trail = new Set(route.map(c => c.y * m.cols + c.x));
  const pCell = route[Math.floor(route.length * 0.82)] || mid;
  G.player = { x: pCell.x, y: pCell.y, rx: pCell.x, ry: pCell.y, moving: false };
  for (const c of route) G.revealed.add(c.y * m.cols + c.x);
  // wardens mid-hunt near the player (BFS distance 3..7)
  const { dist } = bfs(m, pCell.x, pCell.y);
  const near = [];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const d = dist[y * m.cols + x];
    if (d >= 3 && d <= 8) near.push({ x, y, d });
  }
  near.sort((a, b) => a.d - b.d);
  G.wardens = G.wardens.map((w, i) => {
    const c = near[Math.min(near.length - 1, i * 23 + 2)] || w;
    G.revealed.add(c.y * m.cols + c.x);
    return { x: c.x, y: c.y, phase: i * 1.7, kind: wardenKind(i, sc.chart.id), stun: n === 3 && i === 0 ? 3 : 0 };
  });
  G.seals.forEach((s, i) => { s.taken = i < sc.sealsGot; G.revealed.add(s.y * m.cols + s.x); });
  G.sealsGot = sc.sealsGot;
  G.time = sc.time; G.steps = sc.steps; G.hearts = n === 3 ? 2 : 3; G.caught = n === 3 ? 1 : 0;
  G.torchLeft = n === 1 ? 9 : 0;
  G.gateIn = 4;
  if (m.gates[0]) m.gates[0].closed = true;
  if (m.gates[2]) m.gates[2].closed = true;
  G.journal = [
    'Compass Seal inked in.',
    'The ink gates shift — corridors reseal.',
    n === 2 ? 'All 3 seals! The golden gate is open.' : 'A warden is hunting by shortest path.',
    n === 3 ? 'Caught once — 2 hearts left.' : 'Torch lit — the drawn world widens.',
  ];
  G.achievements = ['First Seal', 'Page Folder', 'Cartographer 80%'];
  G.satchel = { needle: 1, bomb: 1 };
  G.streak = n === 4 ? 0 : 18 + n * 4; G.bestStreak = 31;
  G.trailOrder = route;
  G.liveScore = liveScore(G);
  burst(pCell.x, pCell.y, '#f5b921', 16);
  burst(G.exit.x, G.exit.y, '#ffd54f', 12);
  for (const pt of G.particles) pt.life = 0.85;
  G.danger = n !== 4;
  G.now = 12.35;
  if (sc.callout) { G.callout = sc.callout; G.calloutUntil = G.now + 99; }
  if (n === 4) {
    G.player = { x: G.exit.x, y: G.exit.y, rx: G.exit.x, ry: G.exit.y, moving: false };
    G.danger = false;
    finishChart();
  } else {
    G.mode = 'play';
  }
}

function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!G.shot) { update(dt); pollGamepad(dt); }
  else G.now += dt * 0.25; // gentle animation, frozen simulation
  draw(ctx, G);
  window.__inkbound = G; // playtest/debug handle
requestAnimationFrame(frame);
}

if (G.shot) stageShot(parseInt(G.shot, 10) || 1);
else { startChart(CHARTS[2], hashSeed('chart-3')); G.mode = 'title'; }
requestAnimationFrame(frame);
window.__inkbound = G; // playtest/debug handle
