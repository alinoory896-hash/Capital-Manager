/* رگرسیون مرحله ۲: CSV، وضعیت بخش‌های داشبورد، عنوان تب، واگرد و دکمه شناور */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const actions = read('js/actions.js');
const start = actions.indexOf('function parseBankCsv(');
const fn = actions.slice(start, actions.indexOf('\n}\n', start) + 2);
const parse = eval('(() => {' + read('js/calculations.js') + '\n' + fn + '\nreturn parseBankCsv; })()');

let pass = 0, fail = 0;
const test = (name, f) => { try { f(); pass++; } catch (e) { fail++; console.error('FAIL', name, '->', e.message); } };
const row = (date, amount) => parse('d,t,a\n' + date + ',x,"' + amount + '"')[0];

test('اعشار صفر پذیرفته می‌شود', () => {
  assert.strictEqual(row('2026-03-05', '1,000.00').amount, 1000);
  assert.strictEqual(row('2026-03-05', '-۱۲٬۵۰۰٫۰').amount, 12500);
});
test('اعشار غیرصفر و «1.000» مبهم رد می‌شوند', () => {
  for (const v of ['1000.5', '1.000', '10.05']) assert.throws(() => row('2026-03-05', v), undefined, v);
});
test('تاریخ میلادی با / و ساعت', () => {
  for (const d of ['2026/3/5', '2026-03-05 14:30', '2026-03-05T14:30:00Z', '۲۰۲۶/۰۳/۰۵']) assert.strictEqual(row(d, '5').date, '2026-03-05', d);
});
test('تاریخ شمسی با ساعت', () => assert.strictEqual(row('1405/01/01 08:00', '5').date, row('1405/01/01', '5').date));
test('ترتیب روز/ماه/سال و جداکننده ناهمسان حدس زده نمی‌شوند', () => {
  for (const d of ['05/03/1405', '05/03/2026', '2026/03-05', '2026/13/01']) assert.throws(() => row(d, '5'), undefined, d);
});
test('دو ستون: خانه «-» صفر است و مبلغ نامعتبر رد می‌شود', () => {
  const map = { d: 0, t: 1, a: 2, c: 3 };
  assert.strictEqual(parse('d,t,out,in\n2026-03-05,x,-,900', map)[0].type, 'income');
  assert.throws(() => parse('d,t,out,in\n2026-03-05,x,10.50,900', map));
});
test('وضعیت بخش‌ها از همان کلیدی خوانده می‌شود که نوشته می‌شود', () => {
  assert.match(read('js/views.js'), /getItem\(DASH_KEY\)/);
  assert.match(read('js/boot.js'), /setItem\(DASH_KEY/);
});
test('عنوان تب پس از رندر صفحه تنظیم می‌شود', () => {
  const boot = read('js/boot.js');
  assert.ok(boot.indexOf('document.title = ') > boot.indexOf("$('#view').innerHTML = swBanner"));
  assert.ok(!read('js/app.js').includes('document.title'));
});
test('ابطال تراکنش نوار واگرد عمومی ندارد', () => assert.match(actions, /name === 'void-tx'\) return void fn/));
test('دکمه شناور در حالت خالی پنهان و toast بالاتر از نوار واگرد است', () => {
  const css = read('css/material3.css');
  assert.ok(css.includes('#fab[hidden]') && css.includes('.undo-bar ~ #toast'));
});

console.log(`\nنتیجه P32 (phase 2): ${pass} موفق، ${fail} ناموفق`);
if (fail) process.exit(1);
