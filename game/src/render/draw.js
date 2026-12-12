// All rendering for INKBOUND ATLAS: an illuminated-manuscript maze.
// Parchment grain + burnt edges, ink walls with cast shadow, fog-of-war
// that bleeds like wet ink, a big cartographer with lantern and quill,
// patterned ink-moth wardens, seal/exit light beams, marginalia doodles
// in the unmapped dark, and a dense cartographer's panel (living map,
// objective checklist, power-up satchel, ink-streak meter, journal).
export const VIEW = { w: 1280, h: 800 };
export const MAZE_RECT = { x: 20, y: 92, w: 928, h: 688 };
export const PANEL = { x: 964, y: 92, w: 296, h: 688 };
const INK = '#17203a', GOLD = '#f5b921', RED = '#e23b3b';

// Per-chart parchment themes: paper tint, wall ink, fog ink, accent.
export const THEMES = {
  186: { paper: ['#e8f0d8', '#d9e8c3', '#c4dba6'], wall: '#14532d', fog: '#0d2b33', accent: '#0e7490' },
  168: { paper: ['#f3ecd2', '#eadfba', '#dccb96'], wall: '#365314', fog: '#14291f', accent: '#15803d' },
  262: { paper: ['#f7e8c3', '#f4e3ba', '#ecd49e'], wall: '#3b2a6d', fog: '#1c1740', accent: '#7c3aed' },
  24: { paper: ['#fbeed3', '#f6ddae', '#eec98c'], wall: '#7c2d12', fog: '#33180d', accent: '#ea580c' },
  338: { paper: ['#f9e3e0', '#f3d2cb', '#e8b8ae'], wall: '#6d1a3a', fog: '#2e0f22', accent: '#db2777' },
};
function theme(G) { return THEMES[G.chart.hue] || THEMES[262]; }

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
// Deterministic pseudo-random from an integer (stable grain/marginalia).
function hash(n) { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function drawBackdrop(ctx, G) {
  const t = theme(G);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#171d38'); g.addColorStop(0.55, '#101426'); g.addColorStop(1, '#090c1a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // faint atlas contour rings + scattered stars behind everything
  ctx.strokeStyle = 'rgba(120,150,220,0.07)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(480, 450, 130 + i * 105, 85 + i * 68, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 3 + 1) * VIEW.w, y = hash(i * 7 + 2) * VIEW.h;
    if (x > MAZE_RECT.x - 14 && x < MAZE_RECT.x + MAZE_RECT.w + 14 && y > MAZE_RECT.y - 14) continue;
    ctx.globalAlpha = 0.25 + hash(i) * 0.6;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // parchment sheet: gradient, cast shadow, burnt edge, grain, fibres
  const { x, y, w, h } = MAZE_RECT;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  rr(ctx, x - 9, y - 9, w + 18, h + 18, 16);
  const pg = ctx.createRadialGradient(x + w * 0.42, y + h * 0.4, 80, x + w / 2, y + h / 2, w * 0.75);
  pg.addColorStop(0, t.paper[0]); pg.addColorStop(0.55, t.paper[1]); pg.addColorStop(1, t.paper[2]);
  ctx.fillStyle = pg; ctx.fill();
  ctx.restore();
  ctx.save();
  rr(ctx, x - 9, y - 9, w + 18, h + 18, 16); ctx.clip();
  // age blotches
  for (let i = 0; i < 26; i++) {
    const bx = x + hash(i * 13 + 5) * w, by = y + hash(i * 17 + 9) * h, br = 30 + hash(i * 19) * 110;
    const bg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    bg.addColorStop(0, 'rgba(160,110,50,0.10)'); bg.addColorStop(1, 'rgba(160,110,50,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
  }
  // grain + fibres
  for (let i = 0; i < 1500; i++) {
    const gx = x + hash(i * 31 + 3) * w, gy = y + hash(i * 37 + 4) * h;
    ctx.fillStyle = hash(i) > 0.5 ? 'rgba(120,85,35,0.13)' : 'rgba(255,252,240,0.16)';
    ctx.fillRect(gx, gy, 2.2, 1.4);
  }
  ctx.strokeStyle = 'rgba(130,95,45,0.18)'; ctx.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const fx = x + hash(i * 41) * w, fy = y + hash(i * 43) * h, a = hash(i * 47) * Math.PI;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9); ctx.stroke();
  }
  // vignette + burnt edge
  const vg = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.42, x + w / 2, y + h / 2, w * 0.72);
  vg.addColorStop(0, 'rgba(90,55,15,0)'); vg.addColorStop(1, 'rgba(90,55,15,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(x - 9, y - 9, w + 18, h + 18);
  ctx.restore();
  ctx.strokeStyle = 'rgba(105,64,20,0.85)'; ctx.lineWidth = 3;
  rr(ctx, x - 9, y - 9, w + 18, h + 18, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(245,185,33,0.35)'; ctx.lineWidth = 1.2;
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 12); ctx.stroke();
}

