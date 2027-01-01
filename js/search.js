/* جستجوی سراسری: تراکنش‌ها، درآمدها، هزینه‌ها، قراردادها، اقساط، حساب‌ها و اشخاص/شرکت‌ها */
const Search = (() => {
  const norm = Calc.normText;
  const MAX_GROUP_ITEMS = 30;
  let _cacheEpoch = -1;
  let _txIndex = [];

  const fmtAmount = n => (typeof shw === 'function' ? shw : Calc.fmt)(n);

  function buildTxIndex(state, accName) {
    const sorted = Tx.sorted(false);
    return sorted.map(t => {
      const jalali = Calc.isoToJ(t.date);
      const label = Tx.LABEL[t.type] || '';
      const fromName = accName(t.accountId);
      const toName = t.toAccountId ? accName(t.toAccountId) : '';
      const tags = Array.isArray(t.tags) ? t.tags.join(' ') : '';
      const hay = norm([t.title, t.category, t.ref, tags, jalali, fromName, toName, label].join(' '));
      return {
        tx: t,
        amount: t.amount,
        hay,
        item: {
          id: t.id,
          text: t.title + ' - ' + label,
          get sub() { return jalali + ' | ' + fmtAmount(t.amount) + ' | ' + fromName; },
          page: 'transactions'
        }
      };
    });
  }

  function getTxIndex(state, accName) {
    const epoch = typeof DB.getCacheEpoch === 'function' ? DB.getCacheEpoch() : -1;
    if (epoch < 0 || epoch !== _cacheEpoch) {
      _txIndex = buildTxIndex(state, accName);
      _cacheEpoch = epoch;
    }
    return _txIndex;
  }

  function matches(q, num, amount, ...fields) {
    if (num !== null && amount === num) return true;
    for (let i = 0; i < fields.length; i++) {
      if (norm(fields[i]).includes(q)) return true;
    }
    return false;
  }

  /* دستورهای سریع: [عنوان، کلیدواژه‌ها، صفحه، زبانه تنظیمات] */
  const COMMANDS = [
    ['ثبت تراکنش جدید', 'افزودن هزینه درآمد', 'transactions'],
    ['قرارداد اقساط جدید', 'افزودن قسط وام', 'installments'],
    ['مطالبه یا بدهی جدید', 'افزودن طلب', 'debts'],
    ['حساب‌ها', 'افزودن حساب موجودی', 'accounts'],
    ['گزارش‌ها', 'گزارش خروجی', 'reports'],
    ['تقویم مالی', 'سررسید', 'calendar'],
    ['تراکنش‌های دوره‌ای', 'تکرار ماهانه', 'recurring'],
    ['مدیریت بودجه و دسته‌ها', 'برچسب', 'settings', 'دسته‌ها'],
    ['پشتیبان‌گیری و بازیابی', 'خروجی backup', 'settings', 'پشتیبان'],
    ['امنیت و رمز', 'PIN قفل رمزنگاری', 'settings', 'امنیت'],
    ['اندازه متن و ظاهر', 'تنظیمات فونت', 'settings', 'عمومی']
  ];

  function run(raw) {
    const q = norm(raw).trim();
    if (!q) return [];

    const digits = q.replace(/[,٬\s]/g, '');
    const num = /^\d+$/.test(digits) ? parseInt(digits, 10) : null;
    const S = DB.get();
    const accNames = new Map((S.accounts || []).map(a => [a.id, a.name || '—']));
    const accName = id => accNames.get(id) || '—';

    const groups = [];
    const push = (title, items) => {
      if (items.length) {
        groups.push({
          title,
          items: items.slice(0, MAX_GROUP_ITEMS),
          more: Math.max(0, items.length - MAX_GROUP_ITEMS)
        });
      }
    };

    push('دستورها', q.length < 2 ? [] : COMMANDS
      .filter(c => norm(c[0] + ' ' + c[1]).includes(q))
      .map(c => ({ text: c[0], sub: 'دستور', page: c[2], tab: c[3], cmd: true })));

    const txIndex = getTxIndex(S, accName);
    const txMatched = txIndex.filter(entry => (num !== null && entry.amount === num) || entry.hay.includes(q));
    push('درآمدها', txMatched.filter(e => e.tx.type === 'income').map(e => e.item));
    push('هزینه‌ها', txMatched.filter(e => e.tx.type === 'expense').map(e => e.item));
    push('تراکنش‌ها', txMatched.filter(e => e.tx.type !== 'income' && e.tx.type !== 'expense').map(e => e.item));

    const contracts = (S.contracts || [])
      .filter(c => matches(q, num, c.total, c.title, c.party, c.number, c.notes))
      .map(c => ({ id: c.id, text: c.title, sub: c.party + ' | ' + fmtAmount(c.total), page: 'installments' }));
    push('قراردادها', contracts);

    const ins = [];
    (S.contracts || []).forEach(c => {
      (c.installments || []).forEach(i => {
        const dueJ = Calc.isoToJ(i.due);
        const st = Inst.status(i);
        if (matches(q, num, i.amount, c.title, c.party, dueJ, st)) {
          ins.push({
            id: c.id,
            text: c.title + ' - قسط ' + i.n,
            sub: dueJ + ' | مانده ' + fmtAmount(Inst.rem(i)) + ' | ' + st,
            page: 'installments'
          });
        }
      });
    });
    push('اقساط', ins);

    const accMatched = [];
    (S.accounts || []).forEach(a => {
      const bal = Accounts.balance(a);
      if (matches(q, num, bal, a.name)) {
        accMatched.push({
          text: a.name + (a.archived ? ' (بایگانی)' : ''),
          sub: 'موجودی ' + fmtAmount(bal),
          page: 'accounts'
        });
      }
    });
    push('حساب‌ها', accMatched);

    const parties = Object.create(null);
    (S.contracts || []).forEach(c => {
      if (c.party) (parties[c.party] = parties[c.party] || { c: 0, d: 0 }).c++;
    });
    (S.debts || []).forEach(d => {
      if (d.party) (parties[d.party] = parties[d.party] || { c: 0, d: 0 }).d++;
    });
    push(
      'اشخاص و شرکت‌ها',
      Object.entries(parties)
        .filter(([name]) => matches(q, num, -1, name))
        .map(([name, v]) => ({
          text: name,
          sub: v.c + ' قرارداد | ' + v.d + ' مطالبه/بدهی',
          page: v.c ? 'installments' : 'debts'
        }))
    );

    push(
      'مطالبات و بدهی‌ها',
      (S.debts || [])
        .filter(d => matches(q, num, d.total, d.party, d.notes, d.due ? Calc.isoToJ(d.due) : ''))
        .map(d => ({
          id: d.id,
          text: (d.kind === 'recv' ? 'مطالبه: ' : 'بدهی: ') + d.party,
          sub: 'مانده ' + fmtAmount(Debts.rem(d)),
          page: 'debts'
        }))
    );

    push(
      'دارایی‌ها',
      (S.assets || [])
        .filter(a => matches(q, num, a.current, a.title, a.notes))
        .map(a => ({ text: a.title, sub: 'ارزش فعلی ' + fmtAmount(a.current), page: 'capital' }))
    );

    push(
      'اهداف پس‌انداز',
      (S.goals || [])
        .filter(g => matches(q, num, g.target, g.title))
        .map(g => ({ text: g.title, sub: fmtAmount(g.saved) + ' از ' + fmtAmount(g.target), page: 'capital' }))
    );

    const planned = (S.planned || [])
      .filter(p => !p.done && matches(q, num, p.amount, p.title))
      .map(p => ({ id: p.id, date: p.date, text: p.title, sub: Calc.isoToJ(p.date) + ' | ' + fmtAmount(p.amount), page: 'calendar' }));
    const recurring = (S.recurring || [])
      .filter(r => matches(q, num, r.amount, r.title, r.category))
      .map(r => ({ date: r.nextDate, text: r.title + ' (دوره‌ای)', sub: Calc.isoToJ(r.nextDate) + ' | ' + fmtAmount(r.amount), page: 'recurring' }));
    push('برنامه‌ها و دوره‌ای‌ها', planned.concat(recurring));

    return groups;
  }

  return { norm, run, clearCache: () => { _cacheEpoch = -1; _txIndex = []; } };
})();
