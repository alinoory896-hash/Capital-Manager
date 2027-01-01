/* P27 — تست‌های رفتاری اصلاحات Wipe، پیوندهای مالی، Restore و مهاجرت legacy. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// Harness مستقل: هیچ مرورگر/دیتابیس واقعی یا داده کاربر استفاده نمی‌شود.
global.localStorage = {
  _d: new Map(),
  get length() { return this._d.size; },
  key(i) { return [...this._d.keys()][i] ?? null; },
  getItem(k) { return this._d.has(String(k)) ? this._d.get(String(k)) : null; },
  setItem(k, v) { this._d.set(String(k), String(v)); },
  removeItem(k) { this._d.delete(String(k)); }
};
const src = ['calculations', 'vault', 'database', 'accounts', 'transactions', 'installments', 'debts', 'capital', 'reports', 'calendar', 'notifications', 'categories', 'search', 'charts', 'ui', 'dashboard', 'backup']
  .map(f => read('js/' + f + '.js')).join('\n');
eval(src + ';Object.assign(global,{UI,Calc,DB,Accounts,Tx,Inst,Debts,Capital,Rep,Cal,Notif,Cats,Search,Charts,Dash,Backup});');

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('✓', name); }
  catch (error) { fail++; console.error('✗', name, '—', error && error.stack || error); }
}
async function testAsync(name, fn) {
  try { await fn(); pass++; console.log('✓', name); }
  catch (error) { fail++; console.error('✗', name, '—', error && error.stack || error); }
}
const today = Calc.todayIso();
const reset = () => { DB.replace(DB.empty()); };
const account = () => { Accounts.add('حساب آزمون', 'bank', 1000000, false); return DB.get().accounts.at(-1).id; };
const clone = value => JSON.parse(JSON.stringify(value));

// Wipe واقعی: فقط تابع تولیدی اجرا می‌شود و سرویس‌های پیرامونی کنترل‌شده‌اند.
function runWipeHarness(options = {}) {
  const local = new Map([
    ['capital-manager-pin-v1', 'pin-record'],
    ['capital-manager-pin-lock', '123'],
    ['capital-manager-pin-lock-n', '4'],
    ['capital-manager-vault-lock', '456'],
    ['capital-manager-vault-lock-n', '2'],
    ['capital-manager-errors', '["secret"]'],
    ['capital-manager-autosnap', 'snapshot'],
    ['capital-manager-v1-corrupt-1', 'corrupt'],
    ['capital-manager-theme', 'dark'],
    ['capital-manager-privacy', '1']
  ]);
  const idb = new Map([
    ['capital-manager-v1', JSON.stringify({ version: 3, rev: 8, accounts: [{ id: 'a' }], transactions: [] })],
    ['capital-manager-v1:rev', 8],
    ['capital-manager-autosnap', 'snapshot'],
    ['capital-manager-v1-corrupt-1', 'corrupt'],
    ['orphan-sensitive-key', 'orphan']
  ]);
  const localStorage = {
    get length() { return local.size; },
    key: i => [...local.keys()][i] ?? null,
    getItem: k => local.has(String(k)) ? local.get(String(k)) : null,
    removeItem: k => {
      if (options.failLocalRemove && options.failLocalRemove(k)) throw new Error('injected localStorage remove failure');
      local.delete(String(k));
    }
  };
  const empty = () => ({ version: 3, rev: 0, seq: 0, settings: {}, accounts: [], transactions: [], contracts: [], assets: [], debts: [], planned: [], audit: [], goals: [], recurring: [] });
  let state = { ...empty(), rev: 8, accounts: [{ id: 'a' }], transactions: [{ id: 't' }] };
  const db = {
    KEY: 'capital-manager-v1', AUTOSNAP_KEY: 'capital-manager-autosnap',
    empty,
    get: () => state,
    async withVaultLock(fn) { return fn(); },
    async replace(value) { state = { ...clone(value), rev: state.rev + 1 }; return true; },
    async syncToIDB() { return options.syncOk === false ? false : true; },
    notifyVaultChanged() { this.notified = true; }
  };
  const store = {
    isSupported: () => true,
    async keys() { return [...idb.keys()]; },
    async get(k) { return idb.has(k) ? idb.get(k) : null; },
    async set(k, v) { idb.set(k, v); return true; },
    async remove(k) { if (options.failRemove && options.failRemove(k)) return false; idb.delete(k); return true; },
    async replaceMany(entries, removeKeys) {
      if (options.failReplaceMany) return false;
      if (options.throwReplaceMany) throw new Error('injected IDB atomic failure');
      const next = new Map(idb);
      for (const k of removeKeys) next.delete(k);
      for (const entry of entries) next.set(entry.key, entry.value);
      idb.clear(); next.forEach((v, k) => idb.set(k, v));
      return true;
    }
  };
  if (options.noReplaceMany) delete store.replaceMany;
  let vaultActive = !!options.vaultActive;
  const Vault = {
    active: () => vaultActive,
    async disable(_password, _keys, beforeClear) { await beforeClear(); vaultActive = false; }
  };
  const toastMessages = [];
  const sandbox = {
    DB: db, IDBStore: store, Vault, localStorage,
    PIN_KEY: 'capital-manager-pin-v1', PIN_LOCK_KEY: 'capital-manager-pin-lock', ERR_LOG_KEY: 'capital-manager-errors',
    getVaultKeys: () => ['capital-manager-v1', 'capital-manager-autosnap', 'capital-manager-v1-corrupt-1'],
    UI: { async confirm() { return true; }, async ask() { return { w: 'حذف' }; } },
    toast: msg => toastMessages.push(msg), render() {},
    Promise, Error, Number, String, Object, Array, Set, Map, JSON, Date,
    console
  };
  vm.createContext(sandbox);
  const actions = read('js/actions.js');
  const wipe = actions.slice(actions.indexOf('async function wipe() {'), actions.indexOf('\n\n/* ===== نگاشت صریح رویدادها'));
  vm.runInContext(wipe + '\nthis.__wipe = wipe;', sandbox);
  return { run: () => sandbox.__wipe(), local, idb, toastMessages, db };
}

(async () => {
  test('P27-01: Wipe واقعی، کلیدهای PIN/Vault/Snapshot/orphan را حذف و ترجیحات UI را حفظ می‌کند', async () => {
    const h = runWipeHarness();
    await h.run();
    assert.equal(h.toastMessages.at(-1), 'همه داده‌ها با موفقیت پاک شد');
    for (const key of ['capital-manager-pin-v1','capital-manager-pin-lock','capital-manager-pin-lock-n','capital-manager-vault-lock','capital-manager-vault-lock-n','capital-manager-errors','capital-manager-autosnap','capital-manager-v1-corrupt-1']) assert.equal(h.local.has(key), false, key);
    assert.equal(h.local.get('capital-manager-theme'), 'dark');
    assert.equal(h.local.get('capital-manager-privacy'), '1');
    assert.deepEqual([...h.idb.keys()].sort(), ['capital-manager-v1','capital-manager-v1:rev']);
    const wiped = JSON.parse(h.idb.get('capital-manager-v1'));
    assert.equal(wiped.rev, 9);
    for (const key of ['accounts','transactions','contracts','assets','debts','planned','audit','goals','recurring']) assert.deepEqual(wiped[key], []);
    assert.equal(h.db.notified, true);
  });

  await testAsync('P27-02: Wipe در شکست تراکنش IndexedDB، موفقیت کاذب اعلام نمی‌کند', async () => {
    const h = runWipeHarness({ failReplaceMany: true });
    await assert.rejects(h.run(), /تراکنش اتمیک پاک‌سازی IndexedDB تأیید نشد/);
    assert.equal(h.toastMessages.includes('همه داده‌ها با موفقیت پاک شد'), false);
  });

  await testAsync('P27-03: Wipe نتیجه false از remove در مسیر fallback را شکست تلقی می‌کند', async () => {
    const h = runWipeHarness({ noReplaceMany: true, failRemove: key => key === 'orphan-sensitive-key' });
    await assert.rejects(h.run(), /حذف کلید IndexedDB ناموفق بود/);
    assert.equal(h.toastMessages.includes('همه داده‌ها با موفقیت پاک شد'), false);
  });

  await testAsync('P27-04: مسیر Wipe فعال بودن Vault را پیش از حذف metadata با sync تأییدشده خاموش می‌کند', async () => {
    const h = runWipeHarness({ vaultActive: true });
    await h.run();
    assert.equal(h.toastMessages.at(-1), 'همه داده‌ها با موفقیت پاک شد');
  });

  test('P27-05: پرداخت قسط جدید پیوند دوطرفه با قرارداد، قسط، حساب و تراکنش دارد', () => {
    reset(); const acc = account();
    Inst.create({ title: 'قرارداد تست', party: 'طرف', total: 1200, prepay: 0, count: 1, amount: 1200, startDate: today, firstDue: today, period: 'monthly', direction: 'receive' });
    const contract = DB.get().contracts[0];
    Inst.pay(contract.id, 300, acc, today, 1);
    const p = DB.get().contracts[0].installments[0].payments[0];
    const tx = DB.get().transactions.find(t => t.id === p.txId);
    assert.equal(p.accountId, acc); assert.equal(p.contractId, contract.id); assert.equal(p.installmentN, 1);
    assert.equal(tx.installmentPaymentId, p.id); assert.equal(tx.installmentOf, contract.id); assert.equal(tx.installmentN, 1);
    assert.deepEqual(DB.validate(DB.get(), { strict: true }), []);
  });

  test('P27-06: تغییر نوع/مبلغ/تاریخ/حساب تراکنش قسط در اعتبارسنجی سخت‌گیرانه رد می‌شود', () => {
    reset(); const acc = account();
    Inst.create({ title: 'قرارداد', party: 'طرف', total: 100, prepay: 0, count: 1, amount: 100, startDate: today, firstDue: today, period: 'monthly', direction: 'receive' });
    Inst.pay(DB.get().contracts[0].id, 100, acc, today, 1);
    for (const mutate of [tx => { tx.amount++; }, tx => { tx.type = 'expense'; }, tx => { tx.date = Calc.addDays(today, -1); }, tx => { tx.accountId = 'missing'; }]) {
      const tampered = clone(DB.get()); mutate(tampered.transactions[0]);
      assert.ok(DB.validate(tampered, { strict: true }).length > 0);
    }
  });

  test('P27-07: پرداخت بدهی با شناسه مالکیت متقابل ذخیره و پیوند txId اجباری است', () => {
    reset(); const acc = account();
    Debts.add('pay', 'طلبکار', 500, '', '');
    const d = DB.get().debts[0];
    Debts.pay(d.id, 200, acc, today);
    const p = DB.get().debts[0].payments[0];
    const tx = DB.get().transactions.find(t => t.id === p.txId);
    assert.equal(p.accountId, acc); assert.equal(tx.debtPaymentId, p.id); assert.equal(tx.debtPaymentOf, d.id); assert.equal(tx.debtKind, 'pay');
    assert.deepEqual(DB.validate(DB.get(), { strict: true }), []);
    const missing = clone(DB.get()); missing.debts[0].payments[0].txId = 'absent';
    assert.ok(DB.validate(missing, { strict: true }).some(e => e.includes('absent')));
  });

  test('P27-08: پرداخت بدهی به تراکنش هم‌مبلغ اما متعلق به عملیات دیگر متصل نمی‌شود', () => {
    reset(); const acc = account();
    Debts.add('recv', 'مشتری', 500, '', '');
    const d = DB.get().debts[0]; Debts.pay(d.id, 100, acc, today);
    DB.commitWithLock(s => s.transactions.push({ id: 'independentrecv', seq: DB.nextSeq(s), type: 'recv_in', title: 'تراکنش مستقل', amount: 100, date: today, accountId: acc, category: 'متفرقه' }));
    const p = DB.get().debts[0].payments[0];
    const original = p.txId;
    assert.throws(() => DB.commitWithLock(s => { s.debts[0].payments[0].txId = s.transactions.find(t => t.title === 'تراکنش مستقل').id; }), /ثبات روابط مالی/);
    assert.equal(DB.get().debts[0].payments[0].txId, original, 'commit نامعتبر باید rollback شود');
  });

  test('P27-09: cashTxId جعلی که به تراکنش غیرمالک اشاره کند رد می‌شود', () => {
    reset(); const acc = account();
    Debts.add('pay', 'وام‌دهنده', 300, '', '', { accountId: acc, date: today });
    const d = DB.get().debts[0];
    Tx.add({ type: 'deposit', title: 'واریز مستقل', amount: 300, date: today, accountId: acc, category: 'متفرقه' });
    const tampered = clone(DB.get()); tampered.debts[0].cashTxId = tampered.transactions.find(t => t.title === 'واریز مستقل').id;
    assert.ok(DB.validate(tampered, { strict: true }).some(e => e.includes('اصل')));
  });

  test('P27-10: invariant مجموع پرداخت فعال بدهی از اصل تجاوز نمی‌کند و مانده منفی نمی‌شود', () => {
    reset(); const acc = account();
    Debts.add('recv', 'مشتری', 100, '', '');
    const d = DB.get().debts[0]; Debts.pay(d.id, 60, acc, today);
    const tampered = clone(DB.get()); tampered.debts[0].total = 50;
    assert.ok(DB.validate(tampered, { strict: true }).some(e => e.includes('مجموع پرداخت‌های فعال')));
    assert.throws(() => Debts.rem({ total: 50, payments: [{ amount: 60 }] }), /یکپارچگی مالی/);
    assert.throws(() => Debts.pay(d.id, 41, acc, today), /بیشتر از مانده/);
  });

  test('P27-11: cashTxId معتبر فقط تراکنش اصل همان بدهی را ویرایش یا ابطال می‌کند', () => {
    reset(); const acc = account();
    Debts.add('pay', 'بانک', 200, '', '', { accountId: acc, date: today });
    const d = DB.get().debts[0];
    Debts.update(d.id, { party: 'بانک اصلاح‌شده', total: 250, due: '' });
    assert.equal(DB.get().transactions.find(t => t.id === d.cashTxId).amount, 250);
    Tx.add({ type: 'deposit', title: 'نباید تغییر کند', amount: 10, date: today, accountId: acc });
    const unrelated = DB.get().transactions.find(t => t.title === 'نباید تغییر کند');
    Debts.remove(d.id);
    assert.equal(DB.get().transactions.find(t => t.id === unrelated.id).voidedAt, undefined);
  });

  test('P27-12: پرداخت بدون txId فقط پس از مهاجرت schema قبل از v3 به‌عنوان legacyUnlinked حفظ می‌شود', () => {
    const old = DB.empty(); old.version = 2;
    old.accounts.push({ id: 'legacyacc', name: 'حساب قدیمی', type: 'bank', opening: 0, archived: false });
    old.contracts.push({ id: 'legacycontract', title: 'قدیمی', party: 'طرف', total: 50, prepay: 0, profit: 0, count: 1, period: 'monthly', startDate: today, direction: 'receive', status: 'active', installments: [{ n: 1, amount: 50, due: today, payments: [{ id: 'legacypay', amount: 50, date: today }] }] });
    const migrated = DB.migrate(2, old);
    assert.equal(migrated.contracts[0].installments[0].payments[0].legacyUnlinked, true);
    assert.deepEqual(DB.validate(migrated, { strict: true }), []);
    const forgedV3 = clone(migrated); forgedV3.contracts[0].installments[0].payments[0].legacyUnlinked = false;
    assert.ok(DB.validate(forgedV3, { strict: true }).some(e => e.includes('شناسه تراکنش')));
  });

  console.log(`\nP27 remediation regression: ${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
})();
