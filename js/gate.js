/* A gate in front of the additional questions on the home page: they are for students who already studied the subject.
   Asked once per device. Works on the drawn page, so app.js stays the same. */
(function (g) {
  const QDU = g.QDU, SECTION = 'الأسئلة الإضافية', $ = (s) => document.querySelector(s);
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LOCK = I('<rect x="5" y="10.500" width="14" height="10" rx="3"/><path class="gate-shackle" d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/><path d="M12 14.500v2.500"/>');
  let opened = false;
  const key = () => 'qdu-gate::' + QDU.App.store.key;
  const isOpen = () => { if (opened) return true; try { return localStorage.getItem(key()) === '1'; } catch (e) { return false; } };
  const calm = () => !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function draw() {
    if ($('.gate') || !QDU.App.route || QDU.App.route.name !== 'home' || isOpen()) return;
    const h = [...document.querySelectorAll('.section-head h2')].find((x) => x.textContent.includes(SECTION)); if (!h) return;
    const grid = h.closest('.section-head').nextElementSibling; if (!grid || !grid.classList.contains('lecture-grid')) return;
    const box = document.createElement('div'); box.className = 'gate';
    grid.before(box); box.append(grid); grid.setAttribute('inert', ''); grid.setAttribute('aria-hidden', 'true');
    box.insertAdjacentHTML('beforeend', `<div class="gate-card"><span class="gate-ico">${LOCK}</span><h3>هذا القسم للي دارس المادة</h3>
      <p>الأسئلة الإضافية تثبّت معلوماتك إذا كنت دارس. أما إذا بعدك ما دارس، فممكن تدوّخك، والأحسن تبدأ بالمرشحات.</p>
      <button class="gate-btn" type="button">أريد أدخل</button></div>`);
    box.querySelector('.gate-btn').addEventListener('click', () => ask(box, grid));
  }
  async function ask(box, grid) {
    const r = await QDU.App.dialog({ icon: 'book', title: 'دارس المادة؟', text: 'هاي الأسئلة للي مكمّل دراسة المادة. إذا إي، ينفتحلك القسم وما نسألك مرة ثانية.',
      buttons: [{ id: 'yes', label: 'نعم، دارسها', cls: 'primary' }, { id: 'no', label: 'لا، أبدأ بالمرشحات', cls: 'soft' }] });
    if (r === 'no') { const first = $('.section-head'); if (first) first.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); return; }
    if (r !== 'yes') return;
    opened = true; try { localStorage.setItem(key(), '1'); } catch (e) {}
    if (!box.isConnected) return;
    box.classList.add('opening');
    setTimeout(() => {
      grid.removeAttribute('inert'); grid.removeAttribute('aria-hidden'); box.replaceWith(grid); grid.classList.add('gate-in');
      const b = grid.querySelector('button'); if (b) b.focus({ preventScroll: true });
    }, calm() ? 0 : 420);
  }
  new MutationObserver(draw).observe($('#view'), { childList: true });
})(window);
