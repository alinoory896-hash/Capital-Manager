/* نمودار میله‌ای ماهانه با SVG بدون inline style (P2-12) */
function monthlyBarSvg(m) {
  if (!m.length) return '<small>داده‌ای نیست</small>';
  const mx = Math.max(1, ...m.flatMap(x => [x.i, x.e]));
  const w = 420, h = 140, padB = 22, barArea = h - padB - 10;
  const slot = w / m.length, bw = Math.min(22, slot * 0.34);
  const bars = m.map((x, idx) => {
    const cx = idx * slot + slot / 2;
    const ih = x.i ? Math.max(2, Math.round((x.i / mx) * barArea)) : 0;
    const eh = x.e ? Math.max(2, Math.round((x.e / mx) * barArea)) : 0;
    const month = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'][Number(x.k.split(/[\\/-]/)[1]) - 1] || x.k;
    const info = esc(month + ': درآمد ' + shw(x.i) + '، هزینه ' + shw(x.e) + '، خالص ' + shw(x.i - x.e));
    return `<g class="chart-pick" tabindex="0" role="button" aria-label="${info}" data-detail="${info}"><rect x="${(cx - slot / 2).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${h}" fill="transparent"/><rect x="${(cx - bw - 1).toFixed(1)}" y="${(h - padB - ih).toFixed(1)}" width="${bw.toFixed(1)}" height="${ih}" rx="4" fill="var(--ok)"><title>درآمد ${esc(x.k)}: ${Calc.fmt(x.i)}</title></rect>` +
      `<rect x="${(cx + 1).toFixed(1)}" y="${(h - padB - eh).toFixed(1)}" width="${bw.toFixed(1)}" height="${eh}" rx="4" fill="var(--bad)"><title>هزینه ${esc(x.k)}: ${Calc.fmt(x.e)}</title></rect>` +
      `<text x="${cx.toFixed(1)}" y="${h - 6}" font-size="12" text-anchor="middle" fill="var(--mut)">${esc(['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'][Number(x.k.split(/[\/-]/)[1]) - 1] || x.k)}</text></g>`;
  }).join('');
  const grid = [10, 10 + barArea / 2].map(y => `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="var(--outline-v)" stroke-dasharray="4"/>`).join('');
  return `<small class="muted-note">خط بالا: ${esc(shw(mx))} · خط میانی: ${esc(shw(Math.round(mx / 2)))}</small><svg class="bar-svg" viewBox="0 0 ${w} ${h}" role="group" aria-label="نمودار درآمد و هزینه ماهانه">${grid}${bars}</svg>`;
}

/* ===== بودجه ماهانه، تراکنش دوره‌ای، اهداف پس‌انداز و یادآوری بدهی (v17) ===== */
function pushAudit(s, action, detail) {
  if (DB.pushAudit) return DB.pushAudit(s, action, detail);
}
function currentMonthKeyJ() {
  const iso = Calc.todayIso();
  const [jy, jm] = Calc.toJalali(+iso.slice(0, 4), +iso.slice(5, 7), +iso.slice(8, 10));
  return `${jy}-${String(jm).padStart(2, '0')}`;
}
function budgetSummary() {
  const st = DB.get();
  const budgets = st.budgets && typeof st.budgets === 'object' ? st.budgets : {};
  const keys = Object.keys(budgets).filter(k => Number.isSafeInteger(budgets[k]) && budgets[k] > 0);
  if (!keys.length) return [];
  const [jy, jm] = currentMonthKeyJ().split('-').map(Number);
  const gStart = Calc.toGregorian(jy, jm, 1), gEnd = Calc.toGregorian(jy, jm, Calc.monthDaysJ(jy, jm));
  const p2 = n => String(n).padStart(2, '0');
  const startIso = `${gStart[0]}-${p2(gStart[1])}-${p2(gStart[2])}`;
  const endIso = `${gEnd[0]}-${p2(gEnd[1])}-${p2(gEnd[2])}`;
  const spent = Object.create(null);
  for (const t of (st.transactions || [])) {
    if (!t || t.voidedAt || t.type !== 'expense' || !t.date || t.date < startIso || t.date > endIso || !Calc.isValidIso(t.date)) continue;
    const cat = String(t.category || '').trim();
    if (cat && Number.isSafeInteger(t.amount) && t.amount > 0) {
      spent[cat] = Calc.safeAdd(spent[cat] || 0, t.amount, 'جمع هزینه بودجه ماهانه');
    }
  }
  return keys.map(cat => {
    const limit = budgets[cat];
    const used = spent[cat] || 0;
    const pct = Math.round((used / limit) * 100);
    const level = used > limit ? 'over' : pct >= 80 ? 'warn' : 'ok';
    return { cat, limit, used, rem: limit - used, pct, level };
  });
}
function budgetsDashboardCard() {
  const items = budgetSummary().sort((a, b) => b.pct - a.pct).slice(0, 4);
  if (!items.length) return '';
  return `<div class="budget-box"><div class="budget-list">${items.map(b => {
    const badge = b.level === 'over'
      ? '<span class="st chip-bad">عبور از سقف</span>'
      : b.level === 'warn'
        ? '<span class="st chip-warn">هشدار ۸۰٪+</span>'
        : '<span class="st chip-ok">در محدوده</span>';
    const remTxt = b.rem >= 0 ? `مانده: ${money(b.rem)}` : `اضافه‌خرج: ${money(-b.rem)}`;
    return `<div class="budget-item">
      <div class="budget-head"><b>${esc(b.cat)}</b>${badge}</div>
      <progress class="budget-progress ${b.level === 'ok' ? '' : b.level}" value="${Math.min(100, b.pct)}" max="100" aria-label="پیشرفت بودجه ${esc(b.cat)}"></progress>
      <div class="budget-meta"><span>${money(b.used)} از ${money(b.limit)} (${b.pct}٪)</span><span>${remTxt}</span></div>
    </div>`;
  }).join('')}</div></div>`;
}
/* تنها فرم و فهرست بودجه؛ مخزن آن DB.get().budgets است */
function budgetSettingsCard() {
  const merged = (DB.get().audit || []).filter(x => x && x.action === 'budget_merge').slice(-5);
  const mergeNote = merged.length ? `<details class="txf"><summary class="txf-toggle">بودجه‌های قدیمی یکی شدند؛ مبالغ را بررسی کنید</summary>${merged.map(x => `<p class="info-note">${esc(x.detail)}</p>`).join('')}</details>` : '';
  return `<div class="card"><b>بودجه ماهانه دسته‌های هزینه</b>
    <p class="info-note">برای کنترل بهتر هزینه‌ها، سقف بودجه ماهانه هر دسته را تعیین کنید؛ پس از رسیدن به ۸۰٪ هشدار نمایش داده می‌شود.</p>
    ${mergeNote}
    <form class="f" data-submit="save-budget">
      <label>دسته هزینه<select name="category">${Cats.get('expense').map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label>
      <label>سقف ماهانه<input name="amount" data-kind="money" inputmode="numeric" placeholder="مثلاً ۵٬۰۰۰٬۰۰۰"></label>
      <button type="submit" class="p">ثبت سقف بودجه</button>
    </form>
    ${(() => {
      const items = typeof Budgets !== 'undefined' ? Budgets.status() : [];
      if (!items.length) return '<p class="info-note">هنوز سقف بودجه‌ای ثبت نشده است.</p>';
      return '<div class="budget-list">' + items.map(b => `<div class="budget-row"><div class="budget-head"><b>${esc(b.category)}</b><span>${money(b.spent)} از ${money(b.limit)} (${b.pct}٪)</span><button type="button" data-action="rm-budget" data-name="${esc(b.category)}" aria-label="حذف بودجه ${esc(b.category)}">حذف</button></div><progress class="budget-progress ${b.level === 'ok' ? '' : b.level}" value="${Math.min(100, b.pct)}" max="100" aria-label="مصرف بودجه ${esc(b.category)}"></progress></div>`).join('') + '</div>';
    })()}
  </div>`;
}
function recurringCard() {
  const list = (DB.get().recurring || []).slice().sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate)));
  const today = Calc.todayIso();
  const cats = [...new Set([...Cats.get('expense'), ...Cats.get('income')])].map(c => `<option value="${esc(c)}">`).join('');
  const hasActiveAcc = Accounts.active().length > 0;
  return `<div class="card"><b>تراکنش‌های دوره‌ای (هفتگی / ماهانه)</b>
    ${!hasActiveAcc ? '<p class="info-note">برای افزودن تراکنش دوره‌ای، ابتدا یک حساب فعال در بخش «حساب‌ها» بسازید.</p>' : ''}
    <form class="f mt-8" data-submit="add-recurring">
      <label>نوع<select name="kind"><option value="expense">هزینه دوره‌ای</option><option value="income">درآمد دوره‌ای</option></select></label>
      <label>عنوان<input name="title" maxlength="120" placeholder="مثلاً اجاره یا حقوق" required></label>
      <label>مبلغ<input name="amount" inputmode="numeric" required></label>
      <label>دوره<select name="period"><option value="monthly">ماهانه</option><option value="weekly">هفتگی</option></select></label>
      <label>حساب<select name="accountId">${accOpts(false)}</select></label>
      <label>تاریخ شروع / سررسید بعدی<input name="nextDate" data-kind="date" value="${jNow()}"></label>
      <label>دسته<input name="category" list="recCatList" maxlength="80"></label><datalist id="recCatList">${cats}</datalist>
      <button type="submit" class="p"${hasActiveAcc ? '' : ' disabled'}>افزودن</button>
    </form>
    ${list.length ? `<div class="rec-list">${list.map(r => {
      const due = r.nextDate <= today;
      return `<div class="rec-item">
        <div class="rec-head"><b>${esc(r.title)}</b>${due ? '<span class="st chip-warn">سررسید رسیده</span>' : '<span class="st chip-muted">' + (r.period === 'weekly' ? 'هفتگی' : 'ماهانه') + '</span>'}</div>
        <div class="rec-meta"><span>${r.kind === 'income' ? 'درآمد' : 'هزینه'} · ${money(r.amount)} · ${esc(Accounts.name(r.accountId))}</span><span>سررسید: ${Calc.isoToJ(r.nextDate)}</span></div>
        <div class="rec-actions">
          <button type="button" class="p" data-action="record-recurring" data-id="${esc(r.id)}">ثبت این دوره</button>
          <button type="button" data-action="edit-rec" data-id="${esc(r.id)}">ویرایش</button>
          <button type="button" class="d" data-action="del-recurring" data-id="${esc(r.id)}">حذف</button>
        </div>
      </div>`;
    }).join('')}</div>` : '<p class="info-note">تراکنش دوره‌ای ثبت نشده است.</p>'}
  </div>`;
}
function goalsCard() {
  const list = DB.get().goals || [];
  return `<div class="card"><b>اهداف پس‌انداز</b>
    <form class="f mt-8" data-submit="add-goal">
      <label>عنوان هدف<input name="title" maxlength="120" placeholder="مثلاً خرید لپ‌تاپ" required></label>
      <label>مبلغ هدف<input name="target" data-kind="money" inputmode="numeric" required></label>
      <label>موجودی اولیه پس‌انداز<input name="saved" data-kind="money" inputmode="numeric" value="0"></label>
      <label>حساب منبع (اگر موجودی اولیه بیشتر از ۰ باشد)<select name="accountId"><option value="">— بدون موجودی اولیه —</option>${accOpts(false)}</select></label>
      <button type="submit" class="p">افزودن هدف</button>
    </form>
    ${list.length ? `<div class="goal-list">${list.map(g => {
      const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
      const rem = Math.max(0, g.target - g.saved);
      const done = g.saved >= g.target;
      return `<div class="goal-item">
        <div class="goal-head"><b>${esc(g.title)}</b>${g.archived ? '<span class="st chip-muted">آرشیو شده</span>' : (done ? '<span class="st chip-ok">تکمیل شده</span>' : `<span class="st chip-muted">${pct}٪</span>`)}</div>
        <progress class="budget-progress" value="${pct}" max="100" aria-label="پیشرفت هدف ${esc(g.title)}"></progress>
        <div class="goal-meta"><span>${money(g.saved)} از ${money(g.target)}</span><span>مانده: ${money(rem)}</span></div>
        <div class="goal-actions">
          <button type="button" class="p" data-action="topup-goal" data-id="${esc(g.id)}"${g.archived ? ' disabled' : ''}>افزودن پس‌انداز</button>
          <button type="button" data-action="withdraw-goal" data-id="${esc(g.id)}"${!g.archived && g.saved > 0 ? '' : ' disabled'}>برداشت از پس‌انداز</button>
          <button type="button" data-action="edit-goal" data-id="${esc(g.id)}">ویرایش</button>
          ${g.archived ? `<button type="button" data-action="unarchive-goal" data-id="${esc(g.id)}">بازیابی</button>` : `<button type="button" data-action="archive-goal" data-id="${esc(g.id)}">آرشیو</button>`}
          <button type="button" class="d" data-action="del-goal" data-id="${esc(g.id)}">حذف</button>
        </div>
      </div>`;
    }).join('')}</div>` : '<p class="info-note">هنوز هدف پس‌اندازی ثبت نشده است.</p>'}
  </div>`;
}
function debtReminderText(d) {
  const unit = (DB.get().settings && DB.get().settings.unit) || 'تومان';
  const rem = Debts.rem(d);
  const label = d.kind === 'recv' ? 'مطالبه' : 'بدهی';
  const due = d.due ? ` (سررسید: ${Calc.isoToJ(d.due)})` : '';
  return `یادآوری ${label} — طرف حساب: ${d.party} | مبلغ باقی‌مانده: ${shw(rem)} ${unit}${due}`;
}

