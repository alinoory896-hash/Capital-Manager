/* رگرسیون مرحله ۳: ثبت گروهی، نسخه rollback و حافظه تبدیل تاریخ */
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
  await X.Accounts.add('بانک', 'bank', 1000);
  return { X, acc: X.DB.get().accounts[0].id, today: X.Calc.todayIso() };
}
const row = (acc, date, amount, type = 'expense') => ({ type, title: 'ردیف ' + amount, amount, date, accountId: acc, toAccountId: '', category: '', ref: '', tags: 'ورود-CSV' });
const json = X => JSON.stringify(X.DB.get());

(async () => {
  await test('addMany همه ردیف‌ها را با یک commit و یک audit ثبت می‌کند', async () => {
    const { X, acc, today } = await seeded();
    const rev = X.DB.get().rev, audits = X.DB.get().audit.length;
    await X.Tx.addMany([row(acc, today, 500, 'income'), row(acc, today, 100), row(acc, today, 200)]);
    const s = X.DB.get();
    assert.strictEqual(s.rev, rev + 1);
    assert.strictEqual(s.transactions.length, 3);
    assert.strictEqual(s.audit.length, audits + 1);
    assert.strictEqual(new Set(s.transactions.map(t => t.seq)).size, 3);
  });

  await test('addMany اتمیک است: ردیف نامعتبر یا موجودی منفی هیچ چیزی ثبت نمی‌کند', async () => {
    const { X, acc, today } = await seeded();
    await X.Tx.add(row(acc, today, 10));
    const before = json(X);
    for (const bad of [row(acc, 'bad', 5), row(acc, today, 100000)]) {
      await assert.rejects(async () => X.Tx.addMany([row(acc, today, 20), bad]));
      assert.strictEqual(json(X), before);
    }
  });

  await test('rollback پس از چند commit همیشه آخرین وضعیت ذخیره‌شده را برمی‌گرداند', async () => {
    const { X, acc, today } = await seeded();
    for (const n of [1, 2, 3]) {
      await X.Tx.add(row(acc, today, n));
      const before = json(X);
      await assert.rejects(async () => X.DB.commitWithLock(s => { s.transactions.length = 0; throw new Error('x'); }));
      assert.strictEqual(json(X), before);
      await assert.rejects(async () => X.Tx.add(row(acc, today, 100000)));
      assert.strictEqual(json(X), before);
    }
  });

  await test('isoToJ با حافظه همان خروجی را می‌دهد و ورودی خراب خطا می‌دهد', async () => {
    const { X } = await seeded();
    for (let i = -20000; i < 5000; i += 7) {
      const iso = X.Calc.addDays('2026-01-01', i), first = X.Calc.isoToJ(iso);
      assert.strictEqual(X.Calc.isoToJ(iso), first);
      assert.strictEqual(X.Calc.jToIso(first) || iso, iso);
    }
    assert.throws(() => X.Calc.isoToJ(undefined));
  });

  console.log(`\nنتیجه P33 (phase 3): ${pass} موفق، ${fail} ناموفق`);
  if (fail) process.exit(1);
})();
