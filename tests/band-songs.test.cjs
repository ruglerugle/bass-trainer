// 曲の道のデータ（band-songs.js）のテスト。使い方: node --test tests/band-songs.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const ctx = {};
vm.runInNewContext(`${fs.readFileSync(path.join(root, 'band-songs.js'), 'utf8')}\nthis.BAND_SONGS = BAND_SONGS;`, ctx);
const BEATS = { w: 4, h: 2, q: 1, 8: 0.5, 16: 0.25 };
const OPEN = { 1: 43, 2: 38, 3: 33, 4: 28 };
// index.html の parseSongToken と同じ読み方
const tokenOf = (tok) => {
  const m = /^(.+)\/(w|h|q|8|16)(\.?)(~?)$/.exec(tok);
  assert.ok(m, `長さが読めない「${tok}」`);
  return { body: m[1], beats: BEATS[m[2]] * (m[3] ? 1.5 : 1), tie: !!m[4] };
};

test('どの小節も拍子どおりの長さで、弦とフレットが読める', () => {
  for (const song of ctx.BAND_SONGS) {
    const [n, d] = song.time.split('/').map(Number);
    song.sections.forEach((sec) => sec.bars.forEach((bar, i) => {
      const toks = bar.trim().match(/\([^)]*\)\/\S+|\S+/g).map(tokenOf);
      assert.equal(toks.reduce((a, t) => a + t.beats, 0), (n * 4) / d, `${song.id} ${sec.name} ${i + 1}小節目: ${bar}`);
      toks.filter((t) => t.body !== 'r' && t.body !== 'x').forEach((t) => {
        const m = /^([1-4]):(\d{1,2})$/.exec(t.body);
        assert.ok(m, `${song.id} ${sec.name}: TAB「${t.body}」`);
      });
    }));
  }
});

test('タイは同じ弦・同じフレットの次の音につながり、セクションの外へ出ない', () => {
  for (const song of ctx.BAND_SONGS) {
    for (const sec of song.sections) {
      const toks = sec.bars.flatMap((bar) => bar.trim().match(/\([^)]*\)\/\S+|\S+/g).map(tokenOf));
      toks.forEach((t, i) => {
        if (!t.tie) return;
        const next = toks[i + 1];
        assert.ok(next, `${song.id} ${sec.name}: セクションの最後の音にタイ`);
        assert.equal(next.body, t.body, `${song.id} ${sec.name}: タイの先が違う音（${t.body} → ${next.body}）`);
      });
    }
  }
});

test('終電のあとで：ベースは原曲から耳コピした音（194音・タイ5か所以上・4弦ベースの音域）', () => {
  const song = ctx.BAND_SONGS.find((s) => s.id === 'cp-shuden-no-atode');
  const toks = song.sections.flatMap((s) => s.bars.flatMap((bar) => bar.trim().split(/\s+/).map(tokenOf)));
  let notes = 0;
  let tied = false;
  toks.forEach((t) => {
    if (t.body === 'r') { tied = false; return; }
    if (!tied) notes++;
    tied = t.tie;
    const [s, f] = t.body.split(':').map(Number);
    assert.ok(OPEN[s] + f >= 28 && OPEN[s] + f <= 50, t.body);
  });
  assert.equal(notes, 194);
  assert.ok(toks.filter((t) => t.tie).length >= 5);
  assert.equal(song.stems.ver, '20261211a');
});