function drawTopBar(ctx, G) {
  text(ctx, 'INKBOUND ATLAS', 24, 32, 31, '#f7e8c3', 'left', 900);
  text(ctx, G.chart.name, 24, 64, 16, '#9fb4e8', 'left', 600);
  const stats = [
    ['TIME', fmtTime(G.time), '#ffffff'],
    ['STEPS', String(G.steps), '#ffffff'],
    ['MAPPED', `${G.mappedPct}%`, '#7be3c3'],
    ['SEALS', `${G.sealsGot}/3`, GOLD],
    ['SCORE', String(G.liveScore ?? 0), '#ffd54f'],
    ['PAR', `${fmtTime(G.chart.parTime)} · ${G.chart.parSteps}`, '#c9d6ff'],
  ];
  let x = 392;
  for (const [label, value, color] of stats) {
    text(ctx, label, x, 22, 12.5, '#8fa3d9', 'left', 800, 'Arial, sans-serif');
    text(ctx, value, x, 52, 31, color, 'left', 900, 'Arial, sans-serif');
    x += label === 'PAR' ? 168 : label === 'SCORE' ? 128 : 118;
  }
  // ink-streak flame
  if ((G.streak ?? 0) >= 6) {
    text(ctx, `STREAK x${G.streak}`, 392 + 118*4 + 64, 64, 13, '#ff9f43', 'left', 900, 'Arial, sans-serif');
  }
  for (let i = 0; i < 3; i++) {
    const hx = 1198 + i * 30, hy = 30;
    ctx.fillStyle = i < G.hearts ? RED : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 11);
    ctx.bezierCurveTo(hx - 14, hy - 4, hx - 5, hy - 15, hx, hy - 5);
    ctx.bezierCurveTo(hx + 5, hy - 15, hx + 14, hy - 4, hx, hy + 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(hx - 4, hy - 4, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, G.muted ? 'MUTED (M)' : 'SOUND ON (M)', 1256, 64, 12.5, '#8fa3d9', 'right', 700, 'Arial, sans-serif');
  if (G.torchLeft > 0) text(ctx, `TORCH ${Math.ceil(G.torchLeft)}s`, 1118, 30, 14, '#ffb347', 'right', 800, 'Arial, sans-serif');
}

// Marginalia doodles in the unmapped dark: serpent, compass rose, moon,
// ship, stars — the cartographer's warnings, drawn in pale gold ink.
function drawMarginalia(ctx, G, ox, oy, s) {
  const m = G.maze, t = theme(G);
  ctx.save();
  ctx.strokeStyle = 'rgba(245,205,110,0.34)'; ctx.fillStyle = 'rgba(245,205,110,0.30)';
  ctx.lineWidth = 2;
  const spots = [];
  for (let y = 2; y < m.rows - 2; y += 5) for (let x = 2; x < m.cols - 2; x += 6) {
    let dark = true;
    for (let dy = -1; dy <= 1 && dark; dy++) for (let dx = -1; dx <= 1; dx++)
      if (G.revealed.has((y + dy) * m.cols + x + dx)) dark = false;
    if (dark) spots.push({ x, y });
  }
  spots.slice(0, 5).forEach((sp, i) => {
    const px = ox + (sp.x + 0.5) * s, py = oy + (sp.y + 0.5) * s, R = s * 1.5;
    ctx.save(); ctx.translate(px, py);
    if (i % 5 === 0) { // sea serpent
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const a = k / 20, sx = -R + a * 2 * R, sy = Math.sin(a * Math.PI * 3) * R * 0.32;
        ctx[k ? 'lineTo' : 'moveTo'](sx, sy);
      }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(R * 1.02, -R * 0.1, R * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R * 1.18, -R * 0.1); ctx.lineTo(R * 1.45, R * 0.02); ctx.stroke();
      text(ctx, 'here be wardens', 0, R * 0.85, 12, 'rgba(245,205,110,0.45)', 'center', 600);
    } else if (i % 5 === 1) { // compass rose
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, len = k % 2 ? R * 0.55 : R;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2); ctx.stroke();
      text(ctx, 'N', 0, -R - 9, 13, 'rgba(245,205,110,0.55)', 'center', 900, 'Arial, sans-serif');
    } else if (i % 5 === 2) { // crescent moon + stars
      ctx.beginPath(); ctx.arc(0, 0, R * 0.62, Math.PI * 0.35, Math.PI * 1.65); ctx.stroke();
      ctx.beginPath(); ctx.arc(R * 0.34, 0, R * 0.5, Math.PI * 1.55, Math.PI * 0.45, true); ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const sx = (hash(i * 9 + k) - 0.5) * R * 2.4, sy = (hash(i * 11 + k) - 0.5) * R * 2;
        ctx.fillRect(sx, sy, 3, 3);
      }
    } else if (i % 5 === 3) { // little ship
      ctx.beginPath();
      ctx.moveTo(-R * 0.8, R * 0.3); ctx.lineTo(R * 0.8, R * 0.3); ctx.lineTo(R * 0.45, R * 0.62); ctx.lineTo(-R * 0.45, R * 0.62);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, R * 0.3); ctx.lineTo(0, -R * 0.75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -R * 0.75); ctx.lineTo(R * 0.55, R * 0.22); ctx.lineTo(0, R * 0.22); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -R * 0.6); ctx.lineTo(-R * 0.45, R * 0.22); ctx.lineTo(0, R * 0.22); ctx.closePath(); ctx.stroke();
    } else { // mountain + flag
      ctx.beginPath();
      ctx.moveTo(-R, R * 0.55); ctx.lineTo(-R * 0.25, -R * 0.5); ctx.lineTo(R * 0.2, R * 0.1);
      ctx.lineTo(R * 0.55, -R * 0.35); ctx.lineTo(R, R * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R * 0.25, -R * 0.5); ctx.lineTo(-R * 0.25, -R * 0.95); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-R * 0.25, -R * 0.95); ctx.lineTo(R * 0.12, -R * 0.8); ctx.lineTo(-R * 0.25, -R * 0.65); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  });
  void t;
  ctx.restore();
}

