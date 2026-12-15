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

for (const width of [1440, 1920]) {
  test(`desktop ${width}px: text and figures share one column, 75% of the viewport`, async () => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(URL_, { waitUntil: 'load' });
    const w = await page.evaluate(() => {
      const r = (el) => el.getBoundingClientRect();
      const main = r(document.querySelector('main'));
      return {
        main: Math.round(main.width), left: Math.round(main.left), vw: document.documentElement.clientWidth,
        paras: [...document.querySelectorAll('.sec > p')].map((e) => Math.round(r(e).width)),
        figs: [...document.querySelectorAll('figure img')].map((e) => Math.round(r(e).width)),
        table: Math.round(r(document.querySelector('.sec > .scroll')).width),
        runheadLeft: Math.round(r(document.querySelector('.runhead .label')).left),
      };
    });
    await ctx.close();
    assert.ok(Math.abs(w.main - 0.75 * width) <= 2, `main ${w.main}px, want ${0.75 * width}`);
    assert.ok(Math.abs(w.left - (w.vw - w.main) / 2) <= 2, `main not centred (left ${w.left})`);
    assert.ok(w.paras.every((x) => x === w.main), `paragraphs ${[...new Set(w.paras)]}`);
    assert.ok(w.figs.length === 4 && w.figs.every((x) => x === w.main), `figures ${w.figs}`);
    assert.equal(w.table, w.main);
    assert.ok(Math.abs(w.runheadLeft - w.left) <= 2, `running head starts at ${w.runheadLeft}, column at ${w.left}`);
  });
}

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
