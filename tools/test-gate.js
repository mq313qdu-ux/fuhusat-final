// The gate of the additional questions.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { JSDOM } = require('jsdom');
const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"?]+)[^"]*"/g)].map((m) => m[1]);
const stripped = html.replace(/<script[^>]*src[^>]*><\/script>/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
const openWindows = new Set();
const t = async (n, f) => {
  try { await f(); pass++; console.log('  ✓', n); }
  catch (e) { console.error('  ✗', n, '\n   ', e.stack.split('\n').slice(0, 3).join('\n    ')); process.exitCode = 1; }
  finally { for (const w of openWindows) w.close(); openWindows.clear(); }
};

async function open(query, store, voices, contentMode = 'fixture') {
  const dom = new JSDOM(stripped, { url: 'http://localhost/repoX/' + (query || ''), runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window; w.__errors = [];
  openWindows.add(w);
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.addEventListener('error', (e) => w.__errors.push(e.message));
  if (store) for (const [k, v] of Object.entries(store)) w.localStorage.setItem(k, v);
  w.fetch = async (u) => {
    let file = u.split('?')[0];
    if (file.startsWith('data/')) {
      if (contentMode === 'empty') return { status: 404, ok: false };
      if (contentMode === 'fixture') file = 'tools/fixtures/quiz/' + file.slice(5);
    }
    const p = path.join(ROOT, file);
    return fs.existsSync(p) ? { status: 200, ok: true, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) } : { status: 404, ok: false };
  };
  const st = w.document.createElement('style'); st.textContent = fs.readFileSync(path.join(ROOT, 'css/theme.css'), 'utf8') + fs.readFileSync(path.join(ROOT, 'css/app.css'), 'utf8'); w.document.head.appendChild(st);
  w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
  w.__spoken = [];
  if (voices !== null) {
    class U { constructor(t) { this.text = t; } }
    w.SpeechSynthesisUtterance = U;
    w.speechSynthesis = { getVoices: () => voices || [{ name: 'Male Guy', lang: 'en-GB', voiceURI: 'guy' }, { name: 'Microsoft Zira', lang: 'en-US', voiceURI: 'zira' }, { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'Google UK English Female' }], speak: (u) => { w.__spoken.push(u); setTimeout(() => u.onend && u.onend(), 5); }, cancel() {}, addEventListener() {} };
  }
  await new Promise((r) => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r)));
  for (const s of scripts) { try { w.eval(fs.readFileSync(path.join(ROOT, s), 'utf8')); } catch (e) { throw new Error(s + ': ' + e.message); } }
  await w.QDU.boot(); if (!w.__retry) w.QDU.App.site.retryWrong = false; await sleep(20);
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const key = (k, o) => { const e = new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o)); w.document.dispatchEvent(e); return e; };
  const keyup = (k) => w.document.dispatchEvent(new w.KeyboardEvent('keyup', { key: k, bubbles: true }));
  const click = (el) => { assert.ok(el, 'element to click not found'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
  const act = (name, sel) => click($(`[data-act="${name}"]${sel || ''}`));
  const counter = () => ($('.quiz-meta span') || {}).textContent;
  const storeDump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); if (k === 'qdu-insta' && !w.__keepInsta) continue; o[k] = w.localStorage.getItem(k); } return o; };
  const state = () => w.QDU.App.state;
  return { w, $, $$, key, keyup, click, act, counter, storeDump, state, sleep };
}

const vis = (p) => p.$$('.lecture-card').filter((x) => !x.closest('.gate-off,.gate')).map((x) => x.dataset.id.slice(0, 5));
const enter = async (p) => { p.click(p.$('.gate-btn')); p.click(p.$('.dlg [data-id="yes"]')); await sleep(500); };
const M = Array(7).fill('tst-m'), X = Array(7).fill('tst-x');
(async () => {
  await t('home shows the main lectures, the others blurred behind the card; no and close stay there', async () => {
    const p = await open('', null, null, 'production'); assert.deepStrictEqual(vis(p), M); assert.ok(p.$('.gate .lecture-grid').hasAttribute('inert')); assert.strictEqual(p.$$('.gate .lecture-card').length, 7);
    for (const s of ['[data-id="no"]', '[data-x]']) { p.click(p.$('.gate-btn')); p.click(p.$('.dlg ' + s)); await sleep(10); assert.ok(p.$('.gate') && !p.$('.dlg')); assert.deepStrictEqual(vis(p), M); }
    p.w.location.hash = '#/extra'; await sleep(40); assert.strictEqual(p.w.location.hash, '#/'); assert.deepStrictEqual(vis(p), M); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('yes opens the page of the additional questions only; back returns; the window asks every time', async () => {
    const p = await open('', null, null, 'production'); await enter(p); assert.strictEqual(p.w.location.hash, '#/extra'); assert.deepStrictEqual(vis(p), X); assert.ok(p.$('.stats-strip.gate-off'));
    p.w.location.hash = p.$('.extra-bar a').getAttribute('href'); await sleep(40); assert.deepStrictEqual(vis(p), M);
    await enter(p); assert.deepStrictEqual(vis(p), X);
    const q = await open('', p.storeDump(), null, 'production'); q.w.location.hash = '#/extra'; await sleep(40); assert.deepStrictEqual(vis(q), X); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('leaving a quiz returns to the page it belongs to', async () => {
    const p = await open('', null, null, 'production'); await enter(p); const start = async (id) => { p.click(p.$(`.lecture-card[data-id="${id}"]`)); await sleep(40); assert.strictEqual(p.w.QDU.Quiz.active().lectureId, id); };
    await start('tst-x-2'); assert.ok(p.w.QDU.Quiz.active().title.includes('إضافية')); p.act('qExit'); await sleep(40); assert.deepStrictEqual(vis(p), X); assert.strictEqual(p.w.location.hash, '#/extra');
    p.w.location.hash = '#/'; await sleep(40); assert.deepStrictEqual(vis(p), M); await start('tst-m-2'); p.act('qExit'); await sleep(40); assert.deepStrictEqual(vis(p), M);
  });
  await t('the home button of the results returns to the page of the quiz', async () => {
    for (const [id, to] of [['tst-x-1', '#/extra'], ['tst-m-1', '#/']]) {
      const p = await open('', null, null, 'production'); await enter(p); const { core, App } = p.w.QDU, ids = App.content.byLecture.get(id).map((q) => q.id), s = core.newSession(App.content, 'lecture', id, ids, Date.now(), 'x'); App.state.sessions[s.id] = s;
      for (const q of ids) core.recordAnswer(App.state, App.content, s, q, App.content.qById.get(q).correct, Date.now());
      const r = core.finalizeSession(App.state, App.content, s, Date.now()); p.w.location.hash = '#/results/' + r.attempt.id; await sleep(40);
      assert.ok(p.$('.rs')); assert.strictEqual(p.$$('#view a').filter((a) => a.getAttribute('href') === to).length, 1, id); assert.deepStrictEqual(p.w.__errors, []);
    }
  });
  console.log(pass + ' passed');
})();
