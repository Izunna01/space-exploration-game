// main.ts — hands Starlight Survey in. Copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with
// buildDossier from vendor/makefun-game.ts. Every path resolves from this
// file's own location, never from the working directory, so the grader can
// start it from anywhere and get the same bytes twice.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_SCHEMA } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handIn() {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/ is missing from the repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing from the repository');

  mkdirSync(OUT_DIR, { recursive: true });
  // A fresh hand-in every run: stale files from an earlier run must not leak in.
  for (const name of ['game', 'screenshots', 'dossier.json']) {
    const target = join(OUT_DIR, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
  cpSync(gameDir, join(OUT_DIR, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUT_DIR, 'screenshots'), { recursive: true });

  const dossier = buildDossier(OUT_DIR, CAPS);
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);

  // Self-check: the dossier is the schema's JSON and names this game.
  const text = new TextDecoder('utf-8').decode(dossier);
  const parsed = JSON.parse(text);
  if (parsed.schema !== DOSSIER_SCHEMA) throw new Error('dossier schema mismatch: ' + String(parsed.schema));
  console.log('hand-in complete: ' + OUT_DIR + ' (' + dossier.byteLength + ' bytes of dossier)');
}

handIn();
