// The five bound charts of the atlas, plus the endless and daily bindings.
// Par times/steps are tuned against the BFS shortest route through each
// chart's three seals to the exit, with headroom for warden dodges.
export const CHARTS = [
  { id: 1, name: 'Chart I — The Drowned Margin', cols: 23, rows: 18, wardens: 1, wardenEvery: 0.62, gates: 2, loops: 10, parTime: 75, parSteps: 150, hue: 186, note: 'Learn the ink. One moth patrols.' },
  { id: 2, name: 'Chart II — Cartographer\'s Folly', cols: 25, rows: 20, wardens: 2, wardenEvery: 0.56, gates: 3, loops: 14, parTime: 95, parSteps: 190, hue: 168, note: 'Portals fold the page in half.' },
  { id: 3, name: 'Chart III — The Seal Hunt', cols: 27, rows: 21, wardens: 3, wardenEvery: 0.52, gates: 4, loops: 18, parTime: 115, parSteps: 230, hue: 262, note: 'Three moths. The gates start lying.' },
  { id: 4, name: 'Chart IV — Gilt & Gall', cols: 29, rows: 23, wardens: 3, wardenEvery: 0.47, gates: 5, loops: 22, parTime: 135, parSteps: 275, hue: 24, note: 'Gold leaf, black gall, no mercy.' },
  { id: 5, name: 'Chart V — The Last Binding', cols: 31, rows: 24, wardens: 4, wardenEvery: 0.44, gates: 6, loops: 26, parTime: 155, parSteps: 320, hue: 338, note: 'Four wardens guard the final page.' },
];
export function endlessChart(depth) {
  const base = CHARTS[Math.min(4, depth - 1)];
  return {
    id: 100 + depth, name: `Endless Binding ${depth}`, cols: Math.min(33, 23 + depth * 2),
    rows: Math.min(25, 18 + depth), wardens: Math.min(5, 1 + Math.ceil(depth / 1.5)),
    wardenEvery: Math.max(0.36, 0.62 - depth * 0.035), gates: Math.min(8, 2 + depth),
    loops: 10 + depth * 4, parTime: base.parTime + depth * 18, parSteps: base.parSteps + depth * 35,
    hue: (170 + depth * 47) % 360, note: 'The atlas keeps adding pages.',
  };
}
export function gradeFor(time, steps, chart, mappedPct, caught) {
  const t = chart.parTime / Math.max(1, time);
  const s = chart.parSteps / Math.max(1, steps);
  const score = Math.round(1000 * (0.55 * Math.min(1.4, t) + 0.45 * Math.min(1.4, s)) + mappedPct * 4 - caught * 90);
  const ratio = (t + s) / 2;
  const grade = ratio >= 1.12 ? 'S' : ratio >= 0.92 ? 'A' : ratio >= 0.72 ? 'B' : 'C';
  return { grade, score: Math.max(50, score) };
}
