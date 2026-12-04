// main.ts — the entrypoint that hands Kestrel Reach in to make.fun.
// One job: copy game/ and screenshots/ into the output directory and
// write /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22, standard library only. Deterministic: two runs write the same
// bytes, and it never deletes the output directory itself — it only
// clears what is inside it, because the grader mounts that directory.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The gate's caps, from the competition's RULES.txt: the dossier text is
// capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/ holds
// at most 993 entries and 48 MiB, and no game path tops 1,000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function clearInside(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/: no such directory');
  if (!existsSync(shotsDir)) throw new Error('screenshots/: no such directory');

  clearInside(OUT_DIR);
  cpSync(gameDir, join(OUT_DIR, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUT_DIR, 'screenshots'), { recursive: true });

  const dossier = buildDossier(OUT_DIR, CAPS);
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
}

main();
