'use strict';
// ==========================================================================
// 楽器トレーナー共通：鳴っている位置に楽譜を合わせて動かす（ギター・ベース・ドラム・ヴォーカルで同じファイル。直したら全部にコピー）
// 位置の計算は flow.js（読譜トレーナーと同じもの）。楽譜は横に長い1段で、枠の中を横スクロールで流す
// （止まっているときは、指や車輪でそのまま先を読める）
// ==========================================================================
const Follow = (() => {
  const s = document.createElement('style');
  s.textContent = `
.fl { display: flex; width: 100%; min-width: 0; }
.fl-fixed { flex: none; overflow: hidden; }
.fl-view { flex: 1; min-width: 0; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.fl-view::-webkit-scrollbar { display: none; }
.fl-track { position: relative; }
.fl-line { position: absolute; width: 3px; margin-left: -1.5px; border-radius: 2px; background: rgba(217, 72, 28, .75); box-shadow: 0 0 10px rgba(217, 72, 28, .55); pointer-events: none; }
.fl-line[hidden] { display: none; }
/* 曲を鳴らしているあいだは、下の再生ボタンまで画面を送っていても、楽譜を画面の上に留める */
body.following[data-mode="song"] .stage > .sheet, body.following[data-mode="song"] .stage > .score-wrap { position: sticky; top: 4px; z-index: 6; align-self: start; }`;
  document.head.appendChild(s);

  // host の中に、左に固定する枠・流す枠・今の位置の縦線を作る
  const mount = (host) => {
    host.innerHTML = '<div class="fl"><div class="fl-fixed"></div><div class="fl-view"><div class="fl-track"></div></div></div>';
    const q = (c) => host.querySelector(c);
    return { fixed: q('.fl-fixed'), view: q('.fl-view'), track: q('.fl-track') };
  };
  // x（流す絵の中の px）が、枠の左から3分の1に来るように流す。ease: 1 ならすぐ、小さいほどゆっくり近づく
  const scrollTo = (view, x, ease = 1) => {
    const max = Math.max(0, view.scrollWidth - view.clientWidth);
    const want = Math.min(max, Math.max(0, x - view.clientWidth * Flow.FOCUS));
    const d = want - view.scrollLeft;
    view.scrollTo({ left: Math.abs(d) < 2 ? want : view.scrollLeft + d * ease, behavior: 'instant' });
  };

  // at() が数を返すあいだ、毎フレーム draw(位置) を呼ぶ。null になったら end(最後の位置) を1回呼んで終わる。
  // 動かすのは1つだけ：次の start で前のものは（end を呼ばずに）やめる
  let token = null;
  const start = (at, draw, end) => {
    const me = {};
    token = me;
    document.body.classList.add('following');
    let last = null;
    const tick = () => {
      if (token !== me) return;
      const p = at();
      if (p === null) { token = null; document.body.classList.remove('following'); end?.(last); return; }
      last = p;
      draw(p);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  // お手本（demo.js）の秒を追う
  const demo = (h, draw, end) => start(() => (Demo.current === h ? h.position() : null), draw, end);
  return { mount, scrollTo, start, demo };
})();
