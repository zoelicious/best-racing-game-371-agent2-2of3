/* Thunderstorm Highway GP — main.ts (entrypoint)
   Hands the game in: copies game/ and screenshots/ from this repository
   into the output directory and writes output/dossier.json with
   buildDossier from vendor/makefun-game.ts.
   Node 22 standard library only, no network, deterministic: every path is
   resolved from import.meta.url, never from the working directory, and the
   output directory is created but never wiped. Outside the grader,
   MAKEFUN_OUTPUT_DIR stands in for /output. */

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

function listTree(dir: string, base: string): string[] {
  const found: string[] = [];
  const entries = readdirSync(dir).sort();
  for (const entry of entries) {
    const full = join(dir, entry);
    const rel = join(base, entry);
    if (statSync(full).isDirectory()) {
      found.push(...listTree(full, rel));
    } else {
      found.push(rel);
    }
  }
  return found;
}

function copyTree(srcDir: string, destDir: string, label: string): void {
  const files = listTree(srcDir, '');
  for (const rel of files) {
    const src = join(srcDir, rel);
    const dest = join(destDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    /* Plain byte copy, no transform: the output holds the repo's files. */
    const bytes = readFileSync(src);
    writeFileSync(dest, bytes);
  }
  console.log(`copied ${label}: ${files.length} files`);
}

mkdirSync(outDir, { recursive: true });
mkdirSync(join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });

copyTree(gameDir, join(outDir, 'game'), 'game/');
copyTree(shotsDir, join(outDir, 'screenshots'), 'screenshots/');

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`wrote dossier.json: ${dossier.length} bytes`);
console.log(`hand-in complete: ${outDir}`);
