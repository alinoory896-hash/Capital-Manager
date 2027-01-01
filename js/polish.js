/* چیدمان: فرم‌ها و بخش‌های ثانویه جمع‌شونده، حالت خالی */
const OPEN_BOXES = new Set();
function boxUp(nodes, key, title) {
  if (!nodes.length) return;
  const d = document.createElement('details'), s = document.createElement('summary');
  d.className = key === 'apply-report' ? 'box noprint' : 'box'; s.textContent = title; d.open = OPEN_BOXES.has(key);
  d.addEventListener('toggle', () => { d.open ? OPEN_BOXES.add(key) : OPEN_BOXES.delete(key); });
  nodes[0].before(d); d.append(s, ...nodes);
}
const BOX_TITLES = { 'add-acc': 'حساب جدید', 'add-contract': 'قرارداد اقساطی جدید', 'add-debt': 'طلب یا بدهی جدید', 'add-capital': 'حرکت سرمایه', 'add-asset': 'دارایی جدید', 'add-plan': 'برنامه مالی', 'apply-report': 'انتخاب گزارش و فیلترها' };
/* فرم قرارداد در سه مرحله */
function stepForm(form) {
  if (!form || form.dataset.stepped) return;
  form.dataset.stepped = '1';
  const steps = [];
  [...form.children].forEach(el => {
    if (el.classList.contains('section-title')) steps.push([]);
    if (steps.length && !el.matches('button[type="submit"]')) steps[steps.length - 1].push(el);
  });
  const submit = form.querySelector('button[type="submit"]'), nav = document.createElement('div');
  nav.className = 'modal-actions form-span-all';
  const back = document.createElement('button'), next = document.createElement('button');
  back.type = next.type = 'button'; back.textContent = 'مرحله قبل'; next.textContent = 'مرحله بعد'; next.className = 'p';
  nav.append(back, next); submit.before(nav);
  let at = 0;
  const show = n => {
    at = n;
    steps.forEach((g, i) => g.forEach(el => el.classList.toggle('step-off', i !== n)));
    back.hidden = n === 0; next.hidden = n === steps.length - 1; submit.classList.toggle('step-off', n !== steps.length - 1);
  };
  const valid = () => steps[at].every(el => [...el.querySelectorAll('input, select')].every(f => f.closest('[hidden]') || f.reportValidity()));
  back.addEventListener('click', () => show(at - 1));
  next.addEventListener('click', () => { if (valid()) show(at + 1); });
  /* Enter در مرحله‌های اول و دوم به مرحله بعد می‌رود */
  form.addEventListener('keydown', ev => { if (ev.key === 'Enter' && at < steps.length - 1 && ev.target.matches('input')) { ev.preventDefault(); next.click(); } });
  show(0);
}

/* ردیف‌های فشرده در موبایل: فقط ستون‌های اصلی؛ با لمس، جزئیات و دکمه‌ها باز می‌شوند */
const KEY_COLS = /^(نام|طرف حساب|عنوان|تاریخ|ماه|مانده|موجودی فعلی|فعلی|مبلغ)$/;
const OPEN_ROWS = new Set();
function moreMenus(view) {
    view.querySelectorAll('button[data-action^="del-"]:not([data-action="del-filter"])').forEach(b => {
      if (b.closest('.row-more-menu') || (b.closest('td') && window.matchMedia('(max-width: 800px)').matches)) return;
      const d = document.createElement('details'), s = document.createElement('summary');
      d.className = 'row-more-menu'; s.textContent = '⋯'; s.setAttribute('aria-label', 'گزینه‌های بیشتر');
      b.replaceWith(d); d.append(s, b);
    });
  }
  function foldRows(view) {
  view.querySelectorAll('table.rt').forEach(t => {
    [...t.tBodies].forEach(body => [...body.rows].forEach(r => {
      const cells = [...r.cells], debt = !!t.closest('.debt-tbl');
      const keys = cells.filter(c => c.tagName === 'TD' && (KEY_COLS.test(c.dataset.l) || (debt && /^(سررسید|وضعیت)$/.test(c.dataset.l))));
      if (keys.length < 2 || cells.length - keys.length < 2) return;
      keys.forEach(c => c.classList.add('k'));
      r.classList.add('fold');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'row-more'; b.textContent = 'جزئیات'; b.setAttribute('aria-expanded', 'false');
      keys[keys.length - 1].append(b);
      const pay = debt && !/وصول شده|پرداخت شده/.test(r.textContent) && r.querySelector('[data-action="pay-debt"]');
      if (pay) { const c = pay.cloneNode(true); c.className = 'p debt-quick'; keys[keys.length - 1].append(c); }
      // ردیف باز پس از رندر دوباره (ویرایش، ثبت و …) باز می‌ماند
      const id = r.querySelector('[data-id]');
      r.dataset.key = page + '|' + (id ? id.dataset.id : cells.map(c => c.textContent).join('|'));
      if (OPEN_ROWS.has(r.dataset.key)) { r.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
    }));
  });
}
document.addEventListener('click', e => {
  const r = e.target.closest && e.target.closest('tr.fold');
  if (!r || (e.target.closest('button, a, input, select, label') && !e.target.closest('.row-more'))) return;
  const open = r.classList.toggle('open');
  r.querySelector('.row-more').setAttribute('aria-expanded', String(open));
  if (open) OPEN_ROWS.add(r.dataset.key); else OPEN_ROWS.delete(r.dataset.key);
});

/* کشیدن افقی روی تقویم: به راست ماه بعد، به چپ ماه قبل */
let swipe = null;
document.addEventListener('touchstart', e => {
  swipe = page === 'calendar' && e.touches.length === 1 && e.target.closest('.cal-card') ? e.touches[0] : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!swipe) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.clientX, dy = t.clientY - swipe.clientY;
  swipe = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) ACTIONS['cal-go']({ dataset: { delta: dx > 0 ? 1 : -1 } });
}, { passive: true });