const BACKUP_SNOOZE = 'capital-manager-backup-snooze';
function backupReminderBanner() {
  const st = DB.get();
  if (!st.accounts.length && !st.transactions.length) return '';
  const last = st.settings && st.settings.lastBackupAt;
  const ageDays = last ? Math.floor((Date.now() - Date.parse(last)) / 86400000) : Infinity;
  if (ageDays < 14) return '';
  try { if (Date.now() < Number(localStorage.getItem(BACKUP_SNOOZE))) return ''; } catch (_) {}
  const msg = Number.isFinite(ageDays) ? `${ageDays} روز از آخرین پشتیبان‌گیری گذشته است.` : 'هنوز فایل پشتیبانی تهیه نکرده‌اید.';
  return `<div class="noprint backup-note"><p class="info-note">${msg} برای امنیت داده‌ها یک نسخه پشتیبان جدید ذخیره کنید.</p><button type="button" data-action="hide-backup">بعداً</button></div>`;
}

function dashboard() {
  if (!DB.get().accounts.length) {
    return `<div class="card empty-welcome">
      <h2>خوش آمدید به مدیریت سرمایه</h2>
      <p>همه اطلاعات شما کاملاً آفلاین و روی همین مرورگر ذخیره می‌شود. برای شروع این مراحل را دنبال کنید:</p>
      <div class="modal-actions"><button type="button" class="p" data-action="go" data-id="accounts">ساخت اولین حساب</button></div>
      <div class="onboard-steps">
        <div class="onboard-step"><b>۱. ساخت اولین حساب</b><small>بانک، صندوق نقدی یا کیف‌پول خود را تعریف کنید.</small></div>
        <div class="onboard-step"><b>۲. ثبت سرمایه یا تراکنش</b><small>درآمد، هزینه یا موجودی اولیه را ثبت کنید.</small></div>
        <div class="onboard-step"><b>۳. پشتیبان‌گیری منظم</b><small>از بخش تنظیمات هر زمان خروجی پشتیبان JSON یا رمزگذاری‌شده بگیرید.</small></div>
      </div>
    </div>`;
  }
  const s = Dash.stats(), c = Dash.compare(), today = Calc.todayIso();
  const due = dashDueItems(), soon = Calc.addDays(today, DB.get().settings.alertDays ?? 7);
  const free = Calc.safeSubtract(s.capital, due.total, 'پول آزاد داشبورد');
  const usedPct = s.capital > 0 ? Math.min(100, Math.round(due.total * 100 / s.capital)) : due.total ? 100 : 0;
  const over = budgetSummary().filter(b => b.level === 'over');
  const rows = due.items.map(x => dashDueRow(x, today, soon));
  rows.splice(due.items.filter(x => x.date <= today).length, 0, ...over.map(b => `<div class="dash-row"><span class="dash-row-t"><b>بودجه ${esc(b.cat)} رد شد</b><small class="neg">${money(-b.rem)} بیشتر از سقف</small></span><b class="dash-row-v">${b.pct}٪</b></div>`));
  const diff = c.prev.e > 0 ? Math.round((c.cur.e - c.prev.e) * 100 / c.prev.e) : null;
  const cmpText = diff === null ? 'در مدت مشابه ماه قبل هزینه‌ای ثبت نشده است.' : diff === 0 ? 'هزینه هم‌اندازه مدت مشابه ماه قبل است.' : `هزینه ${Math.abs(diff)}٪ ${diff > 0 ? 'بیشتر' : 'کمتر'} از مدت مشابه ماه قبل`;
  const rate = s.mi > 0 && s.mnet >= 0 ? ` · نرخ پس‌انداز ${Math.round(s.mnet * 100 / s.mi)}٪` : '';
  const accounts = DB.get().accounts.filter(a => !a.archived).map(a => ({ name: a.name, balance: Accounts.balance(a) })).sort((a, b) => b.balance - a.balance);
  const part = (label, value, sign = '') => `<span>${sign ? `<bdi dir="ltr">${sign}</bdi> ` : ''}${label} <b>${dashNum(value)}</b></span>`;
  const head = (title, sub, page, link) => `<div class="dash-section-head"><div><h2 class="dash-h">${title}</h2>${sub ? `<small>${sub}</small>` : ''}</div>${page ? `<button type="button" data-action="go" data-id="${page}">${link}</button>` : ''}</div>`;
  return dashArrange(`
  <!--s:free--><section class="hero dash-main-balance"><small>${free < 0 ? 'کسری برای پرداخت‌های ۳۰ روز آینده' : 'پول آزاد، بعد از پرداخت‌های ۳۰ روز آینده'}</small><div class="big">${money(free)}</div><progress class="dash-free-bar" value="${usedPct}" max="100" aria-label="${usedPct}٪ از نقد برای تعهدات کنار گذاشته شده"></progress><div class="dash-free-meta"><span>تعهدشده: <b>${dashNum(due.total)}</b></span><span>کل نقد: <b>${dashNum(s.capital)}</b></span></div><small>درآمدِ در راه و هزینه‌های ثبت‌نشده حساب نشده‌اند.</small></section>
  <!--s:due--><section><div class="card">${head('کارهای پیش رو', 'معوق‌ها و ۳۰ روز آینده · مبالغ به ' + esc(DB.get().settings.unit || 'تومان'), 'calendar', 'تقویم مالی')}${rows.slice(0, 6).join('') || '<p class="muted-note">موردی برای پیگیری نیست.</p>'}${rows.length > 6 ? `<details class="dash-more"><summary>${rows.length - 6} مورد دیگر</summary>${rows.slice(6).join('')}</details>` : ''}</div>${recurringSuggestionsCard()}</section>
  <!--s:month--><section class="card">${head('این ماه', 'از اول ماه تا امروز', 'reports', 'نمودارها')}<div class="dash-stats"><div><small>درآمد</small><b class="pos">${dashNum(s.mi)}</b></div><div><small>هزینه</small><b>${dashNum(s.me)}</b></div><div><small>مانده</small><b class="${s.mnet >= 0 ? 'pos' : 'neg'}">${dashNum(s.mnet)}</b></div></div><p class="muted-note${diff > 20 ? ' neg' : ''}">${cmpText}${rate}</p>${budgetsDashboardCard() || '<p class="muted-note">برای کنترل مخارج، بودجه دسته‌های هزینه را تعریف کنید.</p>'}<button type="button" class="dash-link" data-action="go" data-id="budget">مدیریت بودجه</button></section>
  <!--s:accounts--><section class="card">${head('حساب‌ها و ارزش خالص', '', 'accounts', 'مدیریت حساب‌ها')}${accounts.slice(0, 4).map(a => `<div class="dash-account-row"><span>${esc(a.name)}</span><b>${money(a.balance)}</b></div>`).join('')}${accounts.length > 4 ? `<p class="muted-note">و ${accounts.length - 4} حساب دیگر</p>` : ''}<div class="dash-nw"><div class="dash-networth"><span>ارزش خالص</span><b>${money(s.nw.netWorth)}</b></div><div class="dash-nw-parts">${part('نقد', s.nw.cash)}${s.nw.goals ? part('پس‌انداز هدف', s.nw.goals, '+') : ''}${part('دارایی', s.nw.assets, '+')}${part('طلب', s.nw.recv, '+')}${part('بدهی و اقساط', s.nw.liab, '−')}</div></div></section>
  <!--s:recent--><section class="card dash-recent">${head('آخرین تراکنش‌ها', '', 'transactions', 'مشاهده همه')}${txTable(Tx.sorted().slice(0, 5), false)}</section>`);
}

const dashNum = n => document.body.classList.contains('privacy-on') ? '••••' : n < 0 ? Calc.fmtSigned(n) : Calc.fmt(n);
/* تعهدات پرداخت (۳۰ روز) به‌علاوه دریافتنی‌های معوق/نزدیک؛ دریافتنی‌ها در جمع تعهدات نیستند */
function dashDueItems() {
  const soon = Calc.addDays(Calc.todayIso(), DB.get().settings.alertDays ?? 7);
  const pay = Dash.commitments(30), recv = [];
  const total = Calc.safeSum(pay, x => x.amount, 'جمع تعهدات داشبورد');
  for (const c of Inst.all()) if (c.direction === 'receive') for (const i of (c.installments || [])) if (!i.cancelled && i.due <= soon && Inst.rem(i) > 0) recv.push({ date: i.due, title: c.title + ' · قسط ' + i.n, amount: Inst.rem(i), kind: 'قسط دریافتنی', act: 'pay-inst', id: c.id, n: i.n, incoming: true });
  for (const d of Debts.all('recv')) if (d.due && d.due <= soon && Debts.rem(d) > 0) recv.push({ date: d.due, title: d.party, amount: Debts.rem(d), kind: 'طلب', act: 'pay-debt', id: d.id, incoming: true });
  return { total, items: [...pay, ...recv].sort((a, b) => a.date.localeCompare(b.date)) };
}
function dashDueRow(x, today, soon) {
  const days = Math.round((Date.parse(x.date) - Date.parse(today)) / 86400000);
  const when = days < 0 ? `${-days} روز عقب‌افتاده` : days === 0 ? 'امروز' : `${days} روز دیگر`;
  const can = x.act && (x.act === 'record-recurring' ? days <= 0 : x.date <= soon);
  const label = x.incoming ? 'وصول' : x.act === 'pay-inst' || x.act === 'pay-debt' ? 'پرداخت' : 'ثبت';
  return `<div class="dash-row"><span class="dash-row-t"><b>${esc(x.title)}</b><small class="${days < 0 ? 'dash-late' : ''}">${when} · ${esc(x.kind.replace('معوق · ', ''))}</small></span><b class="dash-row-v">${dashNum(x.amount)}</b>${can ? `<button type="button" class="p" data-action="${x.act}" data-id="${esc(x.id)}"${x.n ? ` data-n="${x.n}"` : ''} aria-label="${label} ${esc(x.title)}">${label}</button>` : ''}</div>`;
}

