// All rendering for INKBOUND ATLAS: parchment chart, ink walls, fog-of-war
// that inks in as you run, the golden EXIT gate, ink-moth wardens and the
// dense cartographer's side panel (minimap, checklist, journal).
export const VIEW = { w: 1280, h: 800 };
export const MAZE_RECT = { x: 24, y: 96, w: 848, h: 680 };
export const PANEL = { x: 888, y: 96, w: 368, h: 680 };
const INK = '#17203a', GOLD = '#f5b921', PARCH = '#f4e3ba', RED = '#e23b3b';

export function cellSize(m) {
  return Math.min(MAZE_RECT.w / m.cols, MAZE_RECT.h / m.rows);
}
export function cellCenter(m, x, y) {
  const s = cellSize(m);
  const ox = MAZE_RECT.x + (MAZE_RECT.w - s * m.cols) / 2;
  const oy = MAZE_RECT.y + (MAZE_RECT.h - s * m.rows) / 2;
  return { px: ox + (x + 0.5) * s, py: oy + (y + 0.5) * s, s, ox, oy };
}
export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700, font = 'Georgia, serif') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

function drawBackdrop(ctx, G) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#141a30'); g.addColorStop(0.55, '#101426'); g.addColorStop(1, '#0b0e1d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // faint atlas contour rings behind everything
  ctx.strokeStyle = 'rgba(120,150,220,0.07)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(440, 440, 120 + i * 95, 80 + i * 62, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // parchment sheet under the maze
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  rr(ctx, MAZE_RECT.x - 8, MAZE_RECT.y - 8, MAZE_RECT.w + 16, MAZE_RECT.h + 16, 14);
  const pg = ctx.createLinearGradient(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.x + MAZE_RECT.w, MAZE_RECT.y + MAZE_RECT.h);
  pg.addColorStop(0, '#f7e8c3'); pg.addColorStop(0.5, PARCH); pg.addColorStop(1, '#ecd49e');
  ctx.fillStyle = pg; ctx.fill();
  ctx.restore();
  // deterministic paper speckle
  ctx.fillStyle = 'rgba(140,105,55,0.16)';
  for (let i = 0; i < 260; i++) {
    const x = MAZE_RECT.x + ((i * 613) % MAZE_RECT.w), y = MAZE_RECT.y + ((i * 389) % MAZE_RECT.h);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(120,85,35,0.5)'; ctx.lineWidth = 2;
  rr(ctx, MAZE_RECT.x - 8, MAZE_RECT.y - 8, MAZE_RECT.w + 16, MAZE_RECT.h + 16, 14); ctx.stroke();
  void G;
}

function drawTopBar(ctx, G) {
  text(ctx, 'INKBOUND ATLAS', 26, 34, 30, '#f7e8c3', 'left', 900);
  text(ctx, G.chart.name, 26, 66, 16, '#9fb4e8', 'left', 600);
  const stats = [
    ['TIME', fmtTime(G.time), '#ffffff'],
    ['STEPS', String(G.steps), '#ffffff'],
    ['MAPPED', `${G.mappedPct}%`, '#7be3c3'],
    ['SEALS', `${G.sealsGot}/3`, GOLD],
    ['PAR', `${fmtTime(G.chart.parTime)} · ${G.chart.parSteps}`, '#c9d6ff'],
  ];
  let x = 430;
  for (const [label, value, color] of stats) {
    text(ctx, label, x, 24, 13, '#8fa3d9', 'left', 800, 'Arial, sans-serif');
    text(ctx, value, x, 54, 32, color, 'left', 900, 'Arial, sans-serif');
    x += label === 'PAR' ? 210 : 132;
  }
  // hearts
  for (let i = 0; i < 3; i++) {
    const hx = 1196 + i * 30, hy = 34;
    ctx.fillStyle = i < G.hearts ? RED : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 10);
    ctx.bezierCurveTo(hx - 13, hy - 4, hx - 5, hy - 14, hx, hy - 5);
    ctx.bezierCurveTo(hx + 5, hy - 14, hx + 13, hy - 4, hx, hy + 10);
    ctx.fill();
  }
  text(ctx, G.muted ? 'MUTED (M)' : 'SOUND ON (M)', 1256, 66, 13, '#8fa3d9', 'right', 700, 'Arial, sans-serif');
  if (G.torchLeft > 0) text(ctx, `TORCH ${Math.ceil(G.torchLeft)}s`, 1178, 34, 14, '#ffb347', 'right', 800, 'Arial, sans-serif');
}

