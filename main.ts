// Goldenroot Garden entry (Node 22, standard library only): the game is this directory's
// game/ folder, plain static files a desktop browser loads offline, and the program hands it
// in. It copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library.
//
// Before anything is copied, the entry checks itself: the game boot file, the vendor library
// and the repo documents must be there, and the screenshots must be present, or it stops
// with a message naming what is missing instead of handing in a broken entry.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in
// game/ or 48 MiB of game files in all, or a path under game/ over 1000 bytes). They are
// declared up here because the preflight below already checks screenshot sizes against them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// The files an entry is not an entry without: the game itself, the vendor library that
// builds the dossier, and the repo documents the hand-in requires.
const REQUIRED_FILES = ['game/index.html', 'game/src/main.js', 'vendor/makefun-game.ts', 'README.md', 'LICENSE'];
for (const rel of REQUIRED_FILES) {
  if (!existsSync(join(here, rel))) {
    console.error(`main.ts: refusing to build: ${rel} is missing from the entry`);
    process.exitCode = 1;
  }
}
const shotDir = join(here, 'screenshots');
if (!existsSync(shotDir) || readdirSync(shotDir).filter((f) => f.endsWith('.jpg')).length === 0) {
  console.error('main.ts: refusing to build: screenshots/ has no .jpg screenshot');
  process.exitCode = 1;
}
// A screenshot over the cap is refused later by buildDossier; name the file now instead.
if (existsSync(shotDir)) {
  for (const f of readdirSync(shotDir).filter((name) => name.endsWith('.jpg'))) {
    if (statSync(join(shotDir, f)).size > caps.screenshots.max_bytes) {
      console.error(`main.ts: refusing to build: screenshots/${f} is over 256 KiB`);
      process.exitCode = 1;
    }
  }
}
if (process.exitCode) process.exit(process.exitCode);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((f) => f.endsWith('.jpg'));
  const gameBytes = readdirSync(join(out, 'game'), { recursive: true })
    .filter((f) => statSync(join(out, 'game', String(f))).isFile())
    .reduce((sum, f) => sum + statSync(join(out, 'game', String(f))).size, 0);
  console.log(`main.ts: dossier.json written (${dossier.length} bytes): ${shots.length} screenshot(s), ${gameBytes} bytes of game files`);
} catch (err) {
  if (err instanceof DossierError) {
    // buildDossier stops at its first refusal; its message names the file and the cap.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