const DASH_ORDER_KEY = 'capital-manager-dash-order-v68';
const DASH_NAMES = { free: 'پول آزاد', due: 'کارهای پیش رو', month: 'این ماه', accounts: 'حساب‌ها و ارزش خالص', recent: 'آخرین تراکنش‌ها' };
let DASH_EDIT = false;
function dashOrder() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(DASH_ORDER_KEY)) || []; } catch (_) {}
  const all = Object.keys(DASH_NAMES);
  return [...new Set([...(Array.isArray(saved) ? saved : []), ...all])].filter(k => all.includes(k));
}
function dashMove(key, step) {
  const o = dashOrder(), i = o.indexOf(key), j = i + step;
  if (i < 0 || j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
  DASH_EDIT = true;
  try { localStorage.setItem(DASH_ORDER_KEY, JSON.stringify(o)); } catch (_) { toast('ذخیره ترتیب ممکن نشد'); }
}
function dashArrange(html) {
  const [top, ...parts] = html.split(/<!--s:(\w+)-->/), map = {};
  for (let i = 0; i < parts.length; i += 2) map[parts[i]] = parts[i + 1];
  const order = dashOrder();
  const btn = (k, step, label, off) => `<button type="button" data-action="dash-move" data-id="${k}" data-step="${step}" aria-label="${label} ${DASH_NAMES[k]}" ${off ? 'disabled' : ''}>${label}</button>`;
  return top + '<div class="dash68">' + order.map(k => map[k] || '').join('') + '</div>' + `<details class="card dash-order" ${DASH_EDIT ? 'open' : ''}><summary>ترتیب بخش‌های داشبورد</summary>${order.map((k, i) => `<div><span>${DASH_NAMES[k]}</span>${btn(k, -1, 'بالا', !i)}${btn(k, 1, 'پایین', i === order.length - 1)}</div>`).join('')}</details>`;
}

function txTable(list, del = true, groupByDay = true) {
  if (!list.length) return '<p>تراکنشی ثبت نشده است.</p>';
  const todayIso = Calc.todayIso();
  const yestIso = Calc.addDays(todayIso, -1);
  let lastDate = '';
  return `<div class="tx-list${del ? ' wide' : ''}${groupByDay ? ' by-day' : ''}">${del ? '<div class="tx-cols" aria-hidden="true"><span>عنوان و دسته</span><span>حساب</span><span>مبلغ</span></div>' : ''}${list.map(t => {
    const dayHead = groupByDay && t.date && t.date !== lastDate
      ? (() => { lastDate = t.date; const j = Calc.isoToJ(t.date); const lbl = t.date === todayIso ? `امروز — ${j}` : t.date === yestIso ? `دیروز — ${j}` : j; const net = list.filter(x => x.date === t.date && !x.voidedAt && !x.goalOf && (x.type === 'income' || x.type === 'expense')).reduce((n, x) => n + (x.type === 'income' ? x.amount : -x.amount), 0);
        return `<div class="tx-day-head"><span>${lbl}</span>${net && del ? `<span>خالص: <bdi dir="ltr">${net > 0 ? '+' : '−'}</bdi> ${money(Math.abs(net))}</span>` : ''}</div>`; })()
      : '';
    const amtCls = Calc.IN_TYPES.includes(t.type) ? 'pos' : t.type === 'transfer' ? '' : 'neg';
    const accText = esc(Accounts.name(t.accountId)) + (t.toAccountId ? ' ← ' + esc(Accounts.name(t.toAccountId)) : '');
    const canDup = !t.voidedAt && !t.instOf && !t.debtOf && !t.goalOf && !t.deletedGoalId && !t.assetOf && ['income','expense','deposit','withdraw','transfer'].includes(t.type);
    const actions = del ? `<div class="tx-actions">${canDup ? `<button type="button" data-action="dup-tx" data-id="${esc(t.id)}">تکرار</button>` : ''}${t.goalOf && !t.voidedAt ? `<button type="button" class="d" data-action="void-goal-tx" data-id="${esc(t.id)}">ابطال</button>` : ''}${Tx.editable(t) ? `<button type="button" data-action="edit-tx" data-id="${esc(t.id)}">ویرایش</button>` : ''}${Tx.canVoid(t) ? `<button type="button" class="d" data-action="void-tx" data-id="${esc(t.id)}">ابطال</button>` : t.voidedAt ? '<span class="tag">ابطال‌شده</span>' : ''}</div>` : '';
    return `${dayHead}<details class="tx-item${t.voidedAt ? ' tx-voided' : ''}">
      <summary class="tx-sum">
        <span class="tx-date">${Calc.isoToJ(t.date)}</span>
        <span class="tx-ic ${t.goalOf ? '' : amtCls}" aria-hidden="true">${UI.icon(t.type === 'transfer' || t.goalOf ? 'swap' : amtCls === 'pos' ? 'arrowDown' : 'arrowUp', 16)}</span>
        <span class="tx-title">${esc(t.title)}<small>${esc(t.category || Tx.LABEL[t.type] || '')}</small></span>
        <span class="tx-acc">${accText}</span>
        <span class="tx-amt ${t.goalOf ? '' : amtCls}"><bdi dir="ltr">${amtCls === 'pos' ? '+' : amtCls === 'neg' ? '−' : ''}</bdi> ${money(t.amount)}</span>
      </summary>
      <div class="tx-body">
        <div class="tx-row"><span>نوع</span><b>${esc(Tx.LABEL[t.type] || t.type)}</b></div>
        <div class="tx-row"><span>عنوان</span><b>${esc(t.title)}</b></div>
        <div class="tx-row"><span>حساب</span><b>${accText}</b></div>
        <div class="tx-row"><span>دسته</span><b>${esc(t.category || '—')}</b></div>
        ${t.ref ? `<div class="tx-row"><span>شماره پیگیری</span><b data-latin>${esc(t.ref)}</b></div>` : ''}
        ${Array.isArray(t.tags) && t.tags.length ? `<div class="tx-row"><span>برچسب‌ها</span><b>${t.tags.map(tg => `<span class="tag">${esc(tg)}</span>`).join(' ')}</b></div>` : ''}
        ${t.voidedAt ? `<div class="tx-row"><span>وضعیت</span><b>ابطال‌شده${t.voidReason ? ' (' + esc(t.voidReason) + ')' : ''}</b></div>` : ''}
        ${actions}
      </div>
    </details>`;
  }).join('')}</div>`;
}

function transactions() {
  const e = EDIT ? DB.get().transactions.find(t => t.id === EDIT) : null;
  const v = e || { type: 'expense', date: Calc.todayIso(), title: '', amount: '', category: '', ref: '' };
  const accSel = id => accOpts(true).replace(`value="${id}"`, `value="${id}" selected`);
  const nq = Calc.normText(q);
  const minN = TXF.minAmt ? Calc.parseMoney(TXF.minAmt) : NaN;
  const maxN = TXF.maxAmt ? Calc.parseMoney(TXF.maxAmt) : NaN;
  const fromIso = TXF.from ? Calc.jToIso(TXF.from) : '';
  const toIso = TXF.to ? Calc.jToIso(TXF.to) : '';
  const all = Tx.sorted(SHOW_VOIDED).filter(t => {
    if (nq && !Calc.normText(t.title + ' ' + (t.category || '') + ' ' + (t.ref || '') + ' ' + Accounts.name(t.accountId)).includes(nq)) return false;
    if (TXF.type && t.type !== TXF.type) return false;
    if (TXF.accountId && t.accountId !== TXF.accountId && t.toAccountId !== TXF.accountId) return false;
    if (Number.isSafeInteger(minN) && t.amount < minN) return false;
    if (Number.isSafeInteger(maxN) && t.amount > maxN) return false;
    if (fromIso && Calc.isValidIso(fromIso) && t.date < fromIso) return false;
    if (toIso && Calc.isValidIso(toIso) && t.date > toIso) return false;
    return true;
  });
  if (TXF.sort === 'oldest') all.reverse();
  else if (TXF.sort === 'amount_desc') all.sort((a, b) => b.amount - a.amount || String(b.date).localeCompare(String(a.date)));
  else if (TXF.sort === 'amount_asc') all.sort((a, b) => a.amount - b.amount || String(b.date).localeCompare(String(a.date)));
  const totalPages = Math.max(1, Math.ceil(all.length / TXPAGE_SIZE));
  if (TXPAGE >= totalPages) TXPAGE = totalPages - 1;
  if (TXPAGE < 0) TXPAGE = 0;
  const list = all.slice(TXPAGE * TXPAGE_SIZE, (TXPAGE + 1) * TXPAGE_SIZE);
  const cats = [...Cats.get('income'), ...Cats.get('expense')].map(c => `<option value="${esc(c)}">`).join('');
  const SORT_LABELS = { newest: 'جدیدترین', oldest: 'قدیمی‌ترین', amount_desc: 'بیشترین مبلغ', amount_asc: 'کمترین مبلغ' };
  const sortActive = TXF.sort && TXF.sort !== 'newest';
  const activeCount = [TXF.type, TXF.accountId, sortActive ? TXF.sort : '', TXF.minAmt, TXF.maxAmt, TXF.from, TXF.to].filter(Boolean).length;
  const activeChips = activeCount ? `<div class="txf-chips">
    ${TXF.type ? `<span class="txf-chip">${esc(Tx.LABEL[TXF.type] || TXF.type)}</span>` : ''}
    ${TXF.accountId ? `<span class="txf-chip">${esc(Accounts.name(TXF.accountId))}</span>` : ''}
    ${sortActive ? `<span class="txf-chip">${esc(SORT_LABELS[TXF.sort] || TXF.sort)}</span>` : ''}
    ${TXF.minAmt ? `<span class="txf-chip">از ${esc(TXF.minAmt)}</span>` : ''}
    ${TXF.maxAmt ? `<span class="txf-chip">تا ${esc(TXF.maxAmt)}</span>` : ''}
    ${TXF.from ? `<span class="txf-chip">از ${esc(TXF.from)}</span>` : ''}
    ${TXF.to ? `<span class="txf-chip">تا ${esc(TXF.to)}</span>` : ''}
    <button type="button" class="txf-reset-link" data-action="clear-tx-filter">پاک‌کردن</button>
  </div>` : '';
  const txAccOpts = Accounts.all(true).map(a => `<option value="${esc(a.id)}" ${TXF.accountId === a.id ? 'selected' : ''}>${esc(a.name)}${a.archived ? ' (بایگانی)' : ''}</option>`).join('');
  const filterBar = `<details class="txf"${activeCount ? ' open' : ''}>
    <summary class="txf-toggle">${UI.icon('settings', 16)}<span>فیلتر</span>${activeCount ? `<span class="txf-badge">${activeCount}</span>` : ''}</summary>
    <form class="txf-panel" data-submit="apply-tx-filter">
      <div class="txf-pair">
        <label>نوع تراکنش<select name="type"><option value="">همه انواع</option>${Object.entries(Tx.LABEL).map(([k, l]) => `<option value="${k}" ${TXF.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>حساب<select name="accountId"><option value="">همه حساب‌ها</option>${txAccOpts}</select></label>
      </div>
      <div class="txf-field"><label>مرتب‌سازی<select name="sort">${Object.entries(SORT_LABELS).map(([k, l]) => `<option value="${k}" ${(TXF.sort || 'newest') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="txf-pair">
        <label>از مبلغ<input name="minAmt" value="${esc(TXF.minAmt)}" inputmode="numeric" placeholder="حداقل"></label>
        <label>تا مبلغ<input name="maxAmt" value="${esc(TXF.maxAmt)}" inputmode="numeric" placeholder="حداکثر"></label>
      </div>
      <div class="txf-pair">
        <label>از تاریخ<input name="from" data-kind="date" data-optional="1" value="${esc(TXF.from)}" placeholder="1405/01/01"></label>
        <label>تا تاریخ<input name="to" data-kind="date" data-optional="1" value="${esc(TXF.to)}" placeholder="1405/12/29"></label>
      </div>
      <div class="txf-actions">
        <button type="submit" class="p">اعمال فیلتر</button>
        <button type="button" class="txf-ghost" data-action="clear-tx-filter">پاک‌کردن</button>
      </div>
    </form>
  </details>${activeChips}`;
  const pager = all.length > TXPAGE_SIZE ? `<div class="flex-center mt-10">
    <button type="button" data-action="tx-prev" ${TXPAGE === 0 ? 'disabled' : ''}>قبلی</button>
    <small>صفحه ${TXPAGE + 1} از ${totalPages} (${all.length} مورد)</small>
    <button type="button" data-action="tx-next" data-max="${totalPages - 1}" ${TXPAGE >= totalPages - 1 ? 'disabled' : ''}>بعدی</button>
  </div>` : '';
  const editForm = e ? `<div class="card"><b>ویرایش تراکنش</b><form class="f" data-submit="add-tx" data-preserve="txForm">
  <div class="edit-banner form-span-all">در حال ویرایش تراکنش — پس از ذخیره یا انصراف، حالت ویرایش بسته می‌شود.</div>
  <label>نوع<select name="type" id="txType" data-change="tx-type-change">${Object.entries(Tx.LABEL).filter(([k]) => Tx.BASIC.includes(k)).map(([k, l]) => `<option value="${k}" ${v.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label>عنوان<input name="title" value="${esc(v.title)}" maxlength="160" required></label>
  <label>مبلغ<input name="amount" id="txAmountInp" value="${v.amount}" inputmode="numeric" required><div class="amt-chips"><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="100000">+۱۰۰٬۰۰۰</button><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="500000">+۵۰۰٬۰۰۰</button><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="1000000">+۱٬۰۰۰٬۰۰۰</button></div></label>
  <label>تاریخ شمسی<input name="date" value="${Calc.isoToJ(v.date)}"></label>
  <label>حساب<select name="accountId">${accSel(v.accountId)}</select></label>
  <label id="toAccWrap" class="${v.type === 'transfer' ? '' : 'hidden'}">حساب مقصد (فقط انتقال)<select name="toAccountId"><option value="">—</option>${v.toAccountId ? accSel(v.toAccountId) : accOpts(false)}</select></label>
  <label>دسته<input name="category" list="catlist" value="${esc(v.category)}" maxlength="80"></label><datalist id="catlist">${cats}</datalist>
  <label>شماره پیگیری<input name="ref" value="${esc(v.ref)}" maxlength="80" data-latin></label>
  <label>برچسب‌ها (با ویرگول جدا کنید)<input name="tags" value="${esc(Array.isArray(v.tags) ? v.tags.join('، ') : '')}" maxlength="350" placeholder="مثلاً: ضروری، پروژه"></label>
  <button type="submit" class="p">ذخیره ویرایش</button><button type="button" data-action="cancel-edit-tx">انصراف</button></form></div>` : '';
  return `${editForm}<div class="card"><div class="flex-row"><b>دفتر تراکنش‌ها</b></div><div class="mt-6 flex-row"><button type="button" class="p" data-action="quick-menu">+ تراکنش جدید</button><label class="toggle-row"><input type="checkbox" ${SHOW_VOIDED ? 'checked' : ''} data-change="toggle-voided"> نمایش ابطال‌شده‌ها</label></div>${filterBar}${txTable(list, true, !(TXF.sort && TXF.sort.startsWith('amount')))}${pager}</div>`;
}

let ACC_VIEW = null;
function accountLedger(a) {
  const month = Calc.isoToJ(Calc.todayIso()).slice(0, 7), today = Calc.todayIso();
  const list = Tx.sorted().filter(t => t.accountId === a.id || t.toAccountId === a.id);
  let inn = 0, out = 0;
  for (const t of list) {
    if (t.voidedAt || t.date > today || Calc.isoToJ(t.date).slice(0, 7) !== month) continue;
    if (t.toAccountId === a.id || Calc.IN_TYPES.includes(t.type)) inn += t.amount; else out += t.amount;
  }
  return `<button type="button" data-action="acc-back">بازگشت به حساب‌ها</button>
  <div class="card acc-total mt-8"><small>${esc(a.name)} — موجودی فعلی</small><b>${money(Accounts.balance(a))}</b><div class="acc-flow"><span>ورودی این ماه: <b class="pos">${money(inn)}</b></span><span>خروجی این ماه: <b class="neg">${money(out)}</b></span></div></div>
  <div class="card"><b>روند موجودی (پایان هر ماه)</b>${Charts.line(accountTrend(a))}</div>
  <div class="card"><b>گردش حساب</b>${txTable(list.slice(0, 50), false)}${list.length > 50 ? `<p class="muted-note">۵۰ تراکنش آخر از ${list.length} تراکنش</p>` : ''}</div>`;
}
function accountTrend(a) {
  const pts = [];
  let d = Calc.todayIso();
  for (let i = 0; i < 6; i++) {
    const j = Calc.isoToJ(d);
    pts.unshift({ label: j.slice(0, 7), value: Accounts.balanceAt(a, d) });
    d = Calc.addDays(d, -Number(j.slice(8)));
  }
  return pts;
}
function accounts() {
  const shown = ACC_VIEW && Accounts.all().find(a => a.id === ACC_VIEW);
  if (shown) return accountLedger(shown);
  const nq = Calc.normText(q);
  const all = Accounts.all(SHOW_ARCHIVED_ACC).filter(x => !nq || Calc.normText(x.name).includes(nq));
  const total = Accounts.active().reduce((t, a) => t + Accounts.balance(a), 0);
  return `<div class="card acc-total"><small>جمع موجودی حساب‌های فعال</small><b>${money(total)}</b></div><div class="card"><b>افزودن حساب جدید</b><form class="f" data-submit="add-acc" data-preserve="accForm">
    <label>نام حساب<input name="name" maxlength="80" required></label>
    <label>نوع<select name="type">${Object.entries(Accounts.TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label>موجودی اولیه<input name="opening" value="0" inputmode="numeric"></label>
    <label class="toggle-row"><input type="checkbox" name="neg"> موجودی اولیه منفی است (فقط اعتباری)</label>
    <button type="submit" class="p">افزودن</button>
  </form><p class="info-note">حساب‌های نوع «اعتباری» می‌توانند موجودی منفی داشته باشند (خط اعتباری). سایر حساب‌ها از قانون اضافه‌برداشت پیروی می‌کنند.</p></div>
  <div class="card tw">
    <label class="toggle-row"><input type="checkbox" ${SHOW_ARCHIVED_ACC ? 'checked' : ''} data-change="toggle-archived-acc"> نمایش حساب‌های بایگانی‌شده</label>
    ${all.length ? `<table><thead><tr><th scope="col">نام</th><th scope="col">نوع</th><th scope="col">موجودی فعلی</th><th scope="col">وضعیت</th><th scope="col"></th></tr></thead><tbody>
    ${all.map(x => `<tr><td><button type="button" class="link-plain acc-link" data-action="acc-open" data-id="${esc(x.id)}">${esc(x.name)} ‹</button></td><td>${esc(Accounts.TYPES[x.type] || x.type)}</td><td>${money(Accounts.balance(x))}</td><td>${x.archived ? '<span class="st chip-muted">بایگانی</span>' : '<span class="st chip-ok">فعال</span>'}</td><td><button type="button" data-action="rename-acc" data-id="${esc(x.id)}">تغییر نام</button> <button type="button" data-action="archive-acc" data-id="${esc(x.id)}" data-flag="${x.archived ? '0' : '1'}">${x.archived ? 'بازگردانی' : 'بایگانی'}</button> <button type="button" class="d" data-action="del-acc" data-id="${esc(x.id)}">حذف</button></td></tr>`).join('')}
  </tbody></table>` : '<div class="empty-cta"><p>هنوز حسابی ثبت نشده است. برای شروع از فرم «+ حساب جدید» اولین حساب بانکی یا نقدی خود را بسازید.</p></div>'}</div>`;
}

function settings() {
  const s = DB.get().settings;
  const st = DB.storageStats ? DB.storageStats() : { pct: 0, nearLimit: false, bytes: 0 };
  const pinSet = !!getPinRecord();
  const alertVal = s.alertDays == null ? 7 : s.alertDays;
  const dropVal = s.dropPct == null ? 30 : s.dropPct;
  const qList = DB.get().quarantine || [];
  return `<div class="card"><b>تنظیمات عمومی</b><form class="f set-general" data-submit="save-set" data-preserve="settingsForm">
    <label>واحد پول<select name="unit"><option ${s.unit === 'تومان' ? 'selected' : ''}>تومان</option><option ${s.unit === 'ریال' ? 'selected' : ''}>ریال</option></select></label>
    <label>روزهای هشدار سررسید (۰ تا ۳۶۵۰)<input name="alertDays" value="${alertVal}" inputmode="numeric"></label>
    <label>هشدار افت سرمایه نقد (۰ تا ۱۰۰ درصد)<input name="dropPct" value="${dropVal}" inputmode="numeric"></label>
    <label>اجازه اضافه‌برداشت (موجودی منفی)<select name="allowOverdraft"><option value="false" ${!s.allowOverdraft ? 'selected' : ''}>خیر</option><option value="true" ${s.allowOverdraft ? 'selected' : ''}>بله</option></select></label>
    <button type="submit" class="p">ذخیره</button>
    <button type="button" data-action="toggle-hc" aria-pressed="${getTheme() === 'hc'}">${getTheme() === 'hc' ? 'خروج از کنتراست بالا' : 'حالت کنتراست بالا (High Contrast)'}</button><div class="mt-8">رنگ برنامه: ${[['', 'پیش‌فرض'], ['teal', 'سبزآبی'], ['purple', 'بنفش'], ['brown', 'قهوه‌ای']].map(([v, l]) => `<button type="button" data-action="set-accent" data-id="${v}" aria-pressed="${(document.documentElement.dataset.accent || '') === v}">${l}</button>`).join(' ')}</div>
  </form></div>
  <div class="card"><b>ظرفیت ذخیره‌سازی</b>
    <p class="info-note">مصرف تخمینی localStorage: ${Math.round(st.bytes / 1024)} کیلوبایت (${st.pct}٪ از سقف تقریبی ۵ مگابایت).${st.nearLimit ? ' <b>هشدار: ظرفیت نزدیک به تکمیل است! پشتیبان بگیرید.</b>' : ''}</p>
    <progress class="storage-progress ${st.nearLimit ? 'warn' : ''}" value="${st.pct}" max="100" aria-label="درصد مصرف حافظه مرورگر"></progress>
    ${s.lastBackupAt ? `<p class="info-note">آخرین پشتیبان: ${esc(localStamp(s.lastBackupAt))}</p>` : '<p class="info-note">هنوز پشتیبان گرفته نشده است.</p>'}
  </div>
  ${catCard()}
  ${!DB.supportsAtomicLocks() ? '<div class="card"><p class="info-note">مرورگر شما Web Locks ندارد. تا وقتی IndexedDB تراکنشی یا Vault رمزنگاری‌شده فعال نباشد، تضمین هم‌زمانی چندتب وجود ندارد؛ برای جلوگیری از بازنویسی، فقط یک تب را برای ثبت اطلاعات باز نگه دارید.</p></div>' : ''}
  <div class="card"><b>پشتیبان‌گیری و بازیابی</b>${backupReminderBanner()}
    <p class="info-note">وضعیت واقعی ذخیره‌سازی: <b>${({ 'localStorage-primary': 'ذخیره‌سازی اصلی: localStorage', 'dual-write': 'ثبت تأییدشده در IndexedDB و نسخه محلی', 'IndexedDB-only': 'ثبت تأییدشده فقط در IndexedDB', 'degraded': 'وضعیت ذخیره‌سازی هنوز در این نشست تأیید نشده', 'error': 'خطای ذخیره‌سازی — ثبت جدید تأیید نمی‌شود' })[DB.storageMode()] || 'نامشخص'}</b></p>
    <p class="info-note">آخرین ذخیره پایدار: ${DB.storageHealth().lastPersistedAt ? esc(localStamp(DB.storageHealth().lastPersistedAt)) + ' (نسخه ' + DB.storageHealth().lastPersistedRev + ')' : 'هنوز ثبت تأییدشده‌ای در این نشست گزارش نشده است.'}</p>
    ${DB.storageHealth().lastError ? `<p class="neg" role="alert">خطای آخر ذخیره‌سازی: ${esc(DB.storageHealth().lastError)}</p>` : ''}
    <div class="backup-grid mt-8">
      <button type="button" class="bk-btn" data-action="export-json">پشتیبان JSON</button>${typeof window !== 'undefined' && window.showSaveFilePicker ? '<button type="button" class="btn" data-action="export-json-file">ذخیره مستقیم در فایل</button>' : ''}
      <button type="button" class="bk-btn" data-action="export-ics">تقویم سررسیدها (ics)</button>
      <button type="button" class="bk-btn" data-action="import-bank">ورود CSV (با پیش‌نمایش)</button>
      <button type="button" class="bk-btn" data-action="export-json-enc">پشتیبان رمزگذاری‌شده</button>
      <button type="button" class="bk-btn" data-action="export-csv">خروجی CSV</button>
      <label class="bk-btn bk-file">بازیابی از فایل<input type="file" accept=".json,application/json" data-change="restore-file"></label>
      <label class="bk-btn bk-file">تست سلامت پشتیبان<input type="file" accept=".json,application/json" data-change="dryrun-restore-file"></label>
      ${DB.getAutoSnapshot && DB.getAutoSnapshot() ? '<button type="button" class="bk-btn" data-action="restore-autosnap">بازگردانی آخرین Snapshot</button>' : ''}
    </div>
    <p class="info-note">حداکثر حجم فایل ورودی: ۵۰ مگابایت. پیش از بازیابی، نسخه پشتیبان خودکار درون localStorage ذخیره می‌شود.</p>
  </div>
  <div class="card"><b>امنیت محلی (PIN)</b>
    <p class="info-note"><b>قفل پین (فقط UI):</b> ${pinSet ? 'فعال' : 'غیرفعال'} — فقط نمایش رابط کاربری را قفل می‌کند و داده را رمز نمی‌کند. <b>رمزنگاری داده‌ها (Vault):</b> ${Vault.active() ? 'فعال (AES-GCM)' : 'غیرفعال — برای محافظت واقعی از داده‌ها در برابر دسترسی محلی توصیه می‌شود آن را فعال کنید'}.</p>
    <div class="mt-8">
      <button type="button" data-action="vault-toggle">${Vault.active() ? 'خاموش کردن رمزنگاری داده‌ها' : 'رمزنگاری داده‌ها'}</button>
      <button type="button" data-action="set-pin">${pinSet ? 'تغییر پین' : 'فعال‌سازی پین'}</button>
      ${pinSet ? '<button type="button" class="d" data-action="remove-pin">حذف پین</button>' : ''}
    </div>
  </div>
  ${qList.length ? `<div class="card neg"><b>مدیریت رکوردهای قرنطینه (${qList.length})</b>
    <div class="mt-8">
      <button type="button" data-action="export-quarantine">خروجی JSON قرنطینه</button>
      <button type="button" class="d" data-action="clear-quarantine">پاک‌سازی لیست قرنطینه</button>
    </div></div>` : ''}
  <div class="card">
    <strong class="neg">منطقه خطر</strong><p class="info-note">همه داده‌های برنامه برای همیشه پاک می‌شود. پیش از آن پشتیبان بگیرید.</p><button type="button" class="d" data-action="wipe">پاک‌سازی کامل</button>
  </div>
  ${(() => {
    const logs = (DB.get().audit || []).slice(-30).reverse();
    let errLogs = [];
    try { errLogs = JSON.parse(localStorage.getItem(ERR_LOG_KEY) || '[]').slice(-20).reverse(); } catch (_) {}
    const errCard = errLogs.length ? `<div class="card"><details class="txf"><summary class="txf-toggle">گزارش خطاهای محلی (${errLogs.length})</summary>
    <div class="mt-8"><button type="button" class="d" data-action="clear-err-log">پاک‌سازی گزارش خطا</button></div>
    <div class="tw mt-8"><table><thead><tr><th scope="col">تاریخ</th><th scope="col">نوع</th><th scope="col">پیام</th></tr></thead><tbody>
    ${errLogs.map(x => `<tr><td data-latin>${esc(localStamp(x.at))}</td><td data-latin>${esc(x.kind)}</td><td>${esc(x.msg)}</td></tr>`).join('')}
    </tbody></table></div></details></div>` : '';
    return `<div class="card"><details class="txf"><summary class="txf-toggle">آخرین فعالیت‌ها (${logs.length} مورد اخیر از سقف ۵۰۰ رویداد)</summary>
    <div class="tw mt-8"><table><thead><tr><th scope="col">تاریخ</th><th scope="col">عملیات</th><th scope="col">جزئیات</th></tr></thead><tbody>
    ${logs.map(a => `<tr><td data-latin>${esc(localStamp(a.at))}</td><td data-latin>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join('') || '<tr><td colspan="3">موردی نیست</td></tr>'}
    </tbody></table></div></details></div>` + errCard;
  })()}`;
}

/* ===== صفحه اقساط ===== */
function instPage() {
  const opts = accOpts(false);
  const j = Calc.isoToJ(Calc.todayIso());
  const nq = Calc.normText(q);
  const list = Inst.all().filter(c => !nq || Calc.normText(c.title + ' ' + c.party + ' ' + c.number).includes(nq));
  const form = `<div class="card"><form class="f" data-submit="add-contract" data-preserve="contractForm">
    <div class="section-title form-span-all">مشخصات قرارداد</div>
    <label>عنوان<input name="title" maxlength="160" required></label>
    <label>طرف قرارداد<input name="party" maxlength="120"></label>
    <label>شماره قرارداد<input name="number" maxlength="80" data-latin></label>
    <label>جهت<select name="direction"><option value="receive">دریافت قسط (طلب من)</option><option value="pay">پرداخت قسط (بدهی من)</option></select></label>
    <div class="section-title form-span-all">مبالغ</div>
    <label>مبلغ کل (شامل سود)<input name="total" inputmode="numeric" required></label>
    <label>سود (اختیاری)<input name="profit" value="0" inputmode="numeric"></label>
    <label>پیش‌پرداخت<input name="prepay" value="0" inputmode="numeric"></label>
    <label>حساب ثبت پیش‌پرداخت<select name="prepayAccountId">${opts ? opts : '<option value="">ابتدا حساب بسازید</option>'}</select></label>
    <div class="section-title form-span-all">زمان‌بندی اقساط</div>
    <label>تعداد اقساط<input name="count" inputmode="numeric" required></label>
    <label>مبلغ هر قسط<input name="amount" inputmode="numeric" required></label>
    <label>تاریخ شروع<input name="startDate" value="${j}"></label>
    <label>اولین سررسید<input name="firstDue" value="${j}"></label>
    <label>دوره<select name="period">${Object.entries(Inst.PERIOD).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label>روز (دوره سفارشی)<input name="days" value="15" inputmode="numeric"></label>
    <label>توضیحات<input name="notes" maxlength="300"></label>
    <button type="submit" class="p">ایجاد قرارداد</button>
  </form><p class="info-note">در صورت ثبت پیش‌پرداخت مثبت، انتخاب حساب الزامی است تا تراکنش نقدی متناظر در دفتر کل ثبت شود.</p></div>`;
  const cards = list.map(c => {
    const x = Inst.sumC(c), open = openC === c.id;
    const st = Inst.contractStatus(c);
    const today = Calc.todayIso(), live = st === 'cancelled' ? [] : c.installments.filter(i => Inst.rem(i) > 0);
    const late = live.filter(i => i.due < today).length, next = live.slice().sort((a, b) => String(a.due).localeCompare(String(b.due)))[0];
    const lateSum = live.filter(i => i.due < today).reduce((t, i) => t + Inst.rem(i), 0);
    const hasActivePrepay = c.prepayRegistered !== false && DB.get().transactions.some(t => t.prepayOf === c.id && !t.voidedAt);
    return `<div class="card"><b>${esc(c.title)}</b> <small>${esc(c.party)} | ${c.direction === 'receive' ? 'دریافتی' : 'پرداختی'} | ${Inst.CONTRACT_STATUS_LABEL[st] || st}</small>
      ${late ? `<span class="st chip-bad">${late} قسط معوق</span>` : ''}
      <progress class="budget-progress" max="${x.paidCount + x.remCount || 1}" value="${x.paidCount}" aria-label="پیشرفت اقساط"></progress>
      <div><b>${x.paidCount}</b> از ${x.paidCount + x.remCount} قسط پرداخت شده</div>${lateSum ? `<div class="neg">مبلغ معوق: <b>${money(lateSum)}</b></div>` : ''}${next ? `<div>${next.due < today ? 'قدیمی‌ترین قسط معوق' : 'قسط بعدی'}: ${Calc.isoToJ(next.due)} — ${money(Inst.rem(next))}</div><button type="button" class="p inst-pay" data-action="pay-inst" data-id="${esc(c.id)}" data-n="${next.n}">${c.direction === 'receive' ? 'وصول' : 'پرداخت'} قسط ${next.n}</button>` : ''}
      ${c.profit ? `<div>سود قرارداد: ${money(c.profit)} | تحقق‌یافته: ${money(Inst.realized(c))}</div>` : ''}
      <div>پرداخت‌شده: ${money(x.paid)} (${x.paidCount} قسط) | مانده: <b class="${x.remaining ? 'neg' : 'pos'}">${money(x.remaining)}</b> (${x.remCount} قسط)</div>
      <div class="mt-6">
        <button type="button" data-action="toggle-contract" data-id="${esc(c.id)}">${open ? 'بستن' : 'جزئیات'}</button>
        <button type="button" data-action="edit-contract" data-id="${esc(c.id)}">ویرایش</button>
        ${c.prepayReceived === 0 || c.installments.some(i => i.discount) ? `<button type="button" data-action="reset-disc" data-id="${esc(c.id)}">حذف تخفیف‌ها</button>` : ''}
        <button type="button" class="d" data-action="del-contract" data-id="${esc(c.id)}">حذف</button>
        ${hasActivePrepay ? `<button type="button" class="d" data-action="void-prepay" data-id="${esc(c.id)}">ابطال پیش‌پرداخت</button>` : (c.prepay > 0 && c.prepayRegistered === false ? `<button type="button" class="g" data-action="register-prepay" data-id="${esc(c.id)}">ثبت مجدد پیش‌پرداخت</button>` : '')}
      </div>
      ${open ? contractDetail(c, opts, j) : ''}
    </div>`;
  }).join('');
  return form + (cards || '<div class="empty-cta"><p>هنوز قراردادی ثبت نشده است.</p><button type="button" class="p" data-action="scroll-form">ایجاد اولین قرارداد</button></div>');
}

function contractDetail(c, opts, j) {
  return `<div class="mt-10"><form class="f" data-submit="noop">
    <label>حساب پرداخت/دریافت<select id="payAcc">${opts}</select></label>
    <label>تاریخ شمسی<input id="payDate" value="${j}"></label>
    <button type="button" class="p" data-action="pay-multi" data-id="${esc(c.id)}">پرداخت چند قسط هم‌زمان</button>
    <button type="button" data-action="settle-c" data-id="${esc(c.id)}">تسویه زودتر با تخفیف</button>
  </form>
  ${instGroups(c)}</div>`;
}
function instGroups(c) {
  const today = Calc.todayIso();
  const row = i => `<div class="inst-row"><div><b>قسط ${i.n}</b><small>${Calc.isoToJ(i.due)}${i.penalty ? ' · جریمه ' + money(i.penalty) : ''}${Inst.paid(i) && Inst.rem(i) ? ' · پرداخت‌شده ' + money(Inst.paid(i)) : ''}</small></div><div class="inst-sum"><b>${money(Inst.rem(i) || i.amount)}</b>${UI.statusChip(Inst.status(i))}</div><div class="inst-act">${instActions(c, i)}</div>${(i.payments || []).filter(p => !p.voidedAt).map(p => `<div class="inst-pays"><small>پرداخت ${Calc.isoToJ(p.date)}: ${money(p.amount)}</small><button type="button" class="d" data-action="void-inst-pay" data-id="${esc(c.id)}" data-n="${i.n}" data-pid="${p.id}">ابطال</button></div>`).join('')}</div>`;
  const done = i => i.cancelled || Inst.rem(i) === 0;
  const late = c.installments.filter(i => !done(i) && i.due < today), soon = c.installments.filter(i => !done(i) && i.due >= today), past = c.installments.filter(done);
  const group = (title, list) => list.length ? `<h3 class="inst-h">${title} (${list.length})</h3>${list.map(row).join('')}` : '';
  return group('معوق', late) + group('پیش رو', soon) + (past.length ? `<details><summary class="inst-h">پرداخت‌شده و لغوشده (${past.length})</summary>${past.map(row).join('')}</details>` : '');
}
const pctx = () => ({ acc: $('#payAcc') ? $('#payAcc').value : '', date: $('#payDate') ? Calc.jToIso($('#payDate').value) : Calc.todayIso() });

/* ===== مطالبات و بدهی‌ها ===== */
function debtsPage() {
  const nq = Calc.normText(q);
  const tbl = k => `<div class="card tw debt-tbl"><b>${k === 'recv' ? 'مطالبات' : 'بدهی‌ها'}</b><table><thead><tr><th scope="col">طرف حساب</th><th scope="col">کل</th><th scope="col">${k === 'recv' ? 'دریافت‌شده' : 'پرداخت‌شده'}</th><th scope="col">مانده</th><th scope="col">سررسید</th><th scope="col">وضعیت</th><th scope="col"></th></tr></thead><tbody>${Debts.all(k).filter(d => !nq || Calc.normText(d.party).includes(nq)).map(d => `<tr><td>${esc(d.party)}${d.notes ? `<br><small>${esc(d.notes)}</small>` : ''}</td><td>${money(d.total)}</td><td>${money(Debts.paid(d))}</td><td>${money(Debts.rem(d))}</td><td>${d.due ? Calc.isoToJ(d.due) : '—'}</td><td>${UI.statusChip(Debts.status(d))}</td><td><button type="button" data-action="edit-debt" data-id="${d.id}">ویرایش</button> <button type="button" data-action="pay-debt" data-id="${d.id}">${k === 'recv' ? 'ثبت وصول' : 'ثبت پرداخت'}</button> ${Debts.rem(d) > 0 ? `<button type="button" data-action="copy-debt" data-id="${d.id}">کپی یادآوری</button> ` : ''}<button type="button" class="d" data-action="del-debt" data-id="${d.id}">حذف</button></td></tr>${(d.payments || []).map(p => `<tr><td colspan="6">پرداخت ${Calc.isoToJ(p.date)} — ${money(p.amount)} ${p.voidedAt ? '<span class="tag">ابطال‌شده</span>' : ''}</td><td>${!p.voidedAt ? `<button type="button" class="d" data-action="void-debt-pay" data-id="${d.id}" data-pid="${p.id}">ابطال پرداخت</button>` : ''}</td></tr>`).join('')}`).join('')}</tbody></table></div>`;
  return `<div class="card"><form class="f" data-submit="add-debt" data-preserve="debtForm">
    <label>نوع<select name="kind"><option value="recv">مطالبه (باید دریافت کنم)</option><option value="pay">بدهی (باید بپردازم)</option></select></label>
    <label>نام طرف حساب<input name="party" maxlength="120" required></label>
    <label>مبلغ کل<input name="total" inputmode="numeric" required></label>
    <label>تاریخ سررسید (اختیاری)<input name="due" placeholder="1405/10/01"></label>
    <label>حرکت نقدی همزمان<select name="cashAccountId"><option value="">— نقد تغییر نکند —</option>${accOpts(false)}</select></label><label>تاریخ دریافت/پرداخت وجه<input name="cashDate" data-date value="${jNow()}"></label>
    <label>توضیحات<input name="notes" maxlength="300"></label>
    <button type="submit" class="p">ثبت</button>
  </form>
  <p class="info-note">اگر حساب «حرکت نقدی همزمان» را انتخاب کنید، برای بدهی (وام) مبلغ به حساب واریز و برای مطالبه از حساب برداشت می‌شود. در غیر این صورت، فقط بدهی/مطالبه ثبت می‌شود و موجودی نقد تغییر نمی‌کند.</p>
  </div>${tbl('recv')}${tbl('pay')}`;
}

/* ===== گزارش‌ها ===== */
function repFilter() {
  const cv = s => { if (!s.trim()) return ''; const i = Calc.jToIso(s); if (!i) throw new Error('تاریخ فیلتر نامعتبر است'); return i; };
  return { from: cv(RF.from), to: cv(RF.to), type: RF.type, category: RF.category.trim(), accountId: RF.accountId, party: RF.party.trim(), status: RF.status.trim() };
}
function repSummary(r) {
  const items = (r.foot || []).map((v, i) => typeof v === 'number' ? `<div><small>جمع ${esc(r.cols[i])} · ${esc(r.title)}</small><b>${money(v)}</b></div>` : '').join('');
  return items ? `<div class="card"><div class="dash-mini-grid">${items}</div></div>` : '';
}

function reportsPage() {
  const sel = (n, o, blank) => `<select name="${esc(n)}">${blank ? '<option value="">' + esc(blank) + '</option>' : ''}${Object.entries(o).map(([k, v]) => `<option value="${esc(k)}" ${RF[n] === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  const accs = Object.fromEntries(Accounts.all(true).map(a => [a.id, a.name + (a.archived ? ' (بایگانی)' : '')]));
  let filterErr = '';
  try { lastRes = Rep.run(RF.id, repFilter()); }
  catch (e) { filterErr = e.message || 'خطا در فیلتر گزارش'; lastRes = { title: 'خطا در فیلتر', cols: ['پیام'], rows: [[filterErr]], foot: null }; }
  const r = lastRes, v = n => esc(RF[n]);
  return `<div class="card noprint"><form class="f" data-submit="apply-report">
    <label>گزارش${sel('id', Rep.LIST)}</label>
    <label>از تاریخ<input name="from" data-kind="date" data-optional="1" value="${v('from')}" placeholder="1405/01/01"></label>
    <label>تا تاریخ<input name="to" data-kind="date" data-optional="1" value="${v('to')}" placeholder="1405/12/29"></label>
    <label data-rf="type" ${Rep.uses(RF.id, 'type') ? '' : 'hidden'}>نوع تراکنش${sel('type', Tx.LABEL, 'همه')}</label>
    <label data-rf="category" ${Rep.uses(RF.id, 'category') ? '' : 'hidden'}>دسته‌بندی<input name="category" value="${v('category')}"></label>
    <label data-rf="accountId" ${Rep.uses(RF.id, 'accountId') ? '' : 'hidden'}>حساب${sel('accountId', accs, 'همه')}</label>
    <label data-rf="party" ${Rep.uses(RF.id, 'party') ? '' : 'hidden'}>شخص/شرکت<input name="party" value="${v('party')}"></label>
    <label data-rf="status" ${Rep.uses(RF.id, 'status') ? '' : 'hidden'}>وضعیت پرداخت<select name="status"><option value="">همه</option><option value="پرداخت نشده" ${RF.status === 'پرداخت نشده' ? 'selected' : ''}>پرداخت نشده</option><option value="پرداخت جزئی" ${RF.status === 'پرداخت جزئی' ? 'selected' : ''}>پرداخت جزئی</option><option value="پرداخت شده" ${RF.status === 'پرداخت شده' ? 'selected' : ''}>پرداخت شده</option><option value="سررسید گذشته" ${RF.status === 'سررسید گذشته' ? 'selected' : ''}>سررسید گذشته</option><option value="لغو شده" ${RF.status === 'لغو شده' ? 'selected' : ''}>لغو شده</option></select></label>
    <button type="submit" class="p">اعمال</button>
  </form>
  <div class="preset-row" role="group" aria-label="بازه‌های تاریخ آماده">
    <button type="button" data-action="rep-preset" data-id="today">امروز</button>
    <button type="button" data-action="rep-preset" data-id="7d">۷ روز اخیر</button>
    <button type="button" data-action="rep-preset" data-id="month">این ماه</button>
    <button type="button" data-action="rep-preset" data-id="year">امسال</button>
    <button type="button" data-action="rep-preset" data-id="clear">پاک‌کردن بازه</button>
  </div>
  ${filterErr ? `<div class="al-bad mt-8" role="alert">${esc(filterErr)}</div>` : ''}
  <details class="mt-8 exp"><summary>خروجی و ذخیره فیلتر</summary>
    <button type="button" data-action="print">چاپ / ذخیره PDF</button>
    <button type="button" data-action="exp-rep" data-kind="csv">CSV</button>
    <button type="button" data-action="exp-rep" data-kind="xlsx">اکسل (.xlsx)</button>
    <button type="button" data-action="save-filter">ذخیره فیلتر</button>
    ${savedFilters().map((x, n) => `<span><button type="button" data-action="use-filter" data-id="${n}">${esc(x.name)}</button><button type="button" data-action="del-filter" data-id="${n}" aria-label="حذف فیلتر ${esc(x.name)}">×</button></span>`).join('')}
  </details></div>
  ${periodSummary()}${chartsBlock()}${repSummary(r)}
  <div class="card">${RF.id === 'pl' ? '<small>سود اقساط و جریمه در این گزارش حساب نشده است.</small><br>' : ''}<b>${esc(r.title)}</b> <small>(${esc(DB.get().settings.unit)}) ${RF.from || RF.to ? '| بازه: ' + esc(RF.from || '…') + ' تا ' + esc(RF.to || '…') : ''}</small><div class="tw"><table><thead><tr>${r.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${repSlice(r).map(x => `<tr>${x.map(c => `<td>${esc(typeof c === 'number' ? shw(c) : c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${r.cols.length}">داده‌ای یافت نشد</td></tr>`}${r.foot ? `<tr>${r.foot.map(c => `<th scope="row">${esc(typeof c === 'number' ? shw(c) : c)}</th>`).join('')}</tr>` : ''}</tbody></table></div>${repPager(r)}</div>`;
}
function periodSummary() {
  const iso = x => (x ? (Calc.isValidIso(x) ? x : Calc.jToIso(x)) : '');
  const from = iso(RF.from), to = iso(RF.to);
  let i = 0, e = 0;
  for (const t of Calc.activeTx(DB.get().transactions)) {
    if ((from && t.date < from) || (to && t.date > to)) continue;
    if (t.type === 'income') i += t.amount; else if (t.type === 'expense') e += t.amount;
  }
  const cell = (label, n, cls) => `<div><small>${label}</small><b class="${cls}">${money(n)}</b></div>`;
  return `<div class="card"><small class="muted-note">${from || to ? 'بازه انتخاب‌شده' : 'همه زمان‌ها'}</small><div class="rep-sum">${cell('درآمد', i, 'pos')}${cell('هزینه', e, 'neg')}${cell('مانده', i - e, i >= e ? 'pos' : 'neg')}</div></div>`;
}
function expRep(kind) {
  if (!lastRes) return;
  const n = 'report-' + RF.id + '-' + Calc.todayIso();
  if (kind === 'csv') Backup.dl(n + '.csv', Rep.csv(lastRes), 'text/csv');
  else Backup.dl(n + '.xls', Rep.xls(lastRes), 'application/vnd.ms-excel');
}

/* ===== تقویم و اعلان‌ها ===== */
function calendarPage() {
  const g = Cal.grid(CAL.y, CAL.m), monthEnd = g.days[g.days.length - 1].iso;
  const ev = Cal.all(CAL.sel > monthEnd ? CAL.sel : monthEnd), by = {};
  ev.forEach(e => (by[e.date] = by[e.date] || []).push(e));
  const t = Calc.todayIso(), sel = by[CAL.sel] || [];
  /* P2-4: خانه‌های تقویم دکمه واقعی با aria-label و aria-pressed هستند */
  const cells = Array(g.offset).fill('<div></div>').concat(g.days.map(d => {
    const l = by[d.iso] || [];
    const jLabel = Calc.isoToJ(d.iso) + (l.length ? ` — ${l.length} رویداد` : '');
    return `<button type="button" class="c ${d.iso === t ? 'td' : ''} ${d.iso === CAL.sel ? 'sel' : ''}" data-action="cal-sel" data-date="${d.iso}" aria-label="${esc((d.d + ' ' + jLabel).replace(/\d/g, x => '۰۱۲۳۴۵۶۷۸۹'[x]))}" aria-pressed="${d.iso === CAL.sel}"><span>${d.d}</span><span>${l.slice(0, 4).map(e => `<span class="dot k-${e.kind}${e.projected ? ' proj' : ''}"></span>`).join('')}${l.length > 4 ? '+' : ''}</span></button>`;
  }));
  return `<div class="card cal-card"><button type="button" class="noprint" data-action="cal-today">امروز</button><div class="noprint flex-row-sm"><button type="button" data-action="cal-go" data-delta="-1">قبلی</button> <b>${Cal.MN[CAL.m - 1]} ${CAL.y}</b> <button type="button" data-action="cal-go" data-delta="1">بعدی</button></div>
    <div class="cal">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map(h => `<div class="h">${h}</div>`).join('')}${cells.join('')}</div>
    <small><span class="dot k-inst-in"></span> دریافت <span class="dot k-inst-out"></span> پرداخت (کم‌رنگ: برنامه‌ریزی‌شده یا پیش‌بینی)</small></div>
    <div class="card"><b>رویدادهای ${Calc.isoToJ(CAL.sel)}</b>${sel.length ? `<div class="tw"><table><thead><tr><th scope="col">نوع</th><th scope="col">عنوان</th><th scope="col">مبلغ</th><th scope="col"></th></tr></thead><tbody>${sel.map(e => `<tr><td>${Cal.KIND[e.kind]}${e.projected ? ' (پیش‌بینی)' : ''}</td><td>${esc(e.text)}</td><td>${money(e.amount)}</td><td>${e.pid ? `<button type="button" data-action="real-plan" data-id="${e.pid}">ثبت واقعی</button> <button type="button" class="d" data-action="del-plan" data-id="${e.pid}">حذف</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p>رویدادی در این روز نیست.</p>' + (n => n.length ? `<b>رویدادهای پیش رو</b>${n.map(e => `<div><button type="button" class="link-plain" data-action="cal-sel" data-date="${e.date}">${Calc.isoToJ(e.date)} — ${esc(e.text)} · ${money(e.amount)}</button></div>`).join('')}` : '')(ev.filter(e => e.date > CAL.sel).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5))}</div>
    <div class="card"><b>افزودن برنامه مالی</b><form class="f" data-submit="add-plan">
      <label>نوع<select name="kind"><option value="income">درآمد برنامه‌ریزی‌شده</option><option value="expense">هزینه برنامه‌ریزی‌شده</option></select></label>
      <label>عنوان<input name="title" maxlength="160" required></label>
      <label>مبلغ<input name="amount" inputmode="numeric" required></label>
      <label>تاریخ شمسی<input name="date" value="${Calc.isoToJ(CAL.sel)}"></label>
      <button type="submit" class="p">افزودن</button>
    </form>
    </div>
    <div class="card noprint"><button type="button" data-action="go" data-id="recurring">${UI.icon('repeat', 18)} مدیریت تراکنش‌های دوره‌ای</button></div>`;
}
function notifPage() {
  const n = Notif.build();
  return `<div class="card"><b>اعلان‌ها (${n.length})</b> <small>تنظیم روزهای هشدار در «تنظیمات و پشتیبان»</small></div>` +
    (n.map(x => { const card = `<button type="button" class="card al-${x.level} notif-item" data-action="go" data-id="${x.to}" data-find="${esc(x.find || '')}" data-date="${x.date || ''}">${esc(x.text)} ‹</button>`; const r = x.ref; return r ? `<div class="notif-row">${card}<button type="button" class="p notif-act" data-action="${r.a}" data-id="${esc(r.id)}"${r.n ? ` data-n="${r.n}"` : ''}>${r.t}</button></div>` : card; }).join('') || '<div class="card">اعلانی وجود ندارد.</div>');
}

/* ===== جستجوی سراسری و دسته‌بندی‌ها ===== */
function searchPage() {
  const g = Search.run(q);
  return `<div class="card"><b>نتایج جستجو برای «${esc(q)}»</b></div>` +
    (g.map(x => `<div class="card"><b>${x.title}</b> <small>(${x.items.length}${x.more ? '+' + x.more : ''})</small>${x.items.map(i => `<div><button type="button" class="link-plain" data-action="go" data-id="${i.page}" data-find="${esc(i.cmd ? '' : i.text)}"${i.tab ? ` data-tab="${esc(i.tab)}"` : ''} data-rec="${esc(i.id || '')}" data-date="${esc(i.date || '')}">${esc(i.text)}</button> <small>${esc(i.sub)}</small></div>`).join('')}</div>`).join('') || '<div class="card">نتیجه‌ای یافت نشد.</div>');
}
function catCard() {
  const blk = (k, t) => `<div class="my-6"><b>${t}</b><div>${Cats.get(k).map(c => `<span class="cat-tag">${esc(c)} <button type="button" class="cat-rm" data-action="rm-cat" data-kind="${k}" data-name="${esc(c)}" aria-label="حذف دسته ${esc(c)}">✕</button></span>`).join('')}</div>
    <form class="f" data-submit="add-cat" data-kind="${k}"><label>دسته جدید<input name="n" maxlength="80"></label><button type="submit">افزودن</button></form></div>`;
  return `<div class="card"><b>دسته‌بندی‌های مالی</b>${blk('income', 'درآمد')}${blk('expense', 'هزینه')}<small>حذف دسته روی تراکنش‌های قبلی اثری ندارد.</small></div>`;
}

/* ===== نمودارهای داشبورد ===== */
function chartsBlock() {
  const c = Dash.compare(), pct = (a, b) => b ? `<bdi dir="ltr">${Math.round((a - b) * 100 / Math.abs(b))}٪</bdi>` : '—';
  const range = Dash.getRange();
  const trend = dashSection('charts', 'روند درآمد و هزینه', true, `<div class="card"><div class="dash-range" role="group" aria-label="بازه نمودار">${[3,6,12].map(n => `<button type="button" data-action="dash-range" data-range="${n}" class="${range === n ? 'active' : ''}" aria-pressed="${range === n}">${n} ماه</button>`).join('')}</div><div class="dash-main-chart">${monthlyBarSvg(Dash.monthly(range))}</div><div class="dash-legend"><span><i class="legend-swatch legend-ok"></i> درآمد</span><span><i class="legend-swatch legend-bad"></i> هزینه</span></div></div>`);
  const row = (l, a, b) => `<tr><td>${l}</td><td>${money(a)}</td><td>${money(b)}</td><td>${pct(a, b)}</td></tr>`;
  const card = (t, h) => `<div class="card"><b>${t}</b><div class="mt-8">${h}</div></div>`;
  return trend + `<div class="charts-grid">
    ${card('تغییرات سرمایه (موجودی نقد پایان ماه)', Charts.line(Charts.capitalSeries(Dash.getRange())))}
    ${card('وضعیت اقساط', Charts.donut(Charts.installmentStatus()))}
    ${card('سهم دسته‌های هزینه', Charts.donut(Dash.categorySpend(Dash.getRange())))}
  </div>
  <div class="card tw"><b>عملکرد ماه جاری نسبت به مدت مشابه ماه قبل</b><table><thead><tr><th scope="col"></th><th scope="col">ماه جاری</th><th scope="col">ماه قبل (${c.prevKey})</th><th scope="col">تغییر</th></tr></thead><tbody>${row('درآمد', c.cur.i, c.prev.i)}${row('هزینه', c.cur.e, c.prev.e)}${row('سود/زیان عملیاتی', c.cur.n, c.prev.n)}</tbody></table></div>
  ${(() => {
    const [curY] = Calc.isoToJ(Calc.todayIso()).split('/').map(Number);
    const prevY = curY - 1;
    const sumY = y => {
      let i = 0, e = 0;
      for (const t of Calc.activeTx(DB.get().transactions)) {
        if (!t.date || t.date > Calc.todayIso()) continue;
        const ty = Number(Calc.isoToJ(t.date).slice(0, 4));
        if (ty !== y) continue;
        if (t.type === 'income') i = Calc.safeAdd(i, t.amount, 'درآمد مقایسه سالانه');
        else if (t.type === 'expense') e = Calc.safeAdd(e, t.amount, 'هزینه مقایسه سالانه');
      }
      return { i, e, n: Calc.safeSubtract(i, e, 'خالص مقایسه سالانه') };
    };
    const cy = sumY(curY), py = sumY(prevY);
    return `<div class="card tw"><b>مقایسه سال جاری (${curY}) با سال قبل (${prevY})</b><table><thead><tr><th scope="col"></th><th scope="col">سال ${curY}</th><th scope="col">سال ${prevY}</th><th scope="col">تغییر</th></tr></thead><tbody>${row('درآمد', cy.i, py.i)}${row('هزینه', cy.e, py.e)}${row('سود/زیان عملیاتی', cy.n, py.n)}</tbody></table></div>`;
  })()}`;
}

/* ===== سرمایه و دارایی ===== */
function capitalPage() {
  const s = Capital.summary();
  const assets = DB.get().assets;
  const opts = accOpts(false);
  const j = Calc.isoToJ(Calc.todayIso());
  const nonCashTypes = Object.entries(Capital.ATYPES).filter(([k]) => !['cash', 'bank'].includes(k));
  return `<div class="grid">
    <div class="kpi"><small>نقد و حساب‌ها</small><b>${money(s.cash)}</b></div>
    ${s.goals ? `<div class="kpi"><small>اهداف پس‌انداز</small><b>${money(s.goals)}</b></div>` : ''}
    <div class="kpi"><small>دارایی‌های غیرنقدی</small><b>${money(s.assets)}</b></div>
    <div class="kpi"><small>مطالبات + اقساط دریافتنی</small><b class="pos">${money(s.recv)}</b></div>
    <div class="kpi"><small>بدهی‌ها + اقساط پرداختنی</small><b class="neg">${money(s.liab)}</b></div>
    <div class="kpi"><small>ارزش خالص</small><b>${money(s.netWorth)}</b></div>
  </div>${s.partialHistorical ? '<p class="info-note">برخی دارایی‌ها یا اهداف قدیمی فاقد تاریخچه ارزش‌گذاری روزانه هستند و در گزارش‌های گذشته ممکن است مقدار فعلی نمایش داده شود.</p>' : ''}
  <div class="card"><b>ثبت حرکت سرمایه</b>
    <form class="f" data-submit="add-capital">
      <label>نوع<select name="cap">${Object.entries(Capital.CAP).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>مبلغ<input name="amount" inputmode="numeric" required></label>
      <label>حساب<select name="accountId">${opts}</select></label>
      <label>تاریخ<input name="date" value="${j}"></label>
      <button type="submit" class="p">ثبت</button>
    </form></div>
  <div class="card"><b>دارایی غیرنقدی جدید</b>
    <form class="f" data-submit="add-asset" data-preserve="assetForm">
      <label>عنوان<input name="title" maxlength="120" required></label>
      <label>نوع<select name="type">${nonCashTypes.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>ارزش اولیه<input name="initial" value="0" inputmode="numeric"></label>
      <label>ارزش فعلی<input name="current" value="0" inputmode="numeric"></label>
      <label>تاریخ<input name="date" value="${j}"></label>
      <label>پرداخت از حساب<select name="payAccountId"><option value="">— کم نشود (از قبل داشته‌ام) —</option>${opts}</select></label>
      <button type="submit" class="p">افزودن دارایی</button>
    </form>
    <p class="info-note">اگر همین حالا خریده‌اید، حساب پرداخت را انتخاب کنید تا «ارزش اولیه» از آن کم شود و ارزش خالص دو بار حساب نشود.</p>
    <p class="info-note">دارایی‌های نقدی و بانکی برای جلوگیری از شمارش مضاعف باید در بخش «حساب‌ها» ثبت شوند و از جمع دارایی‌های غیرنقدی مستثنی هستند.</p>
  </div>
  <div class="card tw"><b>دارایی‌ها</b>${assets.length ? `<table><thead><tr><th scope="col">عنوان</th><th scope="col">نوع</th><th scope="col">اولیه</th><th scope="col">فعلی</th><th scope="col">سود/زیان</th><th scope="col"></th></tr></thead><tbody>
  ${assets.map(a => `<tr><td>${esc(a.title)}</td><td>${esc(Capital.ATYPES[a.type] || a.type)}</td><td>${money(a.initial)}</td><td>${money(a.current)}</td><td class="${Capital.pl(a) >= 0 ? 'pos' : 'neg'}">${money(Capital.pl(a))}</td>
    <td><button type="button" data-action="set-asset-val" data-id="${esc(a.id)}">تغییر ارزش</button> <button type="button" class="d" data-action="del-asset" data-id="${esc(a.id)}">حذف</button></td></tr>`).join('')}
  </tbody></table>${assets.filter(a => Array.isArray(a.history) && a.history.length >= 2).map(a => `<div class="mt-8"><small>روند ارزش «${esc(a.title)}»</small>${Charts.line(a.history.map(h => ({ label: Calc.isoToJ(h.date), value: h.value })))}</div>`).join('')}` : '<div class="empty-cta"><p>هنوز دارایی غیرنقدی ثبت نشده است. از بخش «+ دارایی جدید» ملک، خودرو، طلا یا سایر دارایی‌ها را ثبت کنید.</p></div>'}</div>${goalsCard()}`;
}

/* ===== دسترسی سریع با نقش dialog، تله فوکوس، Escape و قفل اسکرول (P2-3) ===== */
function aboutPage() {
  return `<div class="card"><b>مدیریت سرمایه (Capital Manager)</b>
    <p>برنامه مدیریت مالی شخصی و کسب‌وکار با تقویم شمسی: حساب‌ها، درآمد و هزینه، اقساط، مطالبات و بدهی‌ها، سرمایه و گزارش‌ها.</p>
    <p>نسخه برنامه: <b data-latin dir="ltr" id="appVersion">${APP_VERSION}</b></p>
    <button type="button" class="p" data-action="check-update">بررسی به‌روزرسانی</button>
    <p id="updateStatus" class="info-note" role="status"></p>
  </div>
  <div class="card"><b>ارتباط با توسعه‌دهنده</b>
    <p>پیشنهاد یا گزارش خطا را به این نشانی بفرستید. شماره نسخه را هم بنویسید.</p>
    <p><a href="mailto:${DEV_EMAIL}?subject=${encodeURIComponent('Capital Manager ' + APP_VERSION)}" data-latin dir="ltr">${DEV_EMAIL}</a></p>
  </div>
  <div class="card"><b>داده‌ها و امنیت</b>
    <p>اطلاعات مالی فقط روی همین دستگاه و مرورگر ذخیره می‌شود و به سروری فرستاده نمی‌شود.</p>
    <p>پاک کردن داده‌های مرورگر، اطلاعات برنامه را هم حذف می‌کند. مرتب پشتیبان بگیرید.</p>
    <p>پین فقط صفحه را قفل می‌کند. برای محافظت از خود داده‌ها، رمزنگاری را فعال کنید. رمز فراموش‌شده قابل بازیابی نیست.</p>
    <button type="button" data-action="go" data-id="settings">پشتیبان‌گیری و تنظیمات امنیت</button>
    <p class="info-note">قلم برنامه: وزیرمتن (مجوز OFL).</p>
  </div>`;
}

function quickMenu() {
  const T = [
    ['income', 'arrowDown', 'ok', 'درآمد جدید', 'پول تازه، مثل حقوق'],
    ['expense', 'arrowUp', 'bad', 'هزینه جدید', 'خرج کردن پول'],
    ['deposit', 'arrowDown', 'n', 'واریز', 'اصلاح موجودی، بدون درآمد'],
    ['withdraw', 'arrowUp', 'n', 'برداشت', 'اصلاح موجودی، بدون هزینه'],
    ['transfer', 'swap', 'n', 'انتقال بین حساب‌ها', 'جابه‌جایی پول خودتان'],
    ['debt', 'users', 'ok', 'مطالبه یا بدهی', 'طلب یا قرض']
  ];
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-labelledby', 'qm-title');
  const prevFocus = document.activeElement;
  const close = () => { ov.remove(); UI.unlockScroll(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (_) {} };
  ov.innerHTML = `<div class="pk" role="document"><div class="grab"></div><b id="qm-title">دسترسی سریع</b><div class="qa">${T.map(t => `<button type="button" data-q="${t[0]}"><span class="chip ${t[2]}">${UI.icon(t[1], 20)}</span>${t[3]}<small>${t[4]}</small></button>`).join('')}</div><div class="modal-actions"><button type="button" class="flex-1" data-close>بستن</button></div></div>`;
  UI.lockScroll();
  document.body.appendChild(ov);
  UI.trapFocus(ov);
  ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); close(); } });
  ov.onclick = ev => {
    if (ev.target === ov || ev.target.closest('[data-close]')) return close();
    const b = ev.target.closest('button[data-q]');
    if (!b) return;
    close();
    quickDo(b.dataset.q);
  };
  const first = ov.querySelector('button[data-q]');
  if (first) first.focus();
}
function quickDo(k) {
  if (['income', 'expense', 'deposit', 'withdraw'].includes(k)) return quickTx(k);
  if (k === 'transfer') return quickTransfer();
  if (k === 'debt') return quickDebt();
}
function needAcc() { if (Accounts.active().length) return false; toast('ابتدا یک حساب فعال بسازید'); go('accounts'); return true; }
// تغییر نوع تراکنش بدون از دست رفتن مقادیر فرم (دسته‌بندی برای هر نوع جداست)
function addTypeTabs(form, type) {
  const box = document.createElement('div');
  box.className = 'tx-tabs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'نوع تراکنش');
  for (const k of ['expense', 'income', 'deposit', 'withdraw']) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tab = k; b.textContent = Tx.LABEL[k]; b.setAttribute('aria-pressed', String(k === type));
    b.onclick = () => {
      if (k === type) return;
      const values = Object.fromEntries(new FormData(form));
      delete values.category;
      form.querySelector('[data-x]').click();
      if (form.isConnected) return;
      quickTx(k, values);
      document.querySelector('.tx-tabs [aria-pressed="true"]')?.focus();
    };
    box.append(b);
  }
  form.querySelector('#ask-title').after(box);
}
async function quickTx(type, preset = {}) {
  if (needAcc()) return;
  const basic = type === 'income' || type === 'expense';
  const fields = [{ name: 'amount', label: 'مبلغ', kind: 'money' }, { name: 'title', label: 'عنوان' }, { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }, { name: 'accountId', label: 'حساب', kind: 'select', options: accList() }];
  if (basic) fields.push({ name: 'category', label: 'دسته‌بندی', kind: 'select', optional: true, options: [['', 'بدون دسته']].concat(Cats.get(type).map(c => [c, c])) });
  fields.push({ name: 'ref', label: 'شماره پیگیری (اختیاری)', optional: true }, { name: 'tags', label: 'برچسب‌ها (اختیاری، با ویرگول جدا کنید)', optional: true });
  fields.forEach(f => {
    if (preset[f.name] == null) return;
    if (f.kind === 'select') f.options = [...f.options].sort((a, b) => (b[0] === preset[f.name]) - (a[0] === preset[f.name]));
    else f.value = String(preset[f.name]);
  });
  const shown = UI.ask('ثبت ' + Tx.LABEL[type] + ' جدید', fields, async r => {
    await Tx.add({ type, title: r.title.trim(), amount: Calc.parseMoney(r.amount), date: Calc.jToIso(r.date), accountId: r.accountId, toAccountId: '', category: r.category || '', ref: String(r.ref || '').trim(), tags: r.tags || '' });
    toast('ثبت شد'); render();
  }, true);
  addTypeTabs([...document.querySelectorAll('.ov form')].pop(), type);
  const res = await shown;
  if (res && res.again) return quickTx(type, { date: res.date, accountId: res.accountId, category: res.category });
}
async function quickTransfer() {
  if (needAcc()) return;
  await UI.ask('انتقال بین حساب‌ها', [{ name: 'amount', label: 'مبلغ', kind: 'money' }, { name: 'from', label: 'از حساب', kind: 'select', options: accList() }, { name: 'to', label: 'به حساب', kind: 'select', options: accList() }, { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }], async r => { await Tx.add({ type: 'transfer', title: 'انتقال بین حساب‌ها', amount: Calc.parseMoney(r.amount), date: Calc.jToIso(r.date), accountId: r.from, toAccountId: r.to, category: '', ref: '' }); toast('ثبت شد'); render(); });
}
async function quickDebt() {
  const opts = [['', '— نقد تغییر نکند —']].concat(accList());
  await UI.ask('مطالبه یا بدهی جدید', [{ name: 'kind', label: 'نوع', kind: 'select', options: [['recv', 'مطالبه (باید دریافت کنم)'], ['pay', 'بدهی (باید بپردازم)']] }, { name: 'party', label: 'نام طرف حساب' }, { name: 'total', label: 'مبلغ کل', kind: 'money' }, { name: 'cashDate', label: 'تاریخ دریافت/پرداخت وجه', kind: 'date', value: jNow() }, { name: 'due', label: 'سررسید (اختیاری)', kind: 'date', optional: true }, { name: 'cashAccountId', label: 'حرکت نقدی همزمان', kind: 'select', optional: true, options: opts }], async r => {
    let due = '';
    if (r.due.trim()) { due = Calc.jToIso(r.due); if (!due) throw new Error('تاریخ نامعتبر است'); }
    const cashOpts = r.cashAccountId ? { accountId: r.cashAccountId, date: Calc.jToIso(r.cashDate) } : null;
    await Debts.add(r.kind, r.party, Calc.parseMoney(r.total), due, '', cashOpts);
    toast('ثبت شد'); render();
  });
}


const GROUPS = { installments: ['installments', 'debts', 'recurring', 'calendar'], accounts: ['accounts', 'capital', 'budget'] };
function groupTabs() {
  const g = Object.values(GROUPS).find(x => x.includes(page));
  return g ? `<nav class="grp noprint" aria-label="بخش‌های مرتبط">${g.map(p => `<button type="button" data-action="go" data-id="${p}"${p === page ? ' aria-current="page"' : ''}>${({ debts: 'بدهی و طلب', recurring: 'دوره‌ای', calendar: 'تقویم' })[p] || PAGES[p]}</button>`).join('')}</nav>` : '';
}
const PAGES = { budget: 'بودجه',
  dashboard: 'داشبورد',
  transactions: 'تراکنش‌ها',
  debts: 'مطالبات و بدهی‌ها',
  installments: 'اقساط',
  capital: 'سرمایه و دارایی‌ها',
  calendar: 'تقویم مالی', recurring: 'تراکنش‌های دوره‌ای',
  notifications: 'اعلان‌ها',
  reports: 'گزارش‌ها',
  accounts: 'حساب‌ها',
  settings: 'تنظیمات و پشتیبانی',
  about: 'درباره ما'
};
(function () {
  const h = (location.hash || '').slice(1);
  if (PAGES[h]) page = h;
})();

/* P-02: صفحه‌بندی ۱۰۰تایی؛ خروجی فایل و چاپ کامل می‌ماند */
var REP_PAGE = 0, REP_KEY = '', REP_PRINT = false;
function repSlice(r) {
  const key = r.title + '|' + r.rows.length + '|' + JSON.stringify(r.rows[0] || '');
  if (key !== REP_KEY) { REP_KEY = key; REP_PAGE = 0; }
  return REP_PRINT ? r.rows : r.rows.slice(REP_PAGE * 100, (REP_PAGE + 1) * 100);
}
function repPager(r) {
  const n = Math.ceil(r.rows.length / 100);
  if (REP_PRINT || n < 2) return '';
  const btn = (step, label, off) => `<button type="button" data-action="rep-page" data-step="${step}"${off ? ' disabled' : ''}>${label}</button>`;
  return `<div class="noprint">${btn(-1, 'قبلی', REP_PAGE === 0)} <span>صفحه ${REP_PAGE + 1} از ${n}</span> ${btn(1, 'بعدی', REP_PAGE >= n - 1)}</div>`;
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeprint', () => { if (page === 'reports') { REP_PRINT = true; render(); } });
  window.addEventListener('afterprint', () => { if (REP_PRINT) { REP_PRINT = false; render(); } });
}

/* نمایش زمان ISO به وقت محلی و تاریخ شمسی */
function localStamp(iso) {
  const d = new Date(iso || '');
  if (isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return Calc.isoToJ(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/* فقط «پرداخت» در ردیف می‌ماند؛ عملیات فرعی داخل منوی ⋯ */
function instActions(c, i) {
  if (i.cancelled) return '';
  const open = Inst.rem(i) > 0;
  const btn = (action, label, cls) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-action="${action}" data-id="${esc(c.id)}" data-n="${i.n}">${label}</button>`;
  const more = [btn('pen-inst', 'جریمه'), i.penalty ? btn('clear-pen', 'حذف جریمه') : '', open ? btn('due-inst', 'تغییر سررسید') : '', open ? btn('canc-inst', 'لغو', 'd') : ''].join('');
  return (open ? btn('pay-inst', 'پرداخت', 'p') : '') + `<details class="inst-more"><summary aria-label="عملیات بیشتر قسط ${i.n}">⋯</summary><div>${more}</div></details>`;
}

const FILTERS_KEY = 'capital-manager-report-filters';
let memFilters = [];
function savedFilters() {
  try {
    const disk = JSON.parse(localStorage.getItem(FILTERS_KEY) || 'null');
    const ok = v => (Array.isArray(v) ? v.filter(x => x && x.name && x.f) : []);
    if (typeof Vault !== 'undefined' && Vault.active()) {
      // با Vault، فیلترها (که ممکن است نام شخص داشته باشند) روی دیسک نمی‌مانند
      if (disk) { memFilters = ok(disk); localStorage.removeItem(FILTERS_KEY); }
      return memFilters;
    }
    return ok(disk);
  } catch (_) { return []; }
}
function storeFilters(list) {
  if (typeof Vault !== 'undefined' && Vault.active()) { memFilters = list.slice(-8); return; }
  try { localStorage.setItem(FILTERS_KEY, JSON.stringify(list.slice(-8))); }
  catch (_) { throw new Error('ذخیره فیلتر ناموفق بود'); }
}

/* پیشنهاد تراکنش تکراری: همان نوع، عنوان و مبلغ در دست‌کم ۳ ماه، از جمله ماه قبل، و هنوز ثبت‌نشده در این ماه */
function recurringSuggestions() {
  const today = Calc.todayIso(), cur = Calc.isoToJ(today).slice(0, 7);
  const [y, m] = cur.split('/').map(Number);
  const last = m === 1 ? (y - 1) + '/12' : y + '/' + String(m - 1).padStart(2, '0');
  const groups = new Map();
  // موردی که در دوره‌ای‌ها یا برنامه‌ها هست دوباره پیشنهاد نمی‌شود تا دو بار ثبت نشود
  const known = new Set([...(DB.get().recurring || []), ...(DB.get().planned || []).filter(p => !p.done)].map(x => String(x.title).trim()));
  for (const t of Calc.activeTx(DB.get().transactions)) {
    if ((t.type !== 'income' && t.type !== 'expense') || !t.title || t.date > today) continue;
    const key = JSON.stringify([t.type, t.title, t.amount]);
    const g = groups.get(key) || { months: new Set(), tx: t };
    g.months.add(Calc.isoToJ(t.date).slice(0, 7));
    if (t.date >= g.tx.date) g.tx = t;
    groups.set(key, g);
  }
  return [...groups.values()].filter(g => g.months.size >= 3 && g.months.has(last) && !g.months.has(cur) && !known.has(g.tx.title.trim())).map(g => g.tx).slice(0, 3);
}
function recurringSuggestionsCard() {
  const list = recurringSuggestions();
  if (!list.length) return '';
  return `<div class="card"><b>تراکنش‌های تکراری این ماه</b>${list.map(t => `<div class="mt-8">${esc(t.title)} - <span class="rec-amt">${money(t.amount)}</span> <button type="button" data-action="rec-add" data-id="${esc(t.id)}">ثبت</button></div>`).join('')}</div>`;
}

const DASH_KEY = 'capital-manager-dash-sections';
function dashSections() {
  try { return JSON.parse(localStorage.getItem(DASH_KEY) || '{}') || {}; } catch (_) { return {}; }
}
function dashSection(id, title, open, body) {
  const saved = dashSections()[id];
  return `<details class="dash-sec" data-sec="${id}" ${(saved === undefined ? open : saved) ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
}
