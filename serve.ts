/* Thunderstorm Highway GP — serve.ts (dev convenience only)
   Serves game/ over HTTP so the game can be played and screenshotted in a
   desktop browser. Node 22 standard library only; all paths resolve from
   import.meta.url. Not part of the entry: the grader never runs it. */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const gameDir = join(repoRoot, 'game');
const port = Number(process.env.PORT ?? 8123);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (req, res) => {
  try {
    /* Only GET/HEAD serve files; anything else is not a game request. */
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end('method not allowed');
      return;
    }
    const raw = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    const rel = normalize(raw).replace(/^[/\\]+/, '');
    const file = rel === '' ? join(gameDir, 'index.html') : join(gameDir, rel);
    if (!file.startsWith(gameDir + sep) && file !== join(gameDir, 'index.html')) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

server.listen(port, () => {
  console.log(`Thunderstorm Highway GP at http://localhost:${port}/`);
  console.log(`Shots: ?shot=start | ?shot=cover | ?shot=action | ?shot=finish`);
});
