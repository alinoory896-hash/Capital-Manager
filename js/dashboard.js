/* داشبورد: همه ارقام از داده‌های ثبت‌شده و فعال محاسبه می‌شوند */
const Dash = (() => {
  let range = 6;
  const setRange = n => { if ([3, 6, 12].includes(Number(n))) range = Number(n); };
  const getRange = () => range;
  function monthKeys(n) {
    const [jy, jm] = Calc.monthKey(Calc.todayIso()).split('/').map(Number);
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      let y = jy, m = jm - i;
      while (m <= 0) { m += 12; y--; }
      out.push(y + '/' + String(m).padStart(2, '0'));
    }
    return out;
  }
  function stats() {
    const s = DB.get(), cur = Calc.monthKey(Calc.todayIso());
    const today = Calc.todayIso();
    const active = Calc.activeTx(s.transactions).filter(t => t.date <= today);
    let inc = 0, exp = 0, mi = 0, me = 0;
    // یک پیمایش با محاسبهٔ یک‌بارهٔ کلید ماه، به‌جای چهار filter مستقل.
    for (const t of active) {
      if (t.type !== 'income' && t.type !== 'expense') continue;
      const isCurrentMonth = t.date && Calc.monthKey(t.date) === cur;
      if (t.type === 'income') {
        inc = Calc.safeAdd(inc, t.amount, 'جمع درآمد داشبورد');
        if (isCurrentMonth) mi = Calc.safeAdd(mi, t.amount, 'درآمد ماه جاری داشبورد');
      } else {
        exp = Calc.safeAdd(exp, t.amount, 'جمع هزینه داشبورد');
        if (isCurrentMonth) me = Calc.safeAdd(me, t.amount, 'هزینه ماه جاری داشبورد');
      }
    }
    const capital = Calc.safeSum(s.accounts, x => Accounts.balance(x), 'جمع موجودی داشبورد');
    const k = Inst.summary();
    const realizedProfit = Calc.safeSum(s.contracts, c => Inst.realized(c), 'جمع سود تحقق‌یافته');
    return { ...k, nw: Capital.summary(), capital, inc, exp, net: Calc.safeSubtract(inc, exp, 'خالص درآمد داشبورد'), mi, me, mnet: Calc.safeSubtract(mi, me, 'خالص ماهانه داشبورد'), realizedProfit };
  }
  const MK = new Map(); // تبدیل تاریخ تابع خالص است؛ نتیجه برای هر روز یک بار
  const monthOf = iso => MK.get(iso) || (MK.set(iso, Calc.monthKey(iso)), MK.get(iso));
  function monthly(n) {
    const today = Calc.todayIso();
    const byMonth = new Map();
    const active = Calc.activeTx(DB.get().transactions);
    for (let idx = 0; idx < active.length; idx++) {
      const t = active[idx];
      if (t.date > today) continue;
      const k = monthOf(t.date);
      let row = byMonth.get(k);
      if (!row) { row = { k, i: 0, e: 0 }; byMonth.set(k, row); }
      if (t.type === 'income') row.i = Calc.safeAdd(row.i, t.amount, 'درآمد ماهانه');
      else if (t.type === 'expense') row.e = Calc.safeAdd(row.e, t.amount, 'هزینه ماهانه');
    }
    return monthKeys(n).map(k => byMonth.get(k) || { k, i: 0, e: 0 });
  }
  /* مقایسه ماه جاری تا امروز با همان تعداد روز از ماه قبل */
  function compare() {
    const today = Calc.todayIso();
    const cur = Calc.monthKey(today), [y, m] = cur.split('/').map(Number);
    const prev = m === 1 ? (y - 1) + '/12' : y + '/' + String(m - 1).padStart(2, '0');
    const c = { i: 0, e: 0 }, p = { i: 0, e: 0 };
    const day = Number(Calc.isoToJ(today).slice(8)), monthEnd = day === Calc.monthDaysJ(y, m); // روز آخر ماه: کل ماه قبل
    const active = Calc.activeTx(DB.get().transactions);
    for (let idx = 0; idx < active.length; idx++) {
      const t = active[idx];
      if (t.date > today || (t.type !== 'income' && t.type !== 'expense')) continue;
      const k = Calc.monthKey(t.date);
      if (k === cur) { const key = t.type === 'income' ? 'i' : 'e'; c[key] = Calc.safeAdd(c[key], t.amount, 'مقایسه ماه جاری'); }
      else if (k === prev && (monthEnd || Number(Calc.isoToJ(t.date).slice(8)) <= day)) { const key = t.type === 'income' ? 'i' : 'e'; p[key] = Calc.safeAdd(p[key], t.amount, 'مقایسه ماه قبل'); }
    }
    return { cur: { ...c, n: Calc.safeSubtract(c.i, c.e, 'خالص ماه جاری') }, prev: { ...p, n: Calc.safeSubtract(p.i, p.e, 'خالص ماه قبل') }, prevKey: prev };
  }
  function categorySpend(monthCount = range) {
    const keys = new Set(monthKeys(monthCount));
    const map = new Map();
    for (const t of Calc.activeTx(DB.get().transactions)) {
      if (t.type !== 'expense' || !t.date || t.date > Calc.todayIso() || !keys.has(Calc.monthKey(t.date))) continue;
      const label = String(t.category || 'بدون دسته').slice(0, 80);
      map.set(label, Calc.safeAdd(map.get(label) || 0, t.amount, 'هزینه دسته داشبورد'));
    }
    return [...map].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }
  function commitments(days = 30) {
    const today = Calc.todayIso(), end = Calc.addDays(today, days), out = [];
    const add = (date, title, amount, kind, page, act) => { if (date && date <= end && Number.isSafeInteger(amount) && amount > 0) out.push({ date, title, amount, kind: date < today ? 'معوق · ' + kind : kind, page, ...act }); };
    for (const c of Inst.all()) if (c.direction === 'pay') for (const i of (c.installments || [])) if (!i.cancelled) add(i.due, c.title + ' · قسط ' + i.n, Inst.rem(i), 'قسط', 'installments', { act: 'pay-inst', id: c.id, n: i.n });
    for (const d of Debts.all('pay')) add(d.due, d.party, Debts.rem(d), 'بدهی', 'debts', { act: 'pay-debt', id: d.id });
    for (const p of (DB.get().planned || [])) if (!p.done && p.kind === 'expense') add(p.date, p.title, p.amount, 'برنامه‌ریزی', 'calendar', { act: 'real-plan', id: p.id });
    for (const r of (DB.get().recurring || [])) {
      if (r.kind !== 'expense') continue;
      const day = r.day || (r.nextDate ? Number(Calc.isoToJ(r.nextDate).slice(8)) : 0);
      for (let d = r.nextDate, k = 0; d && d <= end && k < 600; d = Savings.nextDate(d, r.period, day), k++) add(d, r.title, r.amount, 'تکرارشونده', 'recurring', k ? null : { act: 'record-recurring', id: r.id }); // فقط دوره اول قابل ثبت است
    }
    out.sort((a, b) => a.date.localeCompare(b.date));
    return out;
  }
  return { stats, monthly, compare, setRange, getRange, categorySpend, commitments };
})();
