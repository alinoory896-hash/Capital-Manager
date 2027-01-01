/* رگرسیون مرحله ۱: نام تابع تکراری، مخزن واحد بودجه، پیوندهای رکورد قرنطینه‌شده */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const files = ['calculations', 'storage-idb', 'vault', 'database', 'accounts', 'transactions', 'installments', 'debts', 'capital', 'savings', 'categories'];
const KEY = 'capital-manager-v1';

function makeEnv(stored) {
  const store = new Map(stored ? [[KEY, JSON.stringify(stored)]] : []);
  const ctx = {
    console: { log() {}, warn() {}, error() {}, debug() {} },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      key: i => [...store.keys()][i] || null,
      get length() { return store.size; }
    },
    TextEncoder, TextDecoder, structuredClone, indexedDB: undefined
  };
  const context = vm.createContext(ctx);
  for (const f of files) vm.runInContext(read('js/' + f + '.js'), context, { filename: f });
  return vm.runInContext('({ Calc, DB, Accounts, Tx, Debts, Inst, Savings, Budgets })', context);
}
const clone = x => JSON.parse(JSON.stringify(x));
const balance = X => X.Accounts.balance(X.DB.get().accounts[0]);

let pass = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); pass++; } catch (e) { fail++; console.error('FAIL', name, '->', e && e.message || e); }
}

async function seeded() {
  const X = makeEnv();
  await X.Accounts.add('بانک', 'bank', 10000000);
  return { X, acc: X.DB.get().accounts[0].id, today: X.Calc.todayIso() };
}

/* خراب‌کردن داده ذخیره‌شده، بارگذاری دوباره، و اطمینان از اینکه ثبت ممکن است و موجودی ثابت مانده */
async function reloadCorrupted(X, mutate) {
  const before = balance(X), data = clone(X.DB.get());
  mutate(data);
  const Y = makeEnv(data);
  assert.strictEqual(balance(Y), before, 'موجودی تغییر کرد');
  await Y.Tx.add({ type: 'expense', title: 'پس از قرنطینه', amount: 1, date: Y.Calc.todayIso(), accountId: Y.DB.get().accounts[0].id });
  await Y.DB.clearQuarantine();
  assert.strictEqual(Y.DB.get().quarantine.length, 0);
  return Y;
}

