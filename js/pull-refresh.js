/* کشیدن صفحه به پایین برای به‌روزرسانی داشبورد (فقط لمسی) */
(function () {
  const main = document.querySelector('main');
  if (!main) return;
  const SLOP = 10;       // جابه‌جایی لازم برای تشخیص جهت حرکت (px)
  const DISTANCE = 110;  // مقدار کشیدن لازم برای به‌روزرسانی (px)

  const box = document.createElement('div');
  box.className = 'ptr';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = UI.icon('arrowDown', 18) + '<span></span>';
  document.body.appendChild(box);
  const label = box.querySelector('span');

  let g = null; // ژست فعال

  // کلاس ptr-on فقط وقتی داشبورد نمایش داده می‌شود تازه‌سازی پیش‌فرض مرورگر را می‌بندد
  const view = document.getElementById('view');
  const mark = () => document.documentElement.classList.toggle('ptr-on', !!view.querySelector('.dash-welcome'));
  new MutationObserver(mark).observe(view, { childList: true });
  mark();

  const ready = () => page === 'dashboard' && window.scrollY <= 2 &&
    !!document.querySelector('#view .dash-welcome') &&
    !document.body.dataset.scrollLock &&
    !document.querySelector('.ov, .lock-screen, #side.open');

  // لمس داخل فیلد ورودی یا ناحیه‌ای که خودش اسکرول خورده، ژست به‌روزرسانی نیست
  const blocked = el => {
    if (el.closest('input, textarea, select')) return true;
    for (; el && el !== main; el = el.parentElement) if (el.scrollTop > 2) return true;
    return false;
  };

  const show = dy => {
    const step = Math.max(0, Math.min(10, Math.floor(dy / DISTANCE * 10)));
    box.dataset.step = step;
    box.classList.toggle('armed', step === 10);
    label.textContent = step === 10 ? 'رها کنید تا به‌روزرسانی شود' : 'برای به‌روزرسانی پایین بکشید';
  };

  const reset = () => {
    if (g) {
      g.target.removeEventListener('touchend', end);
      g.target.removeEventListener('touchcancel', reset);
      g = null;
    }
    box.classList.remove('armed');
    delete box.dataset.step;
  };

  function end() {
    const go = g && g.pulling && g.dy >= DISTANCE && ready();
    reset();
    if (go) { render(); toast('داشبورد به‌روزرسانی شد'); }
  }

  main.addEventListener('touchstart', e => {
    reset();
    if (e.touches.length !== 1 || !ready() || blocked(e.target)) return;
    const t = e.touches[0];
    g = { x: t.clientX, y: t.clientY, dy: 0, pulling: false, target: e.target };
    // روی خود هدف ثبت می‌شود تا حتی اگر صفحه وسط ژست دوباره رندر شد، پایان لمس گم نشود
    g.target.addEventListener('touchend', end);
    g.target.addEventListener('touchcancel', reset);
  }, { passive: true });

  main.addEventListener('touchmove', e => {
    if (!g) return;
    if (e.touches.length !== 1 || !e.cancelable) return reset();
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.pulling) {
      // حرکت رو به بالا یا افقی: اسکرول عادی
      if (dy < -SLOP || (Math.abs(dx) > SLOP && Math.abs(dx) >= dy)) return reset();
      if (dy <= SLOP) return;
      g.pulling = true;
    }
    e.preventDefault();
    g.dy = dy;
    show(dy);
  }, { passive: false });
})();
