// Automated playtest: title -> start -> move (keys + click) -> pause -> chart switch.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('/home/hatch/workspace/tools/game-engine/');
const { chromium } = require('playwright');
const GAME_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'game');
const server = createServer((req, res) => {
  const rel = req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0];
  try { const d = readFileSync(join(GAME_DIR, rel)); res.writeHead(200, {'Content-Type': extname(rel)==='.js'?'text/javascript':'text/html'}); res.end(d); }
  catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForTimeout(500);
const mode0 = await page.evaluate(() => window.__inkbound.mode);
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
for (const k of ['ArrowRight','ArrowUp','ArrowRight','ArrowUp','ArrowLeft','ArrowUp','ArrowRight','ArrowRight']) {
  await page.keyboard.press(k); await page.waitForTimeout(220);
}
await page.waitForTimeout(1500);
const s1 = await page.evaluate(() => ({ mode: window.__inkbound.mode, steps: window.__inkbound.steps, time: window.__inkbound.time, mapped: window.__inkbound.mappedPct, wardens: window.__inkbound.wardens.length, chart: window.__inkbound.chart.id }));
await page.keyboard.press('KeyP'); await page.waitForTimeout(200);
const modeP = await page.evaluate(() => window.__inkbound.mode);
await page.keyboard.press('KeyP');
await page.keyboard.press('Digit5'); await page.waitForTimeout(400);
const s2 = await page.evaluate(() => ({ chart: window.__inkbound.chart.id, wardens: window.__inkbound.wardens.length, mode: window.__inkbound.mode }));
console.log(JSON.stringify({ mode0, s1, modeP, s2, errors }));
await browser.close(); server.close();
if (mode0 !== 'title' || s1.mode !== 'play' || s1.steps < 1 || s1.time <= 0 || modeP !== 'pause' || s2.chart !== 5 || s2.wardens !== 4 || errors.length) process.exit(1);
console.log('PLAYTEST PASS');
