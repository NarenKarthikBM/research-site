import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from 'astro';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT } from './helpers.mjs';

import net from 'node:net';

/** Ask the OS for a free port so a stray server can never answer for this run. */
const PORT = await new Promise((res, rej) => {
  const srv = net.createServer().listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => res(port)); }).on('error', rej);
});
const URL_ = `http://localhost:${PORT}/`;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const AXE = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
const NAME = 'Naren Karthik B M';
const norm = (s) => s.replace(/\s+/g, ' ').trim();

let server;
let browser;

before(async () => {
  server = await preview({ root: ROOT, logLevel: 'error', server: { port: PORT, host: 'localhost' } });
  const until = Date.now() + 30_000;
  for (;;) {
    try { if ((await fetch(URL_)).ok) break; } catch {}
    if (Date.now() > until) throw new Error('astro preview did not start');
    await new Promise((r) => setTimeout(r, 300));
  }
  browser = await chromium.launch({ executablePath: CHROME, headless: true });
});

after(async () => {
  await browser?.close();
  await server?.stop();
});

for (const width of [320, 375, 768, 1280, 1920]) {
  test(`no horizontal page scroll at ${width}px`, async () => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(URL_, { waitUntil: 'load' });
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    await ctx.close();
    assert.ok(sw <= iw, `scrollWidth ${sw} > innerWidth ${iw}`);
  });
}

test('desktop: text keeps a 780px measure, figures and table go wide', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL_, { waitUntil: 'load' });
  const w = await page.evaluate(() => {
    const width = (el) => Math.round(el.getBoundingClientRect().width);
    return {
      paras: Math.max(...[...document.querySelectorAll('main p')].map(width)),
      wideFigs: [...document.querySelectorAll('.sec > figure:not(.narrow)')].map(width),
      narrowFigs: [...document.querySelectorAll('.sec > figure.narrow')].map(width),
      caps: Math.max(...[...document.querySelectorAll('figure .cap')].map(width)),
      table: width(document.querySelector('.sec > .scroll')),
    };
  });
  await ctx.close();
  assert.ok(w.paras <= 780, `paragraph ${w.paras}px wide`);
  assert.ok(w.caps <= 780, `caption ${w.caps}px wide`);
  assert.ok(w.wideFigs.length >= 3 && w.wideFigs.every((x) => x === 1160), `wide figures ${w.wideFigs}`);
  assert.ok(w.narrowFigs.length === 1 && w.narrowFigs[0] <= 780, `narrow figures ${w.narrowFigs}`);
  assert.equal(w.table, 1160);
});

test('reduced motion: full name visible right after load', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL_, { waitUntil: 'load' });
  const t = norm(await page.locator('h1').innerText());
  await ctx.close();
  assert.equal(t, NAME);
});

test('JS disabled: full name visible', async () => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(URL_, { waitUntil: 'load' });
  const t = norm(await page.locator('h1').innerText());
  await ctx.close();
  assert.equal(t, NAME);
});

test('typing runs once and ends on the full name', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL_, { waitUntil: 'load' });
  // The typed copy is an aria-hidden sibling; the h1's own text stays the full name throughout.
  assert.equal(await page.locator('.namewrap > [aria-hidden="true"]').count(), 1);
  assert.equal(norm(await page.locator('h1').evaluate((h) => h.textContent)), NAME);
  await page.waitForTimeout(NAME.length * 95 + 2600);
  const t = norm(await page.locator('h1').innerText());
  const caret = await page.locator('.namewrap .caret').count();
  await ctx.close();
  assert.equal(t, NAME);
  assert.equal(caret, 0);
});

for (const width of [1280, 375]) {
  test(`axe: no violations at ${width}px`, async () => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(URL_, { waitUntil: 'load' });
    await page.addScriptTag({ path: AXE });
    const res = await page.evaluate(async () => await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    }));
    await ctx.close();
    const v = res.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    assert.deepEqual(v, []);
  });
}
