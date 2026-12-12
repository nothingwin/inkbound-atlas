// Power-ups and the ink-streak system for INKBOUND ATLAS.
// Three satchel items spawn on every chart, spread away from the start:
//  - needle:    Q spends it to reveal a ring around the nearest seal
//               (or the EXIT once all seals are in) through the fog.
//  - bomb:      F spends it to stun every warden within 6 cells for 4s.
//  - hourglass: instant on pickup, -10s off the run clock (never below 0).
// The ink streak counts consecutive steps into never-visited cells;
// revisiting a cell breaks it. Streak feeds the live score and the
// grade bonus, and the panel shows it as a satchel slot.
export const POWERUP_KINDS = ['needle', 'bomb', 'hourglass'];

export function makePowerups(cells) {
  return cells.map((c, i) => ({ x: c.x, y: c.y, kind: POWERUP_KINDS[i % POWERUP_KINDS.length], taken: false }));
}

export function emptySatchel() {
  return { needle: 0, bomb: 0 };
}

// Returns the effect descriptor for a pickup, or null. Mutates satchel
// for stored items; hourglass is reported for the caller to apply.
export function collectPowerup(p, satchel) {
  if (!p || p.taken) return null;
  p.taken = true;
  if (p.kind === 'hourglass') return { kind: 'hourglass', seconds: -10, callout: 'HOURGLASS −10s' };
  satchel[p.kind] = (satchel[p.kind] || 0) + 1;
  return { kind: p.kind, callout: p.kind === 'needle' ? 'NEEDLE BANKED — Q' : 'INK BOMB BANKED — F' };
}

// Spend a needle: cells in a ring around the target to reveal.
export function needleRevealCells(cols, rows, target, radius = 3) {
  const cells = [];
  for (let y = target.y - radius; y <= target.y + radius; y++) {
    for (let x = target.x - radius; x <= target.x + radius; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      if (Math.abs(x - target.x) + Math.abs(y - target.y) <= radius + 1) cells.push({ x, y });
    }
  }
  return cells;
}

// Spend a bomb: wardens within Manhattan range get stunned.
export function bombTargets(wardens, player, range = 6) {
  return wardens.filter(w => Math.abs(w.x - player.x) + Math.abs(w.y - player.y) <= range);
}

// Ink streak state machine: step into a fresh cell extends, revisit breaks.
export function nextStreak(streak, freshCell) {
  return freshCell ? streak + 1 : 0;
}

export function streakBonus(bestStreak) {
  return Math.min(300, bestStreak * 6);
}

// Live score shown in the HUD while running: mapped + seals + streak,
// decaying with time and steps so the number always means something.
export function liveScore({ mappedPct, sealsGot, streak, time, steps, caught }) {
  const raw = mappedPct * 4 + sealsGot * 250 + Math.min(300, streak * 6)
    - Math.floor(time) * 2 - steps - caught * 90;
  return Math.max(0, Math.round(raw));
}

// Warden castes by chart depth: hunters chase, darters move every tick
// but pause after a catch attempt, sentries guard the exit half.
export function wardenKind(index, chartId) {
  if (chartId >= 5 && index === 0) return 'sentry';
  if (chartId >= 4 && index % 2 === 1) return 'darter';
  if (chartId >= 3 && index === 2) return 'darter';
  return 'hunter';
}
