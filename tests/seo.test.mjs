import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadPage, pageHtml, distFile, SITE_URL } from './helpers.mjs';

const PHONE = /\+91|\d{5}\s?\d{5}/;
const GITHUB = 'https://github.com/NarenKarthikBM';
const LINKEDIN = 'https://www.linkedin.com/in/narenkarthikbm';

const doc = () => loadPage('index.html');
const meta = (d, attr, key) => d.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content');

test('title is 30-65 chars and contains the full name', () => {
  const t = doc().querySelector('title')?.textContent ?? '';
  assert.ok(t.length >= 30 && t.length <= 65, `title length ${t.length}: ${t}`);
  assert.ok(t.includes('Naren Karthik B M'), t);
});

test('meta description is 120-160 chars', () => {
  const d = meta(doc(), 'name', 'description') ?? '';
  assert.ok(d.length >= 120 && d.length <= 160, `description length ${d.length}: ${d}`);
});

test('canonical points at the site root', () => {
  assert.equal(doc().querySelector('link[rel="canonical"]')?.getAttribute('href'), `${SITE_URL}/`);
});

test('meta theme-color is present', () => {
  assert.ok(meta(doc(), 'name', 'theme-color'));
});

test('Open Graph tags', () => {
  const d = doc();
  assert.equal(meta(d, 'property', 'og:type'), 'profile');
  for (const k of ['og:title', 'og:description', 'og:url']) assert.ok(meta(d, 'property', k), k);
  assert.equal(meta(d, 'property', 'og:url'), `${SITE_URL}/`);
  assert.equal(meta(d, 'property', 'og:image'), `${SITE_URL}/og.png`);
});

test('og.png is a 1200x630 PNG in dist', () => {
  const f = distFile('og.png');
  assert.ok(existsSync(f), 'dist/og.png missing');
  const b = readFileSync(f);
  assert.deepEqual([...b.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'not a PNG');
  assert.equal(b.subarray(12, 16).toString('ascii'), 'IHDR');
  assert.equal(b.readUInt32BE(16), 1200, 'width');
  assert.equal(b.readUInt32BE(20), 630, 'height');
});

test('Twitter card', () => {
  assert.equal(meta(doc(), 'name', 'twitter:card'), 'summary_large_image');
});

test('exactly one JSON-LD block with a correct Person', () => {
  const scripts = doc().querySelectorAll('script[type="application/ld+json"]');
  assert.equal(scripts.length, 1);
  const raw = scripts[0].textContent;
  assert.doesNotMatch(raw, PHONE);
  const data = JSON.parse(raw);
  const graph = data['@graph'];
  assert.ok(Array.isArray(graph), '@graph missing');
  const person = graph.find((n) => n['@type'] === 'Person');
  assert.ok(person, 'no Person');
  assert.equal(person.name, 'Naren Karthik B M');
  assert.ok(person.url);
  assert.ok(person.sameAs.includes(GITHUB), 'sameAs GitHub');
  assert.ok(person.sameAs.includes(LINKEDIN), 'sameAs LinkedIn');
  assert.ok(person.sameAs.includes('https://orcid.org/0009-0009-0054-1441'), 'sameAs ORCID');
  assert.equal(person.identifier?.value, '0009-0009-0054-1441', 'ORCID identifier');
  assert.ok(Array.isArray(person.knowsAbout) && person.knowsAbout.length > 0, 'knowsAbout');
  assert.match(person.affiliation?.name ?? '', /Bhopal/);
  assert.ok(graph.some((n) => n['@type'] === 'WebSite'), 'WebSite');
  assert.ok(graph.some((n) => n['@type'] === 'ProfilePage'), 'ProfilePage');
});

test('sitemap lists the home page and not the 404', () => {
  assert.ok(existsSync(distFile('sitemap-index.xml')), 'sitemap-index.xml missing');
  const sm = readFileSync(distFile('sitemap-0.xml'), 'utf8');
  assert.ok(sm.includes(`${SITE_URL}/`), 'home URL not in sitemap');
  assert.ok(!sm.includes('404'), '404 in sitemap');
});

test('robots.txt points at the sitemap', () => {
  const r = readFileSync(distFile('robots.txt'), 'utf8');
  assert.ok(r.includes(`Sitemap: ${SITE_URL}/sitemap-index.xml`));
});

test('404 page exists and is noindex', () => {
  assert.ok(existsSync(distFile('404.html')));
  const robots = meta(loadPage('404.html'), 'name', 'robots') ?? '';
  assert.ok(robots.includes('noindex'), robots);
});

test('every icon link resolves to a file in dist', () => {
  for (const page of ['index.html', '404.html']) {
    const links = [...loadPage(page).querySelectorAll('link[rel]')].filter((l) =>
      /(^|\s)(icon|apple-touch-icon)(\s|$)/.test(l.getAttribute('rel')),
    );
    assert.ok(links.length >= 3, `${page}: expected svg, ico and apple-touch icons`);
    for (const l of links) {
      const href = l.getAttribute('href');
      assert.ok(href.startsWith('/'), href);
      assert.ok(existsSync(distFile(href.slice(1))), `${page}: ${href} missing from dist`);
    }
  }
});

test('no phone number anywhere in the page', () => {
  assert.doesNotMatch(pageHtml('index.html'), PHONE);
});
