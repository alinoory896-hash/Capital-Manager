const payFields = () => [{ name: 'acc', label: 'حساب وصول/پرداخت', kind: 'select', options: Accounts.active().map(a => [a.id, a.name]) }, { name: 'd', label: 'تاریخ', kind: 'date', value: Calc.isoToJ(Calc.todayIso()) }];
/* ===== عملیات واکشی فایل / بازیابی / پاک‌سازی ===== */
async function restoreFile(inp) {
  const file = inp.files && inp.files[0];
  if (!file) return;
  const cur = DB.get();
  const msg = `بازیابی فایل «${file.name}»\n\nتعداد رکوردهای فعلی:\n• حساب‌ها: ${cur.accounts.length}\n• تراکنش‌ها: ${cur.transactions.length}\n• قراردادها: ${cur.contracts.length}\n• دارایی‌ها: ${cur.assets.length}\n• بدهی‌ها: ${cur.debts.length}\n\nداده‌های فعلی جایگزین می‌شوند و به‌عنوان Snapshot تازه نگه داشته می‌شوند. ادامه می‌دهید؟`;
  if (!(await UI.confirm('بازیابی پشتیبان', msg, 'بازیابی', true))) { inp.value = ''; return; }
  try {
    if (file.size && file.size > Backup.MAX_IMPORT_BYTES) {
      throw new Error('حجم فایل پشتیبان بیش از حد مجاز (۵۰ مگابایت) است');
    }
    let password = '';
    const peek = await file.text();
    let isEnc = false;
    try { const parsedPeek = JSON.parse(peek); isEnc = !!(parsedPeek && parsedPeek._encrypted === true); } catch (_) {}
    if (isEnc) {
      const r = await UI.ask('رمز پشتیبان رمزگذاری‌شده', [{ name: 'pw', label: 'رمز عبور', kind: 'password' }]);
      if (!r || !r.pw) { inp.value = ''; return; }
      password = r.pw;
    }
    await Backup.importJSON(file, password, peek);
    toast('بازیابی با موفقیت انجام شد');
    inp.value = '';
    render();
  } catch (e) {
    toast(e.message || 'خطا در بازیابی');
    inp.value = '';
  }
}
async function wipe() {
  if (!(await UI.confirm('پاک‌سازی کامل', 'همه اطلاعات پاک می‌شود. این کار بازگشت‌ناپذیر است.', 'ادامه', true))) return;
  const r = await UI.ask('تأیید نهایی', [{ name: 'w', label: 'برای تأیید بنویسید: حذف', value: '' }]);
  if (!r || String(r.w || '').trim() !== 'حذف') { toast('تأیید نشد'); return; }

  // تغییر وضعیت Vault و جایگزینی دیتابیس زیر یک قفل بین‌تب انجام می‌شود.
  await DB.withVaultLock(async () => {
    const sensitiveKeys = getVaultKeys();
    if (Vault.active()) {
      await Vault.disable(null, sensitiveKeys, async () => {
        if (typeof IDBStore !== 'undefined' && IDBStore && IDBStore.isSupported()) {
          const synced = await DB.syncToIDB();
          if (synced !== true) throw new Error('همگام‌سازی داده‌های رمزنگاری‌شده پیش از پاک‌سازی تأیید نشد.');
        }
      });
    }

    // داخل قفل از replace استفاده می‌کنیم تا قفل تو در تو ایجاد نشود.
    await DB.replace(DB.empty());
    try { localStorage.removeItem(FILTERS_KEY); localStorage.removeItem(DASH_ORDER_KEY); localStorage.removeItem(DASH_KEY); } catch (_) {}
    memFilters = [];
    // مقادیر موقت نمایشی (جستجو، فیلترها) هم از حافظه پاک می‌شوند
    q = ''; EDIT = null; TXPAGE = 0; openC = null; lastRes = null;
    TXF = { type: '', accountId: '', sort: 'newest', minAmt: '', maxAmt: '', from: '', to: '' };
    RF = { id: 'income', from: '', to: '', type: '', category: '', accountId: '', party: '', status: '' };
    if (typeof document !== 'undefined' && document.querySelector('#search')) document.querySelector('#search').value = '';
    const emptyState = DB.get();
    for (const name of ['accounts','transactions','contracts','assets','debts','planned','audit','goals','recurring']) {
      if (!Array.isArray(emptyState[name]) || emptyState[name].length !== 0) throw new Error('تأیید خالی‌شدن داده‌های ' + name + ' ناموفق بود.');
    }

    // فقط کلیدهای امنیتی/داده‌ای حذف می‌شوند؛ ترجیحات ظاهری و حریم خصوصی حفظ می‌شوند.
    const isSecurityMetadata = k => k === DB.AUTOSNAP_KEY || k === PIN_KEY || k === ERR_LOG_KEY ||
      k === PIN_LOCK_KEY || k.startsWith('capital-manager-pin-') ||
      k === 'capital-manager-vault-lock' || k.startsWith('capital-manager-vault-lock-') ||
      k.startsWith(DB.KEY + '-corrupt-');
    const extraKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && isSecurityMetadata(key)) extraKeys.push(key);
    }
    for (const key of extraKeys) {
      localStorage.removeItem(key);
      if (localStorage.getItem(key) !== null) throw new Error('حذف کلید امنیتی در localStorage تأیید نشد: ' + key);
    }

    if (typeof IDBStore !== 'undefined' && IDBStore && IDBStore.isSupported()) {
      const existing = await IDBStore.keys();
      const revKey = DB.KEY + ':rev';
      const revision = Number.isSafeInteger(emptyState.rev) ? emptyState.rev : 0;
      const keep = new Set([DB.KEY, revKey]);
      const removeKeys = existing.filter(key => !keep.has(key));
      const payload = JSON.stringify(emptyState);
      if (typeof IDBStore.replaceMany === 'function') {
        const ok = await IDBStore.replaceMany([{ key: DB.KEY, value: payload }, { key: revKey, value: revision }], removeKeys);
        if (ok !== true) throw new Error('تراکنش اتمیک پاک‌سازی IndexedDB تأیید نشد.');
      } else {
        // Fallback فقط با بررسی صریح نتیجه و read-back؛ هر شکست، موفقیت را متوقف می‌کند.
        if ((await IDBStore.set(DB.KEY, payload)) !== true) throw new Error('ذخیره دیتابیس خالی در IndexedDB ناموفق بود.');
        if ((await IDBStore.set(revKey, revision)) !== true) throw new Error('ذخیره Revision پاک‌سازی ناموفق بود.');
        for (const key of removeKeys) if ((await IDBStore.remove(key)) !== true) throw new Error('حذف کلید IndexedDB ناموفق بود: ' + String(key));
      }
      const after = await IDBStore.keys();
      const leaked = after.filter(key => !keep.has(key));
      if (leaked.length) throw new Error('کلیدهای اضافی پس از پاک‌سازی در IndexedDB باقی مانده‌اند: ' + leaked.join(', '));
      const stored = await IDBStore.get(DB.KEY);
      let parsed;
      try { parsed = JSON.parse(stored); } catch (_) { throw new Error('داده خالی ذخیره‌شده در IndexedDB قابل خواندن نیست.'); }
      if (!parsed || parsed.rev !== revision || ['accounts','transactions','contracts','assets','debts','planned','audit','goals','recurring'].some(name => !Array.isArray(parsed[name]) || parsed[name].length)) {
        throw new Error('Read-back دیتابیس خالی در IndexedDB با وضعیت مورد انتظار مطابقت ندارد.');
      }
      if (await IDBStore.get(revKey) !== revision) throw new Error('Read-back Revision پس از پاک‌سازی ناموفق بود.');
    }
    DB.notifyVaultChanged(false);
  });

  toast('همه داده‌ها با موفقیت پاک شد');
  render();
}