function drawMaze(ctx, G) {
  const m = G.maze, s = cellSize(m);
  const { ox, oy } = cellCenter(m, 0, 0);
  const hue = G.chart.hue;
  // fog-of-war: unmapped cells are dark ink; mapped cells are parchment
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const i = y * m.cols + x;
    if (!G.revealed.has(i)) {
      ctx.fillStyle = 'rgba(24,30,58,0.94)';
      ctx.fillRect(ox + x * s, oy + y * s, s + 0.5, s + 0.5);
    } else if (G.trail.has(i)) {
      ctx.fillStyle = 'rgba(64,145,160,0.20)';
      ctx.fillRect(ox + x * s, oy + y * s, s, s);
    }
  }
  // ink trail dots along the walked route
  ctx.fillStyle = 'rgba(23,90,120,0.55)';
  for (const i of G.trail) {
    const x = i % m.cols, y = (i / m.cols) | 0;
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * s, oy + (y + 0.5) * s, Math.max(1.6, s * 0.07), 0, Math.PI * 2); ctx.fill();
  }
  // walls
  ctx.strokeStyle = `hsl(${hue} 55% 26%)`;
  ctx.lineWidth = Math.max(3, s * 0.17); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const w = m.walls[y * m.cols + x], px = ox + x * s, py = oy + y * s;
    if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
    if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
    if (y === m.rows - 1 && (w & 4)) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
    if (x === m.cols - 1 && (w & 2)) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
  }
  ctx.stroke();
  // shifting ink gates
  for (const gate of m.gates) {
    const a = cellCenter(m, gate.x, gate.y), b = cellCenter(m, gate.nx, gate.ny);
    const mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
    if (gate.closed) {
      ctx.strokeStyle = '#b02a6e'; ctx.lineWidth = Math.max(4, s * 0.2);
      ctx.beginPath();
      if (gate.horizontal) { ctx.moveTo(mx, my - s / 2); ctx.lineTo(mx, my + s / 2); }
      else { ctx.moveTo(mx - s / 2, my); ctx.lineTo(mx + s / 2, my); }
      ctx.stroke();
      ctx.fillStyle = '#ff5fa2';
      ctx.beginPath(); ctx.arc(mx, my, s * 0.13, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(176,42,110,0.5)';
      ctx.beginPath(); ctx.arc(mx, my, s * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawPickups(ctx, G, s);
  drawExit(ctx, G, s);
  for (const w of G.wardens) drawWarden(ctx, G, w, s);
  drawPlayer(ctx, G, s);
  drawCompass(ctx, G);
  if (G.callout && G.calloutUntil > G.now) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (G.calloutUntil - G.now) / 0.6);
    ctx.font = '900 40px Georgia, serif';
    const cw = ctx.measureText(G.callout).width + 56;
    ctx.fillStyle = 'rgba(16,20,38,0.88)';
    rr(ctx, MAZE_RECT.x + MAZE_RECT.w / 2 - cw / 2, MAZE_RECT.y + MAZE_RECT.h - 96, cw, 58, 14); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, G.callout, MAZE_RECT.x + MAZE_RECT.w / 2, MAZE_RECT.y + MAZE_RECT.h - 66, 40, GOLD, 'center', 900);
    ctx.restore();
  }
  if (G.danger) {
    ctx.strokeStyle = 'rgba(226,59,59,0.75)'; ctx.lineWidth = 5;
    rr(ctx, MAZE_RECT.x - 4, MAZE_RECT.y - 4, MAZE_RECT.w + 8, MAZE_RECT.h + 8, 12); ctx.stroke();
    text(ctx, 'WARDEN CLOSE', MAZE_RECT.x + 86, MAZE_RECT.y + 22, 17, RED, 'center', 900, 'Arial, sans-serif');
  }
}

