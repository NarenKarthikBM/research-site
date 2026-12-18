import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { DIST, ROOT, distFile, loadPage } from './helpers.mjs';

// Documents the CV links to. The CV uses these exact paths.
const DOCS = [
  'docs/thesis/synopsis.pdf',
  'docs/cliwo-presentation.pdf',
  'docs/cliwo-design-report.pdf',
  'docs/indigis-report.pdf',
  'docs/reservoir-report.pdf',
  'docs/reservoir-slides.pdf',
  'docs/reservoir-qgis-model.model3',
  'docs/cfd-aerosol-term-paper.pdf',
  'docs/cfd-aerosol-slides.pdf',
  'docs/evaporation-report.pdf',
  'docs/lca-pv-cells-report.pdf',
  'docs/certificates/statuscode2-certificate.jpg',
  'docs/certificates/tropmet-2026-certificate.jpg',
  'docs/certificates/iitk-ml-course-certificate.pdf',
];

// Linked from the site's project and conference entries.
const LINKED = [
  '/docs/cliwo-presentation.pdf',
  '/docs/cliwo-design-report.pdf',
  '/docs/indigis-report.pdf',
  '/docs/reservoir-report.pdf',
  '/docs/reservoir-slides.pdf',
  '/docs/reservoir-qgis-model.model3',
  '/docs/cfd-aerosol-term-paper.pdf',
  '/docs/cfd-aerosol-slides.pdf',
  '/docs/evaporation-report.pdf',
  '/docs/certificates/statuscode2-certificate.jpg',
  '/docs/certificates/tropmet-2026-certificate.jpg',
];

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? htmlFiles(p) : f.endsWith('.html') ? [p] : [];
  });
}

test('the mid-term report is not published (supervisor has not agreed)', () => {
  assert.ok(!existsSync(distFile('docs/thesis/midterm-report.pdf')));
  assert.ok(!existsSync(path.join(ROOT, 'public/docs/thesis/midterm-report.pdf')));
});

test('every CV document is in the build and not empty', () => {
  for (const d of DOCS) {
    const f = distFile(d);
    assert.ok(existsSync(f), `missing ${d}`);
    assert.ok(statSync(f).size > 1000, `${d} looks empty`);
  }
});

test('project and conference entries link the hosted copies', () => {
  const hrefs = [...loadPage().querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
  for (const l of LINKED) assert.ok(hrefs.includes(l), `no link to ${l}`);
  const model = loadPage().querySelector('a[href="/docs/reservoir-qgis-model.model3"]');
  assert.ok(model.hasAttribute('download'), 'QGIS model link should download');
  assert.ok(!hrefs.some((h) => h.includes('drive.google.com')), 'a Google Drive link is left');
});

test('thesis documents and the LCA report are not linked from any page', () => {
  for (const f of htmlFiles(DIST)) {
    const html = readFileSync(f, 'utf8');
    assert.ok(!html.includes('/docs/thesis/'), `${path.relative(DIST, f)} links a thesis document`);
    assert.ok(!html.includes('lca-pv-cells-report'), `${path.relative(DIST, f)} links the LCA report`);
  }
});

test('thesis documents stay crawlable but out of the sitemap', () => {
  const robots = readFileSync(distFile('robots.txt'), 'utf8');
  assert.ok(!/Disallow:\s*\/docs/i.test(robots), 'robots.txt must not block /docs (noindex would go unseen)');
  for (const f of readdirSync(DIST).filter((f) => f.startsWith('sitemap'))) {
    assert.ok(!readFileSync(distFile(f), 'utf8').includes('/docs/'), `${f} lists a document`);
  }
});

test('deploy config sends noindex for thesis documents and download for the QGIS model', () => {
  const yml = readFileSync(path.join(ROOT, 'deploy/customHttp.yml'), 'utf8');
  assert.match(yml, /pattern: 'docs\/thesis\/\*\*\/\*'\s+headers:\s+- key: X-Robots-Tag\s+value: noindex, nofollow/);
  assert.match(yml, /pattern: 'docs\/\*\*\/\*\.model3'\s+headers:\s+- key: Content-Disposition\s+value: attachment/);
});
