// INKBOUND ATLAS hand-in program.
//
// What ships is a static browser game: plain ES modules drawing on one
// canvas, no build step, no network calls, every asset a file in game/.
// This Node 22 program is only the courier. It stages game/ and the four
// staged screenshots into the output directory the grader provides
// (MAKEFUN_OUTPUT_DIR when running locally), then asks the vendored
// make.fun library to fold that staging area into dossier.json under
// the competition caps: dossier text, screenshot count and bytes, and
// the game tree's file and byte ceilings.
//
// Failure handling is deliberate: a dossier the library refuses is a
// loud exit-1 with the library's own reason, never a silent empty file,
// because a refused dossier discovered at grading time costs the entry.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageTree(name: string): void {
  const from = join(rootDir, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
stageTree('game');
stageTree('screenshots');

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(outputDir, caps));
  console.log(`INKBOUND ATLAS: dossier staged at ${dossierPath}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`INKBOUND ATLAS: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