/* ===== نگاشت صریح رویدادها (جایگزین کامل handlerهای قدیمی و window.*) (P2-7) ===== */
const ACTIONS = {
  'rep-page': el => { REP_PAGE += Number(el.dataset.step); render(); },
  'go': (el, e) => {
    e.preventDefault(); const find = el.dataset.find, { rec, date, id: to } = el.dataset;
    if (to === 'installments' && rec) openC = rec;
    if (to === 'calendar' && date) { const [y, m] = Calc.isoToJ(date).split('/').map(Number); CAL = { y, m, sel: date }; }
    if (to === 'transactions' && rec) {
      TXF = { type: '', accountId: '', sort: 'newest', minAmt: '', maxAmt: '', from: '', to: '' };
      const at = Tx.sorted(SHOW_VOIDED).findIndex(t => t.id === rec); if (at >= 0) TXPAGE = Math.floor(at / TXPAGE_SIZE);
    }
    if (el.dataset.tab) SET_TAB = el.dataset.tab;
    go(to);
    if (el.dataset.tab) setTimeout(() => {
      const card = [...document.querySelectorAll('#view > .card:not([hidden])')].find(c => (c.querySelector('h2, h3, b') || c).textContent.includes('بودجه'));
      if (card) card.scrollIntoView({ block: 'start' });
    }, 100);
    if (!find) return;
    const key = UI.faStr(find.replace(/^(مطالبه|بدهی): /, '').split(' - ')[0]);
    setTimeout(() => {
      const own = rec && document.querySelector('#view [data-id="' + CSS.escape(rec) + '"]');
      const hit = (own && own.closest('tr, .tx-item, .card')) || [...document.querySelectorAll('#view tbody tr, #view .card b')].find(x => UI.faStr(x.textContent).includes(key));
      if (!hit) return;
      hit.tabIndex = -1; hit.classList.add('found-hit'); hit.scrollIntoView({ block: 'center' }); hit.focus({ preventScroll: true });
      /* نتیجه جستجوی تراکنش: اگر قابل ویرایش است، فرم همان رکورد باز می‌شود */
      const edit = to === 'transactions' && rec && document.querySelector('#view [data-action="edit-tx"][data-id="' + CSS.escape(rec) + '"]');
      if (edit) edit.click();
    }, 100);
  },
  'hide-backup': () => { try { localStorage.setItem(BACKUP_SNOOZE, String(Date.now() + 7 * 86400000)); } catch (_) {} render(); },
  'cal-today': () => { const t = Calc.todayIso(), [y, m] = Calc.isoToJ(t).split('/').map(Number); CAL = { y, m, sel: t }; render(); },
  'dash-range': el => { Dash.setRange(el.dataset.range); render(); },
  'quick-menu': () => quickMenu(),
  'dash-move': el => { dashMove(el.dataset.id, Number(el.dataset.step)); render(); },
  'clear-err-log': () => { try { localStorage.removeItem(ERR_LOG_KEY); } catch (err) { console.warn('err-log clear failed:', err); } toast('گزارش خطا پاک شد'); render(); },
  'add-amt-chip': el => {
    const chips = el.closest && el.closest('.amt-chips');
    const wrap = (chips && chips.previousElementSibling) || (el.closest && el.closest('label'));
    const inp = (wrap && wrap.querySelector('input')) || document.getElementById('txAmountInp');
    if (!inp) return;
    const add = Number(el.dataset.amt) || 0;
    const cur = Calc.parseMoney(inp.value) || 0;
    const next = Math.max(0, cur + add);
    inp.value = next ? String(next) : '';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.focus();
  },
  'toggle-hc': () => {
    const next = getTheme() === 'hc' ? 'light' : 'hc';
    setThemePreference(next);
    toast(next === 'hc' ? 'حالت کنتراست بالا فعال شد' : 'حالت کنتراست بالا غیرفعال شد');
    render();
  },
  'acc-open': el => { ACC_VIEW = el.dataset.id; render(); window.scrollTo(0, 0); },
  'acc-back': () => { ACC_VIEW = null; render(); },
  'menu': (el, e) => { e.preventDefault(); openMenu(); },
  'void-tx': el => UI.confirm('ابطال تراکنش', 'این تراکنش ابطال و اثر آن از موجودی حساب برگردانده می‌شود. ادامه می‌دهید؟', 'ابطال', true).then(ok => ok && safe(async () => {
    const id = el.dataset.id;
    await Tx.voidTx(id, 'حذف توسط کاربر');
    render();
    if (typeof UI.toastAction === 'function' && typeof Tx.unvoid === 'function') {
      UI.toastAction('تراکنش ابطال شد', 'بازگردانی', () => safe(async () => {
        await Tx.unvoid(id);
        toast('تراکنش بازگردانی شد');
        render();
      }), 6500);
    } else {
      toast('تراکنش ابطال شد');
    }
  })),
  'clear-tx-filter': () => { TXF = { type: '', accountId: '', sort: 'newest', minAmt: '', maxAmt: '', from: '', to: '' }; TXPAGE = 0; render(); },
  'edit-tx': el => { EDIT = el.dataset.id; render(); scrollTo(0, 0); },
  'cancel-edit-tx': () => { EDIT = null; render(); },
  'tx-prev': () => { TXPAGE = Math.max(0, TXPAGE - 1); render(); },
  'tx-next': el => { TXPAGE = Math.min(Number(el.dataset.max || 0), TXPAGE + 1); render(); },
  'wipe': () => safe(async () => wipe()),
  'del-acc': el => UI.confirm('حذف حساب', 'این حساب حذف شود؟ (حساب دارای تراکنش حذف نمی‌شود)', 'حذف', true).then(ok => ok && safe(async () => { await Accounts.remove(el.dataset.id); toast('حذف شد'); render(); })),
  'rename-acc': el => safe(async () => {
    const a = DB.get().accounts.find(x => x.id === el.dataset.id); if (!a) return;
    await UI.ask('تغییر نام حساب', [{ name: 'n', label: 'نام جدید', value: a.name }], async r => { await Accounts.rename(a.id, r.n); toast('نام تغییر کرد'); render(); });
  }),
  'archive-acc': el => safe(async () => {
    const flag = el.dataset.flag === '1';
    await Accounts.archive(el.dataset.id, flag);
    toast(flag ? 'حساب بایگانی شد' : 'حساب بازگردانی شد');
    render();
  }),
  'toggle-contract': el => { openC = openC === el.dataset.id ? null : el.dataset.id; render(); },
  'del-contract': el => UI.confirm('حذف قرارداد', 'قرارداد و اقساط آن حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => { await Inst.remove(el.dataset.id); toast('حذف شد'); render(); })),
  'void-prepay': el => UI.confirm('ابطال پیش‌پرداخت', 'تراکنش پیش‌پرداخت ابطال شود و مبلغ به مانده قرارداد اضافه شود؟', 'ابطال', true).then(ok => ok && safe(async () => { await Inst.voidPrepay(el.dataset.id, 'ابطال پیش‌پرداخت توسط کاربر'); toast('پیش‌پرداخت ابطال شد'); render(); })),
  'register-prepay': el => safe(() => UI.ask('ثبت مجدد پیش‌پرداخت', [
    { name: 'acc', label: 'حساب', kind: 'select', options: accList() },
    { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }
  ], async r => { await Inst.registerPrepay(el.dataset.id, r.acc, Calc.jToIso(r.date)); toast('پیش‌پرداخت ثبت شد'); render(); })),
  'scroll-form': () => {
    const f = document.querySelector('#view form[data-submit="add-contract"]') || document.querySelector('#view form');
    if (!f) return;
    const box = f.closest && f.closest('details.box');
    if (box) box.open = true;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const first = f.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled])');
    if (first) try { first.focus({ preventScroll: true }); } catch (_) {}
  },
  'pay-multi': el => safe(async () => {
    await UI.ask('پرداخت چند قسط', [{ name: 'a', label: 'مبلغ کل (بر اساس قدیمی‌ترین سررسید توزیع می‌شود)', kind: 'money' }], async r => { const p = pctx(); await Inst.pay(el.dataset.id, Calc.parseMoney(r.a), p.acc, p.date); render(); });
  }),
  'settle-c': el => safe(async () => {
    await UI.ask('تسویه زودتر از موعد', [{ name: 'a', label: 'مبلغ تخفیف تسویه', kind: 'money', value: '0', allowZero: true }], async r => { const p = pctx(); await Inst.settle(el.dataset.id, Calc.parseMoney(r.a || '0'), p.acc, p.date); render(); });
  }),
  'pay-inst': el => safe(async () => {
    const n = Number(el.dataset.n);
    const c = Inst.all().find(x => x.id === el.dataset.id), i = c && c.installments.find(x => x.n === n);
    await UI.ask('پرداخت قسط ' + n, [{ name: 'a', label: 'مبلغ', kind: 'money', value: i ? String(Inst.rem(i)) : '' }, ...payFields()], async r => { await Inst.pay(el.dataset.id, Calc.parseMoney(r.a), r.acc, Calc.jToIso(r.d), n); render(); });
  }),
  'pen-inst': el => safe(async () => {
    const n = Number(el.dataset.n);
    await UI.ask('جریمه دیرکرد قسط ' + n, [{ name: 'a', label: 'مبلغ جریمه', kind: 'money' }], async r => { await Inst.penalty(el.dataset.id, n, Calc.parseMoney(r.a)); render(); });
  }),
  'void-goal-tx': el => UI.confirm('ابطال تراکنش پس‌انداز', 'موجودی حساب و هدف برمی‌گردد. ادامه می‌دهید؟', 'ابطال', true).then(ok => ok && safe(async () => { await Savings.voidTx(el.dataset.id); render(); })),
  'reset-disc': el => UI.confirm('حذف تخفیف‌ها', 'همه تخفیف‌های این قرارداد حذف و به مانده اضافه شود؟', 'حذف', true).then(ok => ok && safe(async () => { await Inst.resetDiscounts(el.dataset.id); render(); })),
  'edit-contract': el => safe(async () => {
    const c = DB.get().contracts.find(x => x.id === el.dataset.id);
    await UI.ask('ویرایش قرارداد', [{ name: 't', label: 'عنوان', value: c.title }, { name: 'p', label: 'طرف قرارداد', value: c.party, optional: true }, { name: 'n', label: 'شماره', value: c.number, optional: true }, { name: 'o', label: 'توضیحات', value: c.notes, optional: true }], async r => { await Inst.updateContract(c.id, { title: r.t, party: r.p, number: r.n, notes: r.o }); render(); });
  }),
  'edit-goal': el => safe(async () => {
    const g = DB.get().goals.find(x => x.id === el.dataset.id);
    await UI.ask('ویرایش هدف', [{ name: 't', label: 'عنوان', value: g.title }, { name: 'm', label: 'مبلغ هدف', kind: 'money', value: String(g.target) }], async r => { await Savings.updateGoal(g.id, r.t.trim(), Calc.parseMoney(r.m)); render(); });
  }),
  'edit-rec': el => safe(async () => {
    const x = DB.get().recurring.find(y => y.id === el.dataset.id);
    await UI.ask('ویرایش تراکنش دوره‌ای', [{ name: 't', label: 'عنوان', value: x.title }, { name: 'm', label: 'مبلغ', kind: 'money', value: String(x.amount) }], async r => { await Savings.updateRecurring(x.id, r.t.trim(), Calc.parseMoney(r.m)); render(); });
  }),
  'clear-pen': el => safe(async () => { await Inst.clearPenalty(el.dataset.id, Number(el.dataset.n)); render(); }),
  'due-inst': el => safe(async () => {
    const n = Number(el.dataset.n);
    const c = DB.get().contracts.find(x => x.id === el.dataset.id);
    const i = c && c.installments.find(x => x.n === n);
    if (!i) throw new Error('قسط یافت نشد');
    await UI.ask('تغییر سررسید قسط ' + n, [{ name: 'd', label: 'سررسید جدید', kind: 'date', value: Calc.isoToJ(i.due) }], async r => { await Inst.setDue(el.dataset.id, n, Calc.jToIso(r.d)); render(); });
  }),
  'canc-inst': el => UI.confirm('لغو قسط', 'این قسط لغو شود؟', 'لغو', true).then(ok => ok && safe(async () => { await Inst.cancelInst(el.dataset.id, Number(el.dataset.n)); toast('لغو شد'); render(); })),
  'void-inst-pay': el => safe(async () => {
    if (!(await UI.confirm('ابطال پرداخت', 'این پرداخت ابطال شود؟ موجودی حساب برمی‌گردد.', 'ابطال', true))) return;
    const r = await UI.ask('دلیل ابطال', [{ name: 'reason', label: 'دلیل (اختیاری)', optional: true, value: 'ابطال توسط کاربر' }]);
    if (r === null) return;
    await Inst.voidPay(el.dataset.id, Number(el.dataset.n), el.dataset.pid, (r.reason || '').trim() || 'ابطال توسط کاربر');
    toast('پرداخت ابطال شد'); render();
  }),
  'edit-debt': el => safe(async () => {
    const d = DB.get().debts.find(x => x.id === el.dataset.id); if (!d) return;
    await UI.ask('ویرایش', [{ name: 'p', label: 'نام طرف حساب', value: d.party }, { name: 't', label: 'مبلغ کل', kind: 'money', value: String(d.total) }, { name: 'u', label: 'سررسید (اختیاری)', kind: 'date', optional: true, value: d.due ? Calc.isoToJ(d.due) : '' }, { name: 'n', label: 'توضیحات', optional: true, value: d.notes || '' }], async r => {
      let iso = '';
      if (r.u.trim()) { iso = Calc.jToIso(r.u); if (!iso) throw new Error('تاریخ نامعتبر است'); }
      await Debts.update(d.id, { party: r.p, total: Calc.parseMoney(r.t), due: iso, notes: r.n });
      render();
    });
  }),
  'pay-debt': el => safe(async () => {
    const d = Debts.all().find(x => x.id === el.dataset.id);
    await UI.ask('ثبت مبلغ', [{ name: 'a', label: 'مبلغ', kind: 'money', value: d ? String(Debts.rem(d)) : '' }, ...payFields()], async r => { await Debts.pay(el.dataset.id, Calc.parseMoney(r.a), r.acc, Calc.jToIso(r.d)); toast('ثبت شد'); render(); });
  }),
  'del-debt': el => UI.confirm('حذف', 'این مورد حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => { await Debts.remove(el.dataset.id); toast('حذف شد'); render(); })),
  'copy-debt': el => safe(async () => {
    const d = DB.get().debts.find(x => x.id === el.dataset.id); if (!d) return;
    const text = debtReminderText(d);
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); copied = true; }
    } catch (_) {}
    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'sr-only';
      document.body.appendChild(ta); ta.select();
      try { copied = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    toast(copied ? 'متن یادآوری کپی شد' : text);
  }),
  'record-recurring': el => safe(async () => { await Savings.record(el.dataset.id); toast('تراکنش این دوره ثبت شد'); render(); }),
  'del-recurring': el => UI.confirm('حذف تراکنش دوره‌ای', 'این تراکنش دوره‌ای حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => {
    await Savings.removeRecurring(el.dataset.id);
    toast('حذف شد'); render();
  })),
  'topup-goal': el => safe(async () => {
    if (needAcc()) return;
    const g = (DB.get().goals || []).find(x => x.id === el.dataset.id); if (!g) return;
    await UI.ask('افزودن پس‌انداز', [
      { name: 'amount', label: 'مبلغ اضافه‌شونده به «' + g.title + '»', kind: 'money' },
      { name: 'accountId', label: 'برداشت از کارت / حساب', kind: 'select', options: accList() },
      { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }
    ], async r => {
    const add = Calc.parseMoney(r.amount);
    const iso = Calc.jToIso(r.date);
    if (!Number.isSafeInteger(add) || add <= 0) throw new Error('مبلغ باید عدد صحیح مثبت باشد');
    if (iso > Calc.todayIso()) throw new Error('تاریخ آینده برای پس‌انداز مجاز نیست');
    if (!iso || !Calc.isValidIso(iso)) throw new Error('تاریخ نامعتبر است');
    await Savings.topup(g.id, add, r.accountId, iso);
    toast('مبلغ از حساب کم و به پس‌انداز اضافه شد'); render();
    });
  }),
  'withdraw-goal': el => safe(async () => {
    if (needAcc()) return;
    const g = (DB.get().goals || []).find(x => x.id === el.dataset.id); if (!g) return;
    if (!g.saved || g.saved <= 0) { toast('موجودی این هدف پس‌انداز صفر است'); return; }
    await UI.ask('برداشت از پس‌انداز', [
      { name: 'amount', label: 'مبلغ برداشت از «' + g.title + '»', kind: 'money' },
      { name: 'accountId', label: 'واریز به کارت / حساب', kind: 'select', options: accList() },
      { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }
    ], async r => {
    const amt = Calc.parseMoney(r.amount);
    const iso = Calc.jToIso(r.date);
    if (!Number.isSafeInteger(amt) || amt <= 0) throw new Error('مبلغ باید عدد صحیح مثبت باشد');
    if (iso > Calc.todayIso()) throw new Error('تاریخ آینده برای پس‌انداز مجاز نیست');
    if (!iso || !Calc.isValidIso(iso)) throw new Error('تاریخ نامعتبر است');
    await Savings.withdraw(g.id, amt, r.accountId, iso);
    toast('مبلغ از پس‌انداز کم و به حساب اضافه شد'); render();
    });
  }),
  'archive-goal': el => safe(async () => {
    await Savings.archiveGoal(el.dataset.id);
    toast('هدف آرشیو شد (تاریخچه و امکان ابطال حفظ می‌ماند)'); render();
  }),
  'unarchive-goal': el => safe(async () => {
    await Savings.unarchiveGoal(el.dataset.id);
    toast('هدف از آرشیو خارج شد'); render();
  }),
  'del-goal': el => UI.confirm('حذف هدف', 'این هدف پس‌انداز حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => {
    await Savings.removeGoal(el.dataset.id);
    toast('هدف حذف شد'); render();
  })),
  'void-debt-pay': el => safe(async () => {
    if (!(await UI.confirm('ابطال پرداخت', 'این پرداخت ابطال شود و موجودی حساب بازگردد؟', 'ابطال', true))) return;
    const r = await UI.ask('دلیل ابطال', [{ name: 'reason', label: 'دلیل (اختیاری)', optional: true, value: 'ابطال توسط کاربر' }]);
    if (r === null) return;
    await Debts.voidPay(el.dataset.id, el.dataset.pid, (r.reason || '').trim() || 'ابطال توسط کاربر');
    toast('پرداخت ابطال شد'); render();
  }),
  'cal-go': el => {
    CAL.m += Number(el.dataset.delta);
    if (CAL.m > 12) { CAL.m = 1; CAL.y++; }
    if (CAL.m < 1) { CAL.m = 12; CAL.y--; }
    render();
  },
  'cal-sel': el => { CAL.sel = el.dataset.date; render(); },
  'real-plan': el => safe(async () => { const p = (DB.get().planned || []).find(x => x.id === el.dataset.id), f = payFields(), t = Calc.todayIso(); if (p) f[1].value = Calc.isoToJ(p.date > t ? t : p.date); await UI.ask('ثبت واقعی', f, async r => { await Cal.realize(el.dataset.id, r.acc, Calc.jToIso(r.d)); toast('تراکنش ثبت شد'); render(); }); }),
  'del-plan': el => UI.confirm('حذف برنامه', 'این برنامه مالی حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => { await Cal.removePlanned(el.dataset.id); toast('حذف شد'); render(); })),
  'set-asset-val': el => safe(async () => {
    await UI.ask('تغییر ارزش دارایی', [
      { name: 'v', label: 'ارزش جدید', kind: 'money' },
      { name: 'd', label: 'تاریخ ارزش‌گذاری (اختیاری)', kind: 'date', optional: true, value: Calc.isoToJ(Calc.todayIso()) }
    ], async r => {
      const iso = r.d ? Calc.jToIso(r.d) : Calc.todayIso();
      if (!iso || !Calc.isValidIso(iso)) throw new Error('تاریخ ارزش‌گذاری نامعتبر است');
      await Capital.setValue(el.dataset.id, Calc.parseMoney(r.v), iso);
      toast('ارزش و تاریخچه دارایی به‌روز شد'); render();
    });
  }),
  'dup-tx': el => safe(async () => {
    const t = (DB.get().transactions || []).find(x => x.id === el.dataset.id);
    if (!t) throw new Error('تراکنش یافت نشد');
    const ok = await UI.confirm('تکرار تراکنش', `«${t.title}» با مبلغ ${(typeof shw === 'function' ? shw : Calc.fmt)(t.amount)} با تاریخ امروز دوباره ثبت شود؟`, 'ثبت', false);
    if (!ok) return;
    await Tx.add({
      type: t.type,
      title: t.title,
      amount: t.amount,
      date: Calc.todayIso(),
      accountId: t.accountId,
      toAccountId: t.toAccountId || '',
      category: t.category || '',
      ref: '',
      tags: Array.isArray(t.tags) ? [...t.tags] : []
    });
    toast('تراکنش با تاریخ امروز تکرار شد'); render();
  }),
  'del-asset': el => {
    const id = el.dataset.id, remove = refund => safe(async () => { await Capital.removeAsset(id, refund); toast('حذف شد'); render(); });
    if (!Capital.purchaseOf(id)) return UI.confirm('حذف دارایی', 'این دارایی حذف شود؟', 'حذف', true).then(ok => ok && remove(false));
    return UI.ask('حذف دارایی', [{ name: 'mode', label: 'پول خرید چه شود؟ (اگر فروخته‌اید، پول فروش را جدا واریز کنید)', kind: 'select', options: [['keep', 'برنگردد (فروخته یا از دست رفته)'], ['refund', 'برگردد (خرید اشتباه ثبت شده)']] }]).then(r => r && remove(r.mode === 'refund'));
  },
  'rm-cat': el => UI.confirm('حذف دسته', 'این دسته حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => { await Cats.remove(el.dataset.kind, el.dataset.name); toast('حذف شد'); render(); })),
  'rm-budget': el => UI.confirm('حذف بودجه', 'سقف بودجه این دسته حذف شود؟', 'حذف', true).then(ok => ok && safe(async () => { await Budgets.remove(el.dataset.name); toast('بودجه حذف شد'); render(); })),
  'export-json': () => safe(async () => {
    if (Vault.active() && !(await UI.confirm('خروجی بدون رمز', 'این فایل رمزنگاری نمی‌شود و برای همه خواناست. برای فایل امن «پشتیبان رمزگذاری‌شده» را بزنید.', 'ادامه بدون رمز', true))) return;
    await Backup.exportJSON(); toast('پشتیبان JSON دانلود شد'); render();
  }),
  'export-json-file': () => safe(async () => {
    if (Vault.active() && !(await UI.confirm('خروجی بدون رمز', 'این فایل رمزنگاری نمی‌شود و برای همه خواناست.', 'ادامه بدون رمز', true))) return;
    if (await Backup.saveToFile()) { toast('پشتیبان در فایل ذخیره شد'); render(); }
  }),
  'export-json-enc': () => safe(async () => {
    const r = await UI.ask('پشتیبان رمزگذاری‌شده', [
      { name: 'pw', label: 'رمز عبور (حداقل ۸ کاراکتر)', kind: 'password' },
      { name: 'pw2', label: 'تکرار رمز عبور', kind: 'password' }
    ]);
    if (!r || !r.pw) return;
    if (r.pw !== r.pw2) throw new Error('دو رمز عبور یکسان نیستند');
    await Backup.exportEncryptedJSON(r.pw);
    toast('پشتیبان رمزگذاری‌شده دانلود شد'); render();
  }),
  'export-ics': () => safe(async () => {
    const S = DB.get(), ev = [];
    const fold = line => { let out = '', len = 0; for (const ch of line) { const n = new TextEncoder().encode(ch).length; if (len + n > 75) { out += '\r\n '; len = 1; } out += ch; len += n; } return out; };
    const push = (uid, date, text) => ev.push(['BEGIN:VEVENT', 'UID:' + uid + '@capital-manager', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + date.replace(/-/g, ''), 'SUMMARY:' + String(text).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' '), 'END:VEVENT'].map(fold).join('\r\n'));
    S.contracts.forEach(c => c.installments.forEach(i => { if (Inst.rem(i) > 0 && i.due) push(c.id + '-' + i.n, i.due, 'قسط ' + i.n + ' ' + c.title + ' - ' + Calc.fmt(Inst.rem(i))); }));
    S.debts.forEach(d => { if (Debts.rem(d) > 0 && d.due) push(d.id, d.due, (d.kind === 'recv' ? 'دریافت از ' : 'پرداخت به ') + d.party + ' - ' + Calc.fmt(Debts.rem(d))); });
    (S.planned || []).forEach(p => { if (!p.done) push(p.id, p.date, (p.kind === 'income' ? 'دریافت ' : 'هزینه ') + p.title + ' - ' + Calc.fmt(p.amount)); });
    if (!ev.length) throw new Error('سررسید بازی برای خروجی وجود ندارد');
    if (!(await UI.confirm('خروجی تقویم', 'فایل شامل نام‌ها و مبالغ است و رمزنگاری نمی‌شود.', 'دریافت فایل'))) return;
    Backup.dl('capital-manager.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Capital Manager//FA', ...ev, 'END:VCALENDAR'].join('\r\n'), 'text/calendar;charset=utf-8');
  }),
  'import-bank': () => {
    if (needAcc()) return;
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.csv,text/csv';
    inp.onchange = () => safe(async () => {
      const file = inp.files[0];
      if (!file) return;
      if (file.size > 1000000) throw new Error('حجم فایل بیش از ۱ مگابایت است');
      const text = await file.text(), head = parseBankCsv(text, 'head');
      const cols = re => head.map((h, i) => [String(i), h || 'ستون ' + (i + 1)]).sort((x, y) => re.test(y[1]) - re.test(x[1]));
      const found = head.findIndex(h => /واریز|بستانکار|credit/i.test(h));
      const none = ['', 'ندارد (یک ستون مبلغ)'], credit = cols(/واریز|بستانکار|credit/i);
      let rows;
      const r = await UI.ask('تطبیق ستون‌ها', [
        { name: 'd', label: 'ستون تاریخ', kind: 'select', options: cols(/تاریخ|date/i) },
        { name: 't', label: 'ستون عنوان', kind: 'select', options: cols(/شرح|عنوان|title|desc/i) },
        { name: 'a', label: 'ستون مبلغ یا برداشت', kind: 'select', options: cols(/مبلغ|برداشت|بدهکار|amount|debit/i) },
        { name: 'c', label: 'ستون واریز (اگر جداست)', kind: 'select', optional: true, options: found < 0 ? [none, ...credit] : [...credit, none] },
        { name: 'sign', label: 'در حالت یک ستون، هزینه یعنی', kind: 'select', options: [['neg', 'عدد منفی'], ['pos', 'عدد مثبت']] },
        { name: 'accountId', label: 'حساب مقصد', kind: 'select', options: accList() }
      ], async v => { rows = parseBankCsv(text, v); });
      if (!r) return;
      const key = x => [x.date, x.type, x.amount, x.title].join('|');
      const seen = new Set(DB.get().transactions.filter(t => !t.voidedAt && t.accountId === r.accountId).map(key));
      const fresh = rows.filter(x => !seen.has(key(x))).sort((x, y) => x.date.localeCompare(y.date) || (x.type === 'income' ? -1 : 1));
      if (!fresh.length) throw new Error('همه ردیف‌ها قبلاً ثبت شده‌اند');
      const sum = k => Calc.fmt(fresh.filter(x => x.type === k).reduce((t, x) => t + x.amount, 0));
      if (!(await UI.confirm('پیش‌نمایش ورود', fresh.slice(0, 5).map(x => [Calc.isoToJ(x.date), x.title, (x.type === 'expense' ? 'هزینه ' : 'درآمد ') + Calc.fmt(x.amount)].join(' | ')).join('\n') + '\n' + fresh.length + ' ردیف تازه، ' + (rows.length - fresh.length) + ' تکراری نادیده گرفته می‌شود. درآمد: ' + sum('income') + ' | هزینه: ' + sum('expense'), 'ثبت'))) return;
      try { await Tx.addMany(fresh.map(x => ({ ...x, accountId: r.accountId, toAccountId: '', category: '', ref: '', tags: 'ورود-CSV' }))); }
      catch (e) { throw new Error('هیچ ردیفی وارد نشد: ' + e.message); }
      finally { render(); }
      toast(fresh.length + ' تراکنش وارد شد');
    });
    inp.click();
  },
  'export-csv': async () => { if (!(await UI.confirm('خروجی رمزنشده', 'این فایل رمزنگاری نمی‌شود و هر کسی می‌تواند آن را بخواند.', 'ادامه'))) return; Backup.exportCSV(); },
  'export-quarantine': () => { Backup.exportQuarantine(); },
  'restore-autosnap': () => UI.confirm('بازگردانی Snapshot', 'آخرین نسخه پشتیبان خودکار درون مرورگر بازگردانی شود؟ داده‌های فعلی جایگزین می‌شوند و به‌عنوان Snapshot تازه می‌مانند تا بتوانید برگردید.', 'بازگردانی', true).then(ok => ok && safe(async () => {
    const snap = DB.getAutoSnapshot && DB.getAutoSnapshot();
    if (!snap || !snap.data) throw new Error('Snapshot خودکاری موجود نیست');
    // وضعیت فعلی جای Snapshot می‌نشیند تا بازگردانی برگشت‌پذیر باشد (داده قفل/خراب ذخیره نمی‌شود)
    const keep = !DB.recoveryInfo().writeLocked;
    if (keep && (await DB.saveAutoSnapshot(JSON.parse(JSON.stringify(DB.get())))) !== true) throw new Error('ذخیره وضعیت فعلی ناموفق بود؛ چیزی تغییر نکرد');
    try { await DB.recoverWithLock(snap.data); }
    catch (e) { if (keep) await DB.saveAutoSnapshot(snap.data); throw e; }
    toast('Snapshot خودکار بازگردانی شد'); render();
  })),
  'clear-quarantine': () => UI.confirm('پاک‌سازی قرنطینه', 'آیا از پاک‌سازی لیست رکوردهای قرنطینه مطمئن هستید؟ پیشنهاد می‌شود ابتدا خروجی بگیرید.', 'پاک‌سازی', true).then(ok => ok && safe(async () => { await DB.clearQuarantine(); toast('پاک شد'); render(); })),
  'exp-rep': async el => { const kind = el.dataset.kind; if (!(await UI.confirm('خروجی رمزنشده', 'این فایل رمزنگاری نمی‌شود و هر کسی می‌تواند آن را بخواند.', 'ادامه'))) return; return kind === 'xlsx' ? safe(async () => { const r = Rep.run(RF.id, RF); Backup.dl('capital-manager-' + RF.id + '.xlsx', buildXlsx(r), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }) : expRep(kind); },
  'rec-add': el => {
    const t = DB.get().transactions.find(x => x.id === el.dataset.id);
    if (t) return safe(() => quickTx(t.type, { title: t.title, amount: t.amount, category: t.category, accountId: t.accountId }));
  },
  'set-accent': el => { applyAccent(el.dataset.id); render(); },
  'save-filter': () => safe(async () => {
    const r = await UI.ask('ذخیره فیلتر گزارش', [{ name: 'n', label: 'نام فیلتر' }]);
    if (!r || !r.n.trim()) return;
    storeFilters([...savedFilters(), { name: r.n.trim().slice(0, 40), f: { ...RF } }]); render();
  }),
  'use-filter': el => { const x = savedFilters()[Number(el.dataset.id)]; if (x) { RF = { ...x.f }; REP_PAGE = 0; render(); } },
  'del-filter': el => safe(async () => { storeFilters(savedFilters().filter((_, n) => n !== Number(el.dataset.id))); render(); }),
  'rep-preset': el => {
    const id = el.dataset.id;
    const todayIso = Calc.todayIso();
    const tj = Calc.toJalali(+todayIso.slice(0, 4), +todayIso.slice(5, 7), +todayIso.slice(8, 10));
    const pad = n => String(n).padStart(2, '0');
    const jToday = `${tj[0]}/${pad(tj[1])}/${pad(tj[2])}`;
    if (id === 'today') { RF.from = jToday; RF.to = jToday; }
    else if (id === '7d') { RF.from = Calc.isoToJ(Calc.addDays(todayIso, -6)); RF.to = jToday; }
    else if (id === 'month') { RF.from = `${tj[0]}/${pad(tj[1])}/01`; RF.to = jToday; }
    else if (id === 'year') { RF.from = `${tj[0]}/01/01`; RF.to = jToday; }
    else { RF.from = ''; RF.to = ''; }
    render();
  },
  'print': () => window.print(),
  'download-corrupt': () => { const raw = DB.downloadCorruptRaw(); if (raw != null) Backup.dl('capital-manager-corrupt-raw.txt', raw, 'text/plain'); },
  'fresh-recovery': () => UI.confirm('شروع تازه', 'نسخه خام داده خراب جداگانه حفظ می‌شود؛ داده فعال با ساختار خالی جایگزین خواهد شد. ادامه می‌دهید؟', 'شروع تازه', true).then(ok => ok && safe(async () => { await DB.startFreshWithLock(); toast('فضای داده جدید آماده شد'); render(); })),
  'set-pin': () => safe(async () => {
    if (!(await askOldPin())) return;
    const r = await UI.ask('تنظیم قفل پین — داده را رمز نمی‌کند؛ برای رمزنگاری Vault را فعال کنید', [
      { name: 'pin', label: 'پین جدید (حداقل ۶ کاراکتر)', kind: 'password' },
      { name: 'pin2', label: 'تکرار پین جدید', kind: 'password' }
    ]);
    if (!r) return;
    if (!r.pin || r.pin.length < 6) throw new Error('پین باید حداقل ۶ کاراکتر باشد');
    if (r.pin !== r.pin2) throw new Error('دو پین واردشده یکسان نیستند');
    const hashed = await hashPin(r.pin);
    localStorage.setItem(PIN_KEY, JSON.stringify(hashed));
    pinUnlocked = true;
    toast('قفل پین فعال شد. پین فقط صفحه را قفل می‌کند؛ برای رمزنگاری داده، گاوصندوق را هم فعال کنید.', 8000);
    render();
    if (!Vault.active() && window.crypto && crypto.subtle && await UI.confirm('رمزنگاری داده‌ها', 'پین فقط صفحه را قفل می‌کند. برای محافظت واقعی، رمزنگاری داده‌ها هم فعال شود؟', 'فعال‌سازی')) await ACTIONS['vault-toggle']();
  }),
  'remove-pin': () => UI.confirm('حذف قفل پین', 'قفل پین غیرفعال شود؟', 'حذف', true).then(ok => ok && safe(async () => {
    if (!(await askOldPin())) return;
    localStorage.removeItem(PIN_KEY);
    toast('قفل پین غیرفعال شد');
    render();
  })),
  'check-update': () => safe(async () => {
    // المان وضعیت پس از هر render دوباره ساخته می‌شود؛ هر بار از نو پیدا می‌کنیم
    const say = m => { const s = document.getElementById('updateStatus'); if (s) s.textContent = m; };
    const reg = 'serviceWorker' in navigator && location.protocol.startsWith('http') ? await navigator.serviceWorker.getRegistration() : null;
    if (!reg) return say('در این حالت اجرا، بررسی خودکار ممکن نیست. برای دریافت نسخه جدید به توسعه‌دهنده ایمیل بزنید.');
    say('در حال بررسی…');
    try { await reg.update(); } catch (_) { return say('بررسی انجام نشد. اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.'); }
    const nw = reg.installing;
    if (nw) await new Promise(done => nw.addEventListener('statechange', () => { if (nw.state !== 'installing') done(); }));
    if (reg.waiting) { swWaiting = reg.waiting; render(); return say('نسخه جدید آماده است. دکمه «بارگذاری مجدد» بالای صفحه را بزنید.'); }
    if (nw && nw.state === 'redundant') return say('دریافت نسخه جدید کامل نشد. دوباره امتحان کنید.');
    say('شما آخرین نسخه را دارید.');
  }),
  'sw-reload': () => {
    if (swWaiting && navigator.serviceWorker) {
      let reloaded = false;
      const doReload = () => { if (!reloaded) { reloaded = true; location.reload(); } };
      navigator.serviceWorker.addEventListener('controllerchange', doReload, { once: true });
      swWaiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(doReload, 1500);
    } else {
      location.reload();
    }
  }
};

