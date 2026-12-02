// 外部（CDN）スクリプトの改ざん検知（SRI）のテスト。
// 使い方: node tests/sri.test.cjs            … HTML の書き方だけを確かめる（ネットワーク不要）
//         node tests/sri.test.cjs --network  … 実際に CDN からファイルを取り、ハッシュが合うかも確かめる
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const root = path.join(__dirname, '..');
// 自分たちのサービス（feedback.habatakijuku.com）は中身が更新されるため SRI の対象外。
const FIRST_PARTY = /^https:\/\/([a-z0-9-]+\.)*habatakijuku\.com\//;

function externalScripts(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const out = [];
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const attrs = m[1];
    const src = (attrs.match(/\bsrc="([^"]+)"/) || [])[1];
    if (!src || !/^https?:\/\//.test(src) || FIRST_PARTY.test(src)) continue;
    out.push({
      file,
      src,
      integrity: (attrs.match(/\bintegrity="([^"]+)"/) || [])[1],
      crossorigin: (attrs.match(/\bcrossorigin="([^"]*)"/) || [])[1],
    });
  }
  return out;
}

const htmlFiles = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
const scripts = htmlFiles.flatMap(externalScripts);
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('ok   ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + '\n     ' + e.message); }
}

check('CDN のスクリプトが少なくとも1つ見つかる（検出の確認）', () => {
  assert.ok(scripts.length > 0, 'index.html の vexflow が見つからない');
});
for (const s of scripts) {
  check(`${s.file}: ${s.src} は版が固定されている`, () => {
    assert.match(s.src, /@\d+\.\d+\.\d+\//, 'URL に @x.y.z の版が無い');
  });
  check(`${s.file}: ${s.src} に integrity がある`, () => {
    assert.match(s.integrity || '', /^sha(384|512)-[A-Za-z0-9+/]+={0,2}$/);
  });
  check(`${s.file}: ${s.src} に crossorigin="anonymous" がある`, () => {
    assert.strictEqual(s.crossorigin, 'anonymous');
  });
}

check('_headers の CSP が CDN の読み込み先を許可している', () => {
  const h = fs.readFileSync(path.join(root, '_headers'), 'utf8');
  const csp = (h.match(/Content-Security-Policy:\s*(.+)/) || [])[1] || '';
  const scriptSrc = (csp.match(/script-src([^;]*)/) || [])[1] || '';
  for (const s of scripts) {
    const origin = new URL(s.src).origin;
    assert.ok(scriptSrc.includes(origin), `script-src に ${origin} が無い`);
  }
});

async function networkChecks() {
  for (const s of scripts) {
    const res = await fetch(s.src);
    const body = Buffer.from(await res.arrayBuffer());
    const [alg] = s.integrity.split('-');
    const actual = alg + '-' + crypto.createHash(alg).update(body).digest('base64');
    check(`${s.src} の実際のファイルのハッシュが integrity と一致する`, () => {
      assert.strictEqual(res.status, 200);
      assert.strictEqual(actual, s.integrity);
    });
    check(`${s.src} が CORS を許可している（crossorigin で読める）`, () => {
      assert.ok(['*', 'https://bass-trainer.habatakijuku.com'].includes(res.headers.get('access-control-allow-origin')));
    });
  }
}

(async () => {
  if (process.argv.includes('--network')) await networkChecks();
  console.log(failures ? `\n${failures} 件失敗` : '\nすべて合格');
  process.exitCode = failures ? 1 : 0; // process.exit() は Windows で fetch の後始末と衝突するため使わない
})();