/* زبانه‌های تنظیمات: دسته هر کارت از عنوان آن تعیین می‌شود */
let SET_TAB = 'عمومی';
const TEXT_KEY = 'capital-manager-text-size';
function textSize() {
  try { const v = localStorage.getItem(TEXT_KEY); return v === '115' || v === '130' ? v : '100'; } catch (_) { return '100'; }
}
function applyTextSize(v) {
  ['115', '130'].forEach(x => document.body.classList.toggle('ts-' + x, v === x));
}
applyTextSize(textSize());

function textSizeControl(card) {
  if (!card || card.querySelector('.ts-control')) return;
  const label = document.createElement('label'), select = document.createElement('select');
  label.className = 'ts-control';
  label.textContent = 'اندازه متن'; label.className = 'fs-label';
  [['100', '۱۰۰٪'], ['115', '۱۱۵٪'], ['130', '۱۳۰٪']].forEach(([value, text]) => select.add(new Option(text, value)));
  select.value = textSize();
  select.onchange = () => {
    applyTextSize(select.value);
    try { localStorage.setItem(TEXT_KEY, select.value); } catch (_) {}
  };
  label.appendChild(select);
  card.appendChild(label);
}

function settingsTabs(view) {
  const rules = [['امنیت', /PIN|پین|رمز|قفل/], ['پشتیبان', /پشتیبان|بازیابی/], ['دسته‌ها', /دسته|بودجه|برچسب/], ['داده و تاریخچه', /ظرفیت|فعالیت|تاریخچه|قرنطینه|حذف|داده/]];
  const cards = [...view.querySelectorAll(':scope > .card')];
  if (!cards.length || view.querySelector('.set-tabs')) return;
  cards.forEach(c => {
    const h = c.querySelector('h2, h3, b'), rule = h && rules.find(x => x[1].test(h.textContent));
    c.dataset.tab = rule ? rule[0] : 'عمومی';
  });
  const names = ['عمومی', 'دسته‌ها', 'امنیت', 'پشتیبان', 'داده و تاریخچه'].filter(n => cards.some(c => c.dataset.tab === n));
  if (!names.includes(SET_TAB)) SET_TAB = names[0];
  const bar = document.createElement('div');
  bar.className = 'set-tabs noprint';
  const show = () => {
    cards.forEach(c => { c.hidden = c.dataset.tab !== SET_TAB; });
    [...bar.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === SET_TAB)));
  };
  names.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = n; b.onclick = () => { SET_TAB = n; show(); };
    bar.appendChild(b);
  });
  cards[0].before(bar);
  textSizeControl(cards.find(c => c.querySelector('form[data-submit="save-set"]')));
  show();
}

