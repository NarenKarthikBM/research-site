import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseHTML } from 'linkedom';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = path.join(ROOT, 'dist');
export const SITE_URL = 'https://research.narenwebworks.in';

/** Absolute path of a file inside dist/. */
export function distFile(p) { return path.join(DIST, p); }

/** Parse a built HTML page from dist/ and return its Document. */
export function loadPage(p = 'index.html') {
  const f = distFile(p);
  if (!existsSync(f)) throw new Error(`missing ${f}; run npm run build`);
  return parseHTML(readFileSync(f, 'utf8')).document;
}

/** Raw HTML string of a built page. */
export function pageHtml(p = 'index.html') { return readFileSync(distFile(p), 'utf8'); }
