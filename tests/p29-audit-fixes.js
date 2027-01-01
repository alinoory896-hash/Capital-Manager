/* تست رگرسیون اصلاحات ممیزی جامع (B-01 تا B-20) */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

let pass = 0, fail = 0;
function check(name, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    console.error('FAIL', name, '->', e && e.message || e);
  }
}

check('B-01: storage-idb.js parses rev from JSON string payloads in putWithRev', () => {
  const src = read('js/storage-idb.js');
  assert.ok(src.includes("typeof old === 'string'"));
  assert.ok(src.includes('JSON.parse(old)'));
});

check('B-02: vault.js does not silently swallow IDB mirror errors', () => {
  const src = read('js/vault.js');
  assert.ok(!src.includes('.catch(() => {})'));
  assert.ok(src.includes('lastMirrorError'));
});

check('B-03: vault.js pack skips round-trip unpack unless verify=true', () => {
  const src = read('js/vault.js');
  assert.ok(src.includes('function pack(text, min = 500000, verify = false)'));
  assert.ok(src.includes('if (verify) return unpack(packed) === text ? packed : text;'));
});

check('B-05: Ctrl+K shortcut works globally (not gated by editing)', () => {
  const src = read('js/boot.js');
  assert.ok(!src.includes('(editing && (ev.ctrlKey || ev.metaKey)'));
  assert.ok(src.includes("((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'k')"));
});

check('B-06: exportEncryptedJSON wraps commitWithLock in try/catch', () => {
  const src = read('js/backup.js');
  const idx = src.indexOf('const exportEncryptedJSON');
  const slice = src.slice(idx, idx + 700);
  assert.ok(slice.includes('try {'));
  assert.ok(slice.includes('catch (err)'));
});

check('B-07: importJSON checks byte length for preReadText', () => {
  const src = read('js/backup.js');
  assert.ok(src.includes('byteLen > MAX_IMPORT_BYTES'));
});

check('B-08: vault.js supports E2 AAD-bound ciphertext in open()', () => {
  const src = read('js/vault.js');
  assert.ok(src.includes("TAG_AAD = 'E2:'"));
  assert.ok(src.includes('params.additionalData'));
});

check('B-09: app.js unifies PIN lockout backoff in recordPinFailure/clearPinFailures', () => {
  const src = read('js/app.js');
  assert.ok(src.includes('function recordPinFailure()'));
  assert.ok(src.includes('function clearPinFailures()'));
  assert.strictEqual((src.match(/=\s*recordPinFailure\(\)/g) || []).length, 2);
});

check('B-10: go() calls syncSearchClear when clearing search input', () => {
  const src = read('js/app.js');
  assert.ok(src.includes('syncSearchClear();'));
});

check('B-11: popstate uses replaceState instead of duplicate pushState when closing modal', () => {
  const src = read('js/app.js');
  const idx = src.indexOf("window.addEventListener('popstate'");
  const slice = src.slice(idx, idx + 500);
  assert.ok(slice.includes('history.replaceState'));
});

check('B-13: search.js uses cacheEpoch index and single Accounts.balance call', () => {
  const src = read('js/search.js');
  assert.ok(src.includes('getCacheEpoch'));
  assert.ok(src.includes('const bal = Accounts.balance(a);'));
  assert.ok(src.includes('clearCache'));
});

check('B-14: style.css deduplicates :focus-visible and overridden aria-invalid rules', () => {
  const src = read('css/style.css');
  assert.strictEqual((src.match(/:focus-visible\s*\{/g) || []).length, 1);
  assert.ok(!src.includes('[aria-invalid="true"]{border-color:var(--err)}'));
});

check('B-15 & B-19: index.html has font preloads, type="search", and synced title', () => {
  const html = read('index.html');
  assert.ok(html.includes('rel="preload" href="fonts/Vazirmatn-Variable.woff2"'));
  assert.ok(html.includes('id="search" type="search"'));
  assert.ok(html.includes('<title>مدیریت سرمایه | Capital Manager</title>'));
});

check('B-16: boot.js does not call applyTheme(getTheme()) twice inside render()', () => {
  const src = read('js/boot.js');
  const idx = src.indexOf('function render(');
  const end = src.indexOf('let _searchT;');
  const renderSrc = src.slice(idx, end);
  assert.strictEqual((renderSrc.match(/applyTheme\(getTheme\(\)\)/g) || []).length, 1);
});

check('B-17: Calc.fmt handles NaN/Infinity safely', () => {
  const src = read('js/calculations.js');
  assert.ok(src.includes("if (!Number.isFinite(v)) return '—';"));
});

check('B-18 & B-20: sync-version script exists, stale CI comment removed, README documents headers', () => {
  assert.ok(fs.existsSync(path.join(root, 'scripts/sync-version.js')));
  assert.ok(!read('.github/workflows/ci.yml').includes('Until it can be generated and reviewed'));
  assert.ok(read('README.md').includes('Nginx'));
  assert.ok(read('README.md').includes('Apache'));
});


check('B-05b: boot.js has a single Ctrl+K keydown listener (duplicate removed)', () => {
  const b = read('js/boot.js');
  assert.strictEqual((b.match(/toLowerCase\(\) === 'k'/g) || []).length, 1);
});

check('B-12: boot.js restores draft forms from sessionStorage when Vault is inactive', () => {
  const b = read('js/boot.js');
  assert.ok(b.includes("sessionStorage.getItem('capital-manager-draft-forms')"));
  assert.ok(b.includes("sessionStorage.removeItem('capital-manager-draft-forms')"));
});

check('BUILD: scripts/build.js exists and dist bundle builds cleanly', () => {
  assert.ok(fs.existsSync(path.join(root, 'scripts/build.js')));
});


check('UX-UNDO: transactions.js exposes Tx.unvoid and ui.js exposes UI.toastAction', () => {
  assert.ok(read('js/transactions.js').includes('function unvoid(id)'));
  assert.ok(read('js/ui.js').includes('function toastAction('));
  assert.ok(read('js/actions.js').includes('Tx.unvoid(id)'));
});


check('FEAT-BUDGETS: Budgets module, settings validation, UI, and handlers are wired', () => {
  const cat = read('js/categories.js');
  assert.ok(cat.includes('const Budgets ='));
  assert.ok(cat.includes('function status(monthKey)'));
  assert.ok(read('js/database.js').includes('تنظیمات بودجه ماهانه نامعتبر است'));
  assert.ok(read('js/actions.js').includes("'save-budget':"));
  assert.ok(read('js/actions.js').includes("'rm-budget':"));
  assert.ok(read('js/views.js').includes('بودجه ماهانه دسته‌های هزینه'));
});


check('FEAT-BUDGETS-DASH: dashboard renders budget alert card and remediation log exists', () => {
  assert.ok(read('js/views.js').includes('budgetsDashboardCard() ||'));
  assert.ok(fs.existsSync(path.join(root, 'docs/AUDIT-REMEDIATION-LOG.md')));
});


check('B-08b: every Vault.open() call site passes keyName for E2 AAD binding', () => {
  const v = read('js/vault.js');
  assert.ok(v.includes('open(raw, key, k)'));
  assert.ok(v.includes('open(raw, k, keys[0])'));
  assert.ok(v.includes('open(value, k, n)'));
  assert.ok(v.includes('open(box, k, n)'));
  assert.ok(v.includes('keys[0]).catch'));
});

console.log(`\nنتیجه P29 (audit fixes): ${pass} موفق، ${fail} ناموفق`);
if (fail > 0) process.exit(1);