/* پیش‌نمایش جدول اقساط پیش از ثبت؛ چیزی ذخیره نمی‌شود */
function instPreview(form) {
  if (!form || form.querySelector('.inst-preview')) return;
  const btn = document.createElement('button'), out = document.createElement('div');
  btn.type = 'button'; btn.textContent = 'پیش‌نمایش جدول اقساط';
  out.className = 'inst-preview tw form-span-all'; out.setAttribute('aria-live', 'polite');
  btn.onclick = () => {
    const v = fd(form), m = Calc.parseMoney;
    try {
      const c = Inst.build({ ...v, title: v.title || 'پیش‌نمایش', total: m(v.total), prepay: m(v.prepay || '0') || 0, profit: m(v.profit || '0') || 0, count: m(v.count), amount: m(v.amount), startDate: Calc.jToIso(v.startDate), firstDue: Calc.jToIso(v.firstDue), days: m(v.days) || 15 });
      out.innerHTML = `<table><thead><tr><th scope="col">قسط</th><th scope="col">سررسید</th><th scope="col">مبلغ</th></tr></thead><tbody>${c.installments.map(i => `<tr><td>${i.n}</td><td>${Calc.isoToJ(i.due)}</td><td>${money(i.amount)}</td></tr>`).join('')}</tbody></table>`;
      UI.enhance(out);
    } catch (e) { out.textContent = e.message; }
  };
  form.addEventListener('input', () => { out.textContent = ''; });
  form.append(btn, out);
}

/* جابه‌جایی بین تقویم مالی و تراکنش‌های دوره‌ای */
function planningSwitch(view) {
  if (view.querySelector('.plan-tabs')) return;
  const bar = document.createElement('nav');
  bar.className = 'set-tabs plan-tabs noprint';
  bar.setAttribute('aria-label', 'برنامه مالی');
  [['calendar', 'تقویم مالی'], ['recurring', 'تراکنش‌های دوره‌ای']].forEach(([id, text]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.action = 'go'; b.dataset.id = id; b.textContent = text;
    b.setAttribute('aria-pressed', String(page === id));
    bar.appendChild(b);
  });
  const title = view.querySelector('h1');
  if (title) title.after(bar); else view.prepend(bar);
}

/* پس از انتخاب روز، فوکوس صفحه‌کلید روی همان روز می‌ماند */
document.addEventListener('click', e => {
  const day = e.target.closest && e.target.closest('[data-action="cal-sel"]');
  if (!day) return;
  const date = day.dataset.date;
  setTimeout(() => {
    const again = document.querySelector('[data-action="cal-sel"][data-date="' + date + '"]');
    if (again) again.focus({ preventScroll: true });
  }, 60);
});

function polish() {
  document.querySelectorAll('#view .card > b:first-child').forEach(b => { b.setAttribute('role', 'heading'); b.setAttribute('aria-level', '2'); });
  const view = document.querySelector('#view');
  if (!view || document.querySelector('.lock-screen')) return;
  Object.entries(BOX_TITLES).forEach(([name, title]) => {
    const f = view.querySelector(`form[data-submit="${name}"]`), card = f && f.closest('.card');
    if (card && !card.closest('details.box')) {
      if (name === 'add-acc' && !DB.get().accounts.length) OPEN_BOXES.add(name);
      boxUp(name === 'apply-report' ? [card.querySelector('form') || card] : [card], name, title);
    }
  });
  if (page === 'settings') settingsTabs(view);
  
  if (page === 'debts') view.querySelectorAll('.card.tw').forEach(c => {
    if (c.querySelectorAll('tr').length === 1) c.insertAdjacentHTML('beforeend', '<p class="info-note">هنوز موردی ثبت نشده است. از «+ طلب یا بدهی جدید» اضافه کنید.</p>');
  });
  const goal = view.querySelector('form[data-submit="add-goal"]');
  if (goal && !goal.closest('details.box')) {
    if (!(DB.get().goals || []).length) OPEN_BOXES.add('add-goal');
    boxUp([goal], 'add-goal', 'هدف پس‌انداز جدید');
  }
  const rec = view.querySelector('form[data-submit="add-recurring"]');
  if (rec && !rec.closest('details.box')) {
    if (!(DB.get().recurring || []).length) OPEN_BOXES.add('add-recurring');
    boxUp([rec], 'add-recurring', 'تراکنش دوره‌ای جدید');
  }
  if (['accounts', 'debts', 'reports', 'capital'].includes(page)) foldRows(view);
    moreMenus(view);
  stepForm(view.querySelector('form[data-submit="add-contract"]'));
  instPreview(view.querySelector('form[data-submit="add-contract"]'));
  const period = view.querySelector('form[data-submit="add-contract"] select[name="period"]');
  const days = view.querySelector('form[data-submit="add-contract"] input[name="days"]');
  if (period && days) {
    const sync = () => { days.closest('label').hidden = period.value !== 'custom'; };
    period.addEventListener('change', sync); sync();
  }
}
window.POLISH_READY = true;
if (!Vault.locked(DB.KEY) && !(getPinRecord() && !pinUnlocked)) polish();
