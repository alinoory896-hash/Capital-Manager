/* رگرسیون موارد باقی‌مانده ممیزی v67.6.0 */
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const checks = {
  'نسخه داخل برنامه با package.json یکی است': () => assert.ok(read('js/app.js').includes("APP_VERSION = '" + JSON.parse(read('package.json')).version + "'")),
  'F-01 ثبت واقعی تاریخ می‌گیرد و به Cal.realize می‌دهد': () => { assert.match(read('js/actions.js'), /Cal\.realize\(el\.dataset\.id, r\.acc, Calc\.jToIso\(r\.d\)\)/); assert.match(read('js/calendar.js'), /date > Calc\.todayIso\(\)\) throw/); },
  'F-06 بازگشت فقط پنجره را می‌بندد': () => assert.match(read('js/app.js'), /history\.(?:pushState|replaceState)\(\{ page \}[\s\S]{0,120}return;/),
  'F-09 خانه خالی در نمای کارتی': () => assert.match(read('css/material3.css'), /\.rt td:empty\{display:none\}/),
  'S-01 مبلغ در خطا و تأیید مخفی می‌شود': () => { assert.ok(!read('js/accounts.js').includes('Calc.fmt(bal)')); assert.ok(!read('js/actions.js').includes('${Calc.fmt(t.amount)}')); },
  'S-03 پیشنهاد رمزنگاری پس از پین': () => assert.match(read('js/actions.js'), /await ACTIONS\['vault-toggle'\]\(\)/),
  'U-07 نتیجه جستجو شناسه رکورد دارد': () => { assert.match(read('js/search.js'), /id: t\.id/); assert.match(read('js/views.js'), /data-rec=/); },
  'IDB خطای بازیابی ثبت می‌شود': () => assert.match(read('js/database.js'), /recordError\('idb-restore'/)
};
let fail = 0;
for (const [n, f] of Object.entries(checks)) { try { f(); console.log('✓', n); } catch (e) { fail++; console.log('✗', n, e.message); } }
console.log(`P28: ${Object.keys(checks).length - fail} موفق، ${fail} ناموفق`);
process.exit(fail ? 1 : 0);