const SUBMITS = {
  'noop': () => {},
  'add-tx': f => safe(async () => {
    const v = fd(f);
    const t = { type: v.type, title: v.title.trim(), amount: Calc.parseMoney(v.amount), date: Calc.jToIso(v.date), accountId: v.accountId, toAccountId: v.type === 'transfer' ? v.toAccountId : '', category: v.category.trim(), ref: v.ref.trim(), tags: v.tags || '' };
    if (EDIT) { await Tx.update(EDIT, t); EDIT = null; toast('ویرایش شد'); }
    else { await Tx.add(t); toast('ثبت شد'); }
    render();
  }),
  'add-acc': f => safe(async () => { const v = fd(f); if (v.neg && v.type !== 'credit') throw new Error('موجودی منفی فقط برای حساب اعتباری مجاز است');
    await Accounts.add(v.name, v.type, v.neg ? -Calc.parseMoney(v.opening) : Calc.parseMoney(v.opening)); toast('حساب افزوده شد'); render(); }),
  'save-budget': f => safe(async () => {
    const r = fd(f);
    const amt = Calc.parseMoney(r.amount);
    if (!Number.isSafeInteger(amt) || amt <= 0) throw new Error('سقف بودجه باید عدد صحیح مثبت باشد');
    await Budgets.set(r.category, amt);
    toast('بودجه ماهانه ذخیره شد');
    render();
  }),
  'save-set': f => safe(async () => {
    const v = fd(f);
    const ad = Calc.parseMoney(v.alertDays), dp = Calc.parseMoney(v.dropPct);
    // P2-9: بازه‌های همساز با DB.validate
    if (!(ad >= 0 && ad <= 3650) || !(dp >= 0 && dp <= 100)) throw new Error('مقادیر هشدار نامعتبر است (روز: ۰ تا ۳۶۵۰، درصد: ۰ تا ۱۰۰)');
    const curUnit = DB.get().settings.unit || 'تومان';
    if (v.unit !== curUnit && DB.convertCurrencyUnit) {
      if (!(await UI.confirm('تغییر واحد پول', `همه مبالغ از «${curUnit}» به «${v.unit}» تبدیل می‌شوند. ادامه می‌دهید؟`, 'تبدیل', true))) return;
      if ((await DB.saveAutoSnapshot(DB.get())) !== true) throw new Error('Snapshot پیش از تبدیل ذخیره نشد؛ چیزی تغییر نکرد');
    }
    await DB.commitWithLock(s => {
      if (v.unit !== (s.settings.unit || 'تومان') && DB.convertCurrencyUnit) {
        DB.convertCurrencyUnit(s, s.settings.unit || 'تومان', v.unit);
      }
      Object.assign(s.settings, { name: APP_NAME, unit: v.unit, alertDays: ad, dropPct: dp, allowOverdraft: v.allowOverdraft === 'true' });
    });
    render(); toast('ذخیره شد');
  }),
  'add-contract': f => safe(async () => {
    const v = fd(f), m = Calc.parseMoney;
    const prepay = m(v.prepay || '0') || 0;
    const prepayAcc = prepay > 0 ? (v.prepayAccountId || '') : '';
    const last = m(v.total) - prepay - m(v.amount) * (m(v.count) - 1);
    if (last > 0 && last !== m(v.amount) && !(await UI.confirm('مبلغ قسط آخر', `قسط آخر ${(typeof shw === 'function' ? shw : Calc.fmt)(last)} می‌شود (بقیه ${(typeof shw === 'function' ? shw : Calc.fmt)(m(v.amount))}). درست است؟`, 'ایجاد', false))) return;
    if (Calc.jToIso(v.firstDue) < Calc.jToIso(v.startDate) && !(await UI.confirm('تاریخ سررسید', 'اولین سررسید قبل از تاریخ شروع است. درست است؟', 'ایجاد', false))) return;
    await Inst.create({
      title: v.title, party: v.party.trim(), number: v.number.trim(), direction: v.direction,
      total: m(v.total), prepay, profit: m(v.profit || '0') || 0, count: m(v.count), amount: m(v.amount),
      startDate: Calc.jToIso(v.startDate), firstDue: Calc.jToIso(v.firstDue), period: v.period,
      days: m(v.days) || 15, notes: v.notes.trim(), prepayAccountId: prepayAcc || undefined
    });
    toast('قرارداد ایجاد شد'); render();
  }),
  'add-debt': f => safe(async () => {
    const v = fd(f);
    let due = '';
    if (v.due.trim()) { due = Calc.jToIso(v.due); if (!due) throw new Error('تاریخ سررسید نامعتبر است'); }
    const cashOpts = v.cashAccountId ? { accountId: v.cashAccountId, date: v.cashDate ? Calc.jToIso(v.cashDate) : Calc.todayIso() } : null;
    if (cashOpts && !cashOpts.date) throw new Error('تاریخ دریافت/پرداخت وجه نامعتبر است');
    await Debts.add(v.kind, v.party, Calc.parseMoney(v.total), due, v.notes, cashOpts);
    toast('ثبت شد'); render();
  }),
  'apply-tx-filter': f => safe(() => {
    const v = fd(f);
    const minAmt = (v.minAmt || '').trim();
    const maxAmt = (v.maxAmt || '').trim();
    const from = (v.from || '').trim();
    const to = (v.to || '').trim();
    const minN = minAmt ? Calc.parseMoney(minAmt) : NaN;
    const maxN = maxAmt ? Calc.parseMoney(maxAmt) : NaN;
    if (minAmt && !Number.isSafeInteger(minN)) throw new Error('حداقل مبلغ نامعتبر است');
    if (maxAmt && !Number.isSafeInteger(maxN)) throw new Error('حداکثر مبلغ نامعتبر است');
    if (Number.isSafeInteger(minN) && Number.isSafeInteger(maxN) && minN > maxN) throw new Error('حداقل مبلغ نمی‌تواند بیشتر از حداکثر مبلغ باشد');
    const fromIso = from ? Calc.jToIso(from) : '';
    const toIso = to ? Calc.jToIso(to) : '';
    if (from && (!fromIso || !Calc.isValidIso(fromIso))) throw new Error('تاریخ شروع فیلتر نامعتبر است (نمونه: 1405/01/01)');
    if (to && (!toIso || !Calc.isValidIso(toIso))) throw new Error('تاریخ پایان فیلتر نامعتبر است (نمونه: 1405/12/29)');
    if (fromIso && toIso && fromIso > toIso) throw new Error('تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد');
    TXF = { type: v.type || '', accountId: v.accountId || '', sort: ['newest','oldest','amount_desc','amount_asc'].includes(v.sort) ? v.sort : 'newest', minAmt, maxAmt, from, to };
    TXPAGE = 0;
    render();
  }),
  'apply-report': f => { RF = fd(f); render(); },
  'add-plan': f => safe(async () => { const v = fd(f); await Cal.addPlanned(v.kind, v.title, Calc.parseMoney(v.amount), Calc.jToIso(v.date)); render(); }),
  'add-cat': f => safe(async () => { await Cats.add(f.dataset.kind, fd(f).n); render(); }),
  'add-capital': f => safe(async () => { const v = fd(f); await Capital.record(v.cap, Calc.parseMoney(v.amount), v.accountId, Calc.jToIso(v.date)); toast('ثبت شد'); render(); }),
  'add-asset': f => safe(async () => { const v = fd(f); await Capital.addAsset(v.title, v.type, Calc.parseMoney(v.initial), Calc.parseMoney(v.current), Calc.jToIso(v.date), '', v.payAccountId); toast('دارایی افزوده شد'); render(); }),
  'add-recurring': f => safe(async () => {
    const v = fd(f);
    const title = String(v.title || '').trim();
    const amount = Calc.parseMoney(v.amount);
    const nextDate = Calc.jToIso(v.nextDate);
    await Savings.addRecurring({ kind: v.kind, title, amount, period: v.period, accountId: v.accountId, category: String(v.category || '').trim(), nextDate });
    toast('تراکنش دوره‌ای افزوده شد'); render();
  }),
  'add-goal': f => safe(async () => {
    const v = fd(f);
    const title = String(v.title || '').trim();
    const target = Calc.parseMoney(v.target);
    const saved = v.saved && String(v.saved).trim() ? Calc.parseMoney(v.saved) : 0;
    const accountId = String(v.accountId || '').trim();
    await Savings.addGoal(title, target, saved, accountId);
    toast('هدف پس‌انداز افزوده شد'); render();
  })
};

