/* مطالبات (recv) و بدهی‌ها (pay)؛ وصول/پرداخت اصل، درآمد یا هزینه نیست */
const Debts = (() => {
  const paid = (d, asOf = Calc.todayIso()) => Calc.safeSum((d.payments || []).filter(p => p && !p.voidedAt && (!p.date || p.date <= asOf)), p => p.amount, 'جمع پرداخت‌های بدهی/مطالبه');
  const totalPaid = d => Calc.safeSum((d.payments || []).filter(p => p && !p.voidedAt), p => p.amount, 'جمع کل پرداخت‌های بدهی/مطالبه');
  const rem = d => {
    const totalPaid = Calc.safeSum((d.payments || []).filter(p => p && !p.voidedAt), p => p.amount, 'جمع کل پرداخت‌های بدهی/مطالبه');
    if (totalPaid > d.total) throw new Error('یکپارچگی مالی نقض شده است: مجموع پرداخت‌ها از اصل بدهی/مطالبه بیشتر است.');
    return Calc.safeSubtract(d.total, totalPaid, 'مانده بدهی/مطالبه');
  };
  const status = d => rem(d) === 0 ? (d.kind === 'recv' ? 'وصول شده' : 'پرداخت شده') : d.due && d.due < Calc.todayIso() ? 'سررسید گذشته' : paid(d) > 0 ? 'پرداخت/وصول جزئی' : (d.kind === 'recv' ? 'وصول نشده' : 'پرداخت نشده');
  const all = k => DB.get().debts.filter(d => !k || d.kind === k);

  const pushAudit = (s, action, detail) => DB.pushAudit(s, action, detail);

  /* P0-9: گزینه اختیاری cashOpts = { accountId, date } برای ثبت همزمان حرکت نقدی (مثلاً دریافت وام → واریز به حساب) */
  function add(kind, party, total, due, notes, cashOpts) {
    const cleanParty = Calc.trimLimit(party, 120);
    if (!cleanParty) throw new Error('نام طرف حساب الزامی است');
    if (!['recv','pay'].includes(kind)) throw new Error('نوع بدهی یا مطالبه نامعتبر است');
    if (due && !Calc.isValidIso(due)) throw new Error('تاریخ سررسید نامعتبر است');
    if (!(Number.isSafeInteger(total) && total > 0)) throw new Error('مبلغ نامعتبر است');
    const cleanNotes = Calc.trimLimit(notes || '', 300);
    return DB.commitWithLock(s => {
      const id = DB.uid();
      let cashTxId = null;
      if (cashOpts && cashOpts.accountId) {
        const txDate = cashOpts.date || Calc.todayIso();
        if (!Calc.isValidIso(txDate)) throw new Error('تاریخ حرکت نقدی نامعتبر است');
        Accounts.assertActive(s, cashOpts.accountId);
        // بدهی جدید با حرکت نقدی: دریافت وام (deposit)؛ مطالبه جدید با حرکت نقدی: پرداخت قرض (withdraw)
        if (kind === 'recv') Accounts.assertCanDebit(cashOpts.accountId, total, txDate);
        cashTxId = DB.uid();
        s.transactions.push({
          id: cashTxId,
          seq: DB.nextSeq(s),
          createdAt: new Date().toISOString(),
          type: kind === 'pay' ? 'deposit' : 'withdraw',
          title: (kind === 'pay' ? 'دریافت وجه بدهی: ' : 'پرداخت وجه مطالبه: ') + cleanParty,
          amount: total,
          date: txDate,
          accountId: cashOpts.accountId,
          category: kind === 'pay' ? 'بدهی‌ها' : 'مطالبات',
          ref: '',
          debtOf: id,
          debtKind: kind,
          debtCashRole: 'principal'
        });
      }
      s.debts.push({
        id, kind, party: cleanParty, total, due: due || '', notes: cleanNotes,
        payments: [], cashTxId: cashTxId || undefined,
        cashTxAccountId: cashTxId && cashOpts ? cashOpts.accountId : undefined
      });
      pushAudit(s, 'debt.add', `${kind} | ${cleanParty} | ${total}${cashTxId ? ' | cash' : ''}`);
    });
  }

  /* ثبت پرداخت جزئی/کامل + تراکنش دفتر کل در یک عملیات اتمیک */
  function pay(id, amount, accountId, date) {
    return DB.commitWithLock(s => {
      const d = s.debts.find(x => x.id === id); if (!d) throw new Error('مورد یافت نشد');
      if (!(Number.isSafeInteger(amount) && amount > 0)) throw new Error('مبلغ نامعتبر است');
      if (!Calc.isValidIso(date)) throw new Error('تاریخ شمسی نامعتبر است');
      if (date > Calc.todayIso()) throw new Error('پرداخت یا وصول با تاریخ آینده مجاز نیست؛ در تاریخ واقعی ثبت کنید.');
      Accounts.assertActive(s, accountId);
      if (amount > rem(d)) throw new Error('مبلغ بیشتر از مانده است');
      if (d.kind === 'pay') Accounts.assertCanDebit(accountId, amount, date);
      const txId = DB.uid();
      const paymentId = DB.uid();
      d.payments.push({ id: paymentId, date, amount, txId, accountId });
      s.transactions.push({
        id: txId,
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: d.kind === 'recv' ? 'recv_in' : 'pay_out',
        title: (d.kind === 'recv' ? 'وصول از ' : 'پرداخت به ') + d.party,
        amount, date, accountId,
        category: d.kind === 'recv' ? 'مطالبات' : 'بدهی‌ها',
        ref: '',
        demo: !!d.demo,
        debtPaymentId: paymentId,
        debtPaymentOf: d.id,
        debtKind: d.kind
      });
      pushAudit(s, 'debt.pay', `${d.party} | ${amount}`);
    });
  }

  /* P1-3: ثبت ردپای ویرایش (مقدار قبلی و جدید + updatedAt) */
  const update = (id, p) => DB.commitWithLock(s => {
    const d = s.debts.find(x => x.id === id); if (!d) throw new Error('مورد یافت نشد');
    const cleanParty = Calc.trimLimit(p.party, 120);
    if (!cleanParty) throw new Error('نام طرف حساب الزامی است');
    if (p.due && !Calc.isValidIso(p.due)) throw new Error('تاریخ سررسید نامعتبر است');
    if (!(Number.isSafeInteger(p.total) && p.total > 0)) throw new Error('مبلغ نامعتبر است');
    if (p.total < totalPaid(d)) throw new Error('مبلغ کل نمی‌تواند کمتر از مبلغ پرداخت‌شده باشد');
    if (p.notes !== undefined) d.notes = Calc.trimLimit(p.notes, 300);
    const before = `${d.party}/${d.total}/${d.due || ''}`;
    const cash = d.cashTxId && s.transactions.find(t => t.id === d.cashTxId);
    if (d.cashTxId && (!cash || cash.voidedAt || cash.debtOf !== d.id || cash.type !== (d.kind === 'pay' ? 'deposit' : 'withdraw') || cash.amount !== d.total || (d.cashTxAccountId && cash.accountId !== d.cashTxAccountId))) {
      throw new Error('تراکنش اصل بدهی/مطالبه قابل تأیید نیست؛ برای جلوگیری از تغییر تراکنش نامرتبط، ویرایش متوقف شد.');
    }
    d.party = cleanParty;
    d.total = p.total;
    if (cash && !cash.voidedAt) cash.amount = p.total;
    d.due = p.due || '';
    if (p.notes != null) d.notes = Calc.trimLimit(p.notes, 300);
    d.updatedAt = new Date().toISOString();
    const after = `${d.party}/${d.total}/${d.due || ''}`;
    pushAudit(s, 'debt.update', `${before} ← ${after}`);
  });

  /* P5-2: حذف بدهی دارای حرکت نقدی اولیه (cashTxId/debtOf) باید تراکنش نقدی مرتبط را اتمیک ابطال کند */
  const remove = id => DB.commitWithLock(s => {
    const d = s.debts.find(x => x.id === id);
    if (d && d.payments.some(p => !p.voidedAt)) throw new Error('مورد دارای پرداخت فعال است و قابل حذف نیست');
    const today = Calc.todayIso();
    if (d && d.cashTxId) {
      const cash = s.transactions.find(t => t.id === d.cashTxId);
      if (!cash || cash.debtOf !== d.id || cash.type !== (d.kind === 'pay' ? 'deposit' : 'withdraw') || cash.amount !== d.total || (d.cashTxAccountId && cash.accountId !== d.cashTxAccountId)) {
        throw new Error('تراکنش اصل بدهی/مطالبه قابل تأیید نیست؛ هیچ تراکنشی ابطال نشد.');
      }
    }
    const ownedCash = d && d.cashTxId ? s.transactions.find(t => t.id === d.cashTxId) : null;
    const unexpected = s.transactions.find(t => !t.voidedAt && t.debtOf === id && (!d || t.id !== d.cashTxId));
    if (unexpected) throw new Error('تراکنش نقدی دیگری به این بدهی/مطالبه نسبت داده شده است؛ حذف متوقف شد.');
    if (ownedCash && !ownedCash.voidedAt) {
      ownedCash.voidedAt = today;
      ownedCash.voidReason = 'ابطال خودکار هنگام حذف بدهی/مطالبه';
    }
    s.debts = s.debts.filter(x => x.id !== id);
    if (d) pushAudit(s, 'debt.remove', `${d.kind} | ${d.party} | ${d.total}`);
  });

  const remaining = k => Calc.safeSum(all(k), d => rem(d), 'جمع مانده بدهی‌ها و مطالبات');
  const alerts = days => {
    const cfgDays = days == null ? (DB.get().settings.alertDays == null ? 7 : DB.get().settings.alertDays) : days;
    const t = Calc.todayIso(), lim = Calc.addDays(t, cfgDays);
    const o = all().filter(d => rem(d) > 0 && d.due);
    return { overdue: o.filter(d => d.due < t), soon: o.filter(d => d.due >= t && d.due <= lim) };
  };

  function voidPay(debtId, payId, reason) {
    return DB.commitWithLock(s => {
      const d = s.debts.find(x => x.id === debtId); if (!d) throw new Error('مورد یافت نشد');
      const p = (d.payments || []).find(x => x.id === payId); if (!p) throw new Error('پرداخت یافت نشد');
      if (p.voidedAt) throw new Error('این پرداخت قبلاً ابطال شده است');
      const tx = p.txId && s.transactions.find(t => t.id === p.txId);
      if (p.txId && (!tx || tx.type !== (d.kind === 'recv' ? 'recv_in' : 'pay_out') || tx.amount !== p.amount || tx.date !== p.date || (p.accountId && tx.accountId !== p.accountId) || (tx.debtPaymentOf && tx.debtPaymentOf !== d.id) || (tx.debtPaymentId && tx.debtPaymentId !== p.id))) {
        throw new Error('تراکنش مرتبط متعلق به این پرداخت نیست؛ هیچ تراکنشی ابطال نشد.');
      }
      p.voidedAt = Calc.todayIso();
      p.voidReason = Calc.trimLimit(reason || 'ابطال توسط کاربر', 200);
      if (tx && !tx.voidedAt) { tx.voidedAt = p.voidedAt; tx.voidReason = p.voidReason; }
      pushAudit(s, 'debt.voidPay', `${d.party} | ${p.amount} | ${p.voidReason}`);
    });
  }

  // با تغییر نام طرف حساب، عنوان تراکنش‌های مرتبط هم اصلاح می‌شود
  function updateAndRetitle(id, data) {
    const old = (DB.get().debts.find(d => d.id === id) || {}).party;
    const retitle = res => {
      const d = DB.get().debts.find(x => x.id === id);
      if (!d || !old || d.party === old) return res;
      return DB.commitWithLock(s => s.transactions.forEach(t => {
        if ((t.id === d.cashTxId || t.debtPaymentOf === d.id) && t.title && t.title.endsWith(': ' + old)) t.title = t.title.slice(0, -old.length) + d.party;
      }));
    };
    const res = update(id, data);
    return res && typeof res.then === 'function' ? res.then(retitle) : retitle(res);
  }
  return { paid, rem, status, all, add, pay, update: updateAndRetitle, remove, remaining, alerts, voidPay };
})();