function drawMaze(ctx, G) {
  const m = G.maze, s = cellSize(m), t = theme(G);
  const { ox, oy } = cellCenter(m, 0, 0);
  // floor: revealed cells get a warm wash, trail cells teal ink, fresh
  // cells near the player glow; unrevealed = wet-ink fog with bleed edge
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const i = y * m.cols + x, px = ox + x * s, py = oy + y * s;
    if (G.revealed.has(i)) {
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = G.trail.has(i) ? 'rgba(13,148,136,0.26)' : checker ? 'rgba(255,252,235,0.20)' : 'rgba(150,105,45,0.07)';
      ctx.fillRect(px, py, s, s);
    }
  }
  // fog body
  ctx.fillStyle = t.fog;
  ctx.globalAlpha = 0.96;
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    if (!G.revealed.has(y * m.cols + x)) ctx.fillRect(ox + x * s - 0.5, oy + y * s - 0.5, s + 1, s + 1);
  }
  ctx.globalAlpha = 1;
  // ink-bleed frontier: blots + drips where fog meets parchment
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const i = y * m.cols + x;
    if (G.revealed.has(i)) continue;
    const nearLit = (x > 0 && G.revealed.has(i - 1)) || (x < m.cols - 1 && G.revealed.has(i + 1)) ||
      (y > 0 && G.revealed.has(i - m.cols)) || (y < m.rows - 1 && G.revealed.has(i + m.cols));
    if (!nearLit) continue;
    const px = ox + (x + 0.5) * s, py = oy + (y + 0.5) * s;
    ctx.fillStyle = t.fog;
    for (let k = 0; k < 4; k++) {
      const a = hash(i * 7 + k) * Math.PI * 2, d = s * (0.32 + hash(i * 11 + k) * 0.3);
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, s * (0.16 + hash(i * 13 + k) * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    // wet sheen
    ctx.fillStyle = 'rgba(150,180,255,0.10)';
    ctx.beginPath(); ctx.ellipse(px - s * 0.14, py - s * 0.2, s * 0.3, s * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  drawMarginalia(ctx, G, ox, oy, s);
  // ink trail: connected ribbon along the walked route
  ctx.strokeStyle = 'rgba(8,145,178,0.75)'; ctx.lineWidth = Math.max(4, s * 0.26);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const route = G.trailOrder || [];
  if (route.length > 1) {
    ctx.beginPath();
    route.forEach((c, idx) => {
      const px = ox + (c.x + 0.5) * s, py = oy + (c.y + 0.5) * s;
      ctx[idx ? 'lineTo' : 'moveTo'](px, py);
    });
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(13,90,110,0.7)';
  for (const i of G.trail) {
    const x = i % m.cols, y = (i / m.cols) | 0;
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * s, oy + (y + 0.5) * s, Math.max(1.8, s * 0.08), 0, Math.PI * 2); ctx.fill();
  }
  // walls: cast shadow, ink body, top highlight — three passes
  const wallPath = (dx, dy, litOnly) => {
    ctx.beginPath();
    for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
      const i = y * m.cols + x;
      const lit = G.revealed.has(i) || (x > 0 && G.revealed.has(i - 1)) || (y > 0 && G.revealed.has(i - m.cols));
      if (litOnly !== lit) continue;
      const w = m.walls[i], px = ox + x * s + dx, py = oy + y * s + dy;
      if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
      if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
      if (y === m.rows - 1 && (w & 4)) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
      if (x === m.cols - 1 && (w & 2)) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
    }
    ctx.stroke();
  };
  // ghost walls deep in fog: barely-there ink, so mapped vs unmapped pops
  ctx.strokeStyle = 'rgba(190,200,255,0.13)'; ctx.lineWidth = Math.max(2, s * 0.11); wallPath(0, 0, false);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(70,45,15,0.35)'; ctx.lineWidth = Math.max(4, s * 0.24); wallPath(2.5, 3.5, true);
  ctx.strokeStyle = t.wall; ctx.lineWidth = Math.max(3.6, s * 0.21); wallPath(0, 0, true);
  ctx.strokeStyle = 'rgba(255,246,220,0.28)'; ctx.lineWidth = Math.max(1.2, s * 0.06); wallPath(-1, -1.4, true);
  // shifting ink gates: magenta portcullis with spikes
  for (const gate of m.gates) {
    const a = cellCenter(m, gate.x, gate.y), b = cellCenter(m, gate.nx, gate.ny);
    const mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
    if (gate.closed) {
      ctx.strokeStyle = '#b02a6e'; ctx.lineWidth = Math.max(4.5, s * 0.22);
      ctx.beginPath();
      if (gate.horizontal) { ctx.moveTo(mx, my - s / 2); ctx.lineTo(mx, my + s / 2); }
      else { ctx.moveTo(mx - s / 2, my); ctx.lineTo(mx + s / 2, my); }
      ctx.stroke();
      ctx.fillStyle = '#ff5fa2';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.arc(gate.horizontal ? mx : mx + k * s * 0.3, gate.horizontal ? my + k * s * 0.3 : my, s * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(176,42,110,0.55)';
      ctx.beginPath(); ctx.arc(mx, my, s * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(176,42,110,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, s * 0.2, 0, Math.PI * 2); ctx.stroke();
    }
  }
  drawPickups(ctx, G, s);
  drawPowerups(ctx, G, s);
  drawExit(ctx, G, s);
  for (const w of G.wardens) drawWarden(ctx, G, w, s);
  drawParticles(ctx, G, s);
  drawPlayer(ctx, G, s);
  drawCompass(ctx, G);
  // callout: top-center toast, never covering the maze body
  if (G.callout && G.calloutUntil > G.now) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (G.calloutUntil - G.now) / 0.6);
    ctx.font = '900 34px Georgia, serif';
    const cw = ctx.measureText(G.callout).width + 64;
    const cx = MAZE_RECT.x + MAZE_RECT.w * 0.36;
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.fillStyle = 'rgba(16,20,38,0.92)';
    rr(ctx, cx - cw / 2, MAZE_RECT.y + 12, cw, 52, 26); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, '✦', cx - cw / 2 + 26, MAZE_RECT.y + 39, 22, GOLD, 'center', 900);
    text(ctx, '✦', cx + cw / 2 - 26, MAZE_RECT.y + 39, 22, GOLD, 'center', 900);
    text(ctx, G.callout, cx, MAZE_RECT.y + 39, 34, GOLD, 'center', 900);
    ctx.restore();
  }
  if (G.danger) {
    const pulse = 0.55 + Math.sin(G.now * 7) * 0.3;
    ctx.strokeStyle = `rgba(226,59,59,${pulse})`; ctx.lineWidth = 5;
    rr(ctx, MAZE_RECT.x - 5, MAZE_RECT.y - 5, MAZE_RECT.w + 10, MAZE_RECT.h + 10, 13); ctx.stroke();
    ctx.fillStyle = 'rgba(140,20,20,0.92)';
    rr(ctx, MAZE_RECT.x + 14, MAZE_RECT.y + MAZE_RECT.h - 42, 158, 30, 8); ctx.fill();
    text(ctx, '⚠ WARDEN CLOSE', MAZE_RECT.x + 93, MAZE_RECT.y + MAZE_RECT.h - 26, 15, '#fff', 'center', 900, 'Arial, sans-serif');
  }
}

