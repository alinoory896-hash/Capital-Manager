/* دسته‌بندی‌های مالی قابل تنظیم (پیش‌فرض‌ها از الزامات پروژه) */
const Cats = (() => {
  const D = { income: ['حقوق', 'درآمد حاصل از قراردادها', 'سود سرمایه‌گذاری', 'سود اقساط', 'درآمد خدمات', 'درآمد فروش', 'درآمد متفرقه'], expense: ['خوراک', 'مسکن', 'حمل‌ونقل', 'درمان', 'هزینه‌های جاری', 'هزینه‌های اداری', 'هزینه‌های پرسنلی', 'هزینه‌های سرمایه‌گذاری', 'هزینه‌های قراردادها', 'کارمزد بانکی', 'جریمه‌ها', 'سایر هزینه‌ها'] };
  const checkKind = k => { if (!['income', 'expense'].includes(k)) throw new Error('نوع دسته‌بندی نامعتبر است'); };
  const get = k => (DB.get().settings.categories || {})[k] || D[k];
  const set = (k, list, auditAction, auditDetail) => DB.commitWithLock(s => {
    s.settings.categories = s.settings.categories || {};
    s.settings.categories[k] = list;
    if (auditAction && DB.pushAudit) DB.pushAudit(s, auditAction, auditDetail);
  });
  function add(k, name) {
    checkKind(k);
    name = Calc.trimLimit(name, 80);
    if (!name) throw new Error('نام دسته الزامی است');
    if (get(k).some(x => Calc.normText(x) === Calc.normText(name))) throw new Error('این دسته قبلاً وجود دارد');
    return set(k, [...get(k), name], 'cat_add', k + ': ' + name);
  }
  const remove = (k, name) => {
    checkKind(k);
    return set(k, get(k).filter(x => x !== name), 'cat_del', k + ': ' + name);
  };
  return { get, add, remove };
})();

/* بودجه‌بندی ماهانه هزینه‌ها به تفکیک دسته */
const Budgets = (() => {
  const getAll = () => {
    const b = DB.get().budgets;
    return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  };
  const set = (category, amount) => {
    const name = Calc.trimLimit(category, 80);
    if (!name || ['__proto__', 'constructor', 'prototype'].includes(name)) throw new Error('نام دسته برای بودجه الزامی است');
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('سقف بودجه باید عدد صحیح مثبت باشد');
    return DB.commitWithLock(s => {
      s.budgets = s.budgets && typeof s.budgets === 'object' && !Array.isArray(s.budgets) ? s.budgets : {};
      s.budgets[name] = amount;
      if (DB.pushAudit) DB.pushAudit(s, 'budget_set', `${name}: ${amount}`);
    });
  };
  const remove = category => {
    const name = Calc.trimLimit(category, 80);
    return DB.commitWithLock(s => {
      if (!s.budgets || !Object.prototype.hasOwnProperty.call(s.budgets, name)) return;
      delete s.budgets[name];
      if (DB.pushAudit) DB.pushAudit(s, 'budget_del', name);
    });
  };
  function status(monthKey) {
    const mk = monthKey || Calc.monthKey(Calc.todayIso());
    const limits = getAll();
    const entries = Object.entries(limits).filter(([, v]) => Number.isSafeInteger(v) && v > 0);
    if (!entries.length) return [];
    const spentByCat = new Map();
    const tx = Calc.activeTx(DB.get().transactions);
    for (let i = 0; i < tx.length; i++) {
      const t = tx[i];
      if (t.type !== 'expense' || !t.category) continue;
      if (Calc.monthKey(t.date) !== mk) continue;
      spentByCat.set(t.category, (spentByCat.get(t.category) || 0) + (t.amount || 0));
    }
    return entries.map(([category, limit]) => {
      const spent = spentByCat.get(category) || 0;
      const pct = Math.round((spent / limit) * 100);
      const remaining = limit - spent;
      const level = spent > limit ? 'over' : pct >= 80 ? 'warn' : 'ok';
      return { category, limit, spent, remaining, pct, level, monthKey: mk };
    }).sort((a, b) => b.pct - a.pct);
  }
  return { getAll, set, remove, status };
})();
