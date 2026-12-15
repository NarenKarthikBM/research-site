import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { loadPage, distFile } from './helpers.mjs';

test('index.html is built with lang=en', () => {
  assert.ok(existsSync(distFile('index.html')));
  assert.equal(loadPage().documentElement.getAttribute('lang'), 'en');
});

test('CV PDF ships, thesis PDFs do not', () => {
  assert.ok(existsSync(distFile('Naren_Karthik_BM_CV.pdf')));
  assert.ok(!existsSync(distFile('Naren_Karthik_BM_thesis_synopsis.pdf')));
  assert.ok(!existsSync(distFile('Naren_Karthik_BM_thesis_midterm_report.pdf')));
});
