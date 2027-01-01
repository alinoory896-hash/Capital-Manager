/* رگرسیون اصلاحات و امکانات ۶۷.۱ تا ۶۷.۵ */
const fs = require('fs'), path = require('path'), assert = require('assert');
process.chdir(path.join(__dirname, '..'));
require(process.cwd() + '/tests/_appsrc');
global.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = v; }, removeItem(k) { delete this._d[k]; } };
global.esc = s => String(s);
const src = ['calculations', 'vault', 'database', 'accounts', 'transactions', 'installments', 'debts', 'capital', 'categories', 'calendar', 'notifications', 'reports', 'search', 'charts', 'ui', 'dashboard', 'backup', 'savings'].map(f => fs.readFileSync('js/' + f + '.js', 'utf8')).join('\n');
const grab = (file, name) => {
  const s = fs.readFileSync('js/' + file + '.js', 'utf8'), a = s.indexOf('function ' + name + '(');
  assert.ok(a >= 0, name);
  return s.slice(a, s.indexOf('\n}\n', a) + 3);
};
eval(src + grab('actions', 'parseBankCsv') + grab('actions', 'buildXlsx') + grab('views', 'recurringSuggestions') +
  ';Object.assign(global,{Calc,DB,Accounts,Tx,Debts,Rep,Backup,Savings,parseBankCsv,buildXlsx,recurringSuggestions,pack,unpack});');

let failed = 0;
const test = async (name, fn) => {
  try { await DB.replace(DB.empty()); await fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' - ' + e.message); }
};
const account = async () => { await Accounts.add('b', 'bank', 100000, false); return DB.get().accounts[0].id; };

(async () => {
  const today = Calc.todayIso();
  await test('CSV: مبلغ منفی هزینه است و ردیف نامعتبر رد می‌شود', () => {
    const r = parseBankCsv('d,t,a\n1405/10/01,"الف, ب",-۵۰۰\n2026-12-01,x,900');
    assert.deepStrictEqual([r[0].type, r[0].amount, r[0].title, r[1].type], ['expense', 500, 'الف, ب', 'income']);
    assert.throws(() => parseBankCsv('d,t,a\nbad,x,1'));
    const m = parseBankCsv('x;out;in;date\nA;500;;2026-12-01\nB;;900;2026-12-02', { d: 3, t: 0, a: 1, c: 2 });
    assert.deepEqual(m.map(x => [x.type, x.amount]), [['expense', 500], ['income', 900]]);
    assert.throws(() => parseBankCsv('d,t,a\n2026-12-01,x,1,000', { d: 0, t: 1, a: 2 }));
  });
  await test('XLSX یک فایل ZIP معتبر می‌سازد', () => {
    const out = buildXlsx({ cols: ['a'], rows: [['=1+1'], [5]] });
    assert.deepStrictEqual([...out.slice(0, 4)], [80, 75, 3, 4]);
    assert.ok(Buffer.from(out).toString().includes('<t xml:space="preserve">=1+1</t>'));
  });
  await test('پیشنهاد تکراری فقط پس از سه ماه و پیش از ثبت ماه جاری', async () => {
    const id = await account();
    for (const d of [-32, -62, -93]) await Tx.add({ type: 'expense', title: 'rent', amount: 10, date: Calc.addDays(today, d), accountId: id });
    assert.strictEqual(recurringSuggestions().length, 1);
    await Tx.add({ type: 'expense', title: 'rent', amount: 10, date: today, accountId: id });
    assert.strictEqual(recurringSuggestions().length, 0);
  });
  await test('هشدار پشتیبان: نبود checksum و مغایرت پس‌انداز', () => {
    assert.strictEqual(Backup.warnings({}, { goals: [{ id: 'g', title: 't', saved: 5 }], transactions: [] }).length, 2);
  });
  await test('تغییر نام طرف بدهی عنوان تراکنش را هم تغییر می‌دهد', async () => {
    const id = await account();
    await Debts.add('recv', 'OLDNAME', 500, '', '', { accountId: id, date: today });
    await Debts.update(DB.get().debts[0].id, { party: 'NEWNAME', total: 500 });
    assert.ok(DB.get().transactions[0].title.includes('NEWNAME'));
  });
  await test('گزارش: تاریخ آینده و فیلتر نامرتبط نادیده گرفته می‌شوند', async () => {
    const id = await account();
    await Tx.add({ type: 'income', title: 'f', amount: 7, date: Calc.addDays(today, 40), accountId: id });
    assert.strictEqual(Rep.run('income', { from: '', to: '' }).rows.length, 0);
    assert.strictEqual(Rep.run('income', { from: '', to: Calc.addDays(today, 60), status: 'x' }).rows.length, 1);
  });
  await test('فشرده‌سازی رفت‌وبرگشت بدون تغییر', () => {
    const t = 'تراکنش {"amount":1} 😀 '.repeat(4000);
    const p = pack(t, 1);
    assert.ok(p.length < t.length);
    assert.strictEqual(unpack(p), t);
  });
  await test('CSV: مبلغ ویرگول‌دار بدون گیومه رد و با گیومه درست خوانده می‌شود', () => {
    assert.throws(() => parseBankCsv('d,t,a\n1405/10/01,rent,1,000,000'));
    assert.strictEqual(parseBankCsv('d,t,a\n1405/10/01,rent,"1,000,000"')[0].amount, 1000000);
  });
  await test('تغییر نام کوتاه طرف بدهی فقط پسوند عنوان را عوض می‌کند', async () => {
    const id = await account();
    await Debts.add('recv', 'ا', 500, '', '', { accountId: id, date: today });
    const before = DB.get().transactions[0].title;
    await Debts.update(DB.get().debts[0].id, { party: 'رضا', total: 500 });
    assert.strictEqual(DB.get().transactions[0].title, before.slice(0, -1) + 'رضا');
  });
  console.log(failed ? 'نتیجه: ' + failed + ' ناموفق' : 'نتیجه: همه موفق');
  process.exit(failed ? 1 : 0);
})();
