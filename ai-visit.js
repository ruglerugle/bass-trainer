'use strict';
// ChatGPT から来た人を、個人を特定しない件数で数える（5つのトレーナーで同じファイルを使う。直したら全部にコピー）
// 送るのは「ChatGPT から来た」「練習アプリか練習ガイドか」だけ。1訪問（同じタブ）に1回。cookie・IP・端末の ID・ページの中身は送らない
// 見分け方：ChatGPT がリンクに付ける utm_source=chatgpt.com か、参照元のサイト。?utm_source=chatgpt-test は動作の確認用（集計に入らない）
// 受け口：piano-billing の POST /api/event（ai_landing）
(function (root) {
  const HOSTS = ['chatgpt.com', 'www.chatgpt.com', 'chat.openai.com'];
  const KEY = 'ai_visit_sent';
  const sourceOf = (search, referrer) => {
    const utm = (new URLSearchParams(search || '').get('utm_source') || '').toLowerCase();
    if (utm === 'chatgpt-test') return 'chatgpt-test';
    if (HOSTS.includes(utm)) return 'chatgpt';
    try { return HOSTS.includes(new URL(referrer).hostname) ? 'chatgpt' : ''; } catch (e) { return ''; }
  };
  const run = ({ search, referrer, pathname, hostname, storage, send }) => {
    if (!/^(piano|guitar|bass|drum|vocal)-trainer\.habatakijuku\.com$/.test(hostname)) return false;
    const source = sourceOf(search, referrer);
    if (!source) return false;
    try {
      if (storage.getItem(KEY)) return false;
      storage.setItem(KEY, '1');
    } catch (e) { /* 保存できなくても数える */ }
    send('https://piano-trainer.habatakijuku.com/api/event', JSON.stringify({ event: 'ai_landing', source, page: pathname.startsWith('/guide/') ? 'guide' : 'app' }));
    return true;
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { run, sourceOf }; return; }
  let storage = null;
  try { storage = root.sessionStorage; } catch (e) { /* 使えない */ }
  const send = (url, body) => { fetch(url, { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, body }).catch(() => {}); };
  try {
    run({ search: location.search, referrer: document.referrer, pathname: location.pathname, hostname: location.hostname, storage, send });
  } catch (e) { /* 数えられなくても、ページはそのまま使える */ }
})(typeof window !== 'undefined' ? window : globalThis);