const CHANGES = {
  'toggle-voided': el => { SHOW_VOIDED = el.checked; TXPAGE = 0; render({ preserveForms: true }); },
  'toggle-archived-acc': el => { SHOW_ARCHIVED_ACC = el.checked; render({ preserveForms: true }); },
  'tx-type-change': el => { const w = document.getElementById('toAccWrap'); if (w) w.classList.toggle('hidden', el.value !== 'transfer'); },
  'dryrun-restore-file': el => safe(async () => {
    const f = el.files && el.files[0];
    el.value = '';
    if (!f) return;
    if (f.size > Backup.MAX_IMPORT_BYTES) throw new Error('حجم فایل پشتیبان بیش از ۵۰ مگابایت است');
    const txt = await f.text();
    let parsed;
    try { parsed = JSON.parse(txt); } catch (_) { throw new Error('فایل JSON معتبر نیست'); }
    if (parsed && parsed._encrypted === true) {
      toast('فایل رمزگذاری‌شده است؛ برای بررسی کامل رمز آن را در بازیابی وارد کنید');
      return;
    }
    const payload = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    const errs = DB.validate(payload, { strict: true });
    if (!(await Backup.verifyChecksumAsync(parsed))) errs.unshift('checksum نامعتبر است');
    errs.push(...Backup.warnings(parsed, payload));
    if (errs.length) {
      await UI.confirm('خطا در سلامت پشتیبان', errs.slice(0, 6).join('\n'), 'متوجه شدم', true);
      return;
    }
    const summary = `حساب‌ها: ${(payload.accounts || []).length} | تراکنش‌ها: ${(payload.transactions || []).length} | قراردادها: ${(payload.contracts || []).length}`;
    toast('فایل پشتیبان سالم است — ' + summary);
  }),
  'restore-file': el => restoreFile(el)
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  const name = el.dataset.action;
  // void-tx واگرد اختصاصی خودش (Tx.unvoid) را دارد؛ نوار عمومی برای آن تکراری است
  if (name === 'void-tx') document.querySelector('.undo-bar')?.remove();
  if (!/^(del|void)-/.test(name) || name === 'del-filter' || name === 'void-tx') return void fn(el, e);
  const check = DB.undoPoint();
  Promise.resolve(fn(el, e)).then(() => { const undo = check(); if (undo) offerUndo(undo); });
});
function offerUndo(undo) {
  document.querySelector('.undo-bar')?.remove();
  const bar = document.createElement('div'), b = document.createElement('button');
  bar.className = 'undo-bar'; bar.setAttribute('role', 'status');
  b.type = 'button'; b.textContent = 'واگرد';
  bar.append('انجام شد', b);
  const timer = setTimeout(() => bar.remove(), 10000);
  b.onclick = () => { clearTimeout(timer); bar.remove(); safe(async () => { await undo(); toast('برگردانده شد'); render(); }); };
  document.body.insertBefore(bar, document.getElementById('toast')); // پیش از toast تا CSS آن را بالاتر ببرد
}
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-submit]');
  if (!f) return;
  e.preventDefault();
  if (f.dataset.busy === '1') return;
  const fn = SUBMITS[f.dataset.submit];
  if (!fn) return;
  f.dataset.busy = '1';
  const btns = [...f.querySelectorAll('button[type="submit"]')];
  btns.forEach(b => { b.disabled = true; });
  Promise.resolve().then(() => fn(f, e)).finally(() => {
    delete f.dataset.busy;
    btns.forEach(b => { if (b.isConnected) b.disabled = false; });
  });
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const fn = CHANGES[el.dataset.change];
  if (fn) fn(el, e);
});


