// ChatGPT から来た人の件数（ai-visit.js）のテスト。使い方: node --test tests/ai-visit.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const { run, sourceOf } = require('../ai-visit.js');
const visit = (o = {}) => {
  const m = new Map();
  const sent = [];
  const env = { search: '', referrer: '', pathname: '/', hostname: 'guitar-trainer.habatakijuku.com', storage: { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) }, send: (u, b) => sent.push([u, JSON.parse(b)]), ...o };
  return { env, sent };
};

test('ChatGPT の utm_source か参照元だけを数える', () => {
  assert.equal(sourceOf('?utm_source=chatgpt.com', ''), 'chatgpt');
  assert.equal(sourceOf('', 'https://chatgpt.com/'), 'chatgpt');
  assert.equal(sourceOf('?utm_source=chatgpt-test', ''), 'chatgpt-test');
  for (const [s, r] of [['', ''], ['?utm_source=x', 'https://www.google.com/'], ['', 'https://chatgpt.com.example.org/'], ['', 'about']]) assert.equal(sourceOf(s, r), '');
});

test('1訪問に1回、決まった値だけを送る', () => {
  const { env, sent } = visit({ search: '?utm_source=chatgpt.com&id=123', pathname: '/guide/' });
  assert.equal(run(env), true);
  assert.equal(run(env), false);
  assert.deepEqual(sent, [['https://piano-trainer.habatakijuku.com/api/event', { event: 'ai_landing', source: 'chatgpt', page: 'guide' }]]);
});

test('保存が使えなくても止まらず、本番のサイト以外では送らない', () => {
  const a = visit({ search: '?utm_source=chatgpt.com', storage: null });
  assert.equal(run(a.env), true);
  assert.equal(a.sent[0][1].page, 'app');
  const b = visit({ search: '?utm_source=chatgpt.com', hostname: 'localhost' });
  assert.equal(run(b.env), false);
  assert.equal(b.sent.length, 0);
});

test('トップと練習ガイドの全ページで読み込み、CSP で送り先を許可している', () => {
  const guides = fs.readdirSync(path.join(root, 'guide'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `guide/${d.name}/index.html`);
  for (const p of ['index.html', 'guide/index.html', ...guides]) assert.ok(fs.readFileSync(path.join(root, p), 'utf8').includes('<script src="/ai-visit.js?v=1" defer></script>'), p);
  assert.match(fs.readFileSync(path.join(root, '_headers'), 'utf8'), /connect-src [^;]*https:\/\/(piano-trainer|\*)\.habatakijuku\.com/);
});