function drawParticles(ctx, G, s) {
  for (const p of G.particles || []) {
    const { px, py } = cellCenter(G.maze, p.x, p.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, s * 0.09 * p.life), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPowerups(ctx, G, s) {
  const m = G.maze;
  const kinds = {
    needle: { color: '#0284c7', label: 'NEEDLE' },
    bomb: { color: '#7c2d12', label: 'INK BOMB' },
    hourglass: { color: '#b45309', label: '+10s' },
  };
  for (const p of G.powerups || []) {
    if (p.taken) continue;
    const { px, py } = cellCenter(m, p.x, p.y);
    const bob = Math.sin(G.now * 3.4 + p.x * 2) * 2.5;
    const k = kinds[p.kind] || kinds.needle;
    const grad = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, s * 0.95);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py + bob, s * 0.95, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(px, py + bob);
    ctx.fillStyle = '#fff8e1'; ctx.strokeStyle = k.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k.color; ctx.strokeStyle = k.color;
    if (p.kind === 'needle') {
      ctx.save(); ctx.rotate(G.now * 1.6);
      ctx.beginPath(); ctx.moveTo(0, -s * 0.24); ctx.lineTo(s * 0.09, 0); ctx.lineTo(0, s * 0.24); ctx.lineTo(-s * 0.09, 0);
      ctx.closePath(); ctx.fill(); ctx.restore();
    } else if (p.kind === 'bomb') {
      ctx.beginPath(); ctx.arc(0, s * 0.05, s * 0.19, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -s * 0.14); ctx.quadraticCurveTo(s * 0.12, -s * 0.3, s * 0.2, -s * 0.24); ctx.stroke();
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(s * 0.21, -s * 0.24, 3.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, -s * 0.22); ctx.lineTo(s * 0.14, -s * 0.22); ctx.lineTo(0, 0);
      ctx.lineTo(s * 0.14, s * 0.22); ctx.lineTo(-s * 0.14, s * 0.22); ctx.lineTo(0, 0);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.17, -s * 0.26); ctx.lineTo(s * 0.17, -s * 0.26);
      ctx.moveTo(-s * 0.17, s * 0.26); ctx.lineTo(s * 0.17, s * 0.26); ctx.stroke();
    }
    ctx.restore();
    text(ctx, k.label, px, py + s * 0.58, 10, k.color, 'center', 900, 'Arial, sans-serif');
  }
}

