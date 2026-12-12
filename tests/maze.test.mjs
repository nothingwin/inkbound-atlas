// Logic tests: maze solvability, warden pathfinding, gate safety, grading.
// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, hashSeed } from '../game/src/engine/rng.js';
import { CHARTS, endlessChart, gradeFor } from '../game/src/sim/charts.js';
import { generateMaze, bfs, pathTo, farthestCell, chooseGates, gateSealIsSafe, spreadCells } from '../game/src/sim/maze.js';

for (const chart of [...CHARTS, endlessChart(3), endlessChart(8)]) {
  test(`${chart.name}: every cell reachable, exit far`, () => {
    const rng = makeRng(hashSeed(`test-${chart.id}`));
    const m = generateMaze(chart.cols, chart.rows, rng, chart.loops);
    const { dist } = bfs(m, 0, chart.rows - 1);
    assert.ok([...dist].every(d => d >= 0), 'all cells reachable');
    const far = farthestCell(m, 0, chart.rows - 1);
    assert.ok(far.d > chart.cols, `exit distance ${far.d} should exceed width`);
  });
}

test('warden shortest path steps toward the player', () => {
  const m = generateMaze(27, 17, makeRng(42), 18);
  const { parent, dist } = bfs(m, 13, 8);
  const path = pathTo(m, parent, 0, 16);
  assert.equal(path.length - 1, dist[16 * 27]);
  assert.deepEqual(path[0], { x: 13, y: 8 });
  assert.deepEqual(path[path.length - 1], { x: 0, y: 16 });
});

test('a sealing gate never disconnects key cells', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rng = makeRng(seed * 977);
    const m = generateMaze(29, 19, rng, 22);
    const start = { x: 0, y: 18 };
    const exit = farthestCell(m, start.x, start.y);
    const seals = spreadCells(m, rng, 3, start, 16, [start, exit]);
    const gates = chooseGates(m, rng, 6, [start, exit, ...seals]);
    for (const gate of gates) {
      if (gateSealIsSafe(m, gate, start, [start, exit, ...seals])) {
        gate.closed = true;
        const { dist } = bfs(m, start.x, start.y, new Set(gates.filter(g => g.closed).map(g =>
          `${Math.min(g.x, g.nx)},${Math.min(g.y, g.ny)},${g.horizontal ? 'h' : 'v'}`)));
        assert.ok(dist[exit.y * m.cols + exit.x] >= 0, `seed ${seed}: exit still reachable`);
        for (const s of seals) assert.ok(dist[s.y * m.cols + s.x] >= 0, `seed ${seed}: seal reachable`);
      }
    }
  }
});

test('seals spread far apart', () => {
  const rng = makeRng(7);
  const m = generateMaze(31, 19, rng, 26);
  const seals = spreadCells(m, rng, 3, { x: 0, y: 18 }, 17, [{ x: 0, y: 18 }]);
  assert.equal(seals.length, 3);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    assert.ok(Math.abs(seals[i].x - seals[j].x) + Math.abs(seals[i].y - seals[j].y) >= 8);
  }
});

test('grading: fast clean run is S, slow caught run is C', () => {
  const chart = CHARTS[2];
  assert.equal(gradeFor(chart.parTime * 0.7, chart.parSteps * 0.7, chart, 100, 0).grade, 'S');
  assert.equal(gradeFor(chart.parTime * 2.2, chart.parSteps * 2.2, chart, 60, 2).grade, 'C');
  assert.ok(gradeFor(60, 150, chart, 100, 0).score > gradeFor(200, 400, chart, 60, 2).score);
});

test('deterministic seeds reproduce the same maze', () => {
  const a = generateMaze(25, 17, makeRng(hashSeed('daily-2026-12-12')), 14);
  const b = generateMaze(25, 17, makeRng(hashSeed('daily-2026-12-12')), 14);
  assert.deepEqual([...a.walls], [...b.walls]);
});

import { makePowerups, emptySatchel, collectPowerup, needleRevealCells, bombTargets, nextStreak, liveScore, wardenKind, streakBonus } from '../game/src/sim/powerups.js';
test('powerups cycle kinds and bank into satchel', () => {
  const ps = makePowerups([{x:1,y:1},{x:2,y:2},{x:3,y:3},{x:4,y:4}]);
  assert.deepEqual(ps.map(p=>p.kind), ['needle','bomb','hourglass','needle']);
  const sat = emptySatchel();
  assert.equal(collectPowerup(ps[0], sat).kind, 'needle'); assert.equal(sat.needle, 1);
  assert.equal(collectPowerup(ps[0], sat), null);
  assert.equal(collectPowerup(ps[2], sat).seconds, -10);
});
test('needle reveal stays in bounds, bomb range, streak machine', () => {
  const cells = needleRevealCells(10, 10, {x:0,y:0});
  assert.ok(cells.every(c=>c.x>=0&&c.y>=0&&c.x<10&&c.y<10)); assert.ok(cells.length>5);
  const ws=[{x:1,y:0},{x:9,y:9}];
  assert.equal(bombTargets(ws,{x:0,y:0}).length,1);
  assert.equal(nextStreak(5,true),6); assert.equal(nextStreak(5,false),0);
  assert.ok(liveScore({mappedPct:80,sealsGot:2,streak:20,time:60,steps:150,caught:0})>0);
  assert.equal(streakBonus(100),300);
  assert.equal(wardenKind(0,5),'sentry'); assert.equal(wardenKind(0,1),'hunter');
});
import { ACHIEVEMENTS, achievementInk, nextAchievement, achievementProgress } from '../game/src/sim/achievements.js';
test('achievement catalog is consistent', () => {
  assert.equal(new Set(ACHIEVEMENTS.map(a=>a.id)).size, ACHIEVEMENTS.length);
  assert.ok(achievementInk(['First Seal','nope']) === 40);
  assert.equal(nextAchievement([]).id, 'first-seal');
  assert.equal(achievementProgress(['First Seal']).earned, 1);
});