function drawPickups(ctx, G, s) {
  const m = G.maze;
  for (const p of G.portals) {
    const { px, py } = cellCenter(m, p.x, p.y);
    const pulse = 1 + Math.sin(G.now * 4 + p.x) * 0.12;
    ctx.strokeStyle = '#7c4dff'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(px, py, s * 0.36 * pulse, s * 0.44 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(179,157,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py, s * 0.22 * pulse, s * 0.3 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    text(ctx, 'PORTAL', px, py + s * 0.62, 10, '#5e35b1', 'center', 900, 'Arial, sans-serif');
  }
  for (const t of G.torches) {
    if (t.taken) continue;
    const { px, py } = cellCenter(m, t.x, t.y);
    const flicker = Math.sin(G.now * 11 + t.x * 3) * 2;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, s * 1.5);
    grad.addColorStop(0, 'rgba(255,176,71,0.55)'); grad.addColorStop(1, 'rgba(255,176,71,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, s * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d4c2f'; ctx.fillRect(px - 2.5, py - 2, 5, s * 0.42);
    ctx.fillStyle = '#ff8f1f';
    ctx.beginPath(); ctx.ellipse(px + flicker * 0.4, py - s * 0.22, s * 0.15, s * 0.26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.ellipse(px, py - s * 0.18, s * 0.08, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const seal of G.seals) {
    if (seal.taken) continue;
    const { px, py } = cellCenter(m, seal.x, seal.y);
    const bob = Math.sin(G.now * 3 + seal.x) * 3;
    const grad = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, s * 1.15);
    grad.addColorStop(0, 'rgba(245,185,33,0.6)'); grad.addColorStop(1, 'rgba(245,185,33,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py + bob, s * 1.15, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(px, py + bob); ctx.rotate(G.now * 0.9);
    ctx.fillStyle = GOLD; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = i % 2 ? s * 0.18 : s * 0.4;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(px, py + bob, s * 0.12, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'SEAL', px, py + s * 0.66, 11, '#8a5a00', 'center', 900, 'Arial, sans-serif');
  }
}

function drawExit(ctx, G, s) {
  const { px, py } = cellCenter(G.maze, G.exit.x, G.exit.y);
  const open = G.sealsGot >= 3;
  // beam of light so the way out reads through any fog
  const beam = ctx.createLinearGradient(px, py - 190, px, py);
  beam.addColorStop(0, 'rgba(245,185,33,0)');
  beam.addColorStop(1, open ? 'rgba(245,185,33,0.55)' : 'rgba(245,185,33,0.28)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px - s * 0.32, py); ctx.lineTo(px - 7, py - 190); ctx.lineTo(px + 7, py - 190); ctx.lineTo(px + s * 0.32, py);
  ctx.closePath(); ctx.fill();
  // golden gate
  ctx.fillStyle = open ? '#ffd54f' : '#c9971c';
  ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 2.5;
  rr(ctx, px - s * 0.42, py - s * 0.48, s * 0.84, s * 0.96, s * 0.3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = open ? '#fff8e1' : '#5d4a12';
  rr(ctx, px - s * 0.27, py - s * 0.34, s * 0.54, s * 0.82, s * 0.22); ctx.fill();
  if (!open) {
    ctx.strokeStyle = '#3e2f05'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(px + i * s * 0.17, py - s * 0.3); ctx.lineTo(px + i * s * 0.17, py + s * 0.44); ctx.stroke(); }
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(px, py + s * 0.05, s * 0.15, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(3 - G.sealsGot), px, py + s * 0.06, 15, '#5d3d00', 'center', 900, 'Arial, sans-serif');
  }
  ctx.fillStyle = open ? '#1d7a3a' : INK;
  const labelX = Math.max(MAZE_RECT.x + 38, Math.min(MAZE_RECT.x + MAZE_RECT.w - 38, px));
  const labelY = Math.max(MAZE_RECT.y + 14, py - s * 0.48 - 18);
  rr(ctx, labelX - 34, labelY - 12, 68, 24, 6); ctx.fill();
  text(ctx, open ? 'EXIT OPEN' : 'EXIT', labelX, labelY + 1, 15, '#ffffff', 'center', 900, 'Arial, sans-serif');
}

function drawWarden(ctx, G, w, s) {
  const { px, py } = cellCenter(G.maze, w.x, w.y);
  const flap = Math.sin(G.now * 14 + w.phase) * 0.55;
  ctx.save(); ctx.translate(px, py); ctx.scale(1.3, 1.3);
  ctx.fillStyle = 'rgba(20,16,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.34, s * 0.3, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.save(); ctx.rotate(side * (0.5 + flap * 0.4));
    ctx.fillStyle = 'rgba(38,28,74,0.92)';
    ctx.beginPath(); ctx.ellipse(side * s * 0.34, -s * 0.08, s * 0.34, s * 0.17, side * -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(226,59,59,0.85)';
    ctx.beginPath(); ctx.arc(side * s * 0.42, -s * 0.14, s * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#241a4d';
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.2, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.arc(-s * 0.08, -s * 0.14, s * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.08, -s * 0.14, s * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, G, s) {
  const p = G.player;
  const { px, py } = cellCenter(G.maze, p.rx, p.ry);
  if (G.invuln > 0 && Math.floor(G.now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = p.moving ? Math.abs(Math.sin(G.now * 16)) * 3 : Math.sin(G.now * 2.4) * 1.2;
  // lantern glow
  const grad = ctx.createRadialGradient(px, py, 2, px, py, s * 2.1);
  grad.addColorStop(0, 'rgba(255,205,90,0.4)'); grad.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, s * 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(px, py - bob); ctx.scale(1.5, 1.5);
  ctx.fillStyle = 'rgba(20,16,40,0.3)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.42 + bob, s * 0.26, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  // teal cartographer's coat
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, s * 0.42); ctx.lineTo(-s * 0.17, -s * 0.08); ctx.lineTo(s * 0.17, -s * 0.08); ctx.lineTo(s * 0.24, s * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(-s * 0.2, s * 0.12, s * 0.4, 3.5);
  // rolled chart on the back
  ctx.save(); ctx.rotate(0.7); ctx.fillStyle = '#fff3c4'; ctx.fillRect(-3, -s * 0.34, 6, s * 0.5); ctx.restore();
  // head + wide-brim hat
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(0, -s * 0.24, s * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7c4a21';
  ctx.beginPath(); ctx.ellipse(0, -s * 0.34, s * 0.32, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -s * 0.17, -s * 0.56, s * 0.34, s * 0.24, 4); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(-s * 0.17, -s * 0.38, s * 0.34, 4);
  // lantern in hand
  ctx.fillStyle = '#ffd54f'; rr(ctx, s * 0.26, s * 0.02, s * 0.2, s * 0.26, 3); ctx.fill();
  ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 2; rr(ctx, s * 0.26, s * 0.02, s * 0.2, s * 0.26, 3); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  text(ctx, 'YOU', px, py - s * 0.95 - bob, 11, '#0f5132', 'center', 900, 'Arial, sans-serif');
}

function drawCompass(ctx, G) {
  const target = G.sealsGot >= 3 ? G.exit : (G.seals.find(s2 => !s2.taken) || G.exit);
  const from = cellCenter(G.maze, G.player.rx, G.player.ry);
  const to = cellCenter(G.maze, target.x, target.y);
  const angle = Math.atan2(to.py - from.py, to.px - from.px);
  const cx = MAZE_RECT.x + MAZE_RECT.w - 44, cy = MAZE_RECT.y + 44;
  ctx.fillStyle = 'rgba(23,32,58,0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-10, -9); ctx.lineTo(-4, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, G.sealsGot >= 3 ? 'EXIT' : 'SEAL', cx, cy + 48, 12, GOLD, 'center', 900, 'Arial, sans-serif');
}

function drawPanel(ctx, G) {
  const { x, y, w, h } = PANEL;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(22,28,52,0.96)'; ctx.fill();
  ctx.strokeStyle = 'rgba(245,185,33,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'LIVING MAP', x + 20, y + 30, 19, GOLD, 'left', 900, 'Arial, sans-serif');
  text(ctx, `${G.mappedPct}% MAPPED`, x + w - 20, y + 30, 19, '#7be3c3', 'right', 900, 'Arial, sans-serif');
  // minimap: fills in as fog lifts
  const mx = x + 20, my = y + 52, mw = w - 40, mh = 196;
  rr(ctx, mx, my, mw, mh, 8); ctx.fillStyle = '#1a2145'; ctx.fill();
  const m = G.maze, cs = Math.min(mw / m.cols, mh / m.rows);
  const ox = mx + (mw - cs * m.cols) / 2, oy = my + (mh - cs * m.rows) / 2;
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) {
    const i = cy * m.cols + cx;
    ctx.fillStyle = G.revealed.has(i) ? (G.trail.has(i) ? '#57b8a2' : '#d9c48d') : '#232c52';
    ctx.fillRect(ox + cx * cs, oy + cy * cs, cs - 0.4, cs - 0.4);
  }
  const dot = (cx, cy, color, r = 4) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const p of G.portals) dot(p.x, p.y, '#7c4dff', 4);
  for (const s2 of G.seals) if (!s2.taken) dot(s2.x, s2.y, GOLD, 5);
  for (const wd of G.wardens) dot(wd.x, wd.y, RED, 4.5);
  dot(G.exit.x, G.exit.y, '#1d7a3a', 6);
  dot(G.player.x, G.player.y, '#0f766e', 5.5);
  text(ctx, 'EXIT', ox + (G.exit.x + 0.5) * cs, oy + (G.exit.y + 0.5) * cs - 13, 10, '#1d7a3a', 'center', 900, 'Arial, sans-serif');
  // objective checklist
  let ly = my + mh + 30;
  text(ctx, 'OBJECTIVE', x + 20, ly, 15, '#8fa3d9', 'left', 900, 'Arial, sans-serif'); ly += 28;
  const rows = [
    [`Collect 3 Compass Seals (${G.sealsGot}/3)`, G.sealsGot >= 3],
    ['Reach the golden EXIT gate', false],
    [`Map the chart (${G.mappedPct}%)`, G.mappedPct >= 80],
    [`Beat par ${fmtTime(G.chart.parTime)} / ${G.chart.parSteps} steps`, G.time <= G.chart.parTime && G.steps <= G.chart.parSteps],
  ];
  for (const [label, done] of rows) {
    ctx.strokeStyle = done ? '#2ecc71' : '#5b6da3'; ctx.lineWidth = 2;
    rr(ctx, x + 20, ly - 9, 18, 18, 4); ctx.stroke();
    if (done) { ctx.fillStyle = '#2ecc71'; text(ctx, '✓', x + 29, ly + 1, 15, '#2ecc71', 'center', 900, 'Arial, sans-serif'); }
    text(ctx, label, x + 48, ly, 16.5, done ? '#a7f3c9' : '#e6ecff', 'left', 600, 'Arial, sans-serif');
    ly += 27;
  }
  // gate countdown + warden count
  ly += 6;
  text(ctx, `WARDENS: ${G.wardens.length}`, x + 20, ly, 15, '#ff9d9d', 'left', 800, 'Arial, sans-serif');
  text(ctx, `INK GATES SHIFT IN ${Math.max(0, Math.ceil(G.gateIn))}s`, x + w - 20, ly, 15, '#ff8fc0', 'right', 800, 'Arial, sans-serif');
  ly += 34;
  text(ctx, 'FIELD JOURNAL', x + 20, ly, 15, '#8fa3d9', 'left', 900, 'Arial, sans-serif'); ly += 26;
  for (const line of G.journal.slice(-3)) {
    text(ctx, `› ${line}`, x + 20, ly, 15, '#c9d6ff', 'left', 500, 'Arial, sans-serif'); ly += 23;
  }
  ly += 8;
  text(ctx, 'ACHIEVEMENTS', x + 20, ly, 15, '#8fa3d9', 'left', 900, 'Arial, sans-serif'); ly += 26;
  const ach = G.achievements;
  text(ctx, ach.length ? ach.slice(-2).map(a => `★ ${a}`).join('  ') : '★ none yet — ink your first seal', x + 20, ly, 14.5, GOLD, 'left', 600, 'Arial, sans-serif');
  // controls footer
  text(ctx, 'WASD / arrows move · click a mapped cell to walk', x + w / 2, y + h - 44, 14, '#8fa3d9', 'center', 600, 'Arial, sans-serif');
  text(ctx, 'P pause · R restart · 1-5 charts · E endless · M mute', x + w / 2, y + h - 20, 14, '#8fa3d9', 'center', 600, 'Arial, sans-serif');
}

function overlay(ctx, title, lines, accent = GOLD) {
  ctx.fillStyle = 'rgba(8,10,22,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 640, h = 120 + lines.length * 38;
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = '#f7e8c3'; ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, title, VIEW.w / 2, y + 58, 46, INK, 'center', 900);
  lines.forEach((line, i) => {
    const big = line.startsWith('!');
    text(ctx, big ? line.slice(1) : line, VIEW.w / 2, y + 118 + i * 38, big ? 26 : 19, big ? '#8a5a00' : '#3c4666', 'center', big ? 900 : 600, big ? 'Arial, sans-serif' : 'Georgia, serif');
  });
}

export function draw(ctx, G) {
  drawBackdrop(ctx, G);
  drawTopBar(ctx, G);
  drawMaze(ctx, G);
  drawPanel(ctx, G);
  if (G.mode === 'title') {
    overlay(ctx, 'INKBOUND ATLAS', [
      'A cartographer is trapped inside a living atlas.',
      'Every step inks the map in. Gather 3 Compass Seals,',
      'unseal the golden EXIT, and outrun the ink-moth wardens.',
      '!PRESS ENTER OR CLICK TO BEGIN',
      '1-5 choose chart · E endless · D daily chart',
      'WASD / arrows / click-to-walk · gamepad + touch ready',
    ]);
  } else if (G.mode === 'pause') {
    overlay(ctx, 'PAUSED', ['The ink holds its breath.', '!P OR ENTER TO RESUME', 'R restart chart · 1-5 switch chart']);
  } else if (G.mode === 'complete' && G.result) {
    const r = G.result;
    overlay(ctx, 'CHART COMPLETE', [
      `!GRADE ${r.grade}   ·   SCORE ${r.score}`,
      `TIME ${fmtTime(G.time)}  (par ${fmtTime(G.chart.parTime)})    STEPS ${G.steps}  (par ${G.chart.parSteps})`,
      `MAPPED ${G.mappedPct}%    SEALS 3/3    CAUGHT ${G.caught}x`,
      r.best ? `Best on this chart: ${fmtTime(r.best.time)} · ${r.best.steps} steps · grade ${r.best.grade}` : '',
      '!ENTER — NEXT CHART',
    ], '#2ecc71');
  } else if (G.mode === 'gameover') {
    overlay(ctx, 'THE INK TAKES YOU', [
      'The wardens fold your page shut.',
      `Survived ${fmtTime(G.time)} · ${G.steps} steps · ${G.mappedPct}% mapped · ${G.sealsGot}/3 seals`,
      '!ENTER — TRY THE CHART AGAIN',
    ], RED);
  }
}
