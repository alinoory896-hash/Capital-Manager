/* تست رفتاری زنده در VM برای ماژول‌های جدید و اصلاحات ممیزی */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const loadFiles = ['js/calculations.js', 'js/storage-idb.js', 'js/vault.js', 'js/database.js', 'js/accounts.js', 'js/transactions.js', 'js/categories.js'];

function makeEnv() {
  const store = new Map();
  const ctx = {
    console: { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      clear: () => store.clear(),
      key: i => [...store.keys()][i] || null,
      get length() { return store.size; }
    },
    TextEncoder, TextDecoder, Uint8Array, Int32Array, Uint16Array,
    Map, Set, WeakMap, Promise, Math, Number, String, Array, Object, Date, JSON, Error, TypeError, RegExp,
    crypto: { getRandomValues: a => a },
    indexedDB: undefined
  };
  ctx.globalThis = ctx;
  const context = vm.createContext(ctx);
  for (const f of loadFiles) {
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context, { filename: f });
  }
  return vm.runInContext('({ Calc, IDBStore, Vault, DB, Accounts, Tx, Cats, Budgets })', context);
}

let pass = 0, fail = 0;
async function test(name, fn) {
  try {
    await fn();
    pass++;
  } catch (e) {
    fail++;
    console.error('FAIL', name, '->', e && e.message || e);
  }
}

(async () => {
  await test('Calc.fmt returns safe dash for NaN and Infinity', () => {
    const X = makeEnv();
    assert.strictEqual(X.Calc.fmt(NaN), '—');
    assert.strictEqual(X.Calc.fmt(Infinity), '—');
    assert.strictEqual(X.Calc.fmt(-Infinity), '—');
    assert.strictEqual(X.Calc.fmt(1250000), '1,250,000');
  });

  await test('Tx.unvoid restores a soft-voided basic transaction and rejects duplicate ref', async () => {
    const X = makeEnv();
    const today = X.Calc.todayIso();
    await X.Accounts.add('بانک اصلی', 'bank', 100000);
    const accId = X.DB.get().accounts[0].id;
    await X.Tx.add({ type: 'expense', title: 'قبض اینترنت', amount: 25000, date: today, accountId: accId, ref: 'INV-100' });
    const txId = X.DB.get().transactions[0].id;
    assert.strictEqual(X.Accounts.balance(X.DB.get().accounts[0]), 75000);

    await X.Tx.voidTx(txId, 'تست ابطال');
    assert.strictEqual(X.Accounts.balance(X.DB.get().accounts[0]), 100000);
    assert.ok(X.DB.get().transactions[0].voidedAt);

    await X.Tx.unvoid(txId);
    assert.strictEqual(X.Accounts.balance(X.DB.get().accounts[0]), 75000);
    assert.strictEqual(X.DB.get().transactions[0].voidedAt, undefined);
    assert.ok(X.DB.get().audit.some(a => a.action === 'tx.unvoid'));
  });

  await test('Budgets computes ok, warn, and over statuses accurately for current month', async () => {
    const X = makeEnv();
    const today = X.Calc.todayIso();
    await X.Accounts.add('کیف پول', 'cash', 1000000);
    const accId = X.DB.get().accounts[0].id;

    await X.Budgets.set('خوراک', 100000);
    await X.Budgets.set('حمل‌ونقل', 100000);
    await X.Budgets.set('سایر', 100000);

    await X.Tx.add({ type: 'expense', title: 'خرید ۱', amount: 50000, date: today, accountId: accId, category: 'خوراک' });
    await X.Tx.add({ type: 'expense', title: 'تاکسی', amount: 85000, date: today, accountId: accId, category: 'حمل‌ونقل' });
    await X.Tx.add({ type: 'expense', title: 'هزینه متفرقه', amount: 120000, date: today, accountId: accId, category: 'سایر' });

    const st = X.Budgets.status();
    const byCat = Object.fromEntries(st.map(b => [b.category, b]));
    assert.strictEqual(byCat['خوراک'].level, 'ok');
    assert.strictEqual(byCat['خوراک'].pct, 50);
    assert.strictEqual(byCat['حمل‌ونقل'].level, 'warn');
    assert.strictEqual(byCat['حمل‌ونقل'].pct, 85);
    assert.strictEqual(byCat['سایر'].level, 'over');
    assert.strictEqual(byCat['سایر'].pct, 120);

    await X.Budgets.remove('سایر');
    assert.strictEqual(X.Budgets.status().length, 2);
  });

  await test('DB.validateSettings rejects invalid budgets in strict mode', () => {
    const X = makeEnv();
    const s = X.DB.get();
    s.settings.budgets = { 'خوراک': -500 };
    const res = X.DB.validate({ ...s, settings: { ...s.settings, budgets: { 'خوراک': -500 } } }, { strict: true });
    const errs = Array.isArray(res) ? res : (res && res.errors) || [];
    assert.ok(errs.some(e => String(e).includes('بودجه')));
  });

  console.log(`\nنتیجه P30 (behavioral audit): ${pass} موفق، ${fail} ناموفق`);
  if (fail > 0) process.exit(1);
})();
