/* The additional questions live on their own page (#/extra), so they never mix with the main lectures on the home page.
   On the home page they are blurred behind a card, and a window asks every time whether the subject is studied.
   Works on the drawn page: home always draws every section, and here one of the two is shown. */
(function (g) {
  const QDU = g.QDU, SECTION = 'الأسئلة الإضافية', PAGE = '#/extra', $ = (s) => document.querySelector(s);
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LOCK = I('<rect x="5" y="10.500" width="14" height="10" rx="3"/><path class="gate-shackle" d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/><path d="M12 14.500v2.500"/>');
  const BOOK = I('<path d="M12 6.500C10 5 7 4.500 3.500 4.500V18c3.500 0 6.500.500 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20"/>');
  const BACK = I('<path d="M5 12h14M13 6l6 6-6 6"/>');
  const App = () => QDU.App;
  let opened = false, from = null; // from: the additional lecture whose quiz was on screen last
  const key = () => 'qdu-gate::' + App().store.key;
  const isOpen = () => { if (opened) return true; try { return localStorage.getItem(key()) === '1'; } catch (e) { return false; } };
  const isExtra = (id) => { const l = App().content.lectureById.get(id); return !!l && l.section === SECTION; };
  const swap = (hash) => { history.replaceState(null, '', hash); App().render(); };

  function draw() {
    const r = App().route; if (!r || !App().content) return;
    if (r.name === 'quiz') { const s = QDU.Quiz.active(); from = s && isExtra(s.lectureId) ? s.lectureId : null; return; }
    if (r.name === 'results') { // its home button returns to where the quiz was started
      from = null; const a = App().state.attempts.find((x) => x.id === r.id);
      if (a && isExtra(a.lectureId) && isOpen()) document.querySelectorAll('#view a[href="#/"]').forEach((x) => x.setAttribute('href', PAGE));
      return;
    }
    if (r.name !== 'home') { from = null; return; }
    if ($('.gate, .extra-bar')) return;
    const h = [...document.querySelectorAll('.section-head')].find((x) => x.textContent.includes(SECTION)), grid = h && h.nextElementSibling; if (!grid) return;
    const extra = location.hash === PAGE, back = from; from = null;
    if (extra && !isOpen()) return swap('#/');
    if (!extra && back && isOpen()) return swap(PAGE);
    if (extra) {
      [...$('#view').children].forEach((x) => { if (x !== grid) x.classList.add('gate-off'); });
      grid.classList.add('gate-in');
      grid.insertAdjacentHTML('beforebegin', `<div class="extra-bar"><span class="gate-ico">${BOOK}</span><div><h2>الأسئلة الإضافية</h2><p>هنا الأسئلة الإضافية بس، والمرشحات بصفحتها.</p></div><a class="gate-btn" href="#/">${BACK}<span>ارجع للمرشحات</span></a></div>`);
      return;
    }
    const box = document.createElement('div'); box.className = 'gate';
    grid.before(box); box.append(grid); grid.setAttribute('inert', ''); grid.setAttribute('aria-hidden', 'true');
    box.insertAdjacentHTML('beforeend', `<div class="gate-card"><span class="gate-ico">${LOCK}</span><h3>هذا القسم للي دارس المادة</h3>
      <p>الأسئلة الإضافية تثبّت معلوماتك إذا كنت دارس. أما إذا بعدك ما دارس، فممكن تدوّخك، والأحسن تبدأ بالمرشحات.</p>
      <button class="gate-btn" type="button">أريد أدخل</button></div>`);
    box.querySelector('.gate-btn').addEventListener('click', () => ask(box));
  }
  async function ask(box) {
    if (box.classList.contains('opening')) return;
    const r = await App().dialog({ icon: 'book', title: 'دارس المادة؟', text: 'هاي الأسئلة للي مكمّل دراسة المادة. إذا إي، تنفتحلك صفحة الأسئلة الإضافية، وترجع للمرشحات بأي وقت.',
      buttons: [{ id: 'yes', label: 'نعم، دارسها', cls: 'primary' }, { id: 'no', label: 'لا، أبدأ بالمرشحات', cls: 'soft' }] });
    const calm = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (r === 'no') { const f = $('.section-head'); if (f) f.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }
    if (r !== 'yes') return;
    opened = true; try { localStorage.setItem(key(), '1'); } catch (e) {} // lets the page itself reopen after a refresh
    box.classList.add('opening'); setTimeout(() => { if (box.isConnected) App().go(PAGE); }, calm ? 0 : 420);
  }
  new MutationObserver(draw).observe($('#view'), { childList: true });
})(window);
