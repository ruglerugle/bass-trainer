// 練習ガイド（/guide/）のテスト。使い方: node --test tests/guide.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const T = read('index.html').match(/<link rel="canonical" href="(https:\/\/[^"]+)\/">/)[1];
const slugs = fs.readdirSync(path.join(root, 'guide'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const pages = ['/guide/', ...slugs.map((s) => `/guide/${s}/`)];
const ldOf = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);

test('全ページが sitemap にあり、canonical が自分の URL', () => {
  assert.equal(slugs.length, 4);
  const map = read('sitemap.xml');
  for (const u of pages) {
    assert.ok(map.includes(`<loc>${T}${u}</loc>`), u);
    assert.ok(read(`${u}index.html`).includes(`<link rel="canonical" href="${T}${u}">`), u);
  }
});

test('構造化データが読め、質問と答えが本文にも同じ文で出ている', () => {
  assert.equal(ldOf(read('index.html'))['@type'], 'WebApplication');
  for (const u of pages) {
    const html = read(`${u}index.html`);
    const faq = ldOf(html)['@graph'].find((x) => x['@type'] === 'FAQPage');
    for (const q of faq.mainEntity) assert.ok(html.includes(`<dt>${q.name}</dt><dd>${q.acceptedAnswer.text}</dd>`), q.name);
    assert.doesNotMatch(html, /undefined|NaN/);
  }
});

test('サイト内リンクの先がある', () => {
  assert.ok(read('index.html').includes('href="/guide/"'));
  for (const u of pages) {
    for (const m of read(`${u}index.html`).matchAll(/href="(\/[^"?#]*)/g)) {
      assert.ok(fs.existsSync(path.join(root, m[1], m[1].endsWith('/') ? 'index.html' : '')), `${u}: ${m[1]}`);
    }
  }
});
