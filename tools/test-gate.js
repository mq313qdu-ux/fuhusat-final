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

(async () => {
  await t('the additional section is closed, the main one is open', async () => {
    const p = await open('', null, null, 'production'); assert.ok(p.$('.gate .gate-card')); const g = p.$('.gate .lecture-grid');
    assert.ok(g.hasAttribute('inert')); assert.strictEqual(g.querySelectorAll('.lecture-card').length, 7); assert.ok(!p.$('.lecture-grid').hasAttribute('inert')); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('no and close keep it closed; yes opens it and is remembered', async () => {
    const p = await open('', null, null, 'production');
    for (const s of ['[data-id="no"]', '[data-x]']) { p.click(p.$('.gate-btn')); p.click(p.$('.dlg ' + s)); await sleep(10); assert.ok(p.$('.gate') && !p.$('.dlg')); }
    p.click(p.$('.gate-btn')); p.click(p.$('.dlg [data-id="yes"]')); await sleep(500); assert.ok(!p.$('.gate')); assert.ok(!p.$('[inert]'));
    p.click(p.$$('.lecture-card')[1]); await sleep(20); assert.ok(p.$('.quiz-container')); p.act('qExit'); await sleep(20); assert.ok(p.$('.lecture-card') && !p.$('.gate'));
    const q = await open('', p.storeDump(), null, 'production'); assert.ok(!q.$('.gate')); assert.deepStrictEqual(p.w.__errors, []);
  });
  await t('the gate returns after visiting another page while closed', async () => {
    const p = await open('', null, null, 'production'); p.w.location.hash = '#/history'; await sleep(30); assert.ok(!p.$('.gate')); p.w.location.hash = '#/'; await sleep(30); assert.strictEqual(p.$$('.gate').length, 1);
  });
  console.log(pass + ' passed');
})();
