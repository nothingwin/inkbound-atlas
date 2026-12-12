// Achievement catalog for INKBOUND ATLAS.
//
// Every award the game can grant is declared here once, with the hint
// the journal shows before it is earned and the ink value it adds to a
// finished chart's score. main.js grants by id; the panel and the
// results overlay read names from this table, so an award can never be
// spelled two ways in two places.
export const ACHIEVEMENTS = [
  { id: 'first-seal', name: 'First Seal', hint: 'Ink in a Compass Seal', ink: 40 },
  { id: 'page-folder', name: 'Page Folder', hint: 'Cross a portal', ink: 40 },
  { id: 'cartographer-80', name: 'Cartographer 80%', hint: 'Map 80% of one chart', ink: 80 },
  { id: 'ink-streak-25', name: 'Ink Streak 25', hint: '25 fresh cells without revisiting', ink: 100 },
  { id: 's-grade', name: 'S-Grade Cartographer', hint: 'Finish a chart at grade S', ink: 150 },
  { id: 'untouched', name: 'Untouched', hint: 'Finish without being caught', ink: 120 },
  { id: 'torchbearer', name: 'Torchbearer', hint: 'Light three torches in one chart', ink: 60 },
  { id: 'bombardier', name: 'Bombardier', hint: 'Stun two wardens with one ink bomb', ink: 90 },
  { id: 'needlework', name: 'Needlework', hint: 'Reveal a seal with the compass needle', ink: 60 },
  { id: 'full-atlas', name: 'Full Atlas', hint: 'Map 100% of a chart', ink: 200 },
];

const BY_NAME = new Map(ACHIEVEMENTS.map(a => [a.name, a]));
const BY_ID = new Map(ACHIEVEMENTS.map(a => [a.id, a]));

export function achievementByName(name) {
  return BY_NAME.get(name) || null;
}

export function achievementById(id) {
  return BY_ID.get(id) || null;
}

// Total ink value of a list of earned achievement names. Unknown names
// (older saves) count as zero instead of breaking the results screen.
export function achievementInk(names) {
  let total = 0;
  for (const name of names || []) {
    const found = BY_NAME.get(name);
    if (found) total += found.ink;
  }
  return total;
}

// The next unearned achievement, for the journal's quiet nudge line.
export function nextAchievement(earnedNames) {
  const earned = new Set(earnedNames || []);
  return ACHIEVEMENTS.find(a => !earned.has(a.name)) || null;
}

// Progress summary the panel could show: earned count, catalog size,
// and the fraction as a whole percent.
export function achievementProgress(earnedNames) {
  const earned = new Set((earnedNames || []).filter(n => BY_NAME.has(n)));
  return {
    earned: earned.size,
    total: ACHIEVEMENTS.length,
    pct: Math.round((earned.size / ACHIEVEMENTS.length) * 100),
    ink: achievementInk([...earned]),
  };
}