function drawPickups(ctx, G, s) {
  const m = G.maze;
  for (const p of G.portals) {
    const { px, py } = cellCenter(m, p.x, p.y);
    const pulse = 1 + Math.sin(G.now * 4 + p.x) * 0.12;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, s * 1.1);
    grad.addColorStop(0, 'rgba(124,77,255,0.45)'); grad.addColorStop(1, 'rgba(124,77,255,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, s * 1.1, 0, Math.PI * 2); ctx.fill();
    for (let ring = 0; ring < 3; ring++) {
      ctx.strokeStyle = ['#7c4dff', 'rgba(179,157,255,0.9)', 'rgba(224,214,255,0.9)'][ring];
      ctx.lineWidth = 3.5 - ring;
      ctx.beginPath();
      ctx.ellipse(px, py, s * (0.4 - ring * 0.1) * pulse, s * (0.5 - ring * 0.12) * pulse, Math.sin(G.now * 2 + ring) * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    // orbiting sparks
    ctx.fillStyle = '#c4b5fd';
    for (let k = 0; k < 4; k++) {
      const a = G.now * 2.6 + k * Math.PI / 2;
      ctx.beginPath(); ctx.arc(px + Math.cos(a) * s * 0.52, py + Math.sin(a) * s * 0.62, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, 'PORTAL', px, py + s * 0.72, 10.5, '#5e35b1', 'center', 900, 'Arial, sans-serif');
  }
  for (const t of G.torches) {
    if (t.taken) continue;
    const { px, py } = cellCenter(m, t.x, t.y);
    const flicker = Math.sin(G.now * 11 + t.x * 3) * 2;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, s * 1.7);
    grad.addColorStop(0, 'rgba(255,176,71,0.6)'); grad.addColorStop(1, 'rgba(255,176,71,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, s * 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d4c2f'; ctx.fillRect(px - 3, py - 2, 6, s * 0.48);
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(px - 5, py - s * 0.1, 10, 5);
    ctx.fillStyle = '#ff8f1f';
    ctx.beginPath(); ctx.ellipse(px + flicker * 0.4, py - s * 0.26, s * 0.17, s * 0.3, flicker * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.ellipse(px, py - s * 0.21, s * 0.09, s * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.ellipse(px, py - s * 0.16, s * 0.04, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const seal of G.seals) {
    if (seal.taken) continue;
    const { px, py } = cellCenter(m, seal.x, seal.y);
    const bob = Math.sin(G.now * 3 + seal.x) * 3;
    // light pillar so the seal reads through fog
    const beam = ctx.createLinearGradient(px, py - 150, px, py);
    beam.addColorStop(0, 'rgba(245,185,33,0)'); beam.addColorStop(1, 'rgba(245,185,33,0.4)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(px - s * 0.3, py); ctx.lineTo(px - 5, py - 150); ctx.lineTo(px + 5, py - 150); ctx.lineTo(px + s * 0.3, py);
    ctx.closePath(); ctx.fill();
    const grad = ctx.createRadialGradient(px, py + bob, 2, px, py + bob, s * 1.3);
    grad.addColorStop(0, 'rgba(245,185,33,0.65)'); grad.addColorStop(1, 'rgba(245,185,33,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py + bob, s * 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(px, py + bob); ctx.rotate(G.now * 0.9);
    ctx.fillStyle = GOLD; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? s * 0.2 : s * 0.46;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(px, py + bob, s * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(px, py + bob, s * 0.11, 0, Math.PI * 2); ctx.fill();
    text(ctx, '✦', px, py + bob + 1, 13, '#8a5a00', 'center', 900);
    text(ctx, 'SEAL', px, py + s * 0.72, 11, '#8a5a00', 'center', 900, 'Arial, sans-serif');
  }
}

function drawExit(ctx, G, s) {
  const { px, py } = cellCenter(G.maze, G.exit.x, G.exit.y);
  const open = G.sealsGot >= 3;
  const beam = ctx.createLinearGradient(px, py - 230, px, py);
  beam.addColorStop(0, 'rgba(245,185,33,0)');
  beam.addColorStop(1, open ? 'rgba(245,185,33,0.65)' : 'rgba(245,185,33,0.34)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px - s * 0.42, py); ctx.lineTo(px - 8, py - 230); ctx.lineTo(px + 8, py - 230); ctx.lineTo(px + s * 0.42, py);
  ctx.closePath(); ctx.fill();
  // stone arch + golden gate + banners
  ctx.fillStyle = 'rgba(60,45,20,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.52, s * 0.55, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = open ? '#ffd54f' : '#c9971c';
  ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 3;
  rr(ctx, px - s * 0.5, py - s * 0.58, s * 1.0, s * 1.12, s * 0.36); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,82,0,0.6)'; ctx.lineWidth = 2;
  rr(ctx, px - s * 0.42, py - s * 0.5, s * 0.84, s * 0.98, s * 0.3); ctx.stroke();
  const inner = ctx.createLinearGradient(px, py - s * 0.5, px, py + s * 0.5);
  if (open) { inner.addColorStop(0, '#fffde7'); inner.addColorStop(1, '#ffe082'); }
  else { inner.addColorStop(0, '#4a3a10'); inner.addColorStop(1, '#2e2408'); }
  ctx.fillStyle = inner;
  rr(ctx, px - s * 0.32, py - s * 0.42, s * 0.64, s * 0.94, s * 0.26); ctx.fill();
  if (open) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 6; k++) {
      const a = G.now * 2 + k * 1.05;
      ctx.beginPath(); ctx.arc(px + Math.cos(a) * s * 0.45, py - s * 0.1 + Math.sin(a * 1.3) * s * 0.4, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#1f1804'; ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(px + i * s * 0.2, py - s * 0.38); ctx.lineTo(px + i * s * 0.2, py + s * 0.5); ctx.stroke(); }
    ctx.strokeStyle = '#1f1804'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px - s * 0.32, py); ctx.lineTo(px + s * 0.32, py); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py + s * 0.06, s * 0.19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, String(3 - G.sealsGot), px, py + s * 0.07, 17, '#5d3d00', 'center', 900, 'Arial, sans-serif');
  }
  // banners
  for (const side of [-1, 1]) {
    ctx.fillStyle = open ? '#1d7a3a' : '#8a2b2b';
    const bx = px + side * s * 0.62;
    ctx.beginPath();
    ctx.moveTo(bx - 7, py - s * 0.52); ctx.lineTo(bx + 7, py - s * 0.52);
    ctx.lineTo(bx + 7, py + s * 0.18); ctx.lineTo(bx, py + s * 0.02); ctx.lineTo(bx - 7, py + s * 0.18);
    ctx.closePath(); ctx.fill();
    text(ctx, '✦', bx, py - s * 0.3, 11, '#ffe9a8', 'center', 900);
  }
  ctx.fillStyle = open ? '#1d7a3a' : INK;
  const labelX = Math.max(MAZE_RECT.x + 46, Math.min(MAZE_RECT.x + MAZE_RECT.w - 46, px));
  const labelY = Math.max(MAZE_RECT.y + 16, py - s * 0.58 - 20);
  rr(ctx, labelX - 42, labelY - 13, 84, 26, 7); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, open ? 'EXIT OPEN' : 'EXIT', labelX, labelY + 1, 15, '#ffffff', 'center', 900, 'Arial, sans-serif');
}

const WARDEN_KINDS = {
  hunter: { body: '#241a4d', wing: 'rgba(56,38,110,0.95)', spot: '#e23b3b', eye: '#ff5252' },
  darter: { body: '#4d1a2e', wing: 'rgba(120,30,60,0.95)', spot: '#f5b921', eye: '#ffd54f' },
  sentry: { body: '#123332', wing: 'rgba(20,90,85,0.95)', spot: '#7be3c3', eye: '#7be3c3' },
};
function drawWarden(ctx, G, w, s) {
  const { px, py } = cellCenter(G.maze, w.x, w.y);
  const k = WARDEN_KINDS[w.kind] || WARDEN_KINDS.hunter;
  const flap = Math.sin(G.now * 14 + w.phase) * 0.55;
  const stunned = (w.stun ?? 0) > 0;
  ctx.save(); ctx.translate(px, py + Math.sin(G.now * 5 + w.phase) * 2); ctx.scale(1.65, 1.65);
  if (stunned) ctx.rotate(Math.sin(G.now * 9) * 0.25);
  ctx.fillStyle = 'rgba(20,16,40,0.38)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.36, s * 0.34, s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.save(); ctx.rotate(side * (0.45 + flap * 0.45));
    ctx.fillStyle = k.wing;
    ctx.beginPath(); ctx.ellipse(side * s * 0.36, -s * 0.1, s * 0.38, s * 0.19, side * -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(side * s * 0.3, s * 0.14, s * 0.26, s * 0.13, side * 0.5, 0, Math.PI * 2); ctx.fill();
    // eyespots
    ctx.fillStyle = k.spot;
    ctx.beginPath(); ctx.arc(side * s * 0.46, -s * 0.16, s * 0.085, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(side * s * 0.46, -s * 0.16, s * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.spot;
    ctx.beginPath(); ctx.arc(side * s * 0.34, s * 0.14, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // fuzzy body + head + antennae
  ctx.fillStyle = k.body;
  ctx.beginPath(); ctx.ellipse(0, s * 0.04, s * 0.21, s * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.22)';
  for (let i = 0; i < 3; i++) ctx.fillRect(-s * 0.16, s * (0.02 + i * 0.12), s * 0.32, 2.2);
  ctx.fillStyle = k.body;
  ctx.beginPath(); ctx.arc(0, -s * 0.26, s * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = k.body; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.07, -s * 0.4);
    ctx.quadraticCurveTo(side * s * 0.24, -s * 0.62, side * s * 0.36, -s * 0.56);
    ctx.stroke();
    ctx.fillStyle = k.eye;
    ctx.beginPath(); ctx.arc(side * s * 0.37, -s * 0.56, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (stunned) {
    text(ctx, '✦ ✦', 0, -s * 0.72, 13, GOLD, 'center', 900);
  } else {
    ctx.fillStyle = k.eye;
    ctx.beginPath(); ctx.arc(-s * 0.075, -s * 0.28, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.075, -s * 0.28, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-s * 0.06, -s * 0.3, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.09, -s * 0.3, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, G, s) {
  const p = G.player;
  const { px, py } = cellCenter(G.maze, p.rx, p.ry);
  if (G.invuln > 0 && Math.floor(G.now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = p.moving ? Math.abs(Math.sin(G.now * 16)) * 3.5 : Math.sin(G.now * 2.4) * 1.4;
  const grad = ctx.createRadialGradient(px, py, 2, px, py, s * 2.6);
  grad.addColorStop(0, 'rgba(255,205,90,0.48)'); grad.addColorStop(0.5, 'rgba(255,190,80,0.18)'); grad.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, s * 2.6, 0, Math.PI * 2); ctx.fill();
  // target ring
  ctx.strokeStyle = 'rgba(13,148,136,0.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.52, s * 0.44, s * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.translate(px, py - bob); ctx.scale(1.85, 1.85);
  ctx.fillStyle = 'rgba(20,16,40,0.32)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.44 + bob, s * 0.28, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  // cloak with trim + flowing hem
  const sway = Math.sin(G.now * 6) * s * 0.03;
  ctx.fillStyle = '#0b5e57';
  ctx.beginPath();
  ctx.moveTo(-s * 0.27 + sway, s * 0.46); ctx.lineTo(-s * 0.18, -s * 0.1); ctx.lineTo(s * 0.18, -s * 0.1);
  ctx.lineTo(s * 0.27 - sway, s * 0.46); ctx.quadraticCurveTo(0, s * 0.36, -s * 0.27 + sway, s * 0.46);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.4); ctx.quadraticCurveTo(0, s * 0.31, s * 0.2, s * 0.4); ctx.stroke();
  // satchel + rolled chart + quill
  ctx.fillStyle = '#8a5a2b'; rr(ctx, -s * 0.34, s * 0.08, s * 0.2, s * 0.24, 3); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(-s * 0.34, s * 0.08, s * 0.2, 3.5);
  ctx.save(); ctx.rotate(0.65); ctx.fillStyle = '#fff3c4'; ctx.fillRect(-3.5, -s * 0.38, 7, s * 0.56);
  ctx.fillStyle = '#e8d9ae'; ctx.fillRect(-3.5, -s * 0.38, 7, 4); ctx.restore();
  ctx.fillStyle = GOLD; ctx.fillRect(-s * 0.2, s * 0.1, s * 0.4, 4);
  ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(0, s * 0.12, 4, 0, Math.PI * 2); ctx.fill();
  // scarf
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(-s * 0.15, -s * 0.13); ctx.lineTo(s * 0.15, -s * 0.13); ctx.lineTo(s * 0.11, -s * 0.02); ctx.lineTo(-s * 0.11, -s * 0.02);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.1, -s * 0.06); ctx.lineTo(s * 0.3 + sway * 2, s * 0.1); ctx.lineTo(s * 0.16, s * 0.14); ctx.lineTo(s * 0.04, 0);
  ctx.closePath(); ctx.fill();
  // head, hair, wide-brim hat with feather
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(0, -s * 0.26, s * 0.175, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a2c14';
  ctx.beginPath(); ctx.arc(-s * 0.13, -s * 0.2, s * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.13, -s * 0.2, s * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1a0c';
  ctx.beginPath(); ctx.arc(-s * 0.06, -s * 0.26, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.06, -s * 0.26, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9a5b3c'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.06, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = '#7c4a21';
  ctx.beginPath(); ctx.ellipse(0, -s * 0.37, s * 0.35, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -s * 0.185, -s * 0.6, s * 0.37, s * 0.26, 5); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(-s * 0.185, -s * 0.42, s * 0.37, 4.5);
  ctx.save(); ctx.translate(s * 0.16, -s * 0.56); ctx.rotate(0.7);
  ctx.fillStyle = '#14b8a6';
  ctx.beginPath(); ctx.ellipse(0, -s * 0.14, s * 0.06, s * 0.18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // lantern arm
  ctx.strokeStyle = '#0b5e57'; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s * 0.16, -s * 0.04); ctx.lineTo(s * 0.34, s * 0.1); ctx.stroke();
  ctx.fillStyle = '#ffd54f'; rr(ctx, s * 0.28, s * 0.08, s * 0.22, s * 0.3, 4); ctx.fill();
  ctx.strokeStyle = '#7a5200'; ctx.lineWidth = 2.2; rr(ctx, s * 0.28, s * 0.08, s * 0.22, s * 0.3, 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.39, s * 0.08); ctx.lineTo(s * 0.39, s * 0.38); ctx.stroke();
  ctx.fillStyle = '#fff8e1'; ctx.beginPath(); ctx.arc(s * 0.39, s * 0.23, s * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(11,94,87,0.92)';
  rr(ctx, px - 24, py - s * 1.32 - bob, 48, 20, 6); ctx.fill();
  text(ctx, 'YOU', px, py - s * 1.21 - bob, 12, '#ffffff', 'center', 900, 'Arial, sans-serif');
}

function drawCompass(ctx, G) {
  const target = G.sealsGot >= 3 ? G.exit : (G.seals.find(s2 => !s2.taken) || G.exit);
  const from = cellCenter(G.maze, G.player.rx, G.player.ry);
  const to = cellCenter(G.maze, target.x, target.y);
  const angle = Math.atan2(to.py - from.py, to.px - from.px);
  const distCells = Math.abs(target.x - G.player.x) + Math.abs(target.y - G.player.y);
  const cx = MAZE_RECT.x + MAZE_RECT.w - 48, cy = MAZE_RECT.y + MAZE_RECT.h - 66;
  ctx.fillStyle = 'rgba(23,32,58,0.92)';
  ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(245,185,33,0.4)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(245,205,110,0.5)';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
    ctx.lineTo(cx + Math.cos(a) * 33, cy + Math.sin(a) * 33);
    ctx.stroke();
  }
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(25, 0); ctx.lineTo(-11, -10); ctx.lineTo(-4, 0); ctx.lineTo(-11, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9d6ff';
  ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, `${G.sealsGot >= 3 ? 'EXIT' : 'SEAL'} · ${distCells}`, cx, cy + 52, 12.5, GOLD, 'center', 900, 'Arial, sans-serif');
}

function drawPanel(ctx, G) {
  const { x, y, w, h } = PANEL;
  rr(ctx, x, y, w, h, 14);
  const pg = ctx.createLinearGradient(x, y, x, y + h);
  pg.addColorStop(0, 'rgba(28,36,66,0.97)'); pg.addColorStop(1, 'rgba(16,20,42,0.97)');
  ctx.fillStyle = pg; ctx.fill();
  ctx.strokeStyle = 'rgba(245,185,33,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'LIVING MAP', x + 18, y + 28, 18, GOLD, 'left', 900, 'Arial, sans-serif');
  text(ctx, `${G.mappedPct}%`, x + w - 18, y + 28, 20, '#7be3c3', 'right', 900, 'Arial, sans-serif');
  // chart progress pips
  for (let i = 0; i < 5; i++) {
    const px = x + 18 + i * 26, py = y + 52;
    ctx.fillStyle = G.chart.id === i + 1 ? GOLD : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(px + 8, py, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), px + 8, py + 1, 11, G.chart.id === i + 1 ? '#5d3d00' : '#8fa3d9', 'center', 900, 'Arial, sans-serif');
  }
  text(ctx, G.endlessDepth ? `ENDLESS ${G.endlessDepth}` : '5 CHARTS', x + w - 18, y + 52, 12, '#8fa3d9', 'right', 800, 'Arial, sans-serif');
  // minimap
  const mx = x + 18, my = y + 68, mw = w - 36, mh = 148;
  rr(ctx, mx, my, mw, mh, 8); ctx.fillStyle = '#141b3d'; ctx.fill();
  ctx.strokeStyle = 'rgba(245,185,33,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  const m = G.maze, cs = Math.min(mw / m.cols, mh / m.rows);
  const ox = mx + (mw - cs * m.cols) / 2, oy = my + (mh - cs * m.rows) / 2;
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) {
    const i = cy * m.cols + cx;
    ctx.fillStyle = G.revealed.has(i) ? (G.trail.has(i) ? '#2dd4bf' : '#e3cd94') : '#232c52';
    ctx.fillRect(ox + cx * cs, oy + cy * cs, cs - 0.4, cs - 0.4);
  }
  const dot = (cx, cy, color, r = 4) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(10,12,26,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  };
  for (const p of G.portals) dot(p.x, p.y, '#a78bfa', 4);
  for (const p of G.powerups || []) if (!p.taken) dot(p.x, p.y, '#38bdf8', 3.6);
  for (const s2 of G.seals) if (!s2.taken) dot(s2.x, s2.y, GOLD, 5);
  for (const wd of G.wardens) dot(wd.x, wd.y, RED, 4.5);
  dot(G.exit.x, G.exit.y, '#22c55e', 6);
  dot(G.player.x, G.player.y, '#0d9488', 5.5);
  text(ctx, 'EXIT', ox + (G.exit.x + 0.5) * cs, oy + (G.exit.y + 0.5) * cs - 13, 10, '#22c55e', 'center', 900, 'Arial, sans-serif');
  // mapped progress bar
  const by = my + mh + 16;
  rr(ctx, mx, by, mw, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  const fg = ctx.createLinearGradient(mx, by, mx + mw, by);
  fg.addColorStop(0, '#0d9488'); fg.addColorStop(1, '#7be3c3');
  rr(ctx, mx, by, Math.max(12, mw * G.mappedPct / 100), 12, 6); ctx.fillStyle = fg; ctx.fill();
  text(ctx, `${G.mappedPct}% INKED IN`, x + w / 2, by + 6, 10.5, '#0b2e2a', 'center', 900, 'Arial, sans-serif');
  // objective checklist
  let ly = by + 38;
  text(ctx, 'OBJECTIVE', x + 18, ly, 14, '#8fa3d9', 'left', 900, 'Arial, sans-serif'); ly += 26;
  const rows = [
    [`Compass Seals (${G.sealsGot}/3)`, G.sealsGot >= 3],
    ['Reach the golden EXIT', G.mode === 'complete'],
    [`Map 80% of the chart (${G.mappedPct}%)`, G.mappedPct >= 80],
    [`Beat par ${fmtTime(G.chart.parTime)} / ${G.chart.parSteps}`, G.time <= G.chart.parTime && G.steps <= G.chart.parSteps],
  ];
  for (const [label, done] of rows) {
    ctx.strokeStyle = done ? '#2ecc71' : '#5b6da3'; ctx.lineWidth = 2;
    rr(ctx, x + 18, ly - 9, 18, 18, 4); ctx.stroke();
    if (done) text(ctx, '✓', x + 27, ly + 1, 15, '#2ecc71', 'center', 900, 'Arial, sans-serif');
    text(ctx, label, x + 46, ly, 15.5, done ? '#a7f3c9' : '#e6ecff', 'left', 600, 'Arial, sans-serif');
    ly += 26;
  }
  ly += 4;
  text(ctx, `WARDENS ${G.wardens.length}`, x + 18, ly, 13.5, '#ff9d9d', 'left', 800, 'Arial, sans-serif');
  text(ctx, `GATES SHIFT ${Math.max(0, Math.ceil(G.gateIn))}s`, x + w - 18, ly, 13.5, '#ff8fc0', 'right', 800, 'Arial, sans-serif');
  ly += 30;
  // satchel: power-up inventory slots
  text(ctx, 'SATCHEL', x + 18, ly, 14, '#8fa3d9', 'left', 900, 'Arial, sans-serif');
  text(ctx, 'Q needle · F bomb', x + w - 18, ly, 11.5, '#8fa3d9', 'right', 600, 'Arial, sans-serif');
  ly += 14;
  const slots = [
    ['NEEDLE', G.satchel?.needle ?? 0, '#38bdf8'],
    ['BOMB', G.satchel?.bomb ?? 0, '#fb923c'],
    ['STREAK', G.streak ?? 0, '#ff9f43'],
  ];
  slots.forEach(([label, count, color], i) => {
    const sx = x + 18 + i * 88;
    rr(ctx, sx, ly, 80, 52, 9);
    ctx.fillStyle = count > 0 ? 'rgba(255,248,225,0.14)' : 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.strokeStyle = count > 0 ? color : 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, String(count), sx + 40, ly + 19, 22, count > 0 ? color : '#5b6da3', 'center', 900, 'Arial, sans-serif');
    text(ctx, label, sx + 40, ly + 41, 10.5, '#c9d6ff', 'center', 800, 'Arial, sans-serif');
  });
  ly += 70;
  text(ctx, 'FIELD JOURNAL', x + 18, ly, 14, '#8fa3d9', 'left', 900, 'Arial, sans-serif'); ly += 24;
  for (const line of G.journal.slice(-3)) {
    text(ctx, `› ${line}`, x + 18, ly, 13, '#c9d6ff', 'left', 500, 'Arial, sans-serif'); ly += 19;
  }
  ly += 6;
  text(ctx, 'ACHIEVEMENTS', x + 18, ly, 14, '#8fa3d9', 'left', 900, 'Arial, sans-serif'); ly += 24;
  const ach = G.achievements;
  text(ctx, ach.length ? ach.slice(-2).map(a => `★ ${a}`).join('  ') : '★ ink your first seal', x + 18, ly, 13.5, GOLD, 'left', 600, 'Arial, sans-serif');
  text(ctx, 'WASD / arrows · click cell to walk', x + w / 2, y + h - 38, 12.5, '#8fa3d9', 'center', 600, 'Arial, sans-serif');
  text(ctx, 'P pause · R restart · 1-5 · E endless · M mute', x + w / 2, y + h - 19, 13, '#8fa3d9', 'center', 600, 'Arial, sans-serif');
}

function overlay(ctx, title, lines, accent = GOLD) {
  ctx.fillStyle = 'rgba(8,10,22,0.66)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 660, h = 126 + lines.length * 38;
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  rr(ctx, x, y, w, h, 18);
  const pg = ctx.createRadialGradient(VIEW.w / 2, y + h * 0.35, 60, VIEW.w / 2, y + h / 2, w * 0.7);
  pg.addColorStop(0, '#f9ecc8'); pg.addColorStop(1, '#ecd49e');
  ctx.fillStyle = pg; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = accent; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,82,0,0.45)'; ctx.lineWidth = 1.4; rr(ctx, x + 9, y + 9, w - 18, h - 18, 13); ctx.stroke();
  text(ctx, '✦', x + 34, y + 40, 20, '#b45309', 'center', 900);
  text(ctx, '✦', x + w - 34, y + 40, 20, '#b45309', 'center', 900);
  text(ctx, title, VIEW.w / 2, y + 56, 46, INK, 'center', 900);
  lines.forEach((line, i) => {
    const big = line.startsWith('!');
    text(ctx, big ? line.slice(1) : line, VIEW.w / 2, y + 118 + i * 38, big ? 25 : 19, big ? '#8a5a00' : '#3c4666', 'center', big ? 900 : 600, big ? 'Arial, sans-serif' : 'Georgia, serif');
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
      'unseal the golden EXIT, outrun the ink-moth wardens.',
      '!PRESS ENTER OR CLICK TO BEGIN',
      '5 charts · portals · torches · shifting gates · power-ups',
      'WASD / arrows / click-to-walk · gamepad + touch ready',
    ]);
  } else if (G.mode === 'pause') {
    overlay(ctx, 'PAUSED', ['The ink holds its breath.', '!P OR ENTER TO RESUME', 'R restart chart · 1-5 switch chart']);
  } else if (G.mode === 'complete' && G.result) {
    const r = G.result;
    overlay(ctx, 'CHART COMPLETE', [
      `!GRADE ${r.grade}   ·   SCORE ${r.score}`,
      `TIME ${fmtTime(G.time)}  (par ${fmtTime(G.chart.parTime)})    STEPS ${G.steps}  (par ${G.chart.parSteps})`,
      `MAPPED ${G.mappedPct}%    SEALS 3/3    CAUGHT ${G.caught}x    BEST STREAK x${G.bestStreak ?? 0}`,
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
