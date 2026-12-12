// Render the 4 staged screenshots: serve game/ locally, open ?shot=1..4
// in headless Chromium, capture the canvas at exactly 1024x640 JPEG,
// shrinking quality until each file is <= 262144 bytes.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/home/hatch/workspace/tools/game-engine/');
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = join(here, '..', 'game');
const OUT_DIR = join(here, '..', 'screenshots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const rel = req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0];
  try {
    const data = readFileSync(join(GAME_DIR, rel));
    res.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const SHOTS = [
  { n: 1, name: '1-seal-hunt.jpg' },
  { n: 2, name: '2-exit-open.jpg' },
  { n: 3, name: '3-last-chart.jpg' },
  { n: 4, name: '4-chart-complete.jpg' },
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
page.on('pageerror', e => console.error('PAGE ERROR', e.message));
for (const shot of SHOTS) {
  await page.goto(`http://127.0.0.1:${port}/?shot=${shot.n}`);
  await page.waitForTimeout(700);
  let quality = 88, buf;
  do {
    buf = await page.screenshot({ type: 'jpeg', quality });
    quality -= 8;
  } while (buf.length > 262144 && quality > 30);
  writeFileSync(join(OUT_DIR, shot.name), buf);
  console.log(shot.name, statSync(join(OUT_DIR, shot.name)).size, 'bytes');
}
await browser.close();
server.close();
