import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pageHtml, ROOT } from './helpers.mjs';

const yml = readFileSync(path.join(ROOT, 'deploy/customHttp.yml'), 'utf8');

test('CSP in deploy/customHttp.yml allows every inline script on the built pages', () => {
  for (const page of ['index.html', '404.html']) {
    const scripts = [...pageHtml(page).matchAll(/<script(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => m[1]).filter((s) => s.trim());
    for (const body of scripts) {
      const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
      assert.ok(yml.includes(hash), `${page}: inline script hash ${hash} missing from CSP; update deploy/customHttp.yml`);
    }
  }
});

test('CSP does not allow arbitrary inline script', () => {
  const csp = yml.match(/script-src[^;"]*/)[0];
  assert.ok(!csp.includes("'unsafe-inline'"), csp);
});