/* قالب هر ردیف: تاریخ (شمسی یا میلادی)، عنوان، مبلغ؛ مبلغ منفی = هزینه. ردیف اول سرستون است. */
function parseBankCsv(text, map) {
  const all = text.replace(/^\uFEFF/, '').match(/(?:(?<=^|[,;\t\r\n]) *"(?:[^"]|"")*"|[^\r\n])+/g)?.filter(l => l.trim()) || [];
  const sep = [';', '\t'].find(s => all[0] && all[0].includes(s) && !all[0].includes(',')) || ',';
  const split = (line, i) => {
    const c = []; let cur = '', quoted = false;
    for (let k = 0; k < line.length; k++) {
      const ch = line[k];
      if (quoted) { if (ch !== '"') cur += ch; else if (line[k + 1] === '"') { cur += '"'; k++; } else quoted = false; }
      else if (ch === '"' && !cur.trim()) { quoted = true; cur = ''; }
      else if (ch === sep) { c.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    if (quoted) throw new Error('گیومه ردیف ' + (i + 1) + ' بسته نشده است');
    c.push(cur.trim());
    return c;
  };
  const lines = all.slice(1);
  if (!lines.length || lines.length > 500) throw new Error('فایل باید بین ۱ تا ۵۰۰ ردیف داده داشته باشد');
  const head = split(all[0], 0);
  if (map === 'head') return head;
  const m = map || { d: 0, t: 1, a: 2 }, width = map ? head.length : 3;
  // فقط اعشار صفر (1,000.00) پذیرفته می‌شود؛ «1.000» مبهم است و رد می‌شود
  const money = v => Calc.parseMoney(String(v).replace(/^[-−+]/, '').replace(/[.٫][0۰٠]{1,2}$/, ''));
  const side = v => /^[-−—]?$/.test(v) ? 0 : money(v);
  const isoDate = v => {
    const d = v.replace(/[۰-۹]/g, ch => '۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)).replace(/[٠-٩]/g, ch => '٠١٢٣٤٥٦٧٨٩'.indexOf(ch))
      .replace(/(\s+|T)\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/, '');
    const g = d.match(/^((?:19|20)\d\d)([-\/])(\d{1,2})\2(\d{1,2})$/);
    return g ? g[1] + '-' + g[3].padStart(2, '0') + '-' + g[4].padStart(2, '0') : Calc.jToIso(d);
  };
  return lines.map((line, i) => {
    const c = split(line, i + 1), bad = () => { throw new Error('ردیف ' + (i + 2) + ' نامعتبر است؛ تاریخ باید به ترتیب سال/ماه/روز و مبلغ بدون اعشار باشد'); };
    if (c.length !== width) throw new Error('تعداد ستون ردیف ' + (i + 2) + ' درست نیست؛ مبلغ ویرگول‌دار را داخل "" بنویسید');
    const date = isoDate(c[m.d]);
    let raw = c[m.a], expense = /^[-−]/.test(raw) !== (m.sign === 'pos');
    if (m.c !== undefined && m.c !== '') {
      const out = side(c[m.a]), inc = side(c[m.c]);
      if (Number.isNaN(out) || Number.isNaN(inc) || (out > 0) === (inc > 0)) bad();
      expense = out > 0; raw = expense ? c[m.a] : c[m.c];
    }
    const amount = money(raw), title = c[m.t];
    if (!date || !Calc.isValidIso(date) || !title || !(amount > 0)) bad();
    return { date, title: title.slice(0, 120), amount, type: expense ? 'expense' : 'income' };
  });
}

/* XLSX واقعی بدون کتابخانه: ZIP بدون فشرده‌سازی؛ متن‌ها inlineStr هستند و فرمول اجرا نمی‌شوند */
function buildXlsx(rep) {
  const enc = new TextEncoder();
  const xml = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cell = v => typeof v === 'number' && Number.isFinite(v) ? '<c><v>' + v + '</v></c>' : '<c t="inlineStr"><is><t xml:space="preserve">' + xml(Rep.cell(v) ?? '') + '</t></is></c>';
  const rows = [rep.cols, ...rep.rows, ...(rep.foot ? [rep.foot] : [])].map(r => '<row>' + r.map(cell).join('') + '</row>').join('');
  const NS = 'http://schemas.openxmlformats.org/', head = '<?xml version="1.0" encoding="UTF-8"?>';
  const rel = (type, target) => head + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/' + type + '" Target="' + target + '"/></Relationships>';
  const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const files = [
    ['[Content_Types].xml', head + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + ct + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + ct + 'worksheet+xml"/></Types>'],
    ['_rels/.rels', rel('officeDocument', 'xl/workbook.xml')],
    ['xl/workbook.xml', head + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + NS + 'officeDocument/2006/relationships"><sheets><sheet name="گزارش" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', rel('worksheet', 'worksheets/sheet1.xml')],
    ['xl/worksheets/sheet1.xml', head + '<worksheet xmlns="' + NS + 'spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><sheetData>' + rows + '</sheetData></worksheet>']
  ];
  const crc = b => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return (c ^ -1) >>> 0; };
  const le = (n, len) => Array.from({ length: len }, (_, i) => (n >>> (8 * i)) & 255);
  const parts = [], dir = []; let offset = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text);
    const meta = [...le(20, 2), ...le(0x800, 2), ...le(0, 2), ...le(0, 2), ...le(33, 2), ...le(crc(d), 4), ...le(d.length, 4), ...le(d.length, 4), ...le(n.length, 2), ...le(0, 2)];
    parts.push(new Uint8Array([...le(0x04034b50, 4), ...meta]), n, d);
    dir.push(new Uint8Array([...le(0x02014b50, 4), ...le(20, 2), ...meta, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(offset, 4)]), n);
    offset += 30 + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0);
  const all = [...parts, ...dir, new Uint8Array([...le(0x06054b50, 4), ...le(0, 4), ...le(files.length, 2), ...le(files.length, 2), ...le(size, 4), ...le(offset, 4), ...le(0, 2)])];
  const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  all.reduce((at, x) => { out.set(x, at); return at + x.length; }, 0);
  return out;
}

const ACCENT_KEY = 'capital-manager-accent';
function applyAccent(v) {
  const ok = ['teal', 'purple', 'brown'].includes(v);
  if (ok) document.documentElement.dataset.accent = v; else delete document.documentElement.dataset.accent;
  try { if (ok) localStorage.setItem(ACCENT_KEY, v); else localStorage.removeItem(ACCENT_KEY); } catch (_) {}
}
if (typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset) {
  try { applyAccent(localStorage.getItem(ACCENT_KEY)); } catch (_) {}
}
