import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage } from './helpers.mjs';

const doc = loadPage();
const norm = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const text = norm(doc.body.textContent);
const links = [...doc.querySelectorAll('a[href]')];

test('exactly one H1, and it is the full name', () => {
  const h1s = doc.querySelectorAll('h1');
  assert.equal(h1s.length, 1);
  assert.equal(norm(h1s[0].textContent), 'Naren Karthik B M');
});

test('section headings appear in order', () => {
  const h2 = [...doc.querySelectorAll('h2')].map((h) => norm(h.textContent));
  const expected = [
    'Abstract',
    'Thesis: future land use for Indian cities',
    'Other projects',
    'Software',
    'Education and skills',
    'Conferences, training, hackathons and service',
    'Beyond research',
    'Code and data availability',
  ];
  let i = 0;
  for (const want of expected) {
    while (i < h2.length && !h2[i].includes(want)) i++;
    assert.ok(i < h2.length, `heading "${want}" missing or out of order in ${JSON.stringify(h2)}`);
    i++;
  }
});

test('sections are labelled by their headings', () => {
  for (const s of doc.querySelectorAll('main section')) {
    const id = s.getAttribute('aria-labelledby');
    assert.ok(id, `section #${s.id} lacks aria-labelledby`);
    assert.ok(doc.getElementById(id), `aria-labelledby="${id}" does not resolve`);
  }
});

test('every <img> has a non-empty alt', () => {
  const imgs = [...doc.querySelectorAll('img')];
  assert.ok(imgs.length >= 3);
  for (const img of imgs) assert.ok(norm(img.getAttribute('alt')).length > 10, img.outerHTML);
});

test('no phone number anywhere in the page text', () => {
  assert.doesNotMatch(text, /\+91|\d{5}\s?\d{5}/);
});

test('no link to the thesis synopsis or mid-term report', () => {
  for (const a of links) {
    const h = a.getAttribute('href');
    assert.ok(!h.includes('synopsis') && !h.includes('midterm'), h);
  }
});

test('key facts are present', () => {
  for (const s of ['122 Indian cities', '114 Tier 2', '2090', 'SSP5-8.5', 'TROPMET 2026']) {
    assert.ok(text.includes(s), `missing "${s}"`);
  }
});

test('no overclaims', () => {
  for (const s of ['PyTorch', 'TensorFlow', 'HPC', 'Downloads', 'pypistats', '9.29', '0.064', '0.124', 'seven of eight', '2085', '124 Indian', '116 Tier', '80 × 80', '800 × 800', '93 configurations', '0.094', '0.076', '77 of 114', '1.6 to 2.2', 'night lights', '0.18 to 0.25', '+52%']) assert.ok(!text.includes(s), `found "${s}"`);
});

test('in-page links resolve and CV links use the shipped PDF', () => {
  for (const a of links) {
    const h = a.getAttribute('href');
    if (h.startsWith('#')) {
      assert.notEqual(h, '#');
      assert.ok(doc.getElementById(h.slice(1)), `dangling ${h}`);
    }
    if (/\bCV\b/.test(a.textContent)) assert.equal(h, '/Naren_Karthik_BM_CV.pdf');
  }
});

test('external links use https', () => {
  for (const a of links) {
    const h = a.getAttribute('href');
    if (/^[a-z]+:/i.test(h) && !h.startsWith('mailto:')) assert.ok(h.startsWith('https://'), h);
  }
});

test('scroll boxes are keyboard reachable and named', () => {
  const boxes = [...doc.querySelectorAll('[data-scroll]')];
  assert.ok(boxes.length >= 2);
  for (const b of boxes) {
    assert.equal(b.getAttribute('tabindex'), '0');
    assert.equal(b.getAttribute('role'), 'region');
    assert.ok(b.getAttribute('aria-labelledby') || b.getAttribute('aria-label'));
  }
});

test('skip link targets main', () => {
  const skip = doc.querySelector('a[href="#main"]');
  assert.ok(skip);
  assert.equal(doc.querySelector('main')?.id, 'main');
});

test('masthead links the ORCID record', () => {
  const a = doc.querySelector('.contact a[href="https://orcid.org/0009-0009-0054-1441"]');
  assert.ok(a, 'no ORCID link in the contact line');
  assert.equal(norm(a.textContent), 'ORCID');
});