(async () => {
  await test('هیچ نام تابع یا ثابت سطح‌بالایی دو بار تعریف نشده است', () => {
    const seen = new Map(), dup = [];
    for (const f of fs.readdirSync(path.join(root, 'js'))) {
      for (const m of read('js/' + f).matchAll(/^(?:async )?(?:function|const|let|var) ([A-Za-z_$][\w$]*)/gm)) {
        if (seen.has(m[1])) dup.push(m[1] + ' (' + seen.get(m[1]) + ', ' + f + ')');
        seen.set(m[1], f);
      }
    }
    assert.deepStrictEqual(dup, []);
  });

  await test('Budgets در budgets ذخیره می‌کند و تبدیل واحد آن را تغییر می‌دهد', async () => {
    const { X } = await seeded();
    await X.Budgets.set('خوراک', 2000000);
    assert.strictEqual(X.DB.get().budgets['خوراک'], 2000000);
    assert.strictEqual(X.DB.get().settings.budgets, undefined);
    await X.DB.commitWithLock(s => X.DB.convertCurrencyUnit(s, 'تومان', 'ریال'));
    assert.strictEqual(X.Budgets.status()[0].limit, 20000000);
    await X.Budgets.remove('خوراک');
    assert.strictEqual(X.Budgets.status().length, 0);
  });

  const legacy = async (settingsBudgets, top, audit) => {
    const { X } = await seeded();
    const data = clone(X.DB.get());
    data.settings.budgets = settingsBudgets;
    data.budgets = top;
    data.audit = audit.map((a, n) => ({ id: 'x' + n, at: new Date().toISOString(), action: a[0], detail: a[1] }));
    return makeEnv(data).DB.get();
  };

  await test('مهاجرت: مبلغ قدیمی پس از تبدیل واحد با همان تبدیل اصلاح می‌شود', async () => {
    const s = await legacy({ a: 2000000 }, {}, [['budget_set', 'a: 2000000'], ['currency_convert', 'تومان -> ریال']]);
    assert.strictEqual(s.budgets.a, 20000000);
    assert.strictEqual(s.settings.budgets, undefined);
  });

  await test('مهاجرت: در تعارض، مقدار ثبت‌شدهٔ جدیدتر می‌ماند و یادداشت ثبت می‌شود', async () => {
    const s = await legacy({ a: 100, b: 500 }, { a: 200, b: 900 }, [['budget_set', 'a: 200'], ['budget_set', 'a: 100'], ['budget_set', 'b: 500'], ['budget_set', 'b: 900']]);
    assert.strictEqual(s.budgets.a, 100);
    assert.strictEqual(s.budgets.b, 900);
    assert.strictEqual(s.audit.filter(x => x.action === 'budget_merge').length, 2);
  });

  await test('مهاجرت: واحد نامطمئن بدون حدس‌زدن علامت می‌خورد', async () => {
    const s = await legacy({ a: 100 }, {}, [['currency_convert', 'تومان -> ریال']]);
    assert.strictEqual(s.budgets.a, 100);
    assert.ok(s.audit.some(x => x.action === 'budget_merge'));
  });

  await test('بدهی خراب: تراکنش اصل و پرداخت می‌ماند و برنامه قفل نمی‌شود', async () => {
    const { X, acc, today } = await seeded();
    await X.Debts.add('recv', 'علی', 500000, '', '', { accountId: acc, date: today });
    await X.Debts.pay(X.DB.get().debts[0].id, 100000, acc, today);
    const Y = await reloadCorrupted(X, d => { d.debts[0].due = 'bad'; });
    assert.ok(Y.DB.get().transactions.every(t => !t.debtOf && !t.debtPaymentOf));
  });

  await test('قرارداد خراب: تراکنش قسط و پیش‌پرداخت می‌ماند و برنامه قفل نمی‌شود', async () => {
    const { X, acc, today } = await seeded();
    await X.Inst.create({ title: 'قرارداد', direction: 'pay', total: 3000, prepay: 1000, profit: 0, count: 2, amount: 1000, startDate: today, firstDue: today, period: 'monthly', prepayAccountId: acc });
    await X.Inst.pay(X.DB.get().contracts[0].id, 1000, acc, today);
    await reloadCorrupted(X, d => { d.contracts[0].period = 'bad'; });
  });

  await test('هدف خراب: تراکنش پس‌انداز می‌ماند و برنامه قفل نمی‌شود', async () => {
    const { X, acc } = await seeded();
    await X.Savings.addGoal('سفر', 1000000, 1000, acc);
    const Y = await reloadCorrupted(X, d => { d.goals[0].target = -1; });
    assert.ok(Y.DB.get().transactions.some(t => t.deletedGoalId));
  });

  await test('تراکنش خراب: بدهی و قرارداد می‌مانند و پیوند پرداخت برداشته می‌شود', async () => {
    const { X, acc, today } = await seeded();
    await X.Debts.add('recv', 'علی', 500000, '', '', { accountId: acc, date: today });
    await X.Debts.pay(X.DB.get().debts[0].id, 100000, acc, today);
    const data = clone(X.DB.get());
    data.transactions.forEach(t => { t.date = 'bad'; });
    const Y = makeEnv(data), d = Y.DB.get().debts[0];
    assert.ok(!d.cashTxId && d.payments[0].legacyUnlinked);
    await Y.DB.clearQuarantine();
  });

  console.log(`\nنتیجه P31 (phase 1): ${pass} موفق، ${fail} ناموفق`);
  if (fail) process.exit(1);
})();
