// Maze generation and pathfinding for INKBOUND ATLAS.
// Walls are a bitmask per cell: N=1, E=2, S=4, W=8. A recursive-backtracker
// carves a perfect maze, then extra loop walls are knocked out so the
// wardens' shortest-path hunts can be broken by clever routing.
import { shuffle } from '../engine/rng.js';

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];
export const idx = (m, x, y) => y * m.cols + x;
export const inBounds = (m, x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.rows;

export function generateMaze(cols, rows, rng, loops = 12) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, rows - 1]];
  seen[(rows - 1) * cols] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter(d => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Knock out extra walls to create loops (escape routes around wardens).
  let knocked = 0, guard = 0;
  while (knocked < loops && guard++ < loops * 40) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    const d = DIRS[Math.floor(rng() * 4)];
    const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (!(walls[y * cols + x] & d.bit)) continue;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    knocked++;
  }
  return { cols, rows, walls, gates: [] };
}

export function openNeighbours(m, x, y, blocked = null) {
  const out = [];
  const w = m.walls[y * m.cols + x];
  for (const d of DIRS) {
    if (w & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (!inBounds(m, nx, ny)) continue;
    if (blocked && blocked.has(`${Math.min(x, nx)},${Math.min(y, ny)},${d.dx !== 0 ? 'h' : 'v'}`)) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Breadth-first distances + parents from a source cell. Wardens, the
// click-to-walk path, seal placement and gate safety all read this.
export function bfs(m, sx, sy, blocked = null) {
  const dist = new Int32Array(m.cols * m.rows).fill(-1);
  const parent = new Int32Array(m.cols * m.rows).fill(-1);
  const queue = [sy * m.cols + sx];
  dist[sy * m.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head], cx = cur % m.cols, cy = (cur / m.cols) | 0;
    for (const n of openNeighbours(m, cx, cy, blocked)) {
      const ni = n.y * m.cols + n.x;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      parent[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, parent };
}
export function pathTo(m, parent, tx, ty) {
  const path = [];
  let cur = ty * m.cols + tx;
  if (parent[cur] === -1 && cur !== 0) { /* may still be the source */ }
  while (cur !== -1) { path.push({ x: cur % m.cols, y: (cur / m.cols) | 0 }); cur = parent[cur]; }
  return path.reverse();
}
export function farthestCell(m, sx, sy, blocked = null) {
  const { dist } = bfs(m, sx, sy, blocked);
  let best = { x: sx, y: sy, d: 0 };
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const d = dist[y * m.cols + x];
    if (d > best.d) best = { x, y, d };
  }
  return best;
}

// Shifting ink gates: internal edges that periodically seal/open. A gate
// may only seal if every key cell (start, seals, exit, portals) stays
// reachable from the player — the chart can lie, never lock.
export function chooseGates(m, rng, count, keyCells) {
  const edges = [];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    for (const d of [DIRS[1], DIRS[2]]) {
      const nx = x + d.dx, ny = y + d.dy;
      if (!inBounds(m, nx, ny)) continue;
      if (m.walls[y * m.cols + x] & d.bit) continue;
      if (keyCells.some(k => (k.x === x && k.y === y) || (k.x === nx && k.y === ny))) continue;
      edges.push({ x, y, nx, ny, horizontal: d.dx !== 0, closed: false, phase: rng() * 9 });
    }
  }
  m.gates = shuffle(rng, edges).slice(0, count);
  return m.gates;
}
export function gateKey(g) { return `${Math.min(g.x, g.nx)},${Math.min(g.y, g.ny)},${g.horizontal ? 'h' : 'v'}`; }
export function closedGateSet(m) {
  return new Set(m.gates.filter(g => g.closed).map(gateKey));
}
export function gateSealIsSafe(m, gate, from, keyCells) {
  const blocked = closedGateSet(m);
  blocked.add(gateKey(gate));
  const { dist } = bfs(m, from.x, from.y, blocked);
  return keyCells.every(k => dist[k.y * m.cols + k.x] >= 0);
}
export function spreadCells(m, rng, count, from, minDist, taken) {
  const { dist } = bfs(m, from.x, from.y);
  const candidates = [];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const d = dist[y * m.cols + x];
    if (d < minDist) continue;
    if (taken.some(t => t.x === x && t.y === y)) continue;
    candidates.push({ x, y, d, jitter: rng() * 14 });
  }
  candidates.sort((a, b) => (b.d + b.jitter) - (a.d + a.jitter));
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some(o => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < Math.floor(m.cols / 3))) continue;
    chosen.push({ x: c.x, y: c.y });
  }
  while (chosen.length < count && candidates.length) {
    const c = candidates[Math.floor(rng() * candidates.length)];
    if (!chosen.some(o => o.x === c.x && o.y === c.y)) chosen.push({ x: c.x, y: c.y });
  }
  return chosen;
}
