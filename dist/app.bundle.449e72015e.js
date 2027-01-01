/* === js/calculations.js === */
/* ابزارهای محاسباتی: مبالغ همیشه عدد صحیح (کوچک‌ترین واحد پول) و تاریخ شمسی */
const Calc = (() => {
  const fa = '۰۱۲۳۴۵۶۷۸۹', ar = '٠١٢٣٤٥٦٧٨٩';
  /* تبدیل ارقام فارسی/عربی به لاتین */
  const latin = s => String(s).replace(/[۰-۹]/g, d => fa.indexOf(d)).replace(/[٠-٩]/g, d => ar.indexOf(d));
  /* تبدیل ورودی کاربر به عدد صحیح؛ بدون اعشار شناور */
  function parseMoney(s) {
    const t = latin(s).replace(/[,،٬\s]/g, '');
    if (!/^\d+$/.test(t) || t.length > 15) return NaN;
    const n = parseInt(t, 10); if (!Number.isSafeInteger(n)) return NaN; return n;
  }
  const fmt = n => {
    const v = Number(n);
    if (!Number.isFinite(v)) return '—';
    const sign = v < 0 ? "\u2212" : "";
    return sign + Math.abs(v).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  };
  const fmtSigned = n => "<bdi dir=\"ltr\">" + fmt(n) + "</bdi>";
  /* محاسبات مالی: هر جمع باید عدد صحیح امن باقی بماند؛ overflow هرگز بی‌صدا گرد نمی‌شود. */
  function safeAdd(a, b, label = 'جمع مالی') {
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) throw new Error(label + ': یکی از مقادیر عدد صحیح امن نیست.');
    const result = a + b;
    if (!Number.isSafeInteger(result)) throw new Error(label + ': مجموع از محدوده عدد صحیح امن JavaScript خارج شد.');
    return result;
  }
  function safeSum(values, selector = value => value, label = 'جمع مالی') {
    let total = 0;
    for (const value of values || []) total = safeAdd(total, selector(value), label);
    return total;
  }
  const safeSubtract = (a, b, label = 'تفریق مالی') => safeAdd(a, -b, label);
  const div = (a, b) => ~~(a / b);
  /* میلادی ← شمسی (الگوریتم jalaali) */
  function toJalali(gy, gm, gd) {
    const g = [0,31,59,90,120,151,181,212,243,273,304,334];
    let gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + div(gy2 + 3, 4) - div(gy2 + 99, 100) + div(gy2 + 399, 400) + gd + g[gm - 1];
    let jy = -1595 + 33 * div(days, 12053); days %= 12053;
    jy += 4 * div(days, 1461); days %= 1461;
    if (days > 365) { jy += div(days - 1, 365); days = (days - 1) % 365; }
    const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    return [jy, jm, jd];
  }
  /* شمسی ← میلادی */
  function toGregorian(jy, jm, jd) {
    jy += 1595;
    let days = -355668 + 365 * jy + div(jy, 33) * 8 + div((jy % 33) + 3, 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    let gy = 400 * div(days, 146097); days %= 146097;
    if (days > 36524) { gy += 100 * div(--days, 36524); days %= 36524; if (days >= 365) days++; }
    gy += 4 * div(days, 1461); days %= 1461;
    if (days > 365) { gy += div(days - 1, 365); days = (days - 1) % 365; }
    let gd = days + 1;
    const mdays = [0,31,(gy%4==0&&gy%100!=0)||gy%400==0?29:28,31,30,31,30,31,31,30,31,30,31];
    let gm; for (gm = 1; gm <= 12 && gd > mdays[gm]; gm++) gd -= mdays[gm];
    return [gy, gm, gd];
  }
  const p2 = n => String(n).padStart(2, '0');
  const jCache = new Map(); // تبدیل تابع خالص است؛ الگوریتم تغییری نکرده است
  const isoToJ = iso => {
    let out = jCache.get(iso);
    if (out !== undefined) return out;
    const [y,m,d] = iso.split('-').map(Number); const j = toJalali(y,m,d); out = j[0]+'/'+p2(j[1])+'/'+p2(j[2]);
    if (jCache.size >= 20000) jCache.clear();
    jCache.set(iso, out);
    return out;
  };
  function monthDaysJ(jy, jm) {
    if (jm < 1 || jm > 12) return 0;
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    // اسفند: کبیسه؟
    const g = toGregorian(jy, 12, 30);
    const j = toJalali(g[0], g[1], g[2]);
    return (j[1] === 12 && j[2] === 30) ? 30 : 29;
  }
  function isValidJ(y, m, d) {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
    if (y < 1300 || y > 1500) return false; // محدوده معقول
    if (m < 1 || m > 12) return false;
    const md = monthDaysJ(y, m);
    return d >= 1 && d <= md;
  }
  function jToIso(s) {
    const m = latin(s).trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (!m) return null;
    const [jy, jm, jd] = [+m[1], +m[2], +m[3]];
    if (!isValidJ(jy, jm, jd)) return null;
    const g = toGregorian(jy, jm, jd); return g[0]+'-'+p2(g[1])+'-'+p2(g[2]);
  }
  const todayIso = () => { const d = new Date(); return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); };
  /* اعتبارسنجی مستقل تاریخ ISO؛ توابع تبدیل شمسیِ آزموده‌شده تغییری نکرده‌اند. */
  const _ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const _MDAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const isValidIso = value => {
    if (typeof value !== 'string' || value.length !== 10) return false;
    const m = _ISO_RE.exec(value);
    if (!m) return false;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1) return false;
    const max = mo === 2 && ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : _MDAYS[mo];
    return d <= max;
  };
  const monthKey = iso => isoToJ(iso).slice(0, 7); // مثل 1405/09
  /* جمع روز به تاریخ میلادی ISO */
  const addDays = (iso, n) => { const [y,m,d] = iso.split('-').map(Number); const x = new Date(Date.UTC(y, m-1, d+n)); return x.getUTCFullYear()+'-'+p2(x.getUTCMonth()+1)+'-'+p2(x.getUTCDate()); };
  /* جمع ماه شمسی؛ روز در ماه‌های کوتاه‌تر محدود می‌شود */
  const addMonths = (iso, k) => {
    const [y,m,d] = iso.split('-').map(Number); const j = toJalali(y,m,d);
    const t = j[1]-1+k, jy = j[0]+Math.floor(t/12), jm = ((t % 12) + 12) % 12 + 1;
    const md = monthDaysJ(jy, jm);
    const jd = Math.min(j[2], md); const g = toGregorian(jy, jm, jd);
    return g[0]+'-'+p2(g[1])+'-'+p2(g[2]);
  };

  /* منبع واحد انواع تراکنش و ابزارهای مشترک (P3-1، P0-1، P0-7، P2-8) */
  const IN_TYPES = ['deposit', 'income', 'installment_in', 'capital_in', 'recv_in'];
  const OUT_TYPES = ['withdraw', 'expense', 'installment_out', 'capital_out', 'pay_out'];
  const ALL_TX_TYPES = [...IN_TYPES, ...OUT_TYPES, 'transfer'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const normText = s => latin(s == null ? '' : s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
  const activeTx = list => (Array.isArray(list) ? list : []).filter(t => t && !t.voidedAt);
  const trimLimit = (s, max = 200) => String(s == null ? '' : s).trim().slice(0, max);
  const FORMULA_RE = /^[\u0000-\u0020\u00A0\uFEFF]*[=+\-@|%]/;
  /* محافظ ضد Formula Injection فقط روی رشته‌ها؛ اعداد واقعی به‌صورت عدد خالص و NaN/Infinity خالی برمی‌گردند (P0-1/P5-7) */
  const safeCsvCell = c => {
    if (typeof c === 'number') return Number.isFinite(c) ? String(c) : '""';
    let s = String(c == null ? '' : c);
    if (FORMULA_RE.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const safeXlsCell = c => {
    if (typeof c === 'number') return Number.isFinite(c) ? c : '';
    const value = String(c == null ? '' : c);
    return esc(FORMULA_RE.test(value) ? "'" + value : value);
  };
  /* checksum سبک و قطعی (FNV-1a 32-bit) برای بررسی یکپارچگی فایل پشتیبان (P1-6) */
  const fnv1a = str => {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  };

  return {
    latin, toGregorian, addDays, addMonths, parseMoney, fmt, fmtSigned, isoToJ, jToIso, todayIso, monthKey, toJalali, isValidJ, monthDaysJ, isValidIso,
    IN_TYPES, OUT_TYPES, ALL_TX_TYPES, esc, normText, activeTx, trimLimit, safeCsvCell, safeXlsCell, fnv1a, safeAdd, safeSum, safeSubtract
  };
})();


/* === js/storage-idb.js === */
/* مخزن IndexedDB تراکنشی برای داده‌های اصلی؛ نتیجهٔ نوشتن فقط پس از tx.oncomplete معتبر است. */
const IDBStore = (() => {
  const DB_NAME = 'capital-manager-idb';
  const DB_VERSION = 1;
  const STORE_NAME = 'kv';
  let openPromise = null;

  function isSupported() {
    try {
      return typeof indexedDB !== 'undefined' && indexedDB !== null && typeof indexedDB.open === 'function';
    } catch (_) { return false; }
  }

  function open() {
    if (!isSupported()) return Promise.reject(new Error('IndexedDB در این محیط پشتیبانی نمی‌شود'));
    if (openPromise) return openPromise;
    openPromise = new Promise((resolve, reject) => {
      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => { try { db.close(); } catch (_) {} openPromise = null; };
          resolve(db);
        };
        req.onerror = () => { openPromise = null; reject(req.error || new Error('خطا در باز کردن IndexedDB')); };
        req.onblocked = () => { openPromise = null; reject(new Error('باز کردن IndexedDB توسط تب دیگری مسدود شد')); };
      } catch (e) { openPromise = null; reject(e); }
    });
    return openPromise;
  }

  function get(key) {
    if (!isSupported()) return Promise.resolve(null);
    return open().then(db => new Promise((resolve, reject) => {
      let tx, value = null, requestDone = false, settled = false;
      const fail = error => { if (!settled) { settled = true; reject(error); } };
      try {
        tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => { value = req.result === undefined ? null : req.result; requestDone = true; };
        req.onerror = () => fail(req.error || new Error('خطا در خواندن از IndexedDB'));
        tx.oncomplete = () => {
          if (settled) return;
          if (!requestDone) return fail(new Error('تراکنش خواندن IndexedDB پیش از دریافت نتیجه کامل شد'));
          settled = true;
          resolve(value);
        };
        tx.onerror = () => fail(tx.error || new Error('خطا در تراکنش خواندن IndexedDB'));
        tx.onabort = () => fail(tx.error || new Error('خواندن از IndexedDB لغو شد'));
      } catch (e) { fail(e); }
    }));
  }

  function set(key, value) {
    if (!isSupported()) return Promise.resolve(false);
    return open().then(db => new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('خطا در نوشتن روی IndexedDB'));
        tx.onabort = () => reject(tx.error || new Error('تراکنش IndexedDB لغو شد'));
      } catch (e) { reject(e); }
    })).catch(() => false);
  }

  function remove(key) {
    if (!isSupported()) return Promise.resolve(false);
    return open().then(db => new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('خطا در حذف از IndexedDB'));
        tx.onabort = () => reject(tx.error || new Error('حذف از IndexedDB لغو شد'));
      } catch (e) { reject(e); }
    })).catch(() => false);
  }

  /* فهرست کلیدها برای ممیزی داده‌های حساس و مهاجرت Vault. */
  function keys() {
    if (!isSupported()) return Promise.resolve([]);
    return open().then(db => new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        if (typeof store.getAllKeys === 'function') {
          const req = store.getAllKeys();
          let result = [];
          req.onsuccess = () => { result = Array.from(req.result || []); };
          req.onerror = () => reject(req.error || new Error('خطا در فهرست کلیدهای IndexedDB'));
          tx.oncomplete = () => resolve(result);
        } else {
          const result = [];
          const req = store.openKeyCursor();
          req.onsuccess = () => {
            const cursor = req.result;
            if (cursor) { result.push(cursor.key); cursor.continue(); }
          };
          req.onerror = () => reject(req.error || new Error('خطا در فهرست کلیدهای IndexedDB'));
          tx.oncomplete = () => resolve(result);
        }
        tx.onerror = () => reject(tx.error || new Error('خطا در تراکنش فهرست IndexedDB'));
        tx.onabort = () => reject(tx.error || new Error('فهرست کلیدهای IndexedDB لغو شد'));
      } catch (e) { reject(e); }
    }));
  }

  /* جایگزینی و حذف گروهی در یک تراکنش؛ برای مهاجرت امنیتی partial write مجاز نیست. */
  function replaceMany(entries = [], removeKeys = []) {
    if (!isSupported()) return Promise.reject(new Error('IndexedDB برای جایگزینی گروهی در دسترس نیست'));
    if (!Array.isArray(entries) || !Array.isArray(removeKeys)) return Promise.reject(new TypeError('ساختار ورودی replaceMany نامعتبر است'));
    const normalized = entries.map(entry => {
      if (!entry || !Object.prototype.hasOwnProperty.call(entry, 'key') || !Object.prototype.hasOwnProperty.call(entry, 'value')) {
        throw new TypeError('هر ورودی replaceMany باید key و value داشته باشد');
      }
      return { key: entry.key, value: entry.value };
    });
    const putKeys = new Set(normalized.map(entry => entry.key));
    const deletes = [...new Set(removeKeys)].filter(key => !putKeys.has(key));
    return open().then(db => new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        deletes.forEach(key => store.delete(key));
        normalized.forEach(entry => store.put(entry.value, entry.key));
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('خطا در جایگزینی گروهی IndexedDB'));
        tx.onabort = () => reject(tx.error || new Error('جایگزینی گروهی IndexedDB لغو شد'));
      } catch (e) { try { if (tx) tx.abort(); } catch (_) {} reject(e); }
    }));
  }

  async function estimate() {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        return { usage: est.usage || 0, quota: est.quota || 0 };
      }
    } catch (_) {}
    return null;
  }

  function mode() { return isSupported() ? 'indexeddb-available' : 'unavailable'; }

  /* کنترل revision و نوشتن payload در یک transaction اتمیک انجام می‌شود. */
  let lastPut = null; // آخرین مقداری که همین تب نوشته؛ اگر همان باشد، parse دوباره لازم نیست
  function putWithRev(key, value, revKey, expectedRev, nextRev) {
    if (!isSupported()) return Promise.resolve({ ok: false, reason: 'unsupported' });
    if (!Number.isSafeInteger(expectedRev) || expectedRev < 0 || !Number.isSafeInteger(nextRev) || nextRev !== expectedRev + 1) {
      return Promise.reject(new Error('مقادیر revision برای IndexedDB نامعتبر است'));
    }
    return open().then(db => new Promise((resolve, reject) => {
      let tx, conflict = null, settled = false;
      const finishResolve = result => { if (!settled) { settled = true; resolve(result); } };
      const finishReject = error => { if (!settled) { settled = true; reject(error); } };
      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const revReq = store.get(revKey);
        const valueReq = store.get(key);
        let revReady = false, valueReady = false, currentRev = 0, currentPayloadRev = 0;
        const maybeWrite = () => {
          if (!revReady || !valueReady || conflict !== null) return;
          const current = Math.max(Number.isSafeInteger(currentRev) && currentRev >= 0 ? currentRev : 0, currentPayloadRev);
          if (current > expectedRev) {
            conflict = current;
            try { tx.abort(); } catch (_) { finishResolve({ ok: false, conflict: true, actualRev: current }); }
            return;
          }
          try {
            store.put(value, key);
            store.put(nextRev, revKey);
          } catch (e) {
            try { tx.abort(); } catch (_) { finishReject(e); }
          }
        };
        revReq.onsuccess = () => { currentRev = revReq.result; revReady = true; maybeWrite(); };
        valueReq.onsuccess = () => {
          const old = valueReq.result;
          let parsedRev = 0;
          if (old && typeof old === 'object' && Number.isSafeInteger(old.rev) && old.rev >= 0) {
            parsedRev = old.rev;
          } else if (lastPut && lastPut.key === key && old === lastPut.value) {
            parsedRev = lastPut.rev;
          } else if (typeof old === 'string') {
            try {
              const obj = JSON.parse(old);
              if (obj && Number.isSafeInteger(obj.rev) && obj.rev >= 0) parsedRev = obj.rev;
            } catch (_) {
              // مقدار قدیمی فشرده یا رمزنگاری‌شده است؛ اتکا به revKey ادامه می‌یابد
              const m = old.match(/"rev"\s*:\s*(\d+)/);
              if (m) {
                const n = Number(m[1]);
                if (Number.isSafeInteger(n) && n >= 0) parsedRev = n;
              }
            }
          }
          currentPayloadRev = parsedRev;
          valueReady = true;
          maybeWrite();
        };
        revReq.onerror = () => { try { tx.abort(); } catch (_) { finishReject(revReq.error || new Error('خطا در خواندن revision')); } };
        valueReq.onerror = () => { try { tx.abort(); } catch (_) { finishReject(valueReq.error || new Error('خطا در خواندن داده فعلی')); } };
        tx.oncomplete = () => { lastPut = { key, value, rev: nextRev }; finishResolve({ ok: true, rev: nextRev }); };
        tx.onabort = () => {
          if (conflict !== null) finishResolve({ ok: false, conflict: true, actualRev: conflict });
          else finishReject(tx.error || new Error('تراکنش IndexedDB لغو شد'));
        };
        tx.onerror = () => { /* نتیجه نهایی در onabort بررسی می‌شود تا دو بار settle نشود. */ };
      } catch (e) { finishReject(e); }
    }));
  }

  function resetForTests() { openPromise = null; }

  return { DB_NAME, DB_VERSION, STORE_NAME, isSupported, mode, open, get, set, putWithRev, remove, keys, replaceMany, estimate, resetForTests };
})();


/* === js/vault.js === */
/* فشرده‌سازی و رمزنگاری داده در حالت ذخیره؛ پیش از database.js بارگذاری می‌شود */
/* فشرده‌سازی LZW برای داده‌های بزرگ؛ داده کوچک و قدیمی همان JSON ساده می‌ماند */
const PACK_TAG = 'Z1:', PACK_LIMIT = 55000;
function unpack(raw) {
  if (!raw || !raw.startsWith(PACK_TAG)) return raw;
  try {
    // هر کد دیکشنری فقط (شروع، طول) برشی از خروجی است؛ ساخت رشته‌های میانی لازم نیست
    const at = new Int32Array(PACK_LIMIT), size = new Int32Array(PACK_LIMIT);
    let out = new Uint8Array(raw.length * 4), n = 0, next = 256, prevAt = -1, prevLen = 0;
    for (let i = PACK_TAG.length; i < raw.length; i++) {
      const code = raw.charCodeAt(i), known = code >= 256 && code < next;
      if (code >= 256 && !known && prevAt < 0) return raw;
      const len = code < 256 ? 1 : known ? size[code] : prevLen + 1;
      if (n + len > out.length) { const grown = new Uint8Array((n + len) * 2); grown.set(out); out = grown; }
      if (code < 256) out[n] = code;
      else { const from = known ? at[code] : prevAt; for (let j = 0; j < len; j++) out[n + j] = out[from + j]; }
      if (prevAt >= 0) { at[next] = prevAt; size[next] = prevLen + 1; next++; }
      prevAt = n; prevLen = len; n += len;
      if (next === PACK_LIMIT - 1) { next = 256; prevAt = -1; }
    }
    return new TextDecoder().decode(out.subarray(0, n));
  } catch (_) { return raw; }
}
function pack(text, min = 500000, verify = false) {
  if (text.length < min) return text;
  const bytes = new TextEncoder().encode(text);
  // جدول درهم‌سازی روی آرایه‌های عددی؛ خروجی با نسخه قبلی یکسان است
  const keys = new Int32Array(131072), vals = new Uint16Array(131072), codes = new Uint16Array(bytes.length);
  let next = 256, w = bytes[0], n = 0;
  for (let i = 1; i < bytes.length; i++) {
    const c = bytes[i], k = w * 256 + c + 1;
    let h = Math.imul(k, 0x9E3779B1) >>> 15;
    while (keys[h] !== 0 && keys[h] !== k) h = (h + 1) & 131071;
    if (keys[h] === k) { w = vals[h]; continue; }
    codes[n++] = w; keys[h] = k; vals[h] = next++; w = c;
    if (next === PACK_LIMIT) { keys.fill(0); next = 256; }
  }
  codes[n++] = w;
  const parts = [PACK_TAG];
  for (let i = 0; i < n; i += 32768) parts.push(String.fromCharCode.apply(null, codes.subarray(i, Math.min(i + 32768, n))));
  const packed = parts.join('');
  if (verify) return unpack(packed) === text ? packed : text;
  return packed.length < text.length ? packed : text;
}

/* رمزنگاری داده در حالت ذخیره: AES-GCM با کلید PBKDF2. متن باز فقط در حافظه می‌ماند. */
const Vault = (() => {
  const TAG = 'E1:', TAG_AAD = 'E2:', cache = new Map();
  let key = null, salt = null, pending = Promise.resolve(), failed = null, mirrorError = null;
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const sealed = v => !!v && (v.startsWith(TAG) || v.startsWith(TAG_AAD));
  const tagOf = raw => raw && raw.startsWith(TAG_AAD) ? TAG_AAD : TAG;
  /* قالب E1: بخش چهارمِ اختیاری تعداد تکرار است؛ نبود آن یعنی ۳۱۰٬۰۰۰ (داده‌های قبلی) */
  const KEY_ITER = new WeakMap();
  const iterOf = raw => { const n = Number(raw.slice(tagOf(raw).length).split('.')[3] || 310000); if (!Number.isSafeInteger(n) || n < 100000 || n > 1000000) throw new Error('تعداد تکرار رمزنگاری نامعتبر است'); return n; };
  const derive = async (pw, s, iter = 600000) => {
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: s, iterations: iter, hash: 'SHA-256' },
      await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    KEY_ITER.set(k, iter);
    return k;
  };
  const seal = async (text, k = key, s = salt) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(text));
    const iter = KEY_ITER.get(k);
    return TAG + [b64(s), b64(iv), b64(new Uint8Array(ct)), ...(iter && iter !== 310000 ? [iter] : [])].join('.');
  };
  const open = async (raw, k = key, keyName = '') => {
    const t = tagOf(raw);
    const parts = raw.slice(t.length).split('.');
    const [s, iv, ct, iter] = parts;
    const params = { name: 'AES-GCM', iv: un64(iv) };
    if (t === TAG_AAD) params.additionalData = new TextEncoder().encode([t, keyName, s, iter || '310000'].join('|'));
    return new TextDecoder().decode(await crypto.subtle.decrypt(params, k, un64(ct)));
  };
  const get = k => { const raw = localStorage.getItem(k); return sealed(raw) ? (key && cache.has(k) ? cache.get(k) : null) : raw; };
  const set = (k, v) => {
    if (!key) {
      if (sealed(localStorage.getItem(k))) throw new Error('داده رمزنگاری شده است؛ ابتدا قفل را باز کنید');
      localStorage.setItem(k, v); return;
    }
    const hadPrev = cache.has(k), prevVal = cache.get(k);
    cache.set(k, v);
    pending = pending.then(async () => {
      const box = await seal(v);
      localStorage.setItem(k, box);
      if (typeof IDBStore !== 'undefined' && IDBStore && IDBStore.isSupported()) {
        try {
          const ok = await IDBStore.set(k, box);
          if (ok === false) throw new Error('نوشتن در آینه IndexedDB ناموفق بود');
          mirrorError = null;
        } catch (idbErr) {
          mirrorError = idbErr;
          if (typeof recordError === 'function') recordError('vault-idb-mirror', idbErr && idbErr.message || idbErr);
          if (typeof console !== 'undefined' && console.warn) console.warn('[Vault] IDB mirror failed:', idbErr && idbErr.message || idbErr);
        }
      }
    }).catch(e => {
      if (hadPrev) cache.set(k, prevVal);
      else cache.delete(k);
      failed = e;
    });
  };
  const refresh = async () => {
    if (!key) return;
    await pending;
    for (const k of [...cache.keys()]) {
      const raw = localStorage.getItem(k);
      if (!sealed(raw)) { if (raw !== null) { key = null; cache.clear(); return; } cache.delete(k); continue; }
      try { cache.set(k, await open(raw, key, k)); } catch (_) { key = null; cache.clear(); if (typeof location !== 'undefined') location.reload(); throw new Error('رمز داده تغییر کرده است'); }
    }
  };
  const flush = async () => { await pending; if (failed) { const e = failed; failed = null; await refresh(); throw e; } };
  const unlock = async (pw, keys) => {
    const raw = localStorage.getItem(keys[0]);
    if (!sealed(raw)) throw new Error('مخزن اصلی Vault رمزگذاری‌شده نیست یا در دسترس نیست');
    const s = un64(raw.slice(TAG.length).split('.')[0]);
    const k = await derive(pw, s, iterOf(raw));
    const unlocked = new Map();
    try {
      unlocked.set(keys[0], await open(raw, k, keys[0]));
      for (const n of keys.slice(1)) {
        const value = localStorage.getItem(n);
        if (value == null) continue;
        if (!sealed(value)) throw new Error('کلید حساس «' + n + '» خارج از Vault و به‌صورت plaintext ذخیره شده است.');
        unlocked.set(n, await open(value, k, n));
      }
      cache.clear();
      unlocked.forEach((value, name) => cache.set(name, value));
      key = k;
      salt = s;
    } catch (e) {
      cache.clear();
      key = null;
      salt = null;
      throw e;
    }
  };
  const enable = async (pw, keys) => {
    if (typeof pw !== 'string' || pw.length < 8) throw new Error('رمز باید حداقل ۸ کاراکتر باشد');
    const s = crypto.getRandomValues(new Uint8Array(16)), k = await derive(pw, s), ready = [];
    for (const n of keys) {
      const v = localStorage.getItem(n);
      if (v === null) continue;
      const box = await seal(v, k, s);
      if (await open(box, k, n) !== v) throw new Error('آزمون رمزنگاری ناموفق بود؛ چیزی تغییر نکرد');
      ready.push([n, v, box]);
    }
    if (!ready.some(r => r[0] === keys[0])) throw new Error('هنوز داده‌ای برای رمزنگاری وجود ندارد');
    if (ready.some(r => localStorage.getItem(r[0]) !== r[1])) throw new Error('داده هم‌زمان تغییر کرد؛ دوباره تلاش کنید');
    const written = [];
    const prevCache = new Map(cache);
    try {
      for (const [n, v, box] of ready) {
        localStorage.setItem(n, box);
        written.push([n, v]);
        cache.set(n, v);
      }
      key = k; salt = s;
    } catch (e) {
      const rollbackErrors = [];
      for (let i = written.length - 1; i >= 0; i--) {
        const [n, oldV] = written[i];
        try { localStorage.setItem(n, oldV); } catch (re) { rollbackErrors.push(re); }
      }
      cache.clear();
      prevCache.forEach((v, n) => cache.set(n, v));
      if (rollbackErrors.length) {
        const fatal = new Error('فعال‌سازی Vault شکست خورد و بازگردانی localStorage کامل نشد.');
        fatal.rollbackFailed = true;
        fatal.cause = e;
        fatal.rollbackErrors = rollbackErrors;
        throw fatal;
      }
      throw e;
    }
  };
  // callback فقط پس از نوشتن plaintext در localStorage و پیش از پاک‌کردن کلید حافظه اجرا می‌شود؛
  // اگر mirror اتمیک IndexedDB شکست بخورد، ciphertextهای قبلی برگردانده می‌شوند.
  const disable = async (pw, keys, beforeClear) => {
    await flush();
    if (!key) return;
    if (pw !== null) await open(localStorage.getItem(keys[0]), await derive(pw, salt, iterOf(localStorage.getItem(keys[0]))), keys[0]).catch(() => { throw new Error('رمز نادرست است'); });
    const previous = [...cache].map(([n, value]) => [n, localStorage.getItem(n), value]);
    const written = [];
    try {
      for (const [n, , value] of previous) {
        localStorage.setItem(n, value);
        written.push(n);
      }
      if (typeof beforeClear === 'function') await beforeClear();
      key = null; salt = null; cache.clear();
    } catch (e) {
      const rollbackErrors = [];
      for (const [n, oldRaw] of previous) {
        if (!written.includes(n)) continue;
        try {
          if (oldRaw === null) localStorage.removeItem(n);
          else localStorage.setItem(n, oldRaw);
        } catch (re) { rollbackErrors.push(re); }
      }
      // بررسی واقعی rollback؛ در صورت شکست set/remove، تلاش دوم با ciphertext بازتولیدشده.
      for (const [n, oldRaw, value] of previous) {
        if (localStorage.getItem(n) === oldRaw) continue;
        try {
          const encrypted = await seal(value);
          localStorage.setItem(n, encrypted);
        } catch (re) { rollbackErrors.push(re); }
      }
      const unsafe = previous.some(([n]) => !sealed(localStorage.getItem(n)));
      if (unsafe) {
        const fatal = new Error('غیرفعال‌سازی Vault شکست خورد و بازگردانی ciphertext به‌طور کامل تأیید نشد.');
        fatal.rollbackFailed = true;
        fatal.cause = e;
        fatal.rollbackErrors = rollbackErrors;
        throw fatal;
      }
      throw e;
    }
  };
  return { get, set, refresh, flush, unlock, enable, disable, active: () => !!key, locked: k => !key && sealed(localStorage.getItem(k)), lastMirrorError: () => mirrorError };
})();


/* === js/database.js === */
/* لایه داده: ذخیره در LocalStorage با عملیات اتمیک (commit با بازگشت خودکار)
   پشتیبانی چندتب با revision + storage event / BroadcastChannel
   اعتبارسنجی کامل schema نسخه ۳ هنگام load، checkRemote و replace
*/
const DB = (() => {
  const KEY = 'capital-manager-v1';
  const SCHEMA_VERSION = 3;
  const CORRUPT_PREFIX = KEY + '-corrupt-';
  const AUTOSNAP_KEY = 'capital-manager-autosnap';
  let idbOnly = false;
  let lastIdbPromise = null;
  const storageHealth = { mode: 'degraded', lastPersistedAt: null, lastPersistedRev: null, lastError: null };
  const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024; // ~5MB سقف رایج localStorage

  const IN_TYPES = (typeof Calc !== 'undefined' && Calc.IN_TYPES) || ['deposit','income','installment_in','capital_in','recv_in'];
  const OUT_TYPES = (typeof Calc !== 'undefined' && Calc.OUT_TYPES) || ['withdraw','expense','installment_out','capital_out','pay_out'];
  const ALL_TX_TYPES = (typeof Calc !== 'undefined' && Calc.ALL_TX_TYPES) || [...IN_TYPES, ...OUT_TYPES, 'transfer'];

  const empty = () => ({
    version: SCHEMA_VERSION,
    rev: 0,
    seq: 0,
    settings: {
      name: 'Capital Manager | مدیریت سرمایه',
      unit: 'تومان',
      theme: 'light',
      alertDays: 7,
      dropPct: 30,
      allowOverdraft: false,
      lastBackupAt: null
    },
    accounts: [],
    transactions: [],
    contracts: [],
    assets: [],
    debts: [],
    planned: [],
    budgets: {},
    recurring: [],
    goals: [],
    audit: [],
    quarantine: []
  });

  const validIso = value => {
    if (typeof Calc !== 'undefined' && Calc.isValidIso) return Calc.isValidIso(value);
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  };
  const idOk = id => typeof id === 'string' && /^[a-z0-9]+$/i.test(id);
  const VALID_THEMES = Object.freeze(['light', 'dark', 'hc']);

  function validateSettings(settings, opts = {}) {
    const errs = [];
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      if (opts.strict) errs.push('تنظیمات پشتیبان نامعتبر است');
      return errs;
    }
    const bad = (condition, message, key, fallback) => {
      if (!condition) { if (opts.strict) errs.push(message); else settings[key] = fallback; }
    };
    bad(typeof settings.name === 'string', 'نام برنامه نامعتبر است', 'name', empty().settings.name);
    bad(['تومان', 'ریال'].includes(settings.unit), 'واحد پول نامعتبر است', 'unit', 'تومان');
    // hc در نسخه‌های قبلی در settings ذخیره شده است؛ برای Backup قدیمی معتبر می‌ماند.
    bad(settings.theme == null || VALID_THEMES.includes(settings.theme), 'قالب ظاهری نامعتبر است', 'theme', 'light');
    bad(settings.alertDays == null || (Number.isSafeInteger(settings.alertDays) && settings.alertDays >= 0 && settings.alertDays <= 3650), 'روزهای هشدار نامعتبر است', 'alertDays', 7);
    bad(settings.dropPct == null || (Number.isSafeInteger(settings.dropPct) && settings.dropPct >= 0 && settings.dropPct <= 100), 'درصد هشدار افت سرمایه نامعتبر است', 'dropPct', 30);
    bad(typeof settings.allowOverdraft === 'boolean', 'تنظیم اجازه اضافه‌برداشت باید بولی باشد', 'allowOverdraft', false);
    bad(settings.lastBackupAt == null || (typeof settings.lastBackupAt === 'string' && !Number.isNaN(new Date(settings.lastBackupAt).getTime())), 'تاریخ آخرین پشتیبان نامعتبر است', 'lastBackupAt', null);
    if (settings.budgets != null) {
      const validBudgets = typeof settings.budgets === 'object' && !Array.isArray(settings.budgets) &&
        Object.entries(settings.budgets).every(([k, v]) => typeof k === 'string' && k.length <= 80 && Number.isSafeInteger(v) && v > 0);
      bad(validBudgets, 'تنظیمات بودجه ماهانه نامعتبر است', 'budgets', {});
    }
    return errs;
  }

  const deepClone = obj => {
    if (typeof structuredClone === 'function') {
      try { return structuredClone(obj); } catch (_) { /* fallback به JSON */ }
    }
    return JSON.parse(JSON.stringify(obj));
  };
  /* اعتبارسنجی کامل state */
  function validate(input, opts = {}) {
    let obj = input;
    if (!opts.skipClone) {
      try { obj = deepClone(input); } catch (_) { return ['ساختار داده قابل بررسی نیست']; }
    }
    const errs = [];
    if (!obj || typeof obj !== 'object') {
      errs.push('داده باید یک شیء باشد');
      return errs;
    }
    if (obj.version == null) obj.version = 1;
    if (typeof obj.version !== 'number' || !Number.isInteger(obj.version) || obj.version < 1) errs.push('version نامعتبر');
    if (obj.version > SCHEMA_VERSION) errs.push('نسخه فایل از نسخه این برنامه جدیدتر است');
    if (obj.rev == null) obj.rev = 0;
    if (!Number.isSafeInteger(obj.rev) || obj.rev < 0) { if (opts.strict) errs.push('شماره بازبینی داده نامعتبر است'); else obj.rev = 0; }
    if (obj.seq != null && (!Number.isSafeInteger(obj.seq) || obj.seq < 0)) {
      if (opts.strict) errs.push('شمارنده ترتیب تراکنش‌ها (seq) نامعتبر است');
      else obj.seq = 0;
    }

    // settings؛ قرارداد مشترک برای commit، Backup و Restore.
    if (!obj.settings || typeof obj.settings !== 'object' || Array.isArray(obj.settings)) {
      if (opts.strict) errs.push('تنظیمات پشتیبان نامعتبر است');
      obj.settings = empty().settings;
    } else {
      errs.push(...validateSettings(obj.settings, opts));
    }

    // arrays
    const arrays = ['accounts', 'transactions', 'contracts', 'assets', 'debts', 'planned', 'audit'];
    for (const k of arrays) {
      if (!Array.isArray(obj[k])) {
        if (opts.strict) errs.push(`${k} باید آرایه باشد`);
        else obj[k] = [];
      }
    }
    if (obj.quarantine != null) {
      if (!Array.isArray(obj.quarantine)) {
        if (opts.strict) errs.push('quarantine باید آرایه باشد');
        else obj.quarantine = [];
      } else if (opts.strict) {
        for (const q of obj.quarantine) {
          if (!q || typeof q !== 'object' || typeof q.collection !== 'string' || typeof q.reason !== 'string' || !('record' in q)) {
            errs.push('ساختار یکی از رکوردهای قرنطینه نامعتبر است');
            break;
          }
        }
      }
    }

    // accounts
    const accIds = new Set();
    for (const a of (Array.isArray(obj.accounts) ? obj.accounts : [])) {
      if (!a || typeof a !== 'object') { errs.push('حساب نامعتبر'); continue; }
      if (!idOk(a.id)) errs.push(`شناسه حساب نامعتبر: ${a.id}`);
      if (accIds.has(a.id)) errs.push(`شناسه حساب تکراری: ${a.id}`);
      accIds.add(a.id);
      if (typeof a.name !== 'string' || !a.name.trim()) errs.push('نام حساب الزامی است');
      if (!['bank','cash','invest','other','credit'].includes(a.type)) errs.push('نوع حساب نامعتبر است');
      if (typeof a.opening !== 'number' || !Number.isSafeInteger(a.opening))
        errs.push(`موجودی اولیه حساب ${a.name} باید عدد صحیح امن باشد`);
      else if (a.type !== 'credit' && a.opening < 0)
        errs.push(`موجودی اولیه حساب ${a.name} نمی‌تواند منفی باشد (فقط حساب اعتباری مجاز است)`);
      if (a.archived != null && typeof a.archived !== 'boolean') errs.push('فیلد بایگانی حساب نامعتبر است');
    }

    // memoized ISO validation speeds up 20k+ transaction loads significantly
    const isoCache = new Map();
    const isoMemo = d => {
      if (typeof d !== 'string') return false;
      let ok = isoCache.get(d);
      if (ok === undefined) { ok = validIso(d); isoCache.set(d, ok); }
      return ok;
    };

    // transactions
    const txIds = new Set();
    for (const t of (Array.isArray(obj.transactions) ? obj.transactions : [])) {
      if (!t || typeof t !== 'object') { errs.push('تراکنش نامعتبر'); continue; }
      if (!idOk(t.id)) errs.push('شناسه تراکنش نامعتبر');
      if (txIds.has(t.id)) errs.push('شناسه تراکنش تکراری');
      txIds.add(t.id);
      if (opts.strict && t.title != null && typeof t.title !== 'string') errs.push('عنوان تراکنش نامعتبر است');
      if (!ALL_TX_TYPES.includes(t.type)) errs.push('نوع تراکنش نامعتبر است');
      if (typeof t.amount !== 'number' || !Number.isSafeInteger(t.amount) || t.amount <= 0)
        errs.push('مبلغ تراکنش باید عدد صحیح امن و مثبت باشد');
      if (!t.accountId) errs.push('حساب تراکنش الزامی است');
      if (t.accountId && !accIds.has(t.accountId) && opts.strict)
        errs.push(`حساب تراکنش یافت نشد: ${t.accountId}`);
      if (t.type === 'transfer' && (!t.toAccountId || t.toAccountId === t.accountId || !accIds.has(t.toAccountId)))
        errs.push('حساب مقصد انتقال نامعتبر است');
      if (t.type !== 'transfer' && t.toAccountId && opts.strict) errs.push('حساب مقصد فقط برای انتقال مجاز است');
      if (t.toAccountId && !accIds.has(t.toAccountId) && opts.strict) errs.push('حساب مقصد یافت نشد');
      if (!isoMemo(t.date)) errs.push(`تاریخ تراکنش نامعتبر: ${t.date}`);
      if (t.seq != null && (!Number.isSafeInteger(t.seq) || t.seq < 0)) errs.push('شماره ترتیب تراکنش (seq) نامعتبر است');
      if (t.deletedGoalId != null && !idOk(t.deletedGoalId)) errs.push('شناسه هدف حذف‌شده تراکنش نامعتبر است');
      if (t.deletedGoalTitle != null && typeof t.deletedGoalTitle !== 'string') errs.push('عنوان هدف حذف‌شده تراکنش نامعتبر است');
      if (t.tags != null) {
        if (!Array.isArray(t.tags) || t.tags.length > 10 || t.tags.some(tg => typeof tg !== 'string' || !tg.trim() || tg.length > 32)) {
          errs.push('برچسب‌های تراکنش نامعتبر است (حداکثر ۱۰ برچسب و هرکدام تا ۳۲ نویسه)');
        }
      }
    }

    // contracts
    for (const c of (Array.isArray(obj.contracts) ? obj.contracts : [])) {
      if (!c || typeof c !== 'object') { errs.push('قرارداد نامعتبر'); continue; }
      if (!idOk(c.id)) errs.push('شناسه قرارداد نامعتبر');
      if (!['receive','pay'].includes(c.direction) || !['monthly','weekly','daily','custom'].includes(c.period)) errs.push('جهت یا دوره قرارداد نامعتبر است');
      if (typeof c.total !== 'number' || !Number.isSafeInteger(c.total) || c.total < 0)
        errs.push('مبلغ کل قرارداد نامعتبر');
      if (Array.isArray(c.installments)) {
        for (const inst of c.installments) {
          if (!inst || typeof inst !== 'object') { errs.push('قسط نامعتبر است'); continue; }
          if (inst.payments && Array.isArray(inst.payments)) {
            let sumP = 0, paymentOverflow = false;
            for (const payment of inst.payments) {
              if (!payment || payment.voidedAt) continue;
              const amount = payment.amount || 0, next = sumP + amount;
              if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(next)) { paymentOverflow = true; break; }
              sumP = next;
            }
            if (paymentOverflow) errs.push('جمع پرداخت‌های قسط از محدوده عدد صحیح امن خارج شده است');
            else if (sumP > Math.max(0, (inst.amount || 0) - (inst.discount || 0)) + (inst.penalty || 0))
              errs.push('جمع پرداخت‌های قسط از مبلغ بیشتر است');
          }
        }
      }
    }

    // شناسه و ساختار رکوردهای وابسته؛ همه شناسه‌ها در قالب امن و یکتا باشند.
    for (const id of accIds) if (txIds.has(id)) errs.push('شناسه حساب و تراکنش نباید یکسان باشد: ' + id);
    const globalIds = new Set([...accIds, ...txIds]);
    const registerId = (id, label) => {
      if (!idOk(id)) errs.push('شناسه ' + label + ' نامعتبر است');
      else if (globalIds.has(id)) errs.push('شناسه تکراری بین رکوردها: ' + id);
      else globalIds.add(id);
    };
    const isV3 = (obj.version || 1) >= 3;
    for (const c of obj.contracts || []) {
      if (!c || typeof c !== 'object') continue;
      registerId(c.id, 'قرارداد');
      if (!Array.isArray(c.installments)) { errs.push('فهرست اقساط قرارداد نامعتبر است'); continue; }
      const seenN = new Set();
      for (const i of c.installments) {
        if (opts.strict && i) { if (seenN.has(i.n)) errs.push('شماره قسط تکراری است'); seenN.add(i.n); }
        if (!i || !Number.isSafeInteger(i.n) || i.n < 1 || !Number.isSafeInteger(i.amount) || i.amount < 0 || !validIso(i.due)) errs.push('ساختار قسط نامعتبر است');
        if (i) {
          // P0-5: در v3 فیلدهای penalty، discount، cancelled و payments الزامی و سخت‌گیرانه‌اند.
          if (isV3 && opts.strict) {
            if (!Number.isSafeInteger(i.penalty) || i.penalty < 0) errs.push('جریمه قسط باید عدد صحیح امن و غیرمنفی باشد');
            if (!Number.isSafeInteger(i.discount) || i.discount < 0) errs.push('تخفیف قسط باید عدد صحیح امن و غیرمنفی باشد');
            if (typeof i.cancelled !== 'boolean') errs.push('وضعیت لغو قسط باید بولی باشد');
          } else {
            if (!Number.isSafeInteger(i.penalty || 0) || (i.penalty || 0) < 0 || !Number.isSafeInteger(i.discount || 0) || (i.discount || 0) < 0) errs.push('جریمه یا تخفیف قسط نامعتبر است');
          }
          if (!Array.isArray(i.payments)) errs.push('پرداخت‌های قسط باید آرایه باشد');
          for (const pay of (Array.isArray(i.payments) ? i.payments : [])) {
            if (!pay || typeof pay !== 'object') { errs.push('پرداخت قسط نامعتبر است'); continue; }
            registerId(pay.id, 'پرداخت قسط');
            if (!Number.isSafeInteger(pay.amount) || pay.amount <= 0 || !validIso(pay.date)) errs.push('مبلغ یا تاریخ پرداخت قسط نامعتبر است');
            if (opts.strict && pay.txId && !txIds.has(pay.txId)) errs.push('تراکنش مرتبط با پرداخت قسط یافت نشد: ' + pay.txId);
          }
        }
      }
    }
    for (const d of obj.debts || []) {
      if (!d || typeof d !== 'object') { errs.push('بدهی نامعتبر است'); continue; }
      registerId(d.id, 'بدهی');
      if (!['recv','pay'].includes(d.kind) || !Number.isSafeInteger(d.total) || d.total <= 0 || !Array.isArray(d.payments) || (d.due && !validIso(d.due))) errs.push('ساختار بدهی/مطالبه نامعتبر است');
      for (const pay of (Array.isArray(d.payments) ? d.payments : [])) {
        if (!pay || typeof pay !== 'object') { errs.push('پرداخت بدهی نامعتبر است'); continue; }
        registerId(pay.id, 'پرداخت بدهی');
        if (!Number.isSafeInteger(pay.amount) || pay.amount <= 0 || !validIso(pay.date)) errs.push('پرداخت بدهی نامعتبر است');
        if (opts.strict && !pay.voidedAt && pay.date > Calc.todayIso()) errs.push('تاریخ پرداخت بدهی در آینده است');
        if (opts.strict && pay.txId && !txIds.has(pay.txId)) errs.push('تراکنش مرتبط با پرداخت بدهی یافت نشد: ' + pay.txId);
      }
    }
    for (const p of obj.planned || []) {
      if (!p || typeof p !== 'object') { errs.push('برنامه مالی نامعتبر است'); continue; }
      registerId(p.id, 'برنامه');
      if (!['income','expense'].includes(p.kind) || !Number.isSafeInteger(p.amount) || p.amount <= 0 || !validIso(p.date) || typeof p.done !== 'boolean') errs.push('ساختار برنامه مالی نامعتبر است');
    }
    if (obj.settings.categories != null && (!obj.settings.categories || typeof obj.settings.categories !== 'object' || Array.isArray(obj.settings.categories) || Object.entries(obj.settings.categories).some(([k,v]) => !['income','expense'].includes(k) || !Array.isArray(v) || v.some(x => typeof x !== 'string')))) errs.push('ساختار دسته‌بندی‌ها نامعتبر است');
    if (obj.budgets != null) {
      if (!obj.budgets || typeof obj.budgets !== 'object' || Array.isArray(obj.budgets)) {
        if (opts.strict) errs.push('ساختار بودجه‌ها نامعتبر است');
        else obj.budgets = {};
      } else {
        const bannedKeys = new Set(['__proto__', 'constructor', 'prototype']);
        for (const [k, v] of Object.entries(obj.budgets)) {
          if (!k || typeof k !== 'string' || bannedKeys.has(k) || !Number.isSafeInteger(v) || v <= 0) {
            errs.push('مبلغ یا کلید بودجه نامعتبر است: ' + k);
            break;
          }
        }
      }
    }
    if (obj.recurring != null) {
      if (!Array.isArray(obj.recurring)) {
        if (opts.strict) errs.push('recurring باید آرایه باشد');
        else obj.recurring = [];
      } else {
        for (const r of obj.recurring) {
          if (!r || typeof r !== 'object') { errs.push('تراکنش دوره‌ای نامعتبر است'); continue; }
          registerId(r.id, 'تراکنش دوره‌ای');
          if (!['income','expense'].includes(r.kind) || !['weekly','monthly'].includes(r.period) || !Number.isSafeInteger(r.amount) || r.amount <= 0 || !validIso(r.nextDate) || typeof r.title !== 'string' || !r.title.trim()) errs.push('ساختار تراکنش دوره‌ای نامعتبر است');
          if (opts.strict && (!r.accountId || !accIds.has(r.accountId))) errs.push('حساب تراکنش دوره‌ای یافت نشد: ' + (r.accountId || ''));
        }
      }
    }
    if (obj.goals != null) {
      if (!Array.isArray(obj.goals)) {
        if (opts.strict) errs.push('goals باید آرایه باشد');
        else obj.goals = [];
      } else {
        for (const g of obj.goals) {
          if (!g || typeof g !== 'object') { errs.push('هدف پس‌انداز نامعتبر است'); continue; }
          registerId(g.id, 'هدف پس‌انداز');
          if (typeof g.title !== 'string' || !g.title.trim() || !Number.isSafeInteger(g.target) || g.target <= 0 || !Number.isSafeInteger(g.saved) || g.saved < 0) errs.push('ساختار هدف پس‌انداز نامعتبر است');
          if (g.archived != null && typeof g.archived !== 'boolean') errs.push('وضعیت آرشیو هدف پس‌انداز نامعتبر است');
        }
      }
    }

    for (const a of obj.assets || []) {
      if (!a || typeof a !== 'object') { errs.push('دارایی نامعتبر است'); continue; }
      registerId(a.id, 'دارایی');
      if (!['cash','bank','gold','fx','realestate','car','invest','other'].includes(a.type)) errs.push('نوع دارایی نامعتبر است');
      if (!Number.isSafeInteger(a.initial) || a.initial < 0 || !Number.isSafeInteger(a.current) || a.current < 0) errs.push('ارزش دارایی باید عدد صحیح امن و غیرمنفی باشد');
      if (a.history != null) {
        if (!Array.isArray(a.history)) errs.push('تاریخچه ارزش دارایی باید آرایه باشد');
        else for (const h of a.history) {
          if (!h || typeof h !== 'object' || !validIso(h.date) || !Number.isSafeInteger(h.value) || h.value < 0) {
            errs.push('ساختار یکی از رکوردهای تاریخچه ارزش دارایی نامعتبر است');
            break;
          }
        }
      }
    }

    if (opts.strict && (obj.version || 1) >= SCHEMA_VERSION) errs.push(...financialLinkErrors(obj));
    return errs;
  }

  /* نرمال‌سازی ساختار v3: همه اقساط دارای penalty/discount/cancelled/payments و همه تراکنش‌ها دارای seq */
  function normalizeInstallments(contracts) {
    if (!Array.isArray(contracts)) return [];
    return contracts.map(c => {
      if (!c || typeof c !== 'object') return c;
      if (!Array.isArray(c.installments)) return c;
      c.installments = c.installments.map(i => {
        if (!i || typeof i !== 'object') return i;
        return {
          ...i,
          penalty: Number.isSafeInteger(i.penalty) && i.penalty >= 0 ? i.penalty : 0,
          discount: Number.isSafeInteger(i.discount) && i.discount >= 0 ? i.discount : 0,
          cancelled: typeof i.cancelled === 'boolean' ? i.cancelled : false,
          payments: Array.isArray(i.payments) ? i.payments : []
        };
      });
      return c;
    });
  }

  function assignSeq(s) {
    let maxSeq = Number.isSafeInteger(s.seq) && s.seq >= 0 ? s.seq : 0;
    const txs = Array.isArray(s.transactions) ? s.transactions : [];
    for (const t of txs) {
      if (t && Number.isSafeInteger(t.seq) && t.seq > maxSeq) maxSeq = t.seq;
    }
    const missing = txs.filter(t => t && (!Number.isSafeInteger(t.seq) || t.seq < 1));
    if (missing.length) {
      missing.sort((a, b) =>
        String(a.date || '').localeCompare(String(b.date || '')) ||
        String(a.createdAt || '').localeCompare(String(b.createdAt || '')) ||
        String(a.id || '').localeCompare(String(b.id || ''))
      );
      for (const t of missing) t.seq = ++maxSeq;
    }
    s.seq = maxSeq;
  }

  /* نسخه‌های تا 67.7 دو مخزن بودجه داشتند (budgets و settings.budgets). ادغام در budgets.
     تبدیل واحد پول فقط budgets را تغییر می‌داد؛ تبدیل‌های بعدی از روی audit روی مقدار قدیمی تکرار می‌شوند.
     هنگام load اجرا می‌شود، پس نباید به uid وابسته باشد. */
  function mergeLegacyBudgets(s) {
    const legacy = s.settings.budgets;
    delete s.settings.budgets;
    if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return;
    const audit = s.audit, notes = [];
    const lastSet = (k, v) => {
      const detail = (k + ': ' + v).slice(0, 200);
      for (let i = audit.length - 1; i >= 0; i--) if (audit[i] && audit[i].action === 'budget_set' && audit[i].detail === detail) return i;
      return -1;
    };
    for (const [k, v] of Object.entries(legacy)) {
      if (!k || ['__proto__', 'constructor', 'prototype'].includes(k) || !Number.isSafeInteger(v) || v <= 0) continue;
      const at = lastSet(k, v);
      let value = v, unsure = false;
      for (let i = at + 1; i < audit.length; i++) {
        const a = audit[i];
        if (!a || a.action !== 'currency_convert') continue;
        const next = a.detail === 'تومان -> ریال' ? value * 10 : value / 10;
        if (at < 0 || !Number.isSafeInteger(next)) { unsure = true; value = v; break; }
        value = next;
      }
      const has = Object.prototype.hasOwnProperty.call(s.budgets, k), other = s.budgets[k];
      if (has && (unsure || lastSet(k, other) > at)) {
        if (other !== value) notes.push(k + ': مبلغ ' + other + ' نگه داشته شد؛ مبلغ دیگر ' + v + ' بود');
      } else {
        s.budgets[k] = value;
        if (has && other !== value) notes.push(k + ': مبلغ ' + value + ' نگه داشته شد؛ مبلغ دیگر ' + other + ' بود');
        else if (unsure) notes.push(k + ': واحد مبلغ ' + value + ' را بررسی کنید');
      }
    }
    if (notes.length) {
      const stamp = Date.now().toString(36);
      s.audit = audit.concat(notes.map((detail, n) => ({ id: 'bm' + stamp + n, at: new Date().toISOString(), action: 'budget_merge', detail: detail.slice(0, 200) }))).slice(-500);
    }
  }

  function normalize(obj) {
    const base = empty();
    const s = Object.assign({}, base, obj);
    s.settings = Object.assign({}, base.settings, obj.settings || {});
    if (typeof s.settings.name !== 'string' || !s.settings.name.trim()) s.settings.name = base.settings.name;
    if (!['تومان','ریال'].includes(s.settings.unit)) s.settings.unit = 'تومان';
    if (!VALID_THEMES.includes(s.settings.theme)) s.settings.theme = 'light';
    if (!Number.isSafeInteger(s.settings.alertDays) || s.settings.alertDays < 0 || s.settings.alertDays > 3650) s.settings.alertDays = 7;
    if (!Number.isSafeInteger(s.settings.dropPct) || s.settings.dropPct < 0 || s.settings.dropPct > 100) s.settings.dropPct = 30;
    if (typeof s.settings.allowOverdraft !== 'boolean') s.settings.allowOverdraft = false;
    if (s.settings.lastBackupAt != null && (typeof s.settings.lastBackupAt !== 'string' || Number.isNaN(new Date(s.settings.lastBackupAt).getTime()))) {
      s.settings.lastBackupAt = null;
    }
    s.accounts = (Array.isArray(obj.accounts) ? obj.accounts : []).map(a => a && typeof a === 'object' ? { ...a, archived: !!a.archived } : a);
    s.transactions = Array.isArray(obj.transactions) ? obj.transactions : [];
    s.contracts = normalizeInstallments(Array.isArray(obj.contracts) ? obj.contracts : []);
    s.assets = Array.isArray(obj.assets) ? obj.assets : [];
    s.debts = Array.isArray(obj.debts) ? obj.debts : [];
    s.planned = Array.isArray(obj.planned) ? obj.planned : [];
    const cleanBudgets = {};
    const bannedBudgetKeys = new Set(['__proto__', 'constructor', 'prototype']);
    if (obj.budgets && typeof obj.budgets === 'object' && !Array.isArray(obj.budgets)) {
      for (const [k, v] of Object.entries(obj.budgets)) {
        if (k && typeof k === 'string' && !bannedBudgetKeys.has(k) && Number.isSafeInteger(v) && v > 0) cleanBudgets[k] = v;
      }
    }
    s.budgets = cleanBudgets;
    s.recurring = Array.isArray(obj.recurring) ? obj.recurring : [];
    s.goals = Array.isArray(obj.goals) ? obj.goals : [];
    s.audit = Array.isArray(obj.audit) ? obj.audit : [];
    s.quarantine = Array.isArray(obj.quarantine) ? obj.quarantine : [];
    mergeLegacyBudgets(s);
    s.version = SCHEMA_VERSION;
    s.rev = Number.isSafeInteger(s.rev) && s.rev >= 0 ? s.rev : 0;
    assignSeq(s);
    return s;
  }

  let state;
  let lastKnownRev = 0;
  let writeLocked = false;
  let storageUnavailable = false;
  let corruptRaw = null;
  let storageFailure = null;
  let cacheEpoch = 0;
  const listeners = new Set();
  let deferNotify = false;
  let dbBroadcastChannel = null;
  const postDBMessage = message => {
    try {
      if (dbBroadcastChannel) dbBroadcastChannel.postMessage(message);
      else if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('capital-manager');
        bc.postMessage(message);
        bc.close();
      }
    } catch (e) { console.debug('[DB] broadcast ignored:', e && e.message); }
  };
  const broadcastStateChanged = rev => postDBMessage({ type: 'state-changed', rev });
  const broadcastVaultChanged = enabled => postDBMessage({ type: 'vault-changed', enabled: !!enabled, rev: state && state.rev || 0 });
  let pendingNotify = [];

  /* رکوردی که به رکورد قرنطینه‌شده وصل است می‌ماند (تا موجودی تغییر نکند)، ولی پیوندش برداشته می‌شود؛
     وگرنه بررسی روابط مالی همه commitهای بعدی را رد می‌کند. */
  function detachQuarantinedLinks(out) {
    const gone = key => {
      const kept = new Set((Array.isArray(out[key]) ? out[key] : []).map(x => x && x.id));
      return new Map(out.quarantine.filter(q => q && q.collection === key && q.record && q.record.id && !kept.has(q.record.id)).map(q => [q.record.id, q.record]));
    };
    const txs = gone('transactions'), debts = gone('debts'), contracts = gone('contracts'), goals = gone('goals'), assets = gone('assets');
    if (!txs.size && !debts.size && !contracts.size && !goals.size && !assets.size) return;
    let count = 0;
    const strip = (record, keys) => { keys.forEach(k => delete record[k]); count++; };
    for (const t of out.transactions || []) {
      if (assets.has(t.assetOf)) strip(t, ['assetOf']);
      if (debts.has(t.debtOf) || debts.has(t.debtPaymentOf)) strip(t, ['debtOf', 'debtKind', 'debtCashRole', 'debtPaymentOf', 'debtPaymentId']);
      if (contracts.has(t.installmentOf) || contracts.has(t.prepayOf)) strip(t, ['installmentOf', 'installmentN', 'installmentPaymentId', 'payGroupId', 'prepayOf']);
      if (goals.has(t.goalOf)) {
        t.deletedGoalId = t.goalOf;
        t.deletedGoalTitle = String(goals.get(t.goalOf).title || '');
        strip(t, ['goalOf']);
      }
    }
    const unlinkPayments = list => {
      for (const p of list || []) if (p && txs.has(p.txId)) { strip(p, ['txId']); p.legacyUnlinked = true; }
    };
    for (const c of out.contracts || []) for (const i of c.installments || []) unlinkPayments(i.payments);
    for (const d of out.debts || []) {
      if (txs.has(d.cashTxId)) strip(d, ['cashTxId', 'cashTxAccountId']);
      unlinkPayments(d.payments);
    }
    if (count) out.quarantine[out.quarantine.length - 1].detached = count;
  }

  /* رکوردهای منفرد نامعتبر را جدا می‌کند تا یک ورودی خراب کل برنامه را متوقف نکند. */
  function quarantineInvalidRecords(data, inPlace = false) {
    const out = inPlace ? data : deepClone(data);
    out.quarantine = Array.isArray(out.quarantine) ? out.quarantine : [];
    const ids = new Set();
    const take = (key, valid, label) => {
      const kept = [];
      for (const record of (Array.isArray(out[key]) ? out[key] : [])) {
        let reason = '';
        try { reason = valid(record, ids) || ''; } catch (_) { reason = 'ساختار رکورد قابل بررسی نیست'; }
        if (!reason) kept.push(record);
        else out.quarantine.push({ collection: key, label, reason, quarantinedAt: new Date().toISOString(), record });
      }
      out[key] = kept;
    };
    take('accounts', (a, seen) => {
      if (!a || typeof a !== 'object') return 'حساب باید شیء باشد';
      if (!idOk(a.id) || seen.has(a.id)) return 'شناسه حساب نامعتبر یا تکراری است';
      if (typeof a.name !== 'string' || !a.name.trim()) return 'نام حساب نامعتبر است';
      if (!['bank','cash','invest','other','credit'].includes(a.type)) return 'نوع حساب نامعتبر است';
      if (!Number.isSafeInteger(a.opening)) return 'موجودی اولیه باید عدد صحیح امن باشد';
      if (a.type !== 'credit' && a.opening < 0) return 'موجودی اولیه منفی فقط برای حساب اعتباری مجاز است';
      seen.add(a.id); return '';
    }, 'حساب');
    const accountIds = new Set(out.accounts.map(a => a.id));
    take('transactions', (t, seen) => {
      if (!t || typeof t !== 'object') return 'تراکنش باید شیء باشد';
      if (!idOk(t.id) || seen.has(t.id)) return 'شناسه تراکنش نامعتبر یا تکراری است';
      if (!ALL_TX_TYPES.includes(t.type)) return 'نوع تراکنش نامعتبر است';
      if (!Number.isSafeInteger(t.amount) || t.amount <= 0) return 'مبلغ تراکنش نامعتبر است';
      if (!accountIds.has(t.accountId) || (t.type === 'transfer' && (!accountIds.has(t.toAccountId) || t.toAccountId === t.accountId)) || (t.type !== 'transfer' && t.toAccountId)) return 'حساب مرتبط با تراکنش وجود ندارد یا انتقال ناسازگار است';
      if (!validIso(t.date)) return 'تاریخ تراکنش نامعتبر است';
      seen.add(t.id); return '';
    }, 'تراکنش');
    take('contracts', (c, seen) => {
      if (!c || typeof c !== 'object') return 'قرارداد باید شیء باشد';
      if (!idOk(c.id) || seen.has(c.id)) return 'شناسه قرارداد نامعتبر یا تکراری است';
      if (!['receive','pay'].includes(c.direction) || !['monthly','weekly','daily','custom'].includes(c.period)) return 'جهت یا دوره قرارداد نامعتبر است';
      if (!Number.isSafeInteger(c.total) || c.total < 0 || !Array.isArray(c.installments)) return 'مبلغ یا اقساط قرارداد نامعتبر است';
      for (const i of c.installments) {
        if (!i || !Number.isSafeInteger(i.n) || i.n < 1 || !Number.isSafeInteger(i.amount) || i.amount < 0 || !validIso(i.due) || !Array.isArray(i.payments)) return 'ساختار یکی از اقساط نامعتبر است';
        for (const pay of i.payments) if (!pay || !idOk(pay.id) || !Number.isSafeInteger(pay.amount) || pay.amount <= 0 || !validIso(pay.date)) return 'پرداخت قسط نامعتبر است';
      }
      seen.add(c.id); return '';
    }, 'قرارداد');
    take('debts', (d, seen) => {
      if (!d || typeof d !== 'object') return 'بدهی باید شیء باشد';
      if (!idOk(d.id) || seen.has(d.id)) return 'شناسه بدهی نامعتبر یا تکراری است';
      if (!['recv','pay'].includes(d.kind) || !Number.isSafeInteger(d.total) || d.total <= 0 || !Array.isArray(d.payments) || (d.due && !validIso(d.due))) return 'ساختار بدهی نامعتبر است';
      for (const pay of d.payments) if (!pay || !idOk(pay.id) || !Number.isSafeInteger(pay.amount) || pay.amount <= 0 || !validIso(pay.date)) return 'پرداخت بدهی نامعتبر است';
      seen.add(d.id); return '';
    }, 'بدهی');
    take('assets', (a, seen) => {
      if (!a || typeof a !== 'object') return 'دارایی باید شیء باشد';
      if (!idOk(a.id) || seen.has(a.id)) return 'شناسه دارایی نامعتبر یا تکراری است';
      if (!['cash','bank','gold','fx','realestate','car','invest','other'].includes(a.type)) return 'نوع دارایی نامعتبر است';
      if (!Number.isSafeInteger(a.initial) || a.initial < 0 || !Number.isSafeInteger(a.current) || a.current < 0) return 'ارزش دارایی نامعتبر است';
      seen.add(a.id); return '';
    }, 'دارایی');
    take('planned', (x, seen) => {
      if (!x || typeof x !== 'object') return 'برنامه باید شیء باشد';
      if (!idOk(x.id) || seen.has(x.id)) return 'شناسه برنامه نامعتبر یا تکراری است';
      if (!['income','expense'].includes(x.kind) || !Number.isSafeInteger(x.amount) || x.amount <= 0 || !validIso(x.date) || typeof x.done !== 'boolean') return 'ساختار برنامه نامعتبر است';
      seen.add(x.id); return '';
    }, 'برنامه مالی');
    take('recurring', (r, seen) => {
      if (!r || typeof r !== 'object') return 'تراکنش دوره‌ای باید شیء باشد';
      if (!idOk(r.id) || seen.has(r.id)) return 'شناسه تراکنش دوره‌ای نامعتبر یا تکراری است';
      if (!['income','expense'].includes(r.kind) || !['weekly','monthly'].includes(r.period) || !Number.isSafeInteger(r.amount) || r.amount <= 0 || !validIso(r.nextDate) || typeof r.title !== 'string' || !r.title.trim()) return 'ساختار تراکنش دوره‌ای نامعتبر است';
      if (!accountIds.has(r.accountId)) return 'حساب مرتبط با تراکنش دوره‌ای وجود ندارد';
      seen.add(r.id); return '';
    }, 'تراکنش دوره‌ای');
    take('goals', (g, seen) => {
      if (!g || typeof g !== 'object') return 'هدف پس‌انداز باید شیء باشد';
      if (!idOk(g.id) || seen.has(g.id)) return 'شناسه هدف پس‌انداز نامعتبر یا تکراری است';
      if (typeof g.title !== 'string' || !g.title.trim() || !Number.isSafeInteger(g.target) || g.target <= 0 || !Number.isSafeInteger(g.saved) || g.saved < 0) return 'ساختار هدف پس‌انداز نامعتبر است';
      seen.add(g.id); return '';
    }, 'هدف پس‌انداز');
    if (out.budgets && typeof out.budgets === 'object' && !Array.isArray(out.budgets)) {
      const banned = new Set(['__proto__', 'constructor', 'prototype']);
      const clean = {};
      for (const [k, v] of Object.entries(out.budgets)) {
        if (k && typeof k === 'string' && !banned.has(k) && Number.isSafeInteger(v) && v > 0) clean[k] = v;
        else out.quarantine.push({ collection: 'budgets', label: 'بودجه', reason: 'کلید یا مبلغ بودجه نامعتبر است', quarantinedAt: new Date().toISOString(), record: { category: k, limit: v } });
      }
      out.budgets = clean;
    } else if (out.budgets != null) {
      out.budgets = {};
    }
    detachQuarantinedLinks(out);
    return out;
  }

  function loadSafeObject(parsed) {
    if (!parsed || typeof parsed !== 'object') throw new Error('ساختار داده نامعتبر است');
    if (parsed.version > SCHEMA_VERSION) {
      writeLocked = true;
      storageFailure = new Error('نسخه داده جدیدتر از برنامه است');
      return null;
    }
    const fromVersion = parsed.version || 1;
    const migrated = migrate(fromVersion, parsed, true);
    const quarantined = quarantineInvalidRecords(migrated, true);
    const errs = validate(quarantined, { strict: false, skipClone: true });
    if (errs.length) console.warn('DB load validation warnings:', errs);
    return normalize(quarantined);
  }

  function loadFromStorage() {
    try {
      const raw = unpack(Vault.get(KEY));
      if (!raw) return empty();
      let parsed;
      try { parsed = JSON.parse(raw); }
      catch (e) {
        corruptRaw = raw; writeLocked = true;
        try { localStorage.setItem(CORRUPT_PREFIX + Date.now(), raw); } catch (backupError) { storageFailure = backupError; }
        return empty();
      }
      const loaded = loadSafeObject(parsed);
      return loaded || empty();
    } catch (e) {
      storageUnavailable = true; storageFailure = e;
      console.error('DB load failed', e);
      return empty();
    }
  }

  state = loadFromStorage();
  lastKnownRev = state.rev || 0;

  let _uidSeq = 0;
  const uid = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const a = new Uint8Array(6);
      crypto.getRandomValues(a);
      return Date.now().toString(36) + Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
    }
    return Date.now().toString(36) + (++_uidSeq).toString(36);
  };
  const nextSeq = s => {
    const cur = Number.isSafeInteger(s.seq) && s.seq >= 0 ? s.seq : 0;
    s.seq = cur + 1;
    return s.seq;
  };

  /* اعتبارسنجی مرکزی روابط مالی: payment/transaction و debt principal در هر مسیر commit/restore یکسان بررسی می‌شوند. */
  function financialLinkErrors(s) {
    const errors = [];
    const txById = new Map((s.transactions || []).filter(t => t && typeof t === 'object').map(t => [t.id, t]));
    const accountIds = new Set((s.accounts || []).filter(a => a && a.id).map(a => a.id));
    const claims = new Map();
    const installmentPayments = new Map();
    const installmentPaymentById = new Map();
    const debtPayments = new Map();
    const debts = new Map((s.debts || []).filter(d => d && d.id).map(d => [d.id, d]));
    const addError = message => errors.push(message);
    const claim = (txId, owner, sharedKey = null) => {
      const prior = claims.get(txId);
      if (!prior) { claims.set(txId, { owner, sharedKey }); return; }
      if (sharedKey && prior.sharedKey === sharedKey) return;
      addError('تراکنش مالی به بیش از یک مالک متصل شده است: ' + txId);
    };

    for (const c of s.contracts || []) {
      if (!c || !Array.isArray(c.installments)) continue;
      const expectedType = c.direction === 'receive' ? 'installment_in' : 'installment_out';
      for (const inst of c.installments) {
        if (!inst || !Array.isArray(inst.payments)) continue;
        for (const pay of inst.payments) {
          if (!pay || typeof pay !== 'object') continue;
          if (!pay.txId && pay.legacyUnlinked === true) continue;
          if (!pay.txId) { addError('شناسه تراکنش پرداخت قسط ثبت نشده است: ' + (pay.id || '')); continue; }
          const tx = txById.get(pay.txId);
          if (!tx) { addError('تراکنش مرتبط با پرداخت قسط یافت نشد: ' + pay.txId); continue; }
          const ownerKey = 'installment:' + c.id + ':' + (pay.payGroupId || pay.txId);
          claim(pay.txId, 'installment:' + c.id + ':' + pay.id, ownerKey);
          if (tx.type !== expectedType) addError('نوع/جهت تراکنش پرداخت قسط با قرارداد هم‌خوان نیست: ' + pay.txId);
          if (tx.date !== pay.date) addError('تاریخ تراکنش پرداخت قسط با پرداخت هم‌خوان نیست: ' + pay.txId);
          if (pay.accountId && tx.accountId !== pay.accountId) addError('حساب تراکنش پرداخت قسط با حساب ثبت‌شده پرداخت هم‌خوان نیست: ' + pay.txId);
          if (!accountIds.has(tx.accountId)) addError('حساب تراکنش پرداخت قسط معتبر نیست: ' + pay.txId);
          if (pay.contractId && pay.contractId !== c.id) addError('مالکیت قرارداد پرداخت قسط نامعتبر است: ' + pay.id);
          if (pay.installmentN != null && pay.installmentN !== inst.n) addError('شماره قسط پرداخت نامعتبر است: ' + pay.id);
          if (tx.installmentPaymentId && tx.installmentPaymentId !== pay.id) addError('شناسه پرداخت متصل به تراکنش قسط ناسازگار است: ' + pay.txId);
          if (tx.installmentOf && tx.installmentOf !== c.id) addError('مالکیت قرارداد در تراکنش قسط ناسازگار است: ' + pay.txId);
          if (tx.installmentN != null && tx.installmentN !== inst.n) addError('شماره قسط در تراکنش ناسازگار است: ' + pay.txId);
          if (pay.payGroupId && tx.payGroupId && pay.payGroupId !== tx.payGroupId) addError('گروه پرداخت قسط با تراکنش هم‌خوان نیست: ' + pay.txId);
          const group = installmentPayments.get(pay.txId) || [];
          group.push({ contractId: c.id, installmentN: inst.n, payment: pay, tx });
          installmentPayments.set(pay.txId, group);
          installmentPaymentById.set(pay.id, { contractId: c.id, installmentN: inst.n, payment: pay, tx });
        }
      }
    }

    for (const [txId, group] of installmentPayments) {
      const tx = group[0].tx;
      const first = group[0];
      const sameGroup = group.every(x => x.contractId === first.contractId &&
        (x.payment.payGroupId || tx.payGroupId || txId) === (first.payment.payGroupId || tx.payGroupId || txId) &&
        x.payment.date === first.payment.date && x.tx.accountId === tx.accountId && x.tx.type === tx.type);
      if (!sameGroup) addError('پرداخت‌های مشترک قسط متعلق به قرارداد/گروه/تاریخ/حساب یکسان نیستند: ' + txId);
      const total = group.reduce((sum, x) => sum + x.payment.amount, 0);
      if (!Number.isSafeInteger(total) || total !== tx.amount) addError('مبلغ تراکنش پرداخت قسط با مجموع پرداخت‌های متصل برابر نیست: ' + txId);
      const groupVoided = group.every(x => !!x.payment.voidedAt);
      const groupActive = group.every(x => !x.payment.voidedAt);
      if (!(groupVoided || groupActive) || !!tx.voidedAt !== groupVoided) addError('وضعیت ابطال تراکنش و پرداخت‌های قسط ناسازگار است: ' + txId);
      if (tx.installmentPaymentId && group.length !== 1) addError('تراکنش یک‌به‌یک قسط بیش از یک پرداخت دارد: ' + txId);
    }

    for (const d of s.debts || []) {
      if (!d || typeof d !== 'object') continue;
      if (d.cashTxId) {
        const tx = txById.get(d.cashTxId);
        if (!tx) addError('تراکنش اصل بدهی/مطالبه یافت نشد: ' + d.cashTxId);
        else {
          claim(d.cashTxId, 'debt-principal:' + d.id);
          const expectedType = d.kind === 'pay' ? 'deposit' : 'withdraw';
          const expectedCategory = d.kind === 'pay' ? 'بدهی‌ها' : 'مطالبات';
          if (tx.debtOf !== d.id) addError('تراکنش اصل متعلق به این بدهی/مطالبه نیست: ' + d.cashTxId);
          if (tx.type !== expectedType) addError('نوع تراکنش اصل بدهی/مطالبه نامعتبر است: ' + d.cashTxId);
          if (tx.amount !== d.total) addError('مبلغ تراکنش اصل با مبلغ کل بدهی/مطالبه برابر نیست: ' + d.cashTxId);
          if (d.cashTxAccountId && tx.accountId !== d.cashTxAccountId) addError('حساب تراکنش اصل بدهی/مطالبه ناسازگار است: ' + d.cashTxId);
          if (!accountIds.has(tx.accountId)) addError('حساب تراکنش اصل بدهی/مطالبه نامعتبر است: ' + d.cashTxId);
          if (tx.debtKind && tx.debtKind !== d.kind) addError('نوع مالک بدهی در تراکنش اصل ناسازگار است: ' + d.cashTxId);
          if (tx.debtCashRole && tx.debtCashRole !== 'principal') addError('نقش تراکنش نقدی بدهی نامعتبر است: ' + d.cashTxId);
          if (tx.category && tx.category !== expectedCategory && tx.debtCashRole === 'principal') addError('دسته تراکنش اصل بدهی/مطالبه ناسازگار است: ' + d.cashTxId);
        }
      }
      let activeTotal = 0;
      for (const pay of Array.isArray(d.payments) ? d.payments : []) {
        if (!pay || typeof pay !== 'object') continue;
        if (!pay.voidedAt) {
          activeTotal += pay.amount || 0;
          if (!Number.isSafeInteger(activeTotal)) { addError('جمع پرداخت‌های فعال بدهی/مطالبه از محدوده امن خارج شده است: ' + d.id); break; }
        }
        if (!pay.txId && pay.legacyUnlinked === true) continue;
        if (!pay.txId) { addError('شناسه تراکنش پرداخت بدهی/مطالبه ثبت نشده است: ' + (pay.id || '')); continue; }
        const tx = txById.get(pay.txId);
        if (!tx) { addError('تراکنش مرتبط با پرداخت بدهی/مطالبه یافت نشد: ' + pay.txId); continue; }
        claim(pay.txId, 'debt-payment:' + d.id + ':' + pay.id);
        const expectedType = d.kind === 'recv' ? 'recv_in' : 'pay_out';
        if (tx.type !== expectedType) addError('نوع/جهت تراکنش پرداخت بدهی/مطالبه نامعتبر است: ' + pay.txId);
        if (tx.amount !== pay.amount) addError('مبلغ تراکنش پرداخت بدهی/مطالبه با پرداخت برابر نیست: ' + pay.txId);
        if (tx.date !== pay.date) addError('تاریخ تراکنش پرداخت بدهی/مطالبه با پرداخت برابر نیست: ' + pay.txId);
        if (pay.accountId && tx.accountId !== pay.accountId) addError('حساب تراکنش پرداخت بدهی/مطالبه با حساب پرداخت برابر نیست: ' + pay.txId);
        if (!accountIds.has(tx.accountId)) addError('حساب تراکنش پرداخت بدهی/مطالبه نامعتبر است: ' + pay.txId);
        if (tx.debtPaymentId && tx.debtPaymentId !== pay.id) addError('شناسه پرداخت بدهی متصل به تراکنش ناسازگار است: ' + pay.txId);
        if (tx.debtPaymentOf && tx.debtPaymentOf !== d.id) addError('مالکیت بدهی در تراکنش پرداخت ناسازگار است: ' + pay.txId);
        if (tx.debtKind && tx.debtKind !== d.kind) addError('نوع بدهی در تراکنش پرداخت ناسازگار است: ' + pay.txId);
        if (!!tx.voidedAt !== !!pay.voidedAt) addError('وضعیت ابطال تراکنش و پرداخت بدهی/مطالبه ناسازگار است: ' + pay.txId);
        debtPayments.set(pay.id, { debtId: d.id, payment: pay, tx });
      }
      if (activeTotal > d.total) addError('مجموع پرداخت‌های فعال از اصل بدهی/مطالبه بیشتر است: ' + d.id);
    }

    // Reverse-link checks: رابطه‌های دارای metadata نباید به رکورد حذف‌شده یا مالک دیگری اشاره کنند.
    for (const tx of s.transactions || []) {
      if (!tx || typeof tx !== 'object') continue;
      if (tx.installmentPaymentId && !(tx.voidedAt && !(s.contracts || []).some(c => c && c.id === tx.installmentOf))) {
        const found = installmentPaymentById.get(tx.installmentPaymentId);
        if (!found || found.tx.id !== tx.id) addError('پرداخت متناظر برای تراکنش قسط یافت نشد: ' + tx.id);
      }
      if (tx.debtPaymentId && !(tx.voidedAt && !debts.has(tx.debtPaymentOf))) {
        const found = debtPayments.get(tx.debtPaymentId);
        if (!found || found.tx.id !== tx.id || (tx.debtPaymentOf && found.debtId !== tx.debtPaymentOf)) addError('پرداخت متناظر برای تراکنش بدهی یافت نشد: ' + tx.id);
      }
      if (tx.debtOf) {
        const owner = debts.get(tx.debtOf);
        if (!tx.voidedAt && (!owner || owner.cashTxId !== tx.id)) addError('تراکنش نقدی فعال به بدهی/مطالبه متناظر متصل نیست: ' + tx.id);
        if (owner && owner.cashTxId !== tx.id) addError('شناسه تراکنش نقدی در بدهی/مطالبه ناسازگار است: ' + tx.id);
      }
    }
    return errors;
  }

  /* P0-2: بررسی ثبات ارجاعی پیش از commit (حتی تراکنش‌های ابطال‌شده باید حساب معتبر داشته باشند) */
  function assertReferentialIntegrity(s) {
    const accIds = new Set((s.accounts || []).map(a => a && a.id).filter(Boolean));
    for (const t of (s.transactions || [])) {
      if (!t || typeof t !== 'object') continue;
      if (!accIds.has(t.accountId)) {
        throw new Error('ثبات ارجاعی نقض شده: حساب تراکنش ' + (t.title || t.id) + ' وجود ندارد.');
      }
      if (t.type === 'transfer' && (!t.toAccountId || t.toAccountId === t.accountId || !accIds.has(t.toAccountId))) {
        throw new Error('ثبات ارجاعی نقض شده: حساب مقصد انتقال ' + (t.title || t.id) + ' نامعتبر است.');
      }
    }
    const goalIds = new Set((s.goals || []).map(g => g && g.id).filter(Boolean));
    for (const t of (s.transactions || [])) {
      if (!t || typeof t !== 'object' || !t.goalOf) continue;
      if (!goalIds.has(t.goalOf)) {
        throw new Error('ثبات ارجاعی نقض شده: هدف پس‌انداز تراکنش ' + (t.title || t.id) + ' وجود ندارد.');
      }
    }
    for (const r of (s.recurring || [])) {
      if (!r || typeof r !== 'object') continue;
      if (!accIds.has(r.accountId)) {
        throw new Error('ثبات ارجاعی نقض شده: حساب تراکنش دوره‌ای ' + (r.title || r.id) + ' وجود ندارد.');
      }
    }
    const linkErrors = financialLinkErrors(s);
    if (linkErrors.length) throw new Error('ثبات روابط مالی نقض شده است:\n' + linkErrors.slice(0, 10).join('\n'));
  }

  /* P0-8: مقایسه ترتیب تراکنش‌ها بر اساس (date, seq, id) */
  function compareTx(a, b) {
    const dc = String(a.date || '').localeCompare(String(b.date || ''));
    if (dc !== 0) return dc;
    const sa = Number.isSafeInteger(a.seq) ? a.seq : 0;
    const sb = Number.isSafeInteger(b.seq) ? b.seq : 0;
    if (sa !== sb) return sa - sb;
    return String(a.id || '').localeCompare(String(b.id || ''));
  }

  /* P0-8: محاسبه نقاط نقض کف موجودی پایان روز (حساب‌های credit از محدودیت منفی مستثنی‌اند) */
  function findBalanceViolations(s) {
    const violations = [];
    const txByAcc = new Map();
    for (const a of (s.accounts || [])) txByAcc.set(a.id, []);
    for (const t of (s.transactions || [])) {
      if (!t || t.voidedAt) continue;
      if (txByAcc.has(t.accountId)) txByAcc.get(t.accountId).push(t);
      if (t.type === 'transfer' && t.toAccountId && txByAcc.has(t.toAccountId)) txByAcc.get(t.toAccountId).push(t);
    }
    for (const account of (s.accounts || [])) {
      let balance = Number.isSafeInteger(account.opening) ? account.opening : 0;
      const isCredit = account.type === 'credit';
      const floor = isCredit ? Math.min(0, balance) : 0;
      const ledger = (txByAcc.get(account.id) || []).slice().sort(compareTx);
      // تجمیع بر اساس تاریخ تا کف روی مانده پایان روز بررسی شود
      const daily = new Map();
      for (const t of ledger) {
        const d = t.date || '';
        let delta = 0;
        if (t.type === 'transfer') delta = t.accountId === account.id ? -t.amount : t.amount;
        else if (t.accountId === account.id && IN_TYPES.includes(t.type)) delta = t.amount;
        else if (t.accountId === account.id && OUT_TYPES.includes(t.type)) delta = -t.amount;
        const next = (daily.get(d) || 0) + delta;
        if (!Number.isSafeInteger(next)) {
          throw new Error('موجودی حساب «' + account.name + '» از محدوده عدد صحیح امن خارج می‌شود.');
        }
        daily.set(d, next);
      }
      const dates = [...daily.keys()].sort();
      for (const d of dates) {
        balance += daily.get(d);
        if (!Number.isSafeInteger(balance)) {
          throw new Error('موجودی حساب «' + account.name + '» از محدوده عدد صحیح امن خارج می‌شود.');
        }
        if (!isCredit && balance < floor) {
          violations.push({ accountId: account.id, accountName: account.name, date: d, balance });
        }
      }
    }
    return violations;
  }

  /* P0-8: اگر allowOverdraft خاموش است، فقط نقض‌های جدید (که قبلاً وجود نداشتند) مسدود می‌شوند؛
     بنابراین تاریخچه منفی قدیمی مانع خاموش‌کردن allowOverdraft یا اصلاحات دیگر نمی‌شود. */
  function assertLedgerBalances(s, prevSnapshot) {
    const allowOverdraft = !!(s.settings && s.settings.allowOverdraft);
    const violations = findBalanceViolations(s); // همیشه سرریز عدد صحیح امن را کنترل می‌کند
    if (allowOverdraft) return;
    if (!violations.length) return;
    if (prevSnapshot) {
      let prevViolations = [];
      try {
        const prevObj = typeof prevSnapshot === 'string' ? JSON.parse(prevSnapshot) : prevSnapshot;
        prevViolations = findBalanceViolations(prevObj);
      } catch (_) { prevViolations = []; }
      const prevMap = new Map();
      for (const v of prevViolations) {
        const key = v.accountId + '|' + v.date;
        const cur = prevMap.get(key);
        if (cur === undefined || v.balance < cur) prevMap.set(key, v.balance);
      }
      // P5-1: اگر قبلاً در همان (حساب، تاریخ) نقض وجود داشته و موجودی جدید بدتر نشده (یا بهبود یافته)، مجاز است.
      const newOnes = violations.filter(v => {
        const key = v.accountId + '|' + v.date;
        if (!prevMap.has(key)) return true;
        return v.balance < prevMap.get(key);
      });
      if (!newOnes.length) return;
      const first = newOnes[0];
      throw new Error('این عملیات باعث منفی‌شدن موجودی حساب «' + first.accountName + '» در تاریخ ' + (first.date ? Calc.isoToJ(first.date) : 'نامشخص') + ' می‌شود.');
    }
    const first = violations[0];
    throw new Error('این عملیات باعث منفی‌شدن موجودی حساب «' + first.accountName + '» در تاریخ ' + (first.date ? Calc.isoToJ(first.date) : 'نامشخص') + ' می‌شود.');
  }

  function restoreInPlace(snapshot) {
    const restored = JSON.parse(snapshot);
    Object.keys(state).forEach(k => { if (!(k in restored)) delete state[k]; });
    Object.assign(state, restored);
  }
  function applyInPlace(nextObj) {
    Object.keys(state).forEach(k => { if (!(k in nextObj)) delete state[k]; });
    Object.assign(state, nextObj);
    cacheEpoch++;
  }

  // رشته ذخیره‌شده‌ای که همین تب نوشته؛ اگر تغییر نکرده باشد، بازخوانی و parse کل داده لازم نیست
  let knownStored = null;
  // JSON آخرین commit؛ تا وقتی state عوض نشده (cacheEpoch) نسخه rollback دوباره ساخته نمی‌شود
  let lastSerialized = null;
  function commit(fn) {
    if (writeLocked) throw new Error('ذخیره‌سازی قفل شده است؛ ابتدا داده خراب را بازیابی یا آگاهانه پاک‌سازی کنید.');
    if (storageUnavailable) throw new Error('فضای ذخیره‌سازی مرورگر در دسترس نیست؛ خروجی پشتیبان بگیرید یا دسترسی مرورگر را فعال کنید.');
    const oldRev = state.rev || 0, oldKnown = lastKnownRev;
    const snap = lastSerialized && lastSerialized.epoch === cacheEpoch ? lastSerialized.text : JSON.stringify(state);
    let remoteLoaded = false;
    const rollback = () => {
      if (!remoteLoaded) {
        restoreInPlace(snap);
        state.rev = oldRev;
        lastKnownRev = oldKnown;
        cacheEpoch++;
      }
    };
    const emitCommit = rev => {
      broadcastStateChanged(rev);
      listeners.forEach(cb => { try { cb({ type: 'commit', rev }); } catch (err) { console.warn('commit listener error:', err); } });
    };
    try {
      const stored = idbOnly ? null : Vault.get(KEY);
      const raw = stored && stored !== knownStored ? unpack(stored) : null;
      if (raw) {
        const latest = JSON.parse(raw);
        if (latest.rev != null && (!Number.isSafeInteger(latest.rev) || latest.rev < 0)) {
          writeLocked = true;
          throw new Error('شماره بازبینی داده ذخیره‌شده نامعتبر است؛ برای جلوگیری از بازنویسی، ذخیره‌سازی قفل شد.');
        }
        if ((latest.rev || 0) > lastKnownRev) {
          const remote = loadSafeObject(latest);
          if (!remote) throw new Error('داده تب دیگری نسخه جدیدتری دارد؛ ذخیره‌سازی قفل شد.');
          applyInPlace(remote);
          lastKnownRev = remote.rev;
          remoteLoaded = true;
          listeners.forEach(cb => { try { cb({ type: 'remote', rev: remote.rev }); } catch (e) { console.warn('[DB] listener error:', e && e.message); } });
          throw new Error('داده در تب دیگری تغییر کرده است؛ اطلاعات تازه بارگذاری شد. عملیات را دوباره بررسی و ثبت کنید.');
        }
      }
      fn(state);
      const settingErrors = validateSettings(state.settings, { strict: true });
      if (settingErrors.length) throw new Error('تنظیمات تغییرکرده معتبر نیست:\n' + settingErrors.join('\n'));
      assignSeq(state);
      assertReferentialIntegrity(state);
      assertLedgerBalances(state, snap);
      state.version = SCHEMA_VERSION;
      state.rev = oldRev + 1;
      const serialized = JSON.stringify(state);
      const idbPrimary = idbAvailable() && !Vault.active();

      const finalize = () => {
        let localCacheWritten = false;
        try {
          const packed = pack(serialized);
          Vault.set(KEY, packed);
          knownStored = packed;
          localCacheWritten = true;
          idbOnly = false;
          storageFailure = null;
        } catch (lsErr) {
          if (!idbPrimary) throw lsErr;
          // IndexedDB قبلاً transaction را کامل کرده است؛ داده پایدار است، اما mirror محلی در حالت degraded قرار می‌گیرد.
          idbOnly = true;
          storageFailure = lsErr;
        }
        if (!idbPrimary) mirrorIDB(KEY, serialized);
        lastKnownRev = state.rev;
        cacheEpoch++;
        lastSerialized = { epoch: cacheEpoch, text: serialized };
        storageHealth.lastPersistedAt = new Date().toISOString();
        storageHealth.lastPersistedRev = state.rev;
        storageHealth.lastError = storageFailure ? String(storageFailure.message || storageFailure) : null;
        storageHealth.mode = idbPrimary ? (localCacheWritten ? 'dual-write' : 'IndexedDB-only') : 'localStorage-primary';
        if (deferNotify) pendingNotify.push(state.rev);
        else emitCommit(state.rev);
        return true;
      };

      if (idbPrimary) {
        if (!IDBStore || typeof IDBStore.putWithRev !== 'function') {
          throw new Error('ذخیره‌سازی امن IndexedDB در این نسخه در دسترس نیست؛ عملیات مالی ثبت نشد.');
        }
        // IndexedDB در مسیر دارای قابلیت، منبع پایدار اصلی است. ابتدا transaction اتمیک را کامل می‌کنیم؛
        // تنها پس از oncomplete اجازه mirror محلی و انتشار رویداد commit داده می‌شود.
        lastIdbPromise = IDBStore.putWithRev(KEY, serialized, KEY + ':rev', oldRev, state.rev);
        return lastIdbPromise.then(result => {
          if (!result || result.ok !== true) {
            const conflict = result && result.conflict;
            const err = new Error(conflict
              ? 'تعارض ذخیره‌سازی: داده در تب دیگری تغییر کرده است. نسخه جدید را بارگذاری و دوباره بررسی کنید.'
              : 'ذخیره‌سازی پایدار IndexedDB تأیید نشد؛ عملیات ثبت نشد.');
            if (conflict) err.code = 'STORAGE_CONFLICT';
            throw err;
          }
          return finalize();
        }).catch(async err => {
          rollback();
          storageFailure = err;
          storageHealth.mode = 'error';
          storageHealth.lastError = String(err && err.message || err);
          if (err && err.code === 'STORAGE_CONFLICT') {
            try { await restoreFromIDBIfNewer(); } catch (restoreErr) { console.warn('[DB] همگام‌سازی پس از تعارض ذخیره‌سازی ناموفق بود:', restoreErr && restoreErr.message); }
          }
          throw err;
        });
      }

      return finalize();
    } catch (e) {
      rollback();
      if (e && (e.name === 'QuotaExceededError' || e.code === 22)) storageFailure = e;
      storageHealth.mode = 'error';
      storageHealth.lastError = String(e && e.message || e);
      throw e;
    }
  }

  const get = () => state;
  const getCacheEpoch = () => cacheEpoch;

  const LEASE_KEY = KEY + ':lease';
  const LEASE_TTL_MS = 5000;
  function withExclusiveLock(fn, requireWebLocks = false) {
    if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
      return navigator.locks.request(KEY + ':commit', { mode: 'exclusive' }, fn);
    }
    if (requireWebLocks && typeof window !== 'undefined') {
      throw new Error('برای تغییر وضعیت Vault به‌صورت امن بین تب‌ها، مرورگر باید Web Locks را پشتیبانی کند.');
    }
    // در مرورگر واقعی، بدون Web Locks فقط CAS اتمیک IndexedDB (در حالت غیر Vault) قابل اتکاست.
    // localStorage lease یک compare-and-swap اتمیک نیست؛ بنابراین در حالت ناامن نوشتن مالی را متوقف می‌کنیم.
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && navigator && typeof navigator.userAgent === 'string' && navigator.userAgent.length > 0 && (!idbAvailable() || Vault.active())) {
      throw new Error('این مرورگر قفل اتمیک چندتب ندارد و ذخیره‌سازی تراکنشی امن نیز در دسترس نیست. برای جلوگیری از تداخل داده‌های مالی، ثبت و ویرایش غیرفعال شد؛ از مرورگر به‌روز دارای Web Locks یا IndexedDB استفاده کنید.');
    }
    // lease فقط برای کاهش برخوردهای ساده است؛ تضمین هم‌زمانی از کنترل revision اتمیک IndexedDB حاصل می‌شود.
    const token = uid() + ':' + Date.now();
    try {
      const raw = localStorage.getItem(LEASE_KEY);
      if (raw) {
        const [, ts] = String(raw).split(':');
        if (Number(ts) > Date.now() - LEASE_TTL_MS) {
          throw new Error('تب دیگری هم‌زمان در حال ذخیره‌سازی است؛ لحظه‌ای صبر کنید و دوباره تلاش کنید.');
        }
      }
      localStorage.setItem(LEASE_KEY, token);
    } catch (e) {
      if (e && e.message && e.message.includes('تب دیگری')) throw e;
    }
    const release = () => {
      try {
        if (localStorage.getItem(LEASE_KEY) !== token) return;
        if (typeof localStorage.removeItem === 'function') localStorage.removeItem(LEASE_KEY);
        else localStorage.setItem(LEASE_KEY, '');
      } catch (e) { console.debug('[DB] lease release failed:', e && e.message); }
    };
    try {
      const res = fn();
      if (res && typeof res.then === 'function') return res.finally(release);
      release();
      return res;
    } catch (e) {
      release();
      throw e;
    }
  }
  async function refreshForVaultTransition() {
    if (Vault.locked(KEY)) throw new Error('Vault در تب دیگری تغییر کرده است؛ صفحه را دوباره بارگذاری و باز کنید.');
    if (Vault.active()) {
      await Vault.flush();
      await Vault.refresh();
      if (Vault.locked(KEY)) throw new Error('قفل Vault در حین همگام‌سازی تغییر کرد؛ دوباره تلاش کنید.');
    }

    const candidates = [];
    const localRaw = unpack(Vault.get(KEY));
    if (localRaw) {
      let local;
      try { local = JSON.parse(localRaw); } catch (_) { throw new Error('داده محلی قابل خواندن نیست؛ تغییر وضعیت Vault متوقف شد.'); }
      if (!local || typeof local !== 'object' || !Number.isSafeInteger(local.rev) || local.rev < 0) {
        throw new Error('Revision داده محلی معتبر نیست؛ تغییر وضعیت Vault متوقف شد.');
      }
      candidates.push({ source: 'localStorage', value: local, raw: JSON.stringify(local) });
    }

    if (!Vault.active() && idbAvailable() && IDBStore && typeof IDBStore.get === 'function') {
      let idbRaw;
      try { idbRaw = await IDBStore.get(KEY); }
      catch (e) { throw new Error('خواندن داده IndexedDB برای مهاجرت Vault ناموفق بود: ' + (e.message || e)); }
      if (idbRaw != null) {
        if (typeof idbRaw !== 'string' || idbRaw.startsWith('E1:')) {
          throw new Error('محتوای IndexedDB با وضعیت فعلی Vault سازگار نیست؛ برای جلوگیری از overwrite، مهاجرت متوقف شد.');
        }
        let persisted;
        try { persisted = JSON.parse(idbRaw); } catch (_) { throw new Error('نسخه IndexedDB قابل خواندن نیست؛ تغییر وضعیت Vault متوقف شد.'); }
        if (!persisted || typeof persisted !== 'object' || !Number.isSafeInteger(persisted.rev) || persisted.rev < 0) {
          throw new Error('Revision نسخه IndexedDB معتبر نیست؛ تغییر وضعیت Vault متوقف شد.');
        }
        candidates.push({ source: 'IndexedDB', value: persisted, raw: JSON.stringify(persisted) });
      }
    }

    if (candidates.length > 1) {
      const maxRev = Math.max(...candidates.map(c => c.value.rev));
      const sameRev = candidates.filter(c => c.value.rev === maxRev);
      if (sameRev.length > 1 && sameRev.some(c => c.raw !== sameRev[0].raw)) {
        throw new Error('داده‌های localStorage و IndexedDB با revision یکسان اما محتوای متفاوت دارند؛ تغییر وضعیت Vault متوقف شد.');
      }
    }

    const newest = candidates.sort((a, b) => b.value.rev - a.value.rev)[0];
    // اگر localStorage mirror وجود ندارد، حتی با revision برابر باید payload تأییدشده materialize شود.
    if (newest && (newest.value.rev > (Number.isSafeInteger(state.rev) ? state.rev : 0) || !localRaw)) {
      const next = loadSafeObject(newest.value);
      if (!next) throw new Error('نسخه جدید داده قابل اعتبارسنجی نیست؛ تغییر وضعیت Vault متوقف شد.');
      assertReferentialIntegrity(next);
      assertLedgerBalances(next, next);
      applyInPlace(next);
      lastKnownRev = next.rev;
      if (!Vault.active()) {
        Vault.set(KEY, pack(JSON.stringify(next)));
        await Vault.flush();
      }
    }
    return { revision: state.rev, state };
  }

  function withVaultLock(fn) {
    return withExclusiveLock(async () => {
      const context = await refreshForVaultTransition();
      return fn(context);
    }, true);
  }

  function notifyVaultChanged(enabled) {
    broadcastVaultChanged(enabled);
  }

  function lockForVaultIntegrity(error) {
    const reason = error && error.message ? error.message : String(error || 'یکپارچگی Vault تأیید نشد');
    writeLocked = true;
    storageUnavailable = true;
    storageFailure = error instanceof Error ? error : new Error(reason);
    storageHealth.mode = 'error';
    storageHealth.lastError = reason;
    listeners.forEach(cb => { try { cb({ type: 'locked', reason: 'امنیت Vault تأیید نشد: ' + reason }); } catch (err) { console.warn('[DB] listener error:', err && err.message); } });
  }

  const locked = work => withExclusiveLock(Vault.active() ? async () => {
    await Vault.refresh();
    const snap = JSON.stringify(state), oldKnown = lastKnownRev, oldHealth = { ...storageHealth };
    deferNotify = true;
    pendingNotify = [];
    try {
      const r = work();
      await Vault.flush();
      const revs = pendingNotify.slice();
      pendingNotify = [];
      deferNotify = false;
      revs.forEach(rev => {
        broadcastStateChanged(rev);
        listeners.forEach(cb => { try { cb({ type: 'commit', rev }); } catch (err) { console.warn('commit listener error:', err); } });
      });
      return r;
    } catch (e) {
      restoreInPlace(snap);
      lastKnownRev = oldKnown;
      cacheEpoch++;
      pendingNotify = [];
      deferNotify = false;
      storageHealth.mode = 'error';
      storageHealth.lastPersistedAt = oldHealth.lastPersistedAt;
      storageHealth.lastPersistedRev = oldHealth.lastPersistedRev;
      storageHealth.lastError = String(e && e.message || e);
      throw e;
    }
  } : work);
  function commitWithLock(fn) { return locked(() => commit(fn)); }

  function undoPoint() {
    const snap = JSON.stringify(state), rev = state.rev || 0;
    return () => {
      if (state.rev !== rev + 1) return null;
      return () => commitWithLock(s => {
        if (s.rev !== rev + 1) throw new Error('داده تغییر کرده است؛ واگرد ممکن نیست.');
        const old = JSON.parse(snap);
        ['audit', 'auditLog'].forEach(k => { if (k in s) old[k] = s[k]; });
        Object.keys(s).forEach(k => delete s[k]); Object.assign(s, old); s.rev = rev + 1;
      });
    };
  }

  function replace(obj) {
    const preErrs = validate(obj, { strict: true });
    if (preErrs.length) {
      throw new Error('فایل پشتیبان معتبر نیست:\n' + preErrs.slice(0, 8).join('\n'));
    }
    const srcVer = obj && obj.version ? obj.version : 1;
    const migrated = migrate(srcVer, obj);
    if (srcVer !== SCHEMA_VERSION) {
      const errs = validate(migrated, { strict: true, skipClone: true });
      if (errs.length) {
        throw new Error('فایل پشتیبان معتبر نیست:\n' + errs.slice(0, 8).join('\n'));
      }
    }
    return commit(s => {
      const normalized = normalize(migrated);
      normalized.rev = (state.rev || 0) + 1;
      Object.keys(s).forEach(k => delete s[k]);
      Object.assign(s, normalized);
    });
  }
  function replaceWithLock(obj) { return locked(() => replace(obj)); }

  async function saveAutoSnapshot(obj) {
    try {
      const snapStr = JSON.stringify({ at: new Date().toISOString(), data: obj });
      const packed = pack(snapStr);
      Vault.set(AUTOSNAP_KEY, packed);
      if (Vault.active()) {
        await Vault.flush();
        const raw = localStorage.getItem(AUTOSNAP_KEY);
        if (!raw || !raw.startsWith('E1:')) return false;
        if (Vault.get(AUTOSNAP_KEY) !== packed) return false;
        if (idbAvailable()) {
          const mirrored = await IDBStore.get(AUTOSNAP_KEY);
          if (mirrored !== raw) return false;
        }
        return true;
      }
      if (Vault.get(AUTOSNAP_KEY) !== packed || localStorage.getItem(AUTOSNAP_KEY) !== packed) return false;
      if (idbAvailable()) {
        const written = await IDBStore.set(AUTOSNAP_KEY, snapStr);
        if (written !== true) return false;
        const mirrored = await IDBStore.get(AUTOSNAP_KEY);
        if (mirrored !== snapStr) return false;
      }
      const parsed = JSON.parse(unpack(Vault.get(AUTOSNAP_KEY)));
      return !!(parsed && parsed.data && JSON.stringify(parsed.data) === JSON.stringify(obj));
    } catch (e) {
      console.warn('[DB] IndexedDB restore failed:', e && e.message);
      if (typeof UI !== 'undefined') UI.toast('بازیابی آخرین داده ناموفق بود؛ پیش از ثبت جدید پشتیبان بگیرید.', 8000, true);
      return false;
    }
  }
  function getAutoSnapshot() {
    try {
      const raw = unpack(Vault.get(AUTOSNAP_KEY));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  /* بازیابی اتمیک: تا تأیید IndexedDB یا ذخیره موفق localStorage، state فعال تغییر نمی‌کند. */
  function persistReplacement(candidate, preserveCorrupt = true) {
    const migrated = migrate(candidate && candidate.version ? candidate.version : 1, candidate);
    const errs = validate(migrated, { strict: true, skipClone: true });
    if (errs.length) throw new Error('فایل پشتیبان معتبر نیست:\n' + errs.slice(0, 8).join('\n'));
    const next = normalize(migrated);
    const oldRev = Math.max(Number.isSafeInteger(lastKnownRev) ? lastKnownRev : 0, Number.isSafeInteger(state.rev) ? state.rev : 0);
    next.rev = oldRev + 1;
    assertReferentialIntegrity(next);
    assertLedgerBalances(next, next);
    const serialized = JSON.stringify(next);
    const idbPrimary = idbAvailable() && !Vault.active();

    const finish = () => {
      let localCacheWritten = false;
      try {
        Vault.set(KEY, pack(serialized));
        localCacheWritten = true;
        idbOnly = false;
        storageFailure = null;
      } catch (e) {
        if (!idbPrimary) throw e;
        idbOnly = true;
        storageFailure = e;
      }
      applyInPlace(next);
      lastKnownRev = next.rev;
      writeLocked = false;
      storageUnavailable = false;
      corruptRaw = null;
      storageHealth.mode = idbPrimary ? (localCacheWritten ? 'dual-write' : 'IndexedDB-only') : 'localStorage-primary';
      storageHealth.lastPersistedAt = new Date().toISOString();
      storageHealth.lastPersistedRev = next.rev;
      storageHealth.lastError = storageFailure ? String(storageFailure.message || storageFailure) : null;
      broadcastStateChanged(next.rev);
      listeners.forEach(cb => { try { cb({ type: 'commit', rev: next.rev }); } catch (err) { console.warn('[DB] listener error:', err && err.message); } });
      return state;
    };

    const preserveCorruptCopy = () => {
      if (!preserveCorrupt || corruptRaw == null) return idbPrimary ? Promise.resolve() : null;
      const archiveKey = CORRUPT_PREFIX + Date.now();
      try {
        Vault.set(archiveKey, corruptRaw);
        return Vault.active() ? Vault.flush() : (idbPrimary ? Promise.resolve() : null);
      } catch (e) {
        if (!idbPrimary) throw e;
        return IDBStore.set(archiveKey, corruptRaw).then(ok => {
          if (!ok) throw new Error('نسخه خام داده خراب حفظ نشد؛ بازیابی متوقف شد.');
        });
      }
    };

    if (idbPrimary) {
      if (!IDBStore || typeof IDBStore.putWithRev !== 'function') throw new Error('ذخیره‌سازی پایدار برای بازیابی در دسترس نیست.');
      return Promise.resolve(preserveCorruptCopy()).then(() =>
        IDBStore.putWithRev(KEY, serialized, KEY + ':rev', oldRev, next.rev)
      ).then(result => {
        if (!result || result.ok !== true) throw new Error(result && result.conflict
          ? 'بازیابی به‌دلیل تغییر هم‌زمان داده در تب دیگر متوقف شد؛ صفحه را تازه‌سازی کنید.'
          : 'ذخیره پایدار نسخه بازیابی‌شده تأیید نشد.');
        return finish();
      }).catch(e => {
        storageFailure = e;
        storageHealth.mode = 'error';
        storageHealth.lastError = String(e && e.message || e);
        throw e;
      });
    }

    if (preserveCorrupt && corruptRaw != null) localStorage.setItem(CORRUPT_PREFIX + Date.now(), corruptRaw);
    const result = finish();
    mirrorIDB(KEY, serialized);
    return result;
  }

  function recover(obj) {
    try {
      const result = persistReplacement(obj, true);
      if (result && typeof result.then === 'function') return result.catch(e => { storageFailure = e; throw e; });
      return result;
    } catch (e) { storageFailure = e; throw e; }
  }
  function recoverWithLock(obj) { return locked(() => recover(obj)); }
  function startFresh() {
    try {
      const result = persistReplacement(empty(), true);
      if (result && typeof result.then === 'function') return result.catch(e => { storageFailure = e; throw e; });
      return result;
    } catch (e) { storageFailure = e; throw e; }
  }
  function startFreshWithLock() { return withExclusiveLock(() => startFresh()); }

  /* P1-1: به‌روزرسانی درجا با migrate/quarantine/normalize هنگام تغییر تب دیگر */
  /* اگر mirror محلی پر یا کهنه باشد (idbOnly)، نسخه تازه‌تر از IndexedDB خوانده می‌شود */
  function pullRemote() {
    if (checkRemote()) return true;
    return Vault.active() || writeLocked ? false : restoreFromIDBIfNewer();
  }

  function checkRemote() {
    try {
      const raw = unpack(Vault.get(KEY));
      if (!raw) return false;
      let parsed;
      try { parsed = JSON.parse(raw); }
      catch (e) {
        corruptRaw = raw;
        writeLocked = true;
        storageFailure = e;
        listeners.forEach(fn => { try { fn({ type: 'locked', reason: 'داده تب دیگر خراب است' }); } catch (err) { console.warn('[DB] listener error:', err && err.message); } });
        return false;
      }
      if (parsed && parsed.version > SCHEMA_VERSION) {
        writeLocked = true;
        storageFailure = new Error('نسخه داده تب دیگر جدیدتر از برنامه است');
        listeners.forEach(fn => { try { fn({ type: 'locked', reason: 'نسخه داده تب دیگر جدیدتر است' }); } catch (err) { console.warn('[DB] listener error:', err && err.message); } });
        return false;
      }
      const remoteRev = parsed.rev || 0;
      if (!Number.isSafeInteger(remoteRev) || remoteRev < 0) {
        writeLocked = true;
        storageFailure = new Error('شماره بازبینی داده دیگر نامعتبر است');
        listeners.forEach(fn => { try { fn({ type: 'locked', reason: 'شماره بازبینی نامعتبر است' }); } catch (err) { console.warn('[DB] listener error:', err && err.message); } });
        return false;
      }
      if (remoteRev > lastKnownRev) {
        const next = loadSafeObject(parsed);
        if (!next) return false;
        applyInPlace(next);
        lastKnownRev = remoteRev;
        listeners.forEach(fn => { try { fn({ type: 'remote', rev: remoteRev }); } catch (err) { console.warn('remote listener error:', err); } });
        return true;
      }
    } catch (e) {
      console.warn('checkRemote failed', e);
    }
    return false;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', e => {
      if (e.key === KEY && e.newValue) {
        // تب فاقد کلید نباید ciphertext را مثل یک state عادی ببیند؛ reload آن را به Vault lock می‌برد.
        if (!Vault.active() && typeof e.newValue === 'string' && e.newValue.startsWith('E1:')) {
          if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload();
          return;
        }
        Vault.refresh().then(pullRemote).catch(err => { console.warn('[DB] دریافت تغییرات تب دیگر ناموفق بود:', err && err.message); });
      }
    });
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('capital-manager');
        dbBroadcastChannel = bc;
        bc.onmessage = msg => {
          if (!msg.data) return;
          if (msg.data.type === 'state-changed') {
            Vault.refresh().then(pullRemote).catch(err => { console.warn('[DB] دریافت تغییرات تب دیگر ناموفق بود:', err && err.message); });
          } else if (msg.data.type === 'vault-changed') {
            listeners.forEach(fn => { try { fn({ type: 'vault-changed', enabled: !!msg.data.enabled }); } catch (err) { console.warn('[DB] vault listener error:', err && err.message); } });
            // بازسازی حافظه و lock-screen در هر تب؛ از نمایش state بازِ قبلی جلوگیری می‌شود.
            if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload();
          }
        };
      }
    } catch (e) { console.debug('[DB] broadcast/storage sync ignored:', e && e.message); }
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* مهاجرت ساختار داده از نسخه ۱ ← ۲ ← ۳ بدون تغییر ورودی اصلی */
  function migrate(fromVersion, data, inPlace = false) {
    if (!data || typeof data !== 'object') throw new Error('ساختار داده برای مهاجرت نامعتبر است');
    const out = inPlace ? data : deepClone(data);
    if (fromVersion > SCHEMA_VERSION) throw new Error('نسخه داده پشتیبانی نمی‌شود');
    if (fromVersion < 2) {
      out.accounts = Array.isArray(out.accounts) ? out.accounts.map(a => a && typeof a === 'object' ? ({ ...a, opening: Number.isSafeInteger(a.opening) ? a.opening : 0 }) : a) : [];
      if (out.settings == null) out.settings = empty().settings;
      else if (out.settings && typeof out.settings === 'object' && !Array.isArray(out.settings)) out.settings = Object.assign({}, empty().settings, out.settings);
      for (const key of ['transactions','contracts','assets','debts','planned','audit','quarantine']) {
        if (out[key] == null) out[key] = [];
      }
      out.version = 2;
    }
    if (fromVersion < 3) {
      out.settings = Object.assign({}, empty().settings, out.settings && typeof out.settings === 'object' && !Array.isArray(out.settings) ? out.settings : {});
      if (out.settings.lastBackupAt === undefined) out.settings.lastBackupAt = null;
      out.accounts = Array.isArray(out.accounts) ? out.accounts.map(a => a && typeof a === 'object' ? ({ ...a, archived: !!a.archived }) : a) : [];
      out.contracts = normalizeInstallments(Array.isArray(out.contracts) ? out.contracts : []);
      // داده‌های نسخه‌های قدیمی ممکن است پیوند تراکنش نداشته باشند؛ این وضعیت را صریح ثبت می‌کنیم، نه اینکه بی‌صدا تراکنش دیگری را متصل کنیم.
      for (const contract of out.contracts) for (const inst of (contract && contract.installments) || []) {
        for (const payment of (inst && inst.payments) || []) if (payment && !payment.txId) payment.legacyUnlinked = true;
      }
      for (const debt of out.debts || []) for (const payment of (debt && debt.payments) || []) {
        if (payment && !payment.txId) payment.legacyUnlinked = true;
      }
      if (out.quarantine == null) out.quarantine = [];
      assignSeq(out);
      out.version = 3;
    }
    if (!out.budgets || typeof out.budgets !== 'object' || Array.isArray(out.budgets)) out.budgets = {};
    if (!Array.isArray(out.recurring)) out.recurring = [];
    if (!Array.isArray(out.goals)) out.goals = [];
    out.version = SCHEMA_VERSION;
    return out;
  }

  function pushAudit(s, action, detail) {
    if (!s || typeof s !== 'object') return;
    s.audit = Array.isArray(s.audit) ? s.audit : [];
    s.audit.push({ id: uid(), at: new Date().toISOString(), action: String(action || '').slice(0, 60), detail: String(detail || '').slice(0, 200) });
    if (s.audit.length > 500) s.audit = s.audit.slice(-500);
  }

  /* P1-2: استفاده از commitWithLock به‌جای commit خام */
  function log(action, detail) {
    return commitWithLock(s => pushAudit(s, action, detail));
  }

  /* P1-8: تخمین مصرف فضای localStorage برای هشدار ظرفیت (۷۰٪) */
  function idbAvailable() {
    try { if (Vault.locked(KEY)) return false;
      return typeof IDBStore !== 'undefined' && IDBStore && IDBStore.isSupported(); } catch (_) { return false; }
  }
  function mirrorIDB(k, serialized) {
    try {
      if (!Vault.active() && idbAvailable()) IDBStore.set(k, serialized);
    } catch (e) { console.debug('[DB] broadcast/storage sync ignored:', e && e.message); }
  }
  async function restoreFromIDBIfNewer() {
    if (!idbAvailable()) return false;
    if (writeLocked && corruptRaw != null) return false;
    try {
      const startRev = Number.isSafeInteger(state.rev) ? state.rev : 0;
      const raw = await IDBStore.get(KEY);
      if (!raw || typeof raw !== 'string') return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      const remoteRev = Number.isSafeInteger(parsed.rev) ? parsed.rev : 0;
      const currentRev = Number.isSafeInteger(state.rev) ? state.rev : 0;
      if (currentRev !== startRev || remoteRev <= currentRev) return false;
      if (writeLocked && corruptRaw != null) return false;
      const safe = loadSafeObject(parsed);
      if (!safe) throw new Error('رکورد نامعتبر است');
      assertReferentialIntegrity(safe);
      assertLedgerBalances(safe, safe);
      applyInPlace(safe);
      lastKnownRev = safe.rev;
      cacheEpoch++;
      try { Vault.set(KEY, pack(JSON.stringify(safe))); } catch (e) { console.warn('[DB] localStorage mirror failed:', e && e.message); }
      listeners.forEach(cb => { try { cb({ type: 'remote', rev: safe.rev, source: 'idb' }); } catch (e) { console.warn('[DB] listener error:', e && e.message); } });
      return true;
    } catch (e) {
      console.warn('[DB] IndexedDB restore failed:', e && e.message);
      if (typeof recordError === 'function') recordError('idb-restore', e && e.message);
      if (typeof UI !== 'undefined' && UI.toast) UI.toast('داده ذخیره‌شده در IndexedDB خوانده نشد؛ از داده فعلی پشتیبان بگیرید.', 8000, true);
      return false;
    }
  }

  function storageStats() {
    try {
      let bytes = 0;
      let keys = 0;
      if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('capital-manager')) {
            const v = localStorage.getItem(k) || '';
            bytes += (k.length + v.length) * 2;
            keys++;
          }
        }
      } else {
        const raw = localStorage.getItem(KEY) || '';
        bytes = raw.length * 2;
        keys = raw ? 1 : 0;
      }
      const pct = Math.min(100, Math.round((bytes / STORAGE_BUDGET_BYTES) * 100));
      const idbSupported = idbAvailable();
      return { bytes, budget: STORAGE_BUDGET_BYTES, pct, keys, nearLimit: pct >= 70, idbSupported, mode: idbSupported ? (storageHealth.mode === 'dual-write' ? 'idb+ls' : storageHealth.mode) : 'ls', health: { ...storageHealth } };
    } catch (_) {
      return { bytes: 0, budget: STORAGE_BUDGET_BYTES, pct: 0, keys: 0, nearLimit: false };
    }
  }

  /* P1-5: بازگرداندن لیست قرنطینه و خروجی */
  function clearQuarantine() {
    return commitWithLock(s => { s.quarantine = []; });
  }

  function convertCurrencyUnit(s, fromUnit, toUnit) {
    if (fromUnit === toUnit) return;
    if (!['تومان', 'ریال'].includes(fromUnit) || !['تومان', 'ریال'].includes(toUnit)) {
      throw new Error('واحد پول نامعتبر است');
    }
    const mul = fromUnit === 'تومان' && toUnit === 'ریال';
    const conv = (n, label) => {
      if (n == null || n === 0) return n;
      if (!Number.isSafeInteger(n)) throw new Error('مقدار غیرصحیح در ' + label);
      if (mul) {
        const out = n * 10;
        if (!Number.isSafeInteger(out)) throw new Error('سرریز عدد صحیح امن هنگام تبدیل ' + label);
        return out;
      }
      if (n % 10 !== 0) throw new Error('تبدیل ریال به تومان بدون از دست رفتن رقم ممکن نیست (' + label + ': ' + n + ')');
      return n / 10;
    };
    (s.accounts || []).forEach(a => { if (a) a.opening = conv(a.opening, 'موجودی اولیه حساب ' + a.name); });
    (s.transactions || []).forEach(t => { if (t) t.amount = conv(t.amount, 'تراکنش ' + (t.title || t.id)); });
    (s.contracts || []).forEach(c => {
      if (!c) return;
      c.total = conv(c.total, 'قرارداد ' + c.title);
      if (c.prepay) c.prepay = conv(c.prepay, 'پیش‌پرداخت ' + c.title);
      if (c.profit) c.profit = conv(c.profit, 'سود ' + c.title);
      if (c.prepayReceived) c.prepayReceived = conv(c.prepayReceived, 'پیش‌پرداخت دریافتی');
      (c.installments || []).forEach(i => {
        if (!i) return;
        i.amount = conv(i.amount, 'قسط ' + i.n);
        i.penalty = conv(i.penalty || 0, 'جریمه قسط ' + i.n);
        i.discount = conv(i.discount || 0, 'تخفیف قسط ' + i.n);
        if (i.settleDiscount) i.settleDiscount = conv(i.settleDiscount, 'تخفیف تسویه');
        (i.payments || []).forEach(p => { if (p) p.amount = conv(p.amount, 'پرداخت قسط ' + i.n); });
      });
    });
    (s.debts || []).forEach(d => {
      if (!d) return;
      d.total = conv(d.total, 'بدهی/مطالبه ' + d.party);
      (d.payments || []).forEach(p => { if (p) p.amount = conv(p.amount, 'پرداخت بدهی ' + d.party); });
    });
    (s.assets || []).forEach(a => {
      if (!a) return;
      a.initial = conv(a.initial, 'ارزش اولیه دارایی ' + a.title);
      a.current = conv(a.current, 'ارزش فعلی دارایی ' + a.title);
      (a.history || []).forEach(h => { h.value = conv(h.value, 'تاریخچه دارایی ' + a.title); });
    });
    (s.planned || []).forEach(p => { if (p) p.amount = conv(p.amount, 'برنامه ' + p.title); });
    (s.recurring || []).forEach(r => { if (r) r.amount = conv(r.amount, 'تراکنش دوره‌ای ' + r.title); });
    (s.goals || []).forEach(g => {
      if (!g) return;
      g.target = conv(g.target, 'هدف ' + g.title);
      g.saved = conv(g.saved || 0, 'پس‌انداز ' + g.title);
    });
    if (s.budgets && typeof s.budgets === 'object') {
      Object.keys(s.budgets).forEach(k => {
        if (Object.prototype.hasOwnProperty.call(s.budgets, k)) s.budgets[k] = conv(s.budgets[k], 'بودجه ' + k);
      });
    }
    s.settings.unit = toUnit;
    pushAudit(s, 'currency_convert', fromUnit + ' -> ' + toUnit);
  }

  async function secureVaultMirrors(keys = [KEY, AUTOSNAP_KEY]) {
    if (!idbAvailable()) return true;
    if (!IDBStore || typeof IDBStore.keys !== 'function' || typeof IDBStore.replaceMany !== 'function') {
      throw new Error('نسخه IndexedDB از مهاجرت اتمیک Vault پشتیبانی نمی‌کند.');
    }
    const before = await IDBStore.keys();
    const entries = [];
    const removals = [];
    const sensitiveKeys = new Set(keys);
    // Snapshot و نسخه‌های quarantine ممکن است فقط در IDB مانده باشند (مثلاً پس از محدودیت localStorage).
    // آن‌ها را پیش از پاک‌سازی به Vault منتقل می‌کنیم تا migration به حذف بی‌صدای داده تبدیل نشود.
    for (const key of before) {
      if (key === AUTOSNAP_KEY || (typeof key === 'string' && key.startsWith(CORRUPT_PREFIX))) {
        sensitiveKeys.add(key);
        if (localStorage.getItem(key) == null) {
          const legacyRaw = await IDBStore.get(key);
          if (legacyRaw != null) {
            if (typeof legacyRaw !== 'string' || legacyRaw.startsWith('E1:')) {
              throw new Error('رکورد حساس IndexedDB بدون مرجع رمزگشایی localStorage یافت شد: ' + key);
            }
            Vault.set(key, legacyRaw);
          }
        }
      }
    }
    await Vault.flush();
    for (const key of [KEY, AUTOSNAP_KEY, ...[...sensitiveKeys].filter(k => typeof k === 'string' && k.startsWith(CORRUPT_PREFIX))]) {
      const encrypted = localStorage.getItem(key);
      if (encrypted != null) {
        if (typeof encrypted !== 'string' || !encrypted.startsWith('E1:')) {
          throw new Error('نسخه رمزنگاری‌شده معتبر برای «' + key + '» ایجاد نشده است.');
        }
        entries.push({ key, value: encrypted });
      } else if (before.includes(key)) {
        removals.push(key);
      }
    }
    // این object store اختصاصی برنامه است: فقط payload، snapshot، quarantine و revision غیرحساس باقی می‌مانند.
    for (const key of before) {
      const known = key === KEY + ':rev' || key === KEY || key === AUTOSNAP_KEY || sensitiveKeys.has(key);
      if (!known) removals.push(key);
    }
    let atomicError = null;
    try {
      const written = await IDBStore.replaceMany(entries, removals);
      if (written !== true) throw new Error('تراکنش پاک‌سازی/جایگزینی IndexedDB تأیید نشد.');
    } catch (e) {
      atomicError = e;
      // fallback fail-closed: ابتدا هر payload حساس را با ciphertext جایگزین و سپس کلیدهای ناشناخته را حذف می‌کنیم.
      // نتیجه فقط پس از read-back تأیید می‌شود؛ false یا خطای هر عملیات، مهاجرت را ناموفق می‌کند.
      for (const entry of entries) {
        const ok = await IDBStore.set(entry.key, entry.value);
        if (ok !== true) throw new Error('جایگزینی fallback برای «' + entry.key + '» ناموفق بود: ' + (e.message || e));
      }
      for (const key of removals) {
        const ok = await IDBStore.remove(key);
        if (ok !== true) throw new Error('حذف fallback کلید قدیمی «' + key + '» ناموفق بود: ' + (e.message || e));
      }
    }

    const after = await IDBStore.keys();
    const allowedKeys = new Set([KEY + ':rev', ...sensitiveKeys]);
    const leakedKeys = after.filter(key => !allowedKeys.has(key));
    if (leakedKeys.length) throw new Error('کلیدهای قدیمی یا Snapshotهای اضافی در IndexedDB باقی مانده‌اند: ' + leakedKeys.join(', ') + '؛ مجاز: ' + [...allowedKeys].join(', '));
    for (const key of sensitiveKeys) {
      const raw = await IDBStore.get(key);
      const existsLocally = localStorage.getItem(key) != null;
      if (existsLocally && (typeof raw !== 'string' || !raw.startsWith('E1:'))) {
        throw new Error('تأیید رمزنگاری مجدد IndexedDB برای «' + key + '» ناموفق بود.');
      }
      if (!existsLocally && raw != null) throw new Error('نسخه بدون مرجع «' + key + '» در IndexedDB باقی مانده است.');
    }
    // هر کلید حساس localStorage باید در مجموعه مهاجرت قرار گرفته باشد.
    for (const key of sensitiveKeys) {
      const raw = localStorage.getItem(key);
      if (raw != null && !raw.startsWith('E1:')) throw new Error('نسخه plaintext در localStorage باقی مانده است: ' + key);
    }
    return true;
  }

  async function syncToIDB() {
    if (!idbAvailable()) return false;
    if (!IDBStore || typeof IDBStore.replaceMany !== 'function') throw new Error('همگام‌سازی اتمیک IndexedDB در دسترس نیست.');
    await Vault.flush();
    const main = unpack(Vault.get(KEY));
    if (typeof main !== 'string') throw new Error('داده اصلی برای همگام‌سازی IndexedDB در دسترس نیست.');
    const entries = [{ key: KEY, value: main }];
    const removes = [];
    const snap = unpack(Vault.get(AUTOSNAP_KEY));
    if (typeof snap === 'string') entries.push({ key: AUTOSNAP_KEY, value: snap });
    else removes.push(AUTOSNAP_KEY);
    const localSensitiveKeys = new Set([KEY, AUTOSNAP_KEY]);
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const name = localStorage.key(i);
        if (typeof name === 'string' && name.startsWith(CORRUPT_PREFIX)) {
          localSensitiveKeys.add(name);
          const raw = unpack(Vault.get(name));
          if (typeof raw === 'string') entries.push({ key: name, value: raw });
        }
      }
    } catch (e) { throw new Error('فهرست نسخه‌های بازیابی برای همگام‌سازی ناموفق بود: ' + (e.message || e)); }
    const existing = await IDBStore.keys();
    for (const key of existing) {
      if (typeof key === 'string' && key.startsWith(CORRUPT_PREFIX) && !localSensitiveKeys.has(key)) removes.push(key);
    }
    const ok = await IDBStore.replaceMany(entries, removes);
    if (ok !== true) throw new Error('تراکنش همگام‌سازی IndexedDB تأیید نشد.');
    for (const entry of entries) {
      const persisted = await IDBStore.get(entry.key);
      if (persisted !== entry.value) throw new Error('تأیید خواندن مجدد IndexedDB ناموفق بود: ' + entry.key);
    }
    for (const key of removes) {
      if (await IDBStore.get(key) != null) throw new Error('حذف کلید قدیمی از IndexedDB تأیید نشد: ' + key);
    }
    return true;
  }

  return {
    SCHEMA_VERSION, get, getCacheEpoch, commit, commitWithLock, undoPoint, withVaultLock, notifyVaultChanged, lockForVaultIntegrity,
    supportsAtomicLocks: () => (typeof navigator !== 'undefined' && !!(navigator.locks && typeof navigator.locks.request === 'function')) || (idbAvailable() && !Vault.active()),
    uid, nextSeq, compareTx, replace, replaceWithLock, recover, recoverWithLock,
    startFreshWithLock, startFresh, saveAutoSnapshot, getAutoSnapshot,
    empty, validate, quarantineInvalidRecords, checkRemote, onChange, migrate, pushAudit, log,
    storageStats, clearQuarantine, findBalanceViolations, convertCurrencyUnit,
    syncToIDB, secureVaultMirrors,
    restoreFromIDBIfNewer,
    storageMode: () => storageHealth.mode === 'degraded' && !idbAvailable() ? 'localStorage-primary' : (storageHealth.mode || 'degraded'),
    flushIDB: () => lastIdbPromise || Promise.resolve(null),
    getStorageMode: () => !idbAvailable() ? 'ls' : (storageHealth.mode === 'dual-write' ? 'idb+ls' : storageHealth.mode),
    storageHealth: () => ({ ...storageHealth }),
    KEY, AUTOSNAP_KEY,
    recoveryInfo: () => ({ writeLocked, storageUnavailable, corruptRaw, storageFailure }),
    downloadCorruptRaw: () => corruptRaw
  };
})();


/* === js/accounts.js === */
/* حساب‌ها: موجودی همیشه از دفتر تراکنش‌ها بازسازی می‌شود (با کش مبتنی بر epoch) */
const Accounts = (() => {
  const TYPES = { bank: 'بانک', cash: 'صندوق', invest: 'سرمایه‌گذاری', credit: 'اعتباری', other: 'سایر' };
  const IN_TYPES = Calc.IN_TYPES;
  const OUT_TYPES = Calc.OUT_TYPES;

  const delta = (t, id) => {
    if (!t || t.voidedAt) return 0;
    if (t.type === 'transfer') return t.accountId === id ? -t.amount : t.toAccountId === id ? t.amount : 0;
    if (t.accountId !== id) return 0;
    if (IN_TYPES.includes(t.type)) return t.amount;
    if (OUT_TYPES.includes(t.type)) return -t.amount;
    console.warn('نوع تراکنش ناشناخته در delta:', t.type);
    return 0;
  };

  /* کش سبک برای جلوگیری از O(حساب×تراکنش) تکراری در هر render (P1-8) */
  let cachedEpoch = -1;
  const balCache = new Map();
  function ensureCache() {
    const ep = DB.getCacheEpoch ? DB.getCacheEpoch() : -1;
    if (ep !== cachedEpoch) {
      balCache.clear();
      cachedEpoch = ep;
    }
  }

  /* موجودی تا یک تاریخ مشخص (پیش‌فرض امروز در balance()). بدون iso همه تراکنش‌ها */
  const balanceAt = (a, iso) => {
    if (!a) return 0;
    const key = a.id + '|' + (iso || '*');
    ensureCache();
    if (balCache.has(key)) return balCache.get(key);
    const txs = Calc.activeTx(DB.get().transactions);
    let sum = a.opening || 0;
    for (let i = 0; i < txs.length; i++) {
      const t = txs[i];
      if (iso && t.date > iso) continue;
      if (t.accountId !== a.id && t.toAccountId !== a.id) continue;
      const next = sum + delta(t, a.id);
      if (!Number.isSafeInteger(next)) throw new Error('موجودی حساب از محدوده عدد صحیح امن خارج شده است.');
      sum = next;
    }
    balCache.set(key, sum);
    return sum;
  };

  const balance = a => balanceAt(a, Calc.todayIso());
  const all = (includeArchived = true) => (DB.get().accounts || []).filter(a => includeArchived || !a.archived);
  const active = () => all(false);

  function add(name, type, opening, demo) {
    const clean = Calc.trimLimit(name, 80);
    if (!clean) throw new Error('نام حساب الزامی است');
    if (!Object.prototype.hasOwnProperty.call(TYPES, type)) throw new Error('نوع حساب نامعتبر است');
    if (!Number.isSafeInteger(opening)) throw new Error('موجودی اولیه نامعتبر است');
    if (type !== 'credit' && opening < 0) throw new Error('موجودی اولیه منفی فقط برای حساب اعتباری مجاز است');
    return DB.commitWithLock(s => {
      if (s.accounts.some(a => !a.archived && Calc.normText(a.name) === Calc.normText(clean))) {
        throw new Error('حساب دیگری با این نام وجود دارد');
      }
      s.accounts.push({ id: DB.uid(), name: clean, type, opening, openedAt: Calc.todayIso(), archived: false, demo: !!demo });
      DB.pushAudit(s, 'account.add', clean);
    });
  }

  function rename(id, newName) {
    const clean = Calc.trimLimit(newName, 80);
    if (!clean) throw new Error('نام حساب الزامی است');
    return DB.commitWithLock(s => {
      const a = s.accounts.find(x => x.id === id);
      if (!a) throw new Error('حساب یافت نشد');
      if (s.accounts.some(x => x.id !== id && !x.archived && Calc.normText(x.name) === Calc.normText(clean))) {
        throw new Error('حساب دیگری با این نام وجود دارد');
      }
      const prev = a.name;
      a.name = clean;
      DB.pushAudit(s, 'account.rename', `${prev} ← ${clean}`);
    });
  }

  function archive(id, flag = true) {
    return DB.commitWithLock(s => {
      const a = s.accounts.find(x => x.id === id);
      if (!a) throw new Error('حساب یافت نشد');
      if (!flag && s.accounts.some(x => x.id !== id && !x.archived && Calc.normText(x.name) === Calc.normText(a.name))) {
        throw new Error('حساب فعال دیگری با این نام وجود دارد؛ ابتدا نام حساب را تغییر دهید.');
      }
      a.archived = !!flag;
      DB.pushAudit(s, flag ? 'account.archive' : 'account.unarchive', a.name);
    });
  }

  /* P0-2: اگر هر تراکنشی (حتی ابطال‌شده) به حساب ارجاع دارد، حذف ممنوع است؛ بایگانی پیشنهاد می‌شود. */
  function remove(id) {
    return DB.commitWithLock(s => {
      if ((s.transactions || []).some(t => t.accountId === id || t.toAccountId === id)) {
        throw new Error('این حساب دارای سابقه تراکنش (فعال یا ابطال‌شده) است و برای حفظ ردپا قابل حذف نیست؛ به‌جای حذف، آن را بایگانی کنید.');
      }
      if ((s.recurring || []).some(r => r && r.accountId === id)) {
        throw new Error('این حساب به یک تراکنش دوره‌ای فعال متصل است؛ ابتدا تراکنش دوره‌ای را حذف یا حساب را بایگانی کنید.');
      }
      s.accounts = s.accounts.filter(a => a.id !== id);
    });
  }

  const name = id => (DB.get().accounts.find(a => a.id === id) || {}).name || '—';

  /* بررسی کفایت موجودی قبل از برداشت/هزینه/انتقال/پرداخت. حساب اعتباری از این محدودیت مستثنی است. */
  /* P5-6: جلوگیری از ثبت تراکنش/حرکت مالی جدید روی حساب بایگانی‌شده در لایه API */
  function assertActive(s, accountId) {
    const a = (s.accounts || []).find(x => x.id === accountId);
    if (!a) throw new Error('حساب انتخاب نشده است');
    if (a.archived) throw new Error('حساب «' + a.name + '» بایگانی شده و پذیرش عملیات جدید ندارد.');
    return a;
  }

  function assertCanDebit(accountId, amount, date) {
    const s = DB.get();
    const allow = !!(s.settings && s.settings.allowOverdraft);
    const a = s.accounts.find(x => x.id === accountId);
    if (!a) throw new Error('حساب یافت نشد');
    if (allow || a.type === 'credit') return;
    const bal = balanceAt(a, date || Calc.todayIso());
    const floor = Math.min(0, Number.isSafeInteger(a.opening) ? a.opening : 0);
    if (bal - amount < floor) throw new Error('موجودی حساب کافی نیست (موجودی: ' + (typeof shw === 'function' ? shw : Calc.fmt)(bal) + '، مبلغ: ' + (typeof shw === 'function' ? shw : Calc.fmt)(amount) + ')');
  }

  return { TYPES, delta, balance, balanceAt, all, active, add, rename, archive, remove, name, assertActive, assertCanDebit };
})();


/* === js/transactions.js === */
/* دفتر کل تراکنش‌ها؛ انتقال بین حساب‌ها درآمد/هزینه حساب نمی‌شود */
const Tx = (() => {
  const LABEL = { deposit: 'واریز', withdraw: 'برداشت', transfer: 'انتقال', income: 'درآمد', expense: 'هزینه', installment_in: 'دریافت قسط', installment_out: 'پرداخت قسط', capital_in: 'ورود سرمایه', capital_out: 'خروج سرمایه', recv_in: 'وصول مطالبه', pay_out: 'پرداخت بدهی' };
  const BASIC = ['deposit', 'withdraw', 'transfer', 'income', 'expense'];
  const LINKED = ['installment_in', 'installment_out', 'recv_in', 'pay_out'];
  const editable = t => BASIC.includes(t.type) && !t.voidedAt && !t.debtOf && !t.prepayOf && !t.goalOf && !t.deletedGoalId && !t.assetOf;
  const canVoid = t => !!t && !t.voidedAt && !LINKED.includes(t.type) && !t.debtOf && !t.prepayOf && !t.goalOf && !t.deletedGoalId && !t.assetOf;

  function check(s, t, selfId) {
    if (!BASIC.includes(t.type)) throw new Error('نوع تراکنش نامعتبر است');
    if (!t.title || !String(t.title).trim()) throw new Error('عنوان تراکنش الزامی است');
    if (!(Number.isSafeInteger(t.amount) && t.amount > 0)) throw new Error('مبلغ باید عدد صحیح مثبت باشد');
    if (!t.accountId || !s.accounts.some(a => a.id === t.accountId)) throw new Error('حساب انتخاب نشده است');
    Accounts.assertActive(s, t.accountId);
    if (!Calc.isValidIso(t.date)) throw new Error('تاریخ شمسی نامعتبر است (نمونه: 1405/09/11)');
    if (t.type === 'transfer' && (!t.toAccountId || t.toAccountId === t.accountId || !s.accounts.some(a => a.id === t.toAccountId))) {
      throw new Error('حساب مقصد باید وجود داشته و با حساب مبدأ متفاوت باشد');
    }
    if (t.type === 'transfer') Accounts.assertActive(s, t.toAccountId);
    if (t.type !== 'transfer' && t.toAccountId) throw new Error('حساب مقصد فقط برای انتقال مجاز است');
    if (t.ref && s.transactions.some(x => x.id !== selfId && !x.voidedAt && x.ref === t.ref && x.type === t.type)) {
      throw new Error('تراکنش با این شماره پیگیری قبلاً ثبت شده است');
    }
  }

  function cleanTags(raw) {
    const arr = Array.isArray(raw) ? raw : (typeof raw === 'string' ? raw.split(/[,،;؛]+/) : []);
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (typeof item !== 'string' && typeof item !== 'number') continue;
      const tg = Calc.trimLimit(String(item), 32);
      if (!tg || seen.has(tg)) continue;
      seen.add(tg);
      out.push(tg);
      if (out.length >= 10) break;
    }
    return out;
  }

  const fields = ['type', 'title', 'amount', 'date', 'accountId', 'toAccountId', 'category', 'ref', 'tags'];
  const pick = t => {
    const out = {};
    for (const k of fields) {
      if (!Object.prototype.hasOwnProperty.call(t || {}, k)) continue;
      if (k === 'title') out[k] = Calc.trimLimit(t[k], 160);
      else if (k === 'category') out[k] = Calc.trimLimit(t[k], 80);
      else if (k === 'ref') out[k] = Calc.trimLimit(t[k], 80);
      else if (k === 'tags') out[k] = cleanTags(t[k]);
      else out[k] = t[k];
    }
    return out;
  };

  const pushAudit = (s, action, detail) => DB.pushAudit(s, action, detail);

  const add = t => DB.commitWithLock(s => {
    const clean = pick(t);
    check(s, clean);
    s.transactions.push({
      id: DB.uid(),
      seq: DB.nextSeq(s),
      createdAt: new Date().toISOString(),
      ...clean
    });
    pushAudit(s, 'tx.add', `${clean.type} | ${clean.title} | ${clean.amount}`);
  });

  /* چند تراکنش در یک commit: یا همه ثبت می‌شوند یا هیچ‌کدام */
  const addMany = list => DB.commitWithLock(s => {
    if (!Array.isArray(list) || !list.length) throw new Error('تراکنشی برای ثبت نیست');
    const createdAt = new Date().toISOString();
    for (const t of list) {
      const clean = pick(t);
      try { check(s, clean); } catch (e) { throw new Error('«' + clean.title + '»: ' + e.message); }
      s.transactions.push({ id: DB.uid(), seq: DB.nextSeq(s), createdAt, ...clean });
    }
    pushAudit(s, 'tx.import', list.length + ' تراکنش');
  });

  const update = (id, t) => DB.commitWithLock(s => {
    const old = s.transactions.find(x => x.id === id);
    if (!old) throw new Error('تراکنش یافت نشد');
    if (!editable(old)) throw new Error('این تراکنش از ماژول مربوطه ثبت شده و از همان‌جا باید اصلاح شود');
    const clean = pick(t);
    check(s, clean, id);
    const before = `${old.type}/${old.title}/${old.amount}/${old.date}/${old.accountId}`;
    Object.assign(old, clean, {
      toAccountId: clean.type === 'transfer' ? clean.toAccountId : '',
      updatedAt: new Date().toISOString()
    });
    const after = `${old.type}/${old.title}/${old.amount}/${old.date}/${old.accountId}`;
    pushAudit(s, 'tx.update', `${before} ← ${after}`);
  });

  const remove = () => { throw new Error('حذف سخت تراکنش مجاز نیست؛ از ابطال نرم استفاده کنید.'); };

  const sorted = (includeVoided = false) => {
    const list = includeVoided ? [...DB.get().transactions] : Calc.activeTx(DB.get().transactions);
    return list.sort((a, b) => DB.compareTx ? DB.compareTx(b, a) : b.date.localeCompare(a.date));
  };

  function voidTx(id, reason) {
    return DB.commitWithLock(s => {
      const t = s.transactions.find(x => x.id === id);
      if (!t) throw new Error('تراکنش یافت نشد');
      if (t.voidedAt) throw new Error('قبلاً ابطال شده است');
      if (!canVoid(t)) throw new Error('این تراکنش وابسته است و باید از ماژول مربوطه ابطال شود');
      t.voidedAt = Calc.todayIso();
      t.voidReason = Calc.trimLimit(reason || 'ابطال توسط کاربر', 200);
      pushAudit(s, 'tx.void', `${t.type} | ${t.title} | ${t.amount} | ${t.voidReason}`);
    });
  }

  function unvoid(id) {
    return DB.commitWithLock(s => {
      const t = s.transactions.find(x => x.id === id);
      if (!t) throw new Error('تراکنش یافت نشد');
      if (!t.voidedAt) throw new Error('این تراکنش ابطال نشده است');
      if (!BASIC.includes(t.type) || t.debtOf || t.prepayOf || t.goalOf || t.deletedGoalId || t.assetOf) {
        throw new Error('این تراکنش وابسته است و امکان بازگردانی مستقیم ندارد');
      }
      Accounts.assertActive(s, t.accountId);
      if (t.type === 'transfer' && t.toAccountId) Accounts.assertActive(s, t.toAccountId);
      if (t.ref && s.transactions.some(x => x.id !== id && !x.voidedAt && x.ref === t.ref && x.type === t.type)) {
        throw new Error('تراکنش فعال دیگری با این شماره پیگیری وجود دارد');
      }
      delete t.voidedAt;
      delete t.voidReason;
      t.updatedAt = new Date().toISOString();
      pushAudit(s, 'tx.unvoid', `${t.type} | ${t.title} | ${t.amount}`);
    });
  }

  return { LABEL, BASIC, LINKED, editable, canVoid, cleanTags, add, addMany, update, remove, sorted, voidTx, unvoid };
})();


/* === js/installments.js === */
/* اقساط: همه مبالغ عدد صحیح؛ مانده هر قسط از روی پرداخت‌ها محاسبه می‌شود.
   معنای حسابداری پیش‌پرداخت (P0-3):
   - گزینه انتخاب‌شده: «پیش‌پرداخت ثبت‌شده در دفتر نقدی»
   - وقتی prepay > 0 و prepayRegistered === true (یا داده قدیمی بدون فیلد)، پیش‌پرداخت در موجودی حساب نقد لحاظ شده
     و سهم سود آن در realized() شمارده می‌شود.
   - وقتی پیش‌پرداخت ابطال می‌شود (voidPrepay)، تراکنش نقدی ابطال نرم می‌شود، prepayRegistered = false می‌شود،
     مبلغ پیش‌پرداخت به مانده مطالبه/بدهی قرارداد (sumC().remaining) اضافه می‌شود تا ارزش خالص بی‌دلیل کم نشود،
     و realized() آن پیش‌پرداخت را دیگر نمی‌شمارد.
*/
const Inst = (() => {
  const PERIOD = { monthly: 'ماهانه', weekly: 'هفتگی', daily: 'روزانه', custom: 'سفارشی' };
  const due = i => Calc.safeSubtract(Calc.safeAdd(i.amount, i.penalty || 0, 'مبلغ قسط با جریمه'), i.discount || 0, 'مبلغ نهایی قسط');
  const paid = (i, asOf = Calc.todayIso()) => Calc.safeSum((i.payments || []).filter(p => p && !p.voidedAt && (!p.date || p.date <= asOf)), p => p.amount, 'جمع پرداخت‌های قسط');
  const rem = i => (i.cancelled ? 0 : Math.max(0, Calc.safeSubtract(due(i), paid(i), 'مانده قسط')));
  const status = i => i.cancelled ? 'لغو شده' : rem(i) === 0 ? 'پرداخت شده' : i.due < Calc.todayIso() ? 'سررسید گذشته' : paid(i) > 0 ? 'پرداخت جزئی' : 'پرداخت نشده';
  const all = () => DB.get().contracts;
  const find = (s, id) => { const c = s.contracts.find(x => x.id === id); if (!c) throw new Error('قرارداد یافت نشد'); return c; };

  /* P0-6: وضعیت قرارداد همیشه از روی اقساط مشتق می‌شود تا هیچ‌گاه با واقعیت ناسازگار نباشد */
  const contractStatus = c => {
    const insts = Array.isArray(c && c.installments) ? c.installments : [];
    const activeInsts = insts.filter(i => !i.cancelled);
    const unpaidPrepay = (c && c.prepay > 0 && c.prepayRegistered === false) ? c.prepay : 0;
    if (insts.length > 0 && activeInsts.length === 0 && unpaidPrepay === 0) return 'cancelled';
    if (unpaidPrepay === 0 && activeInsts.every(i => rem(i) === 0)) return 'settled';
    return 'active';
  };
  const syncStatus = c => { c.status = contractStatus(c); };

  const CONTRACT_STATUS_LABEL = { active: 'فعال', settled: 'تسویه‌شده', cancelled: 'لغوشده' };

  /* ساخت قرارداد و جدول اقساط؛ قسط آخر باقی‌مانده را جذب می‌کند تا مجموع دقیق بماند */
  function build(p) {
    const { total, prepay, count, amount } = p;
    if (!p.title || !p.title.trim()) throw new Error('عنوان قرارداد الزامی است');
    if (![total, prepay, count, amount].every(Number.isSafeInteger) || total <= 0 || count < 1 || count > 1200 || prepay < 0 || amount <= 0) throw new Error('مبالغ و تعداد اقساط نامعتبر است');
    if (!Calc.isValidIso(p.startDate) || !Calc.isValidIso(p.firstDue)) throw new Error('تاریخ شمسی نامعتبر است');
    if (!Object.prototype.hasOwnProperty.call(PERIOD, p.period) || !['receive','pay'].includes(p.direction)) throw new Error('جهت یا دوره قرارداد نامعتبر است');
    const profit = p.profit || 0;
    if (!Number.isSafeInteger(profit) || profit < 0 || profit > total) throw new Error('سود قرارداد نامعتبر است');
    const base = total - prepay, last = base - amount * (count - 1);
    if (last <= 0) throw new Error('مجموع اقساط با مبلغ کل و پیش‌پرداخت نمی‌خواند (مبلغ قسط را کمتر کنید)');
    const step = p.period === 'custom' ? p.days : p.period === 'weekly' ? 7 : 1;
    if (p.period === 'custom' && !(Number.isSafeInteger(p.days) && p.days > 0 && p.days <= 3650)) throw new Error('تعداد روز دوره سفارشی نامعتبر است');
    const items = [];
    for (let k = 0; k < count; k++) {
      items.push({
        n: k + 1,
        amount: k === count - 1 ? last : amount,
        due: p.period === 'monthly' ? Calc.addMonths(p.firstDue, k) : Calc.addDays(p.firstDue, k * step),
        payments: [],
        penalty: 0,
        discount: 0,
        cancelled: false
      });
    }
    return {
      id: DB.uid(),
      title: Calc.trimLimit(p.title, 160),
      party: Calc.trimLimit(p.party || '', 120),
      number: Calc.trimLimit(p.number || '', 80),
      total, prepay, profit, count,
      period: p.period,
      startDate: p.startDate,
      direction: p.direction,
      notes: Calc.trimLimit(p.notes || '', 300),
      status: 'active',
      installments: items
    };
  }

  /* ثبت پرداخت روی اقساط به ترتیب قدیمی‌ترین سررسید (P1-4) + یک تراکنش دفتر کل */
  function applyPay(s, c, amount, accountId, date, only) {
    Accounts.assertActive(s, accountId);
    if (!(amount > 0) || !Number.isSafeInteger(amount)) throw new Error('مبلغ نامعتبر است');
    if (!Calc.isValidIso(date)) throw new Error('تاریخ شمسی نامعتبر است');
    if (date > Calc.todayIso()) throw new Error('پرداخت قسط با تاریخ آینده مجاز نیست؛ در تاریخ واقعی پرداخت ثبت کنید.');
    if (c.startDate && Calc.isValidIso(c.startDate) && date < c.startDate) {
      throw new Error('تاریخ پرداخت نمی‌تواند قبل از تاریخ شروع قرارداد باشد.');
    }
    if (c.direction === 'pay') Accounts.assertCanDebit(accountId, amount, date);
    const payGroupId = DB.uid();
    const txType = c.direction === 'receive' ? 'installment_in' : 'installment_out';
    let left = amount;
    const allocs = [];
    // مرتب‌سازی بر اساس قدیمی‌ترین سررسید (due) سپس شماره قسط (n)
    const ordered = c.installments.slice().sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')) || a.n - b.n);
    for (const i of ordered) {
      if (only && i.n !== only) continue;
      const take = Math.min(left, rem(i));
      if (take <= 0) continue;
      const txId = DB.uid();
      allocs.push({ i, take, txId });
      left -= take;
    }
    if (left > 0) throw new Error('مبلغ بیشتر از مانده قابل پرداخت است');
    // هر تخصیص قسط تراکنش یک‌به یک (1:1) خود را با payGroupId مشترک دارد تا ابطال تکی هرگز مغایرت ایجاد نکند
    for (const { i, take, txId } of allocs) {
      const paymentId = DB.uid();
      i.payments.push({ id: paymentId, date, amount: take, txId, payGroupId, accountId, contractId: c.id, installmentN: i.n });
      s.transactions.push({
        id: txId,
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: txType,
        title: 'قسط ' + c.title + ' (قسط ' + i.n + ')',
        amount: take, date, accountId,
        category: 'اقساط',
        ref: '',
        payGroupId,
        installmentPaymentId: paymentId,
        installmentOf: c.id,
        installmentN: i.n
      });
    }
    syncStatus(c);
  }

  /* ابطال پرداخت، تسویه را باطل می‌کند و تخفیف تسویه برمی‌گردد */
  const unsettle = c => c.installments.forEach(i => { if (i.settleDiscount) { i.discount = Math.max(0, i.discount - i.settleDiscount); delete i.settleDiscount; } });
  const clearPenalty = (cid, n) => DB.commitWithLock(s => {
    const c = find(s, cid), i = c.installments.find(x => x.n === n);
    if (!i || !i.penalty) throw new Error('این قسط جریمه‌ای ندارد');
    if (paid(i) > due(i) - i.penalty) throw new Error('جریمه پرداخت شده است؛ ابتدا پرداخت را ابطال کنید');
    i.penalty = 0; syncStatus(c); DB.pushAudit(s, 'inst_penalty_clear', c.title + ' قسط ' + n);
  });

  /* حذف دستی همه تخفیف‌ها، شامل تسویه‌های قدیمی و پیش‌پرداخت بخشیده‌شده */
  const resetDiscounts = cid => DB.commitWithLock(s => {
    const c = find(s, cid);
    c.installments.forEach(i => { i.discount = 0; delete i.settleDiscount; });
    if (c.prepayReceived === 0) { c.prepayRegistered = false; delete c.prepayReceived; }
    syncStatus(c); DB.pushAudit(s, 'inst_discount_reset', c.title);
  });

  const create = p => DB.commitWithLock(s => {
    const c = build(p);
    s.contracts.push(c);
    if (c.prepay > 0 && !p.prepayAccountId) throw new Error('برای پیش‌پرداخت، انتخاب حساب الزامی است');
    if (c.prepay > 0 && p.prepayAccountId) {
      Accounts.assertActive(s, p.prepayAccountId);
      if (c.direction === 'pay') Accounts.assertCanDebit(p.prepayAccountId, c.prepay, c.startDate || Calc.todayIso());
      const txType = c.direction === 'receive' ? 'installment_in' : 'installment_out';
      s.transactions.push({
        id: DB.uid(),
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: txType,
        title: 'پیش‌پرداخت ' + c.title,
        amount: c.prepay,
        date: c.startDate || Calc.todayIso(),
        accountId: p.prepayAccountId,
        category: 'اقساط',
        ref: '',
        prepayOf: c.id
      });
      c.prepayRegistered = true;
    }
    syncStatus(c);
    if (DB.pushAudit) DB.pushAudit(s, 'inst_create', c.title + ' (' + c.total + ')');
  });

  const pay = (cid, amount, accId, date, only) => DB.commitWithLock(s => { const c = find(s, cid); applyPay(s, c, amount, accId, date, only); if (DB.pushAudit) DB.pushAudit(s, 'inst_pay', c.title + (only ? ' قسط ' + only : '') + ': ' + amount); });

  const penalty = (cid, n, amt) => DB.commitWithLock(s => {
    if (!(Number.isSafeInteger(amt) && amt > 0)) throw new Error('مبلغ جریمه نامعتبر است');
    const c = find(s, cid);
    const inst = c.installments.find(i => i.n === n);
    if (!inst) throw new Error('قسط یافت نشد');
    if (inst.cancelled) throw new Error('برای قسط لغوشده نمی‌توان جریمه ثبت کرد');
    inst.penalty = (inst.penalty || 0) + amt;
    if (!Number.isSafeInteger(inst.penalty)) throw new Error('مبلغ جریمه از محدوده عدد صحیح امن خارج می‌شود');
    syncStatus(c);
    if (DB.pushAudit) DB.pushAudit(s, 'inst_penalty', c.title + ' قسط ' + n + ': ' + amt);
  });

  const setDue = (cid, n, iso) => DB.commitWithLock(s => {
    if (!Calc.isValidIso(iso)) throw new Error('تاریخ نامعتبر است');
    const c = find(s, cid);
    const inst = c.installments.find(i => i.n === n);
    if (!inst) throw new Error('قسط موردنظر یافت نشد');
    if (inst.cancelled) throw new Error('سررسید قسط لغوشده قابل تغییر نیست');
    if (c.startDate && Calc.isValidIso(c.startDate) && iso < c.startDate) throw new Error('تاریخ سررسید نمی‌تواند قبل از تاریخ شروع قرارداد باشد');
    inst.due = iso;
    if (DB.pushAudit) DB.pushAudit(s, 'inst_due', c.title + ' قسط ' + n + ' -> ' + iso);
  });

  /* لغو قسط: مانده قسط صفر می‌شود (جمع اقساط فعال در sumC به‌صورت پویا کاهش می‌یابد) */
  const cancelInst = (cid, n) => DB.commitWithLock(s => {
    const c = find(s, cid);
    const i = c.installments.find(x => x.n === n);
    if (!i) throw new Error('قسط موردنظر یافت نشد');
    if (paid(i) > 0) throw new Error('قسط دارای پرداخت قابل لغو نیست');
    i.cancelled = true;
    syncStatus(c);
    if (DB.pushAudit) DB.pushAudit(s, 'inst_cancel', c.title + ' قسط ' + n);
  });

  function voidPay(cid, instN, payId, reason) {
    return DB.commitWithLock(s => {
      const c = find(s, cid);
      const inst = c.installments.find(i => i.n === instN);
      if (!inst) throw new Error('قسط یافت نشد');
      const p = (inst.payments || []).find(x => x.id === payId);
      if (!p) throw new Error('پرداخت یافت نشد');
      if (p.voidedAt) throw new Error('این پرداخت قبلاً ابطال شده است');
      const vDate = Calc.todayIso();
      const vReason = Calc.trimLimit(reason || 'ابطال توسط کاربر', 200);
      // سازگاری با بکاپ‌های قدیمی: اگر چند پرداخت به یک txId مشترک وصل بودند، همه اتمیک باطل می‌شوند
      const shared = [];
      for (const it of (c.installments || [])) {
        for (const pay of (it.payments || [])) {
          if (pay && !pay.voidedAt && p.txId && pay.txId === p.txId) shared.push({ it, pay });
        }
      }
      if (!shared.length) shared.push({ it: inst, pay: p });
      const groupReason = shared.length > 1 ? Calc.trimLimit(vReason + ' (ابطال گروهی پرداخت مشترک)', 200) : vReason;
      for (const { pay } of shared) {
        pay.voidedAt = vDate;
        pay.voidReason = groupReason;
      }
      const tx = p.txId && s.transactions.find(t => t.id === p.txId);
      if (p.txId && !tx) throw new Error('تراکنش مرتبط با پرداخت یافت نشد؛ برای جلوگیری از ابطال تراکنش نامرتبط، عملیات متوقف شد.');
      if (tx) {
        const expectedType = c.direction === 'receive' ? 'installment_in' : 'installment_out';
        const groupTotal = Calc.safeSum(shared, x => x.pay.amount, 'جمع پرداخت‌های مرتبط');
        if (tx.type !== expectedType || tx.amount !== groupTotal || tx.date !== p.date ||
            shared.some(x => x.pay.accountId && x.pay.accountId !== tx.accountId) ||
            (tx.installmentOf && tx.installmentOf !== c.id) ||
            (tx.installmentPaymentId && shared.length === 1 && tx.installmentPaymentId !== p.id)) {
          throw new Error('تراکنش انتخاب‌شده متعلق به این پرداخت/قرارداد نیست؛ هیچ تراکنشی ابطال نشد.');
        }
        if (!tx.voidedAt) {
          tx.voidedAt = vDate;
          tx.voidReason = groupReason;
        }
      }
      if (shared.some(x => x.pay.settle)) unsettle(c);
      syncStatus(c);
      const voidSum = Calc.safeSum(shared, x => x.pay.amount || 0, 'جمع پرداخت‌های ابطال‌شده');
      if (DB.pushAudit) DB.pushAudit(s, 'inst_void_pay', c.title + ' قسط ' + instN + (shared.length > 1 ? ' (گروهی ' + shared.length + ' قسط)' : '') + ': ' + voidSum);
    });
  }

  function updateContract(cid, fields) {
    return DB.commitWithLock(s => {
      const c = find(s, cid);
      if (fields.title != null) c.title = Calc.trimLimit(fields.title, 160) || c.title;
      if (fields.party != null) c.party = Calc.trimLimit(fields.party, 120);
      if (fields.number != null) c.number = Calc.trimLimit(fields.number, 80);
      if (fields.notes != null) c.notes = Calc.trimLimit(fields.notes, 300);
      if (DB.pushAudit) DB.pushAudit(s, 'inst_update', c.title);
    });
  }

  /* P5-3: ثبت مجدد پیش‌پرداخت پس از ابطال */
  function registerPrepay(cid, accountId, date) {
    return DB.commitWithLock(s => {
      const c = find(s, cid);
      if (!(c.prepay > 0)) throw new Error('این قرارداد پیش‌پرداخت ندارد');
      if (c.prepayRegistered !== false) throw new Error('پیش‌پرداخت قبلاً ثبت شده است');
      const d = date || c.startDate || Calc.todayIso();
      if (!Calc.isValidIso(d)) throw new Error('تاریخ نامعتبر است');
      Accounts.assertActive(s, accountId);
      if (c.direction === 'pay') Accounts.assertCanDebit(accountId, c.prepay, d);
      const txType = c.direction === 'receive' ? 'installment_in' : 'installment_out';
      s.transactions.push({
        id: DB.uid(),
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: txType,
        title: 'پیش‌پرداخت ' + c.title,
        amount: c.prepay,
        date: d,
        accountId,
        category: 'اقساط',
        ref: '',
        prepayOf: c.id
      });
      c.prepayRegistered = true;
      syncStatus(c);
      if (DB.pushAudit) DB.pushAudit(s, 'inst_register_prepay', c.title + ': ' + c.prepay);
    });
  }

  /* تسویه زودتر از موعد با تخفیف؛ بررسی صریح Number.isSafeInteger(discount) (P0-5) و پوشش پیش‌پرداخت ابطال‌شده (P5-3) */
  function settle(cid, discount, accId, date) {
    return DB.commitWithLock(s => {
      const c = find(s, cid);
      const instRem = Calc.safeSum(c.installments, i => rem(i), 'جمع مانده اقساط');
      const unpaidPrepay = (c.prepay > 0 && c.prepayRegistered === false) ? c.prepay : 0;
      const R = Calc.safeAdd(instRem, unpaidPrepay, 'مانده کل قرارداد');
      if (R === 0) throw new Error('بدهی باقی‌مانده‌ای نیست');
      if (!Number.isSafeInteger(discount) || discount < 0 || discount > R) throw new Error('تخفیف نامعتبر است');
      const netPay = R - discount;
      // اگر پیش‌پرداخت ابطال شده وجود دارد، ابتدا آن را تسویه کن تا remaining واقعاً صفر شود
      let remToPay = netPay;
      if (unpaidPrepay > 0) {
        const prePayAmt = Math.min(unpaidPrepay, remToPay);
        const d = date || Calc.todayIso();
        if (prePayAmt > 0) {
          if (!Calc.isValidIso(d)) throw new Error('تاریخ نامعتبر است');
          Accounts.assertActive(s, accId);
          if (c.direction === 'pay') Accounts.assertCanDebit(accId, prePayAmt, d);
          const txType = c.direction === 'receive' ? 'installment_in' : 'installment_out';
          s.transactions.push({
            id: DB.uid(),
            seq: DB.nextSeq(s),
            createdAt: new Date().toISOString(),
            type: txType,
            title: 'تسویه پیش‌پرداخت ' + c.title,
            amount: prePayAmt,
            date: d,
            accountId: accId,
            category: 'اقساط',
            ref: '',
            prepayOf: c.id,
            settle: true
          });
          remToPay -= prePayAmt;
        }
        c.prepayRegistered = true;
        c.prepayReceived = prePayAmt;
      }
      if (remToPay > 0) {
        const old = new Set(c.installments.flatMap(i => i.payments.map(p => p.id)));
        applyPay(s, c, remToPay, accId, date);
        c.installments.forEach(i => i.payments.forEach(p => { if (!old.has(p.id)) p.settle = true; }));
      }
      c.installments.forEach(i => {
        const extra = rem(i);
        if (extra) i.settleDiscount = (i.settleDiscount || 0) + extra;
        i.discount = (i.discount || 0) + extra;
        if (!Number.isSafeInteger(i.discount)) throw new Error('تخفیف از محدوده عدد صحیح امن خارج می‌شود');
      });
      syncStatus(c);
      if (DB.pushAudit) DB.pushAudit(s, 'inst_settle', c.title + ' (تخفیف: ' + discount + ')');
    });
  }

  const remove = cid => DB.commitWithLock(s => {
    const c = find(s, cid);
    if (c.installments.some(i => paid(i) > 0)) throw new Error('قرارداد دارای پرداخت است و قابل حذف نیست');
    s.transactions.forEach(t => {
      if (t.prepayOf === cid && !t.voidedAt) {
        t.voidedAt = Calc.todayIso();
        t.voidReason = 'حذف قرارداد و ابطال پیش‌پرداخت';
      }
    });
    s.contracts = s.contracts.filter(x => x.id !== cid);
    if (DB.pushAudit) DB.pushAudit(s, 'inst_remove', c.title);
  });

  /* P0-3: پس از ابطال پیش‌پرداخت، prepayRegistered = false می‌شود */
  function voidPrepay(cid, reason) {
    return DB.commitWithLock(s => {
      const c = find(s, cid);
      const tx = s.transactions.find(t => t.prepayOf === cid && !t.voidedAt);
      if (!tx) throw new Error('پیش‌پرداخت فعالی یافت نشد');
      tx.voidedAt = Calc.todayIso();
      tx.voidReason = Calc.trimLimit(reason || 'ابطال پیش‌پرداخت', 200);
      c.prepayRegistered = false;
      delete c.prepayReceived;
      if (tx.settle) unsettle(c);
      syncStatus(c);
      if (DB.pushAudit) DB.pushAudit(s, 'inst_void_prepay', c.title);
    });
  }

  const rows = () => all().filter(c => contractStatus(c) !== 'cancelled').flatMap(c => c.installments.filter(i => rem(i) > 0).map(i => ({ c, i })));
  const sumC = c => {
    const instPaid = Calc.safeSum(c.installments, i => paid(i), 'جمع پرداخت اقساط قرارداد');
    const instRem = Calc.safeSum(c.installments, i => rem(i), 'جمع مانده اقساط قرارداد');
    // P0-3: اگر پیش‌پرداخت ابطال شده (prepayRegistered === false)، مبلغ آن در مانده مطالبه/بدهی دیده می‌شود
    const unpaidPrepay = (c.prepay > 0 && c.prepayRegistered === false) ? c.prepay : 0;
    return {
      paid: instPaid,
      remaining: Calc.safeAdd(instRem, unpaidPrepay, 'مانده کل قرارداد'),
      paidCount: c.installments.filter(i => !i.cancelled && rem(i) === 0).length,
      remCount: c.installments.filter(i => rem(i) > 0).length
    };
  };

  /* سود تحقق‌یافته: سهم سود به نسبت وصول (پیش‌پرداخت فعال + اقساط پرداخت‌شده)؛ با fallback بدون BigInt (P1-4) */
  const realized = c => {
    if (!c.profit || !c.total) return 0;
    const pre = Calc.safeAdd((c.prepayRegistered !== false ? (c.prepayReceived ?? c.prepay) : 0), sumC(c).paid, 'مجموع وصول قرارداد');
    const penPaid = (c.installments || []).reduce((a, i) => a + Math.min(i.penalty || 0, Math.max(0, paid(i) - (i.amount - (i.discount || 0)))), 0);
    const collected = Math.min(Math.max(0, pre - penPaid), c.total);
    if (typeof BigInt === 'function') {
      return Number(BigInt(c.profit) * BigInt(collected) / BigInt(c.total));
    }
    // fallback برای مرورگرهای قدیمی بدون BigInt
    return Math.floor((c.profit * (collected / c.total)) + 1e-9);
  };

  function summary() {
    const t = Calc.todayIso();
    const rawDays = DB.get().settings.alertDays;
    const days = rawDays == null ? 7 : rawDays;
    const lim = Calc.addDays(t, days), r = rows();
    let paidRecv = 0, paidPay = 0, remRecv = 0, remPay = 0;
    for (const c of all()) {
      const x = sumC(c);
      if (c.direction === 'receive') { paidRecv = Calc.safeAdd(paidRecv, x.paid, 'اقساط وصول‌شده'); remRecv = Calc.safeAdd(remRecv, x.remaining, 'مطالبات اقساطی'); }
      else { paidPay = Calc.safeAdd(paidPay, x.paid, 'اقساط پرداخت‌شده'); remPay = Calc.safeAdd(remPay, x.remaining, 'بدهی اقساطی'); }
    }
    return {
      paid: Calc.safeAdd(paidRecv, paidPay, 'جمع اقساط پرداخت‌شده'),
      remaining: Calc.safeAdd(remRecv, remPay, 'جمع مانده اقساط'),
      paidRecv, paidPay, remRecv, remPay,
      overdue: r.filter(x => x.i.due < t),
      soon: r.filter(x => x.i.due >= t && x.i.due <= lim)
    };
  }

  return { PERIOD, CONTRACT_STATUS_LABEL, due, paid, rem, status, contractStatus, all, build, applyPay, create, pay, penalty, clearPenalty, resetDiscounts, setDue, cancelInst, voidPay, updateContract, settle, remove, voidPrepay, registerPrepay, sumC, realized, summary };
})();


/* === js/debts.js === */
/* مطالبات (recv) و بدهی‌ها (pay)؛ وصول/پرداخت اصل، درآمد یا هزینه نیست */
const Debts = (() => {
  const paid = (d, asOf = Calc.todayIso()) => Calc.safeSum((d.payments || []).filter(p => p && !p.voidedAt && (!p.date || p.date <= asOf)), p => p.amount, 'جمع پرداخت‌های بدهی/مطالبه');
  const totalPaid = d => Calc.safeSum((d.payments || []).filter(p => p && !p.voidedAt), p => p.amount, 'جمع کل پرداخت‌های بدهی/مطالبه');
  const rem = d => {
    const totalPaid = Calc.safeSum((d.payments || []).filter(p => p && !p.voidedAt), p => p.amount, 'جمع کل پرداخت‌های بدهی/مطالبه');
    if (totalPaid > d.total) throw new Error('یکپارچگی مالی نقض شده است: مجموع پرداخت‌ها از اصل بدهی/مطالبه بیشتر است.');
    return Calc.safeSubtract(d.total, totalPaid, 'مانده بدهی/مطالبه');
  };
  const status = d => rem(d) === 0 ? (d.kind === 'recv' ? 'وصول شده' : 'پرداخت شده') : d.due && d.due < Calc.todayIso() ? 'سررسید گذشته' : paid(d) > 0 ? 'پرداخت/وصول جزئی' : (d.kind === 'recv' ? 'وصول نشده' : 'پرداخت نشده');
  const all = k => DB.get().debts.filter(d => !k || d.kind === k);

  const pushAudit = (s, action, detail) => DB.pushAudit(s, action, detail);

  /* P0-9: گزینه اختیاری cashOpts = { accountId, date } برای ثبت همزمان حرکت نقدی (مثلاً دریافت وام → واریز به حساب) */
  function add(kind, party, total, due, notes, cashOpts) {
    const cleanParty = Calc.trimLimit(party, 120);
    if (!cleanParty) throw new Error('نام طرف حساب الزامی است');
    if (!['recv','pay'].includes(kind)) throw new Error('نوع بدهی یا مطالبه نامعتبر است');
    if (due && !Calc.isValidIso(due)) throw new Error('تاریخ سررسید نامعتبر است');
    if (!(Number.isSafeInteger(total) && total > 0)) throw new Error('مبلغ نامعتبر است');
    const cleanNotes = Calc.trimLimit(notes || '', 300);
    return DB.commitWithLock(s => {
      const id = DB.uid();
      let cashTxId = null;
      if (cashOpts && cashOpts.accountId) {
        const txDate = cashOpts.date || Calc.todayIso();
        if (!Calc.isValidIso(txDate)) throw new Error('تاریخ حرکت نقدی نامعتبر است');
        Accounts.assertActive(s, cashOpts.accountId);
        // بدهی جدید با حرکت نقدی: دریافت وام (deposit)؛ مطالبه جدید با حرکت نقدی: پرداخت قرض (withdraw)
        if (kind === 'recv') Accounts.assertCanDebit(cashOpts.accountId, total, txDate);
        cashTxId = DB.uid();
        s.transactions.push({
          id: cashTxId,
          seq: DB.nextSeq(s),
          createdAt: new Date().toISOString(),
          type: kind === 'pay' ? 'deposit' : 'withdraw',
          title: (kind === 'pay' ? 'دریافت وجه بدهی: ' : 'پرداخت وجه مطالبه: ') + cleanParty,
          amount: total,
          date: txDate,
          accountId: cashOpts.accountId,
          category: kind === 'pay' ? 'بدهی‌ها' : 'مطالبات',
          ref: '',
          debtOf: id,
          debtKind: kind,
          debtCashRole: 'principal'
        });
      }
      s.debts.push({
        id, kind, party: cleanParty, total, due: due || '', notes: cleanNotes,
        payments: [], cashTxId: cashTxId || undefined,
        cashTxAccountId: cashTxId && cashOpts ? cashOpts.accountId : undefined
      });
      pushAudit(s, 'debt.add', `${kind} | ${cleanParty} | ${total}${cashTxId ? ' | cash' : ''}`);
    });
  }

  /* ثبت پرداخت جزئی/کامل + تراکنش دفتر کل در یک عملیات اتمیک */
  function pay(id, amount, accountId, date) {
    return DB.commitWithLock(s => {
      const d = s.debts.find(x => x.id === id); if (!d) throw new Error('مورد یافت نشد');
      if (!(Number.isSafeInteger(amount) && amount > 0)) throw new Error('مبلغ نامعتبر است');
      if (!Calc.isValidIso(date)) throw new Error('تاریخ شمسی نامعتبر است');
      if (date > Calc.todayIso()) throw new Error('پرداخت یا وصول با تاریخ آینده مجاز نیست؛ در تاریخ واقعی ثبت کنید.');
      Accounts.assertActive(s, accountId);
      if (amount > rem(d)) throw new Error('مبلغ بیشتر از مانده است');
      if (d.kind === 'pay') Accounts.assertCanDebit(accountId, amount, date);
      const txId = DB.uid();
      const paymentId = DB.uid();
      d.payments.push({ id: paymentId, date, amount, txId, accountId });
      s.transactions.push({
        id: txId,
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: d.kind === 'recv' ? 'recv_in' : 'pay_out',
        title: (d.kind === 'recv' ? 'وصول از ' : 'پرداخت به ') + d.party,
        amount, date, accountId,
        category: d.kind === 'recv' ? 'مطالبات' : 'بدهی‌ها',
        ref: '',
        demo: !!d.demo,
        debtPaymentId: paymentId,
        debtPaymentOf: d.id,
        debtKind: d.kind
      });
      pushAudit(s, 'debt.pay', `${d.party} | ${amount}`);
    });
  }

  /* P1-3: ثبت ردپای ویرایش (مقدار قبلی و جدید + updatedAt) */
  const update = (id, p) => DB.commitWithLock(s => {
    const d = s.debts.find(x => x.id === id); if (!d) throw new Error('مورد یافت نشد');
    const cleanParty = Calc.trimLimit(p.party, 120);
    if (!cleanParty) throw new Error('نام طرف حساب الزامی است');
    if (p.due && !Calc.isValidIso(p.due)) throw new Error('تاریخ سررسید نامعتبر است');
    if (!(Number.isSafeInteger(p.total) && p.total > 0)) throw new Error('مبلغ نامعتبر است');
    if (p.total < totalPaid(d)) throw new Error('مبلغ کل نمی‌تواند کمتر از مبلغ پرداخت‌شده باشد');
    if (p.notes !== undefined) d.notes = Calc.trimLimit(p.notes, 300);
    const before = `${d.party}/${d.total}/${d.due || ''}`;
    const cash = d.cashTxId && s.transactions.find(t => t.id === d.cashTxId);
    if (d.cashTxId && (!cash || cash.voidedAt || cash.debtOf !== d.id || cash.type !== (d.kind === 'pay' ? 'deposit' : 'withdraw') || cash.amount !== d.total || (d.cashTxAccountId && cash.accountId !== d.cashTxAccountId))) {
      throw new Error('تراکنش اصل بدهی/مطالبه قابل تأیید نیست؛ برای جلوگیری از تغییر تراکنش نامرتبط، ویرایش متوقف شد.');
    }
    d.party = cleanParty;
    d.total = p.total;
    if (cash && !cash.voidedAt) cash.amount = p.total;
    d.due = p.due || '';
    if (p.notes != null) d.notes = Calc.trimLimit(p.notes, 300);
    d.updatedAt = new Date().toISOString();
    const after = `${d.party}/${d.total}/${d.due || ''}`;
    pushAudit(s, 'debt.update', `${before} ← ${after}`);
  });

  /* P5-2: حذف بدهی دارای حرکت نقدی اولیه (cashTxId/debtOf) باید تراکنش نقدی مرتبط را اتمیک ابطال کند */
  const remove = id => DB.commitWithLock(s => {
    const d = s.debts.find(x => x.id === id);
    if (d && d.payments.some(p => !p.voidedAt)) throw new Error('مورد دارای پرداخت فعال است و قابل حذف نیست');
    const today = Calc.todayIso();
    if (d && d.cashTxId) {
      const cash = s.transactions.find(t => t.id === d.cashTxId);
      if (!cash || cash.debtOf !== d.id || cash.type !== (d.kind === 'pay' ? 'deposit' : 'withdraw') || cash.amount !== d.total || (d.cashTxAccountId && cash.accountId !== d.cashTxAccountId)) {
        throw new Error('تراکنش اصل بدهی/مطالبه قابل تأیید نیست؛ هیچ تراکنشی ابطال نشد.');
      }
    }
    const ownedCash = d && d.cashTxId ? s.transactions.find(t => t.id === d.cashTxId) : null;
    const unexpected = s.transactions.find(t => !t.voidedAt && t.debtOf === id && (!d || t.id !== d.cashTxId));
    if (unexpected) throw new Error('تراکنش نقدی دیگری به این بدهی/مطالبه نسبت داده شده است؛ حذف متوقف شد.');
    if (ownedCash && !ownedCash.voidedAt) {
      ownedCash.voidedAt = today;
      ownedCash.voidReason = 'ابطال خودکار هنگام حذف بدهی/مطالبه';
    }
    s.debts = s.debts.filter(x => x.id !== id);
    if (d) pushAudit(s, 'debt.remove', `${d.kind} | ${d.party} | ${d.total}`);
  });

  const remaining = k => Calc.safeSum(all(k), d => rem(d), 'جمع مانده بدهی‌ها و مطالبات');
  const alerts = days => {
    const cfgDays = days == null ? (DB.get().settings.alertDays == null ? 7 : DB.get().settings.alertDays) : days;
    const t = Calc.todayIso(), lim = Calc.addDays(t, cfgDays);
    const o = all().filter(d => rem(d) > 0 && d.due);
    return { overdue: o.filter(d => d.due < t), soon: o.filter(d => d.due >= t && d.due <= lim) };
  };

  function voidPay(debtId, payId, reason) {
    return DB.commitWithLock(s => {
      const d = s.debts.find(x => x.id === debtId); if (!d) throw new Error('مورد یافت نشد');
      const p = (d.payments || []).find(x => x.id === payId); if (!p) throw new Error('پرداخت یافت نشد');
      if (p.voidedAt) throw new Error('این پرداخت قبلاً ابطال شده است');
      const tx = p.txId && s.transactions.find(t => t.id === p.txId);
      if (p.txId && (!tx || tx.type !== (d.kind === 'recv' ? 'recv_in' : 'pay_out') || tx.amount !== p.amount || tx.date !== p.date || (p.accountId && tx.accountId !== p.accountId) || (tx.debtPaymentOf && tx.debtPaymentOf !== d.id) || (tx.debtPaymentId && tx.debtPaymentId !== p.id))) {
        throw new Error('تراکنش مرتبط متعلق به این پرداخت نیست؛ هیچ تراکنشی ابطال نشد.');
      }
      p.voidedAt = Calc.todayIso();
      p.voidReason = Calc.trimLimit(reason || 'ابطال توسط کاربر', 200);
      if (tx && !tx.voidedAt) { tx.voidedAt = p.voidedAt; tx.voidReason = p.voidReason; }
      pushAudit(s, 'debt.voidPay', `${d.party} | ${p.amount} | ${p.voidReason}`);
    });
  }

  // با تغییر نام طرف حساب، عنوان تراکنش‌های مرتبط هم اصلاح می‌شود
  function updateAndRetitle(id, data) {
    const old = (DB.get().debts.find(d => d.id === id) || {}).party;
    const retitle = res => {
      const d = DB.get().debts.find(x => x.id === id);
      if (!d || !old || d.party === old) return res;
      return DB.commitWithLock(s => s.transactions.forEach(t => {
        if ((t.id === d.cashTxId || t.debtPaymentOf === d.id) && t.title && t.title.endsWith(': ' + old)) t.title = t.title.slice(0, -old.length) + d.party;
      }));
    };
    const res = update(id, data);
    return res && typeof res.then === 'function' ? res.then(retitle) : retitle(res);
  }
  return { paid, rem, status, all, add, pay, update: updateAndRetitle, remove, remaining, alerts, voidPay };
})();


/* === js/capital.js === */
/* سرمایه و دارایی‌ها */
const Capital = (() => {
  const CAP = { initial: 'سرمایه اولیه', increase: 'افزایش سرمایه', injection: 'تزریق سرمایه جدید', decrease: 'کاهش سرمایه', withdrawal: 'برداشت از سرمایه' };
  const OUT = ['decrease', 'withdrawal'];
  const ATYPES = { cash: 'وجه نقد', bank: 'موجودی بانکی', gold: 'طلا', fx: 'ارز', realestate: 'املاک', car: 'خودرو', invest: 'سرمایه‌گذاری', other: 'سایر' };

  function record(cap, amount, accountId, date) {
    if (!(Number.isSafeInteger(amount) && amount > 0)) throw new Error('مبلغ نامعتبر است');
    if (!Calc.isValidIso(date)) throw new Error('تاریخ شمسی نامعتبر است');
    if (!Object.prototype.hasOwnProperty.call(CAP, cap)) throw new Error('نوع عملیات سرمایه نامعتبر است');
    return DB.commitWithLock(s => {
      Accounts.assertActive(s, accountId);
      if (OUT.includes(cap)) Accounts.assertCanDebit(accountId, amount, date);
      // P0-4: تراکنش‌های ابطال‌شده نادیده گرفته می‌شوند تا پس از ابطال، ثبت مجدد سرمایه اولیه ممکن باشد
      if (cap === 'initial' && s.transactions.some(t => !t.voidedAt && t.cap === 'initial')) {
        throw new Error('سرمایه اولیه قبلاً ثبت شده است');
      }
      s.transactions.push({
        id: DB.uid(),
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: OUT.includes(cap) ? 'capital_out' : 'capital_in',
        cap,
        title: CAP[cap],
        amount,
        date,
        accountId,
        category: 'سرمایه',
        ref: ''
      });
      if (DB.pushAudit) DB.pushAudit(s, 'capital_record', CAP[cap] + ': ' + amount);
    });
  }

  function addAsset(title, type, initial, current, date, notes, payAccountId) {
    const cleanTitle = Calc.trimLimit(title, 120);
    if (!cleanTitle) throw new Error('عنوان دارایی الزامی است');
    if (!Object.prototype.hasOwnProperty.call(ATYPES, type)) throw new Error('نوع دارایی نامعتبر است');
    if (date && !Calc.isValidIso(date)) throw new Error('تاریخ دارایی نامعتبر است');
    if (!(Number.isSafeInteger(initial) && initial >= 0) || !(Number.isSafeInteger(current) && current >= 0)) throw new Error('ارزش‌ها نامعتبر است');
    const assetDate = date || Calc.todayIso();
    if (payAccountId) {
      if (type === 'cash' || type === 'bank') throw new Error('پول نقد و موجودی بانکی را با «انتقال» بین حساب‌ها جابه‌جا کنید');
      if (initial <= 0) throw new Error('برای برداشت از حساب، ارزش اولیه (مبلغ خرید) باید بیشتر از صفر باشد');
      if (assetDate > Calc.todayIso()) throw new Error('تاریخ خرید نمی‌تواند در آینده باشد');
      if (!current) current = initial;
    }
    const assetId = DB.uid();
    return DB.commitWithLock(s => {
      if (payAccountId) {
        Accounts.assertActive(s, payAccountId);
        s.transactions.push({ id: DB.uid(), seq: DB.nextSeq(s), createdAt: new Date().toISOString(), type: 'withdraw', title: Calc.trimLimit('خرید دارایی: ' + cleanTitle, 160), amount: initial, date: assetDate, accountId: payAccountId, category: 'خرید دارایی', ref: '', assetOf: assetId });
      }
      s.assets.push({
      id: assetId,
      title: cleanTitle,
      type,
      initial,
      current,
      date: assetDate,
      history: [{ date: assetDate, value: current }],
      notes: Calc.trimLimit(notes || '', 300)
      });
      if (DB.pushAudit) DB.pushAudit(s, 'asset_add', cleanTitle + ' (' + current + ')');
    });
  }

  const purchaseOf = id => DB.get().transactions.find(t => t.assetOf === id && !t.voidedAt) || null;

  const setValue = (id, v, atDate) => DB.commitWithLock(s => {
    if (!(Number.isSafeInteger(v) && v >= 0)) throw new Error('ارزش نامعتبر است');
    const d = atDate || Calc.todayIso();
    if (!Calc.isValidIso(d)) throw new Error('تاریخ نامعتبر است');
    const a = s.assets.find(x => x.id === id);
    if (!a) throw new Error('دارایی یافت نشد');
    const oldV = a.current;
    a.current = v;
    if (!Array.isArray(a.history)) a.history = [{ date: a.date || d, value: oldV }];
    const existing = a.history.find(h => h && h.date === d);
    if (existing) existing.value = v;
    else {
      a.history.push({ date: d, value: v });
      a.history.sort((x, y) => String(x.date).localeCompare(String(y.date)));
    }
    if (DB.pushAudit) DB.pushAudit(s, 'asset_val', a.title + ': ' + oldV + ' -> ' + v);
  });

  function assetValueAt(a, asOf) {
    if (!a) return 0;
    if (Array.isArray(a.history) && a.history.length) {
      let val = null;
      for (let i = 0; i < a.history.length; i++) {
        const h = a.history[i];
        if (h && h.date && h.date <= asOf && Number.isSafeInteger(h.value)) val = h.value;
      }
      if (val !== null) return val;
      return (a.date && a.date > asOf) ? 0 : (a.current || 0);
    }
    if (a.date && a.date > asOf) return 0;
    return a.current || 0;
  }

  const removeAsset = (id, refund) => DB.commitWithLock(s => { const a = s.assets.find(x => x.id === id); s.assets = s.assets.filter(x => x.id !== id); if (refund) s.transactions.forEach(t => { if (t.assetOf === id && !t.voidedAt) { t.voidedAt = Calc.todayIso(); t.voidReason = 'خرید دارایی اشتباه ثبت شده بود'; } }); if (a && DB.pushAudit) DB.pushAudit(s, 'asset_del', a.title); });
  const pl = a => Calc.safeSubtract(a.current, a.initial, 'سود و زیان دارایی'); // سود و زیان مستقل از جریان نقدی

  function summary(asOf = Calc.todayIso()) {
    const s = DB.get();
    const active = Calc.activeTx(s.transactions);
    const sumT = f => Calc.safeSum(active.filter(t => (!t.date || t.date <= asOf) && f(t)), t => t.amount, 'جمع تراکنش‌های سرمایه');
    const cash = s.accounts
      .filter(x => !x.openedAt || x.openedAt <= asOf)
      .reduce((a, x) => Calc.safeAdd(a, Accounts.balanceAt(x, asOf), 'جمع موجودی حساب‌ها'), 0);
    const isHist = asOf < Calc.todayIso();
    // موجودی اهداف پس‌انداز: در تاریخ گذشته از روی تراکنش‌های goalOf تا asOf محاسبه می‌شود
    let partialHistorical = false;
    const goalTxMap = new Map();
    for (let i = 0; i < active.length; i++) {
      const t = active[i];
      if (!t.goalOf) continue;
      const cur = goalTxMap.get(t.goalOf) || { total: 0, atAsOf: 0 };
      const sign = t.type === 'withdraw' ? 1 : (t.type === 'deposit' ? -1 : 0);
      cur.total = Calc.safeAdd(cur.total, sign * t.amount, 'جمع تراکنش‌های هدف پس‌انداز');
      if (!t.date || t.date <= asOf) cur.atAsOf = Calc.safeAdd(cur.atAsOf, sign * t.amount, 'جمع تاریخی هدف پس‌انداز');
      goalTxMap.set(t.goalOf, cur);
    }
    const goals = (s.goals || []).reduce((a, g) => {
      if (!g) return a;
      if (!isHist) return Calc.safeAdd(a, (Number.isSafeInteger(g.saved) && g.saved > 0 ? g.saved : 0), 'جمع اهداف پس‌انداز');
      const txStats = goalTxMap.get(g.id);
      if (txStats) return Calc.safeAdd(a, Math.max(0, txStats.atAsOf), 'جمع تاریخی اهداف پس‌انداز');
      if (g.saved > 0) partialHistorical = true;
      return Calc.safeAdd(a, (Number.isSafeInteger(g.saved) && g.saved > 0 ? g.saved : 0), 'جمع اهداف پس‌انداز');
    }, 0);
    // دارایی‌های cash/bank برای جلوگیری از شمارش مضاعف با حساب‌ها در جمع دارایی‌های غیرنقدی نمی‌آیند (P0-9)
    const nonCashAssets = s.assets.filter(x => !['cash','bank'].includes(x.type));
    const assets = nonCashAssets.reduce((a, x) => {
      if (isHist && (!Array.isArray(x.history) || !x.history.length)) partialHistorical = true;
      return Calc.safeAdd(a, (isHist ? assetValueAt(x, asOf) : x.current), 'جمع دارایی‌های غیرنقدی');
    }, 0);
    const instRemAt = i => i.cancelled ? 0 : Math.max(0, Calc.safeSubtract(Inst.due(i), Inst.paid(i, asOf), 'مانده قسط'));
    const side = d => Inst.all().filter(c => c.direction === d).reduce((a, c) => {
      const unpaidPrepay = (c.prepay > 0 && c.prepayRegistered === false) ? c.prepay : 0;
      const remain = Calc.safeSum(c.installments, instRemAt, 'مانده اقساط قرارداد');
      return Calc.safeAdd(a, Calc.safeAdd(remain, unpaidPrepay, 'مانده قرارداد'), 'جمع قراردادها');
    }, 0);
    const debtRemAt = k => Calc.safeSum(Debts.all(k), d => Math.max(0, Calc.safeSubtract(d.total, Debts.paid(d, asOf), 'مانده بدهی/مطالبه')), 'جمع بدهی‌ها و مطالبات');
    const engaged = side('receive');
    const recv = Calc.safeAdd(debtRemAt('recv'), engaged, 'جمع مطالبات');
    const liab = Calc.safeAdd(debtRemAt('pay'), side('pay'), 'جمع بدهی‌ها');
    return {
      cash, free: cash, goals, assets, engaged, recv, liab,
      netWorth: Calc.safeSubtract(Calc.safeAdd(Calc.safeAdd(Calc.safeAdd(cash, goals, 'ارزش خالص'), assets, 'ارزش خالص'), recv, 'ارزش خالص'), liab, 'ارزش خالص'),
      initial: sumT(t => t.cap === 'initial'),
      injected: Calc.safeSubtract(sumT(t => t.type === 'capital_in' && t.cap !== 'initial'), sumT(t => t.type === 'capital_out'), 'خالص تزریق سرمایه'),
      // اگر دارایی یا هدف قدیمی فاقد تاریخچه کامل باشد در تاریخ‌های گذشته true برمی‌گردد
      partialHistorical: isHist && partialHistorical
    };
  }

  return { CAP, ATYPES, record, addAsset, purchaseOf, setValue, removeAsset, assetValueAt, pl, summary };
})();


/* === js/savings.js === */
/* اهداف پس‌انداز و تراکنش‌های دوره‌ای (منطق داده، بدون DOM) */
const Savings = (() => {
  const pos = n => { if (!Number.isSafeInteger(n) || n <= 0) throw new Error('مبلغ باید عدد صحیح مثبت باشد'); };
  const past = iso => {
    if (!Calc.isValidIso(iso)) throw new Error('تاریخ نامعتبر است');
    if (iso > Calc.todayIso()) throw new Error('تاریخ آینده برای پس‌انداز مجاز نیست');
  };
  const goal = (s, id) => { const g = (s.goals || []).find(x => x.id === id); if (!g) throw new Error('هدف یافت نشد'); return g; };
  const push = (s, fields) => s.transactions.push({ id: DB.uid(), seq: DB.nextSeq(s), createdAt: new Date().toISOString(), toAccountId: '', ref: '', ...fields });
  const move = (s, type, label, g, amount, accountId, date) => {
    Accounts.assertActive(s, accountId);
    push(s, { type, title: label + ': ' + g.title, amount, date, accountId, category: 'پس‌انداز', goalOf: g.id });
  };

  const addGoal = (title, target, saved, accountId) => DB.commitWithLock(s => {
    title = String(title || '').slice(0, 120);
    if (!title) throw new Error('عنوان هدف الزامی است');
    pos(target);
    if (!Number.isSafeInteger(saved) || saved < 0) throw new Error('موجودی اولیه نامعتبر است');
    const g = { id: DB.uid(), title, target, saved, createdAt: new Date().toISOString() };
    if (saved > 0 && !accountId) throw new Error('برای ثبت موجودی اولیه پس‌انداز، باید حساب منبع را انتخاب کنید.');
    if (saved > 0) move(s, 'withdraw', 'موجودی اولیه پس‌انداز', g, saved, accountId, Calc.todayIso());
    s.goals.push(g);
    DB.pushAudit(s, 'goal_add', title);
  });
  const topup = (id, amount, accountId, date) => DB.commitWithLock(s => {
    pos(amount); past(date);
    const g = goal(s, id);
    if (g.archived) throw new Error('این هدف آرشیو شده است؛ ابتدا آن را بازیابی کنید');
    Calc.safeAdd(g.saved, amount, 'مجموع پس‌انداز');
    move(s, 'withdraw', 'افزودن به پس‌انداز', g, amount, accountId, date);
    g.saved = Calc.safeAdd(g.saved, amount, 'مجموع پس‌انداز');
    DB.pushAudit(s, 'goal_topup', g.title + ' +' + amount);
  });
  const withdraw = (id, amount, accountId, date) => DB.commitWithLock(s => {
    pos(amount); past(date);
    const g = goal(s, id);
    if (g.archived) throw new Error('این هدف آرشیو شده است؛ ابتدا آن را بازیابی کنید');
    if (amount > g.saved) throw new Error('مبلغ برداشت نمی‌تواند بیشتر از موجودی فعلی پس‌انداز باشد');
    move(s, 'deposit', 'برداشت از پس‌انداز', g, amount, accountId, date);
    g.saved = Calc.safeSubtract(g.saved, amount, 'برداشت از پس‌انداز');
    DB.pushAudit(s, 'goal_withdraw', g.title + ' -' + amount);
  });
  const archiveGoal = id => DB.commitWithLock(s => {
    const g = goal(s, id);
    if (g.archived) return;
    g.archived = true;
    g.archivedAt = Calc.todayIso();
    DB.pushAudit(s, 'goal_archive', g.title);
  });
  const unarchiveGoal = id => DB.commitWithLock(s => {
    const g = goal(s, id);
    if (!g.archived) return;
    g.archived = false;
    delete g.archivedAt;
    DB.pushAudit(s, 'goal_unarchive', g.title);
  });
  const removeGoal = id => DB.commitWithLock(s => {
    const g = goal(s, id);
    if (g.saved > 0) throw new Error('ابتدا موجودی این هدف را به حساب برداشت کنید');
    for (const t of (s.transactions || [])) {
      if (t && t.goalOf === id) {
        t.deletedGoalId = id;
        t.deletedGoalTitle = g.title;
        delete t.goalOf;
      }
    }
    s.goals = s.goals.filter(x => x.id !== id);
    DB.pushAudit(s, 'goal_del', g.title);
  });

  function nextDate(iso, period, day) {
    if (period === 'weekly') return Calc.addDays(iso, 7);
    const [jy, jm, jd] = Calc.isoToJ(iso).split('/').map(Number);
    const y = jm === 12 ? jy + 1 : jy, m = jm === 12 ? 1 : jm + 1;
    const g = Calc.toGregorian(y, m, Math.min(day || jd, Calc.monthDaysJ(y, m)));
    return g.map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
  }
  const addRecurring = r => DB.commitWithLock(s => {
    if (!r.title) throw new Error('عنوان الزامی است');
    pos(r.amount);
    if (!Calc.isValidIso(r.nextDate)) throw new Error('تاریخ سررسید نامعتبر است');
    if (!['income', 'expense'].includes(r.kind) || !['weekly', 'monthly'].includes(r.period)) throw new Error('نوع یا دوره نامعتبر است');
    Accounts.assertActive(s, r.accountId);
    s.recurring.push({ id: DB.uid(), ...r });
  });
  const record = id => DB.commitWithLock(s => {
    const r = (s.recurring || []).find(x => x.id === id);
    if (!r) throw new Error('تراکنش دوره‌ای یافت نشد');
    if (r.nextDate > Calc.todayIso()) throw new Error('هنوز سررسید این دوره نرسیده است');
    Accounts.assertActive(s, r.accountId);
    push(s, { type: r.kind, title: r.title, amount: r.amount, date: r.nextDate, accountId: r.accountId, category: r.category || '' });
    r.day = r.day || Number(Calc.isoToJ(r.nextDate).slice(8));
    r.nextDate = nextDate(r.nextDate, r.period, r.day);
    DB.pushAudit(s, 'recurring_record', r.title + ' (' + r.amount + ')');
  });
  const removeRecurring = id => DB.commitWithLock(s => {
    const r = s.recurring.find(x => x.id === id);
    s.recurring = s.recurring.filter(x => x.id !== id);
    if (r) DB.pushAudit(s, 'recurring_del', r.title);
  });
  const updateRecurring = (id, title, amount) => DB.commitWithLock(s => {
    const r = s.recurring.find(x => x.id === id);
    if (!r || !title) throw new Error('عنوان الزامی است');
    pos(amount); Object.assign(r, { title, amount }); DB.pushAudit(s, 'recurring_update', title);
  });
  const updateGoal = (id, title, target) => DB.commitWithLock(s => {
    if (!title) throw new Error('عنوان هدف الزامی است');
    pos(target); Object.assign(goal(s, id), { title, target }); DB.pushAudit(s, 'goal_update', title);
  });
  const voidTx = txId => DB.commitWithLock(s => {
    const anyTx = s.transactions.find(x => x.id === txId && !x.voidedAt);
    if (anyTx && anyTx.deletedGoalId) throw new Error('هدف این تراکنش حذف شده است و امکان ابطال آن وجود ندارد');
    const t = anyTx && anyTx.goalOf ? anyTx : null;
    if (!t) throw new Error('تراکنش پس‌انداز یافت نشد');
    const g = goal(s, t.goalOf), saved = Calc.safeAdd(g.saved, (t.type === 'withdraw' ? -t.amount : t.amount), 'موجودی هدف پس‌انداز');
    if (saved < 0) throw new Error('موجودی هدف برای ابطال کافی نیست؛ ابتدا برداشت‌های بعدی را ابطال کنید');
    g.saved = saved; t.voidedAt = Calc.todayIso(); t.voidReason = 'ابطال توسط کاربر';
    DB.pushAudit(s, 'goal_void', g.title + ' ' + t.amount);
  });

  return { addGoal, topup, withdraw, archiveGoal, unarchiveGoal, removeGoal, nextDate, addRecurring, record, removeRecurring, updateRecurring, updateGoal, voidTx };
})();


/* === js/reports.js === */
/* گزارش‌های مالی: هر گزارش {title, cols, rows, foot} برمی‌گرداند؛ عدد = مبلغ، رشته = متن */
const Rep = (() => {
  const LIST = { catTrend: 'روند هزینه هر دسته', income: 'گزارش جامع درآمدها', expense: 'گزارش جامع هزینه‌ها', pl: 'گزارش سود و زیان', flow: 'گزارش گردش حساب‌ها', instPaid: 'اقساط پرداخت‌شده', instRem: 'اقساط باقی‌مانده', instLate: 'اقساط معوق', recv: 'گزارش مطالبات', pay: 'گزارش بدهی‌ها', monthly: 'عملکرد ماهانه', yearly: 'عملکرد سالانه', tx: 'تراکنش‌های یک بازه', contract: 'سود و جریمه هر قرارداد', party: 'عملکرد هر طرف قرارداد' };
  const inR = (d, F) => (!F.from || d >= F.from) && (!F.to || d <= F.to);
  const match = (t, F) => inR(t.date, F) && (!F.type || t.type === F.type) && (!F.category || Calc.normText(t.category || '').includes(Calc.normText(F.category))) && (!F.accountId || t.accountId === F.accountId || t.toAccountId === F.accountId) && (!F.party || Calc.normText(t.title || '').includes(Calc.normText(F.party)));
  /* بدون «تا تاریخ»، تراکنش آینده مثل داشبورد لحاظ نمی‌شود */
  const upTo = F => (F.to ? F : { ...F, to: Calc.todayIso() });
  const txs = (F, types) => Tx.sorted(false).filter(t => match(t, upTo(F)) && (!types || types.includes(t.type)));
  const TXC = ['تاریخ', 'نوع', 'عنوان', 'دسته', 'حساب', 'مبلغ'];
  const txRows = l => l.map(t => [Calc.isoToJ(t.date), Tx.LABEL[t.type], t.title, t.category || '', Accounts.name(t.accountId), t.amount]);
  const sum = (rows, i) => Calc.safeSum(rows, r => r[i], 'جمع گزارش');
  const foot = (rows, n, idx) => { const f = Array(n).fill(''); f[0] = 'جمع'; idx.forEach(i => f[i] = sum(rows, i)); return f; };
  const pOk = (F, ...names) => !F.party || names.some(n => Calc.normText(n || '').includes(Calc.normText(F.party)));
  const sOk = (F, st) => !F.status || st.includes(F.status);

  /* ردیف‌های اقساط با فیلتر؛ در حالت payMode فقط پرداخت‌های ابطال‌نشده (P0-7) */
  function instRows(F, pred, payMode) {
    const out = [];
    Inst.all().forEach(c => {
      if (!pOk(F, c.party, c.title)) return;
      c.installments.forEach(i => {
        if (!sOk(F, Inst.status(i))) return;
        if (payMode) {
          (i.payments || []).filter(p => p && !p.voidedAt).forEach(p => {
            if (inR(p.date, F)) out.push([Calc.isoToJ(p.date), c.title, c.party, String(i.n), p.amount]);
          });
        } else if (pred(i) && inR(i.due, F)) {
          out.push([c.title, c.party, String(i.n), Calc.isoToJ(i.due), Inst.rem(i), Inst.status(i)]);
        }
      });
    });
    return out;
  }

  function period(F, keyf, title) {
    const m = {};
    txs(F, ['income', 'expense']).forEach(t => {
      const k = keyf(t.date), r = m[k] = m[k] || [k, 0, 0, 0, 0];
      if (t.type === 'income') r[1] = Calc.safeAdd(r[1], t.amount, 'درآمد دوره‌ای گزارش'); else r[2] = Calc.safeAdd(r[2], t.amount, 'هزینه دوره‌ای گزارش');
      r[3] = Calc.safeSubtract(r[1], r[2], 'سود/زیان دوره‌ای گزارش');
      r[4]++;
    });
    const rows = Object.values(m).sort((a, b) => a[0].localeCompare(b[0])).map(r => [r[0], r[1], r[2], r[3], String(r[4])]);
    return { title, cols: ['دوره', 'درآمد', 'هزینه', 'سود/زیان', 'تعداد تراکنش'], rows, foot: foot(rows, 5, [1, 2, 3]) };
  }

  function debtRep(F, kind) {
    const rows = Debts.all(kind).filter(d => pOk(F, d.party) && sOk(F, Debts.status(d).replace('پرداخت/وصول', 'پرداخت').replace('وصول', 'پرداخت')) && (!d.due || inR(d.due, F))).map(d => [d.party, d.total, Debts.paid(d), Debts.rem(d), d.due ? Calc.isoToJ(d.due) : '—', Debts.status(d)]);
    return { title: LIST[kind], cols: ['طرف حساب', 'مبلغ کل', kind === 'recv' ? 'دریافت‌شده' : 'پرداخت‌شده', 'مانده', 'سررسید', 'وضعیت'], rows, foot: foot(rows, 6, [1, 2, 3]) };
  }

  /* فیلترهای مؤثر هر گزارش (بازه تاریخ برای همه)؛ بقیه نادیده گرفته و پنهان می‌شوند */
  const TXF_KEYS = ['category', 'accountId', 'party'], DUE_KEYS = ['party', 'status'];
  const USES = { income: TXF_KEYS, expense: TXF_KEYS, catTrend: TXF_KEYS, pl: TXF_KEYS, monthly: TXF_KEYS, yearly: TXF_KEYS, tx: ['type', ...TXF_KEYS], flow: ['accountId'], instPaid: DUE_KEYS, instRem: DUE_KEYS, instLate: DUE_KEYS, recv: DUE_KEYS, pay: DUE_KEYS, contract: ['party'], party: ['party'] };
  const uses = (id, key) => (USES[id] || []).includes(key);
  function run(id, F) {
    F = { ...F };
    ['type', 'category', 'accountId', 'party', 'status'].forEach(k => { if (!uses(id, k)) F[k] = ''; });
    if (F.from && F.to && F.from > F.to) F = { ...F, from: F.to, to: F.from };
    const S = DB.get(), T = LIST[id];
    const active = Calc.activeTx(S.transactions);
    if (id === 'income' || id === 'expense') { const rows = txRows(txs(F, [id])); return { title: T, cols: TXC, rows, foot: foot(rows, 6, [5]) }; }
    if (id === 'catTrend') {
      const m = new Map();
      txs(F, ['expense']).forEach(t => { const k = Calc.isoToJ(t.date).slice(0, 7) + '|' + (t.category || 'بدون دسته'); m.set(k, Calc.safeAdd(m.get(k) || 0, t.amount, 'جمع دسته')); });
      const rows = [...m].sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => [...k.split('|'), v]);
      return { title: T, cols: ['ماه', 'دسته', 'مبلغ'], rows, foot: foot(rows, 3, [2]) };
    }
    if (id === 'tx') { const rows = txRows(txs(F)); return { title: T, cols: TXC, rows }; }
    if (id === 'pl') {
      const l = txs(F, ['income', 'expense']), cat = {};
      // یک جمع امن به‌ازای هر دسته؛ جمع کل از دسته‌ها استخراج می‌شود تا هر تراکنش دوبار جمع نشود.
      l.forEach(t => {
        const k = t.type + '|' + (t.category || 'بدون دسته');
        cat[k] = Calc.safeAdd(cat[k] || 0, t.amount, 'جمع دسته‌بندی گزارش');
      });
      const entries = Object.entries(cat);
      const inc = Calc.safeSum(entries.filter(([k]) => k.startsWith('income|')), ([, value]) => value, 'درآمد گزارش سود و زیان');
      const exp = Calc.safeSum(entries.filter(([k]) => k.startsWith('expense|')), ([, value]) => value, 'هزینه گزارش سود و زیان');
      // سود عملیاتی (درآمد - هزینه) جدا از سود تحقق‌یافته اقساط گزارش می‌شود تا دو مفهوم مخلوط نشوند (P3-2)
      const rows = [['درآمد کل', inc]]
        .concat(Object.entries(cat).filter(([k]) => k.startsWith('income')).map(([k, v]) => ['   ' + k.split('|')[1], v]),
          [['هزینه کل', exp]],
          Object.entries(cat).filter(([k]) => k.startsWith('expense')).map(([k, v]) => ['   ' + k.split('|')[1], v]),
          [['سود/زیان عملیاتی (درآمد − هزینه)', Calc.safeSubtract(inc, exp, 'سود/زیان عملیاتی')]]);
      return { title: T, cols: ['شرح', 'مبلغ'], rows };
    }
    if (id === 'monthly') return period(F, d => Calc.monthKey(d), T);
    if (id === 'yearly') return period(F, d => Calc.isoToJ(d).slice(0, 4), T);
    if (id === 'flow') {
      const rows = S.accounts.filter(a => !F.accountId || a.id === F.accountId).map(a => {
        const before = F.from ? Calc.safeAdd(a.opening, Calc.safeSum(active.filter(t => t.date < F.from), t => Accounts.delta(t, a.id), 'گردش قبل از بازه'), 'مانده ابتدای گزارش') : a.opening;
        const l = active.filter(t => inR(t.date, upTo(F))).map(t => Accounts.delta(t, a.id));
        const inn = Calc.safeSum(l.filter(x => x > 0), x => x, 'ورودی حساب در بازه'), out = -Calc.safeSum(l.filter(x => x < 0), x => x, 'خروجی حساب در بازه');
        return [a.name, before, inn, out, Calc.safeSubtract(Calc.safeAdd(before, inn, 'مانده انتهای بازه'), out, 'مانده انتهای بازه')];
      });
      return { title: T, cols: ['حساب', 'مانده ابتدا', 'ورودی', 'خروجی', 'مانده انتها'], rows, foot: foot(rows, 5, [1, 2, 3, 4]) };
    }
    if (id === 'instPaid') { const rows = instRows(F, null, true); return { title: T, cols: ['تاریخ پرداخت', 'قرارداد', 'طرف قرارداد', 'قسط', 'مبلغ'], rows, foot: foot(rows, 5, [4]) }; }
    const IC = ['قرارداد', 'طرف قرارداد', 'قسط', 'سررسید', 'مانده', 'وضعیت'];
    if (id === 'instRem') { const rows = instRows(F, i => Inst.rem(i) > 0); return { title: T, cols: IC, rows, foot: foot(rows, 6, [4]) }; }
    if (id === 'instLate') { const rows = instRows(F, i => Inst.rem(i) > 0 && i.due < Calc.todayIso()); return { title: T, cols: IC, rows, foot: foot(rows, 6, [4]) }; }
    if (id === 'recv' || id === 'pay') return debtRep(F, id);
    if (id === 'contract') {
      const rows = S.contracts.filter(c => pOk(F, c.party, c.title) && (!(F.from || F.to) || (c.startDate && inR(c.startDate, F)))).map(c => {
        const x = Inst.sumC(c);
        return [c.title, c.party, c.direction === 'receive' ? 'دریافتی' : 'پرداختی', c.total, c.prepay, x.paid, x.remaining, Calc.safeSum(c.installments, i => i.penalty || 0, 'جمع جریمه‌های قرارداد'), Calc.safeSum(c.installments, i => i.discount || 0, 'جمع تخفیف‌های قرارداد'), c.profit || 0, Inst.realized(c)];
      });
      return { title: T, cols: ['قرارداد', 'طرف', 'جهت', 'مبلغ کل', 'پیش‌پرداخت', 'پرداخت‌شده اقساط', 'مانده', 'جریمه‌ها', 'تخفیف‌ها', 'سود قرارداد', 'سود تحقق‌یافته'], rows, foot: foot(rows, 11, [3, 4, 5, 6, 7, 8, 9, 10]) };
    }
    if (id === 'party') {
      const m = Object.create(null), g = n => m[n || '—'] = m[n || '—'] || [n || '—', 0, 0, 0, 0, 0, 0];
      const hasRange = !!(F.from || F.to);
      S.contracts.filter(c => !hasRange || (c.startDate && inR(c.startDate, F))).forEach(c => { const r = g(c.party), x = Inst.sumC(c); r[1]++; r[2] = Calc.safeAdd(r[2], x.paid, 'پرداخت‌های طرف حساب'); if (c.direction === 'receive') r[3] = Calc.safeAdd(r[3], x.remaining, 'مطالبات قراردادی طرف حساب'); else r[4] = Calc.safeAdd(r[4], x.remaining, 'بدهی قراردادی طرف حساب'); });
      S.debts.filter(d => !hasRange || !d.due || inR(d.due, F)).forEach(d => { const r = g(d.party); if (d.kind === 'recv') r[5] = Calc.safeAdd(r[5], Debts.rem(d), 'مطالبات طرف حساب'); else r[6] = Calc.safeAdd(r[6], Debts.rem(d), 'بدهی طرف حساب'); });
      const rows = Object.values(m).filter(r => pOk(F, r[0])).map(r => [r[0], String(r[1]), r[2], r[3], r[4], r[5], r[6]]);
      return { title: T, cols: ['طرف حساب', 'تعداد قرارداد', 'اقساط پرداخت‌شده', 'اقساط دریافتنی', 'اقساط پرداختنی', 'مطالبات', 'بدهی‌ها'], rows };
    }
    throw new Error('گزارش نامعتبر');
  }

  const cell = v => typeof v === 'number' ? Calc.fmt(v) : v;
  const safeCsvCell = Calc.safeCsvCell;
  const csv = r => '\uFEFF' + [r.cols].concat(r.rows, r.foot ? [r.foot] : []).map(x => x.map(safeCsvCell).join(',')).join('\n');
  /* خروجی جدول HTML با پسوند .xls (فایل XLSX باینری نیست؛ در UI به‌صراحت اطلاع داده می‌شود - P3-4) */
  const xls = r => '<html dir="rtl"><head><meta charset="UTF-8"></head><body><table border="1"><tr>' +
    r.cols.map(c => '<th>' + Calc.esc(c) + '</th>').join('') + '</tr>' +
    r.rows.concat(r.foot ? [r.foot] : []).map(x => '<tr>' + x.map(c => '<td>' + Calc.safeXlsCell(c) + '</td>').join('') + '</tr>').join('') +
    '</table></body></html>';

  return { uses, LIST, run, cell, csv, xls, safeCsvCell };
})();


/* === js/calendar.js === */
/* تقویم مالی شمسی + رویدادهای برنامه‌ریزی‌شده */
const Cal = (() => {
  const MN = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  const KIND = { 'inst-in': 'قسط دریافتنی', 'inst-out': 'قسط پرداختنی', recv: 'مطالبه', pay: 'بدهی', 'plan-income': 'درآمد برنامه‌ریزی‌شده', 'plan-expense': 'هزینه برنامه‌ریزی‌شده', 'rec-income': 'درآمد دوره‌ای', 'rec-expense': 'هزینه دوره‌ای' };
  /* P3-1: استفاده مستقیم از Calc.monthDaysJ */
  const monthDays = (jy, jm) => Calc.monthDaysJ(jy, jm);
  /* شبکه ماه: روز اول در ستون شنبه=۰ */
  function grid(jy, jm) {
    const g = Calc.toGregorian(jy, jm, 1), dow = new Date(Date.UTC(g[0], g[1] - 1, g[2])).getUTCDay();
    const iso = d => { const x = Calc.toGregorian(jy, jm, d); return x[0] + '-' + String(x[1]).padStart(2, '0') + '-' + String(x[2]).padStart(2, '0'); };
    return { offset: (dow + 1) % 7, days: Array.from({ length: monthDays(jy, jm) }, (_, i) => ({ d: i + 1, iso: iso(i + 1) })) };
  }
  /* until اختیاری: تکرارهای بعدی دوره‌ای‌ها تا آن تاریخ، فقط برای نمایش (projected) */
  function all(until) {
    const e = [];
    Inst.all().forEach(c => {
      if (Inst.contractStatus(c) === 'cancelled') return;
      c.installments.forEach(i => { if (Inst.rem(i) > 0) e.push({ date: i.due, kind: c.direction === 'receive' ? 'inst-in' : 'inst-out', text: c.title + ' - قسط ' + i.n, amount: Inst.rem(i), ref: { a: 'pay-inst', id: c.id, n: i.n, t: c.direction === 'receive' ? 'وصول قسط' : 'پرداخت قسط' } }); });
    });
    Debts.all().forEach(d => { if (d.due && Debts.rem(d) > 0) e.push({ date: d.due, kind: d.kind, text: (d.kind === 'recv' ? 'مطالبه ' : 'بدهی ') + d.party, amount: Debts.rem(d), ref: { a: 'pay-debt', id: d.id, t: d.kind === 'recv' ? 'ثبت وصول' : 'ثبت پرداخت' } }); });
    DB.get().planned.forEach(p => { if (!p.done) e.push({ date: p.date, kind: 'plan-' + p.kind, text: p.title, amount: p.amount, pid: p.id }); });
    (DB.get().recurring || []).forEach(r => {
      e.push({ date: r.nextDate, kind: 'rec-' + r.kind, text: r.title, amount: r.amount, ref: r.nextDate <= Calc.todayIso() ? { a: 'record-recurring', id: r.id, t: 'ثبت این دوره' } : undefined });
      if (!until || !r.nextDate) return;
      const day = r.day || Number(Calc.isoToJ(r.nextDate).slice(8));
      for (let d = Savings.nextDate(r.nextDate, r.period, day), k = 0; d <= until && k < 600; d = Savings.nextDate(d, r.period, day), k++) {
        e.push({ date: d, kind: 'rec-' + r.kind, text: r.title, amount: r.amount, projected: true });
      }
    });
    return e;
  }
  function addPlanned(kind, title, amount, date) {
    const clean = Calc.trimLimit(title, 160);
    if (!clean) throw new Error('عنوان الزامی است');
    if (!['income','expense'].includes(kind)) throw new Error('نوع برنامه مالی نامعتبر است');
    if (!(Number.isSafeInteger(amount) && amount > 0)) throw new Error('مبلغ نامعتبر است');
    if (!Calc.isValidIso(date)) throw new Error('تاریخ شمسی نامعتبر است');
    return DB.commitWithLock(s => { s.planned.push({ id: DB.uid(), kind, title: clean, amount, date, done: false }); if (DB.pushAudit) DB.pushAudit(s, 'plan_add', clean + ' (' + amount + ')'); });
  }
  /* تحقق مورد برنامه‌ریزی‌شده: علامت done و تراکنش واقعی در یک عملیات اتمیک */
  function realize(id, accountId, onDate) {
    return DB.commitWithLock(s => {
      const p = s.planned.find(x => x.id === id); if (!p || p.done) throw new Error('مورد یافت نشد');
      Accounts.assertActive(s, accountId);
      const date = onDate !== undefined ? onDate : (p.date > Calc.todayIso() ? Calc.todayIso() : p.date); // تحقق زودهنگام: پول امروز جابه‌جا می‌شود
      if (!Calc.isValidIso(date) || date > Calc.todayIso()) throw new Error('تاریخ ثبت نامعتبر یا در آینده است');
      if (p.kind === 'expense') Accounts.assertCanDebit(accountId, p.amount, date);
      p.done = true;
      s.transactions.push({
        id: DB.uid(),
        seq: DB.nextSeq(s),
        createdAt: new Date().toISOString(),
        type: p.kind,
        title: p.title,
        amount: p.amount,
        date,
        accountId,
        category: 'برنامه‌ریزی‌شده',
        ref: ''
      });
      if (DB.pushAudit) DB.pushAudit(s, 'plan_realize', p.title + ' (' + p.amount + ')');
    });
  }
  const removePlanned = id => DB.commitWithLock(s => { const p = s.planned.find(x => x.id === id); s.planned = s.planned.filter(x => x.id !== id); if (p && DB.pushAudit) DB.pushAudit(s, 'plan_del', p.title); });
  return { MN, KIND, monthDays, grid, all, addPlanned, realize, removePlanned };
})();


/* === js/notifications.js === */
/* اعلان‌ها: روز هشدار و درصد افت از تنظیمات خوانده می‌شود */
const Notif = (() => {
  const cfg = () => {
    const s = DB.get().settings;
    return {
      days: s.alertDays == null ? 7 : Number(s.alertDays),
      drop: s.dropPct == null ? 30 : Number(s.dropPct)
    };
  };
  /* P3-1: بازاستفاده از Accounts.balanceAt برای حذف محاسبه تکراری */
  const cashAt = iso => Calc.safeSum(DB.get().accounts, x => Accounts.balanceAt(x, iso), 'جمع نقدینگی اعلان‌ها');
  function build() {
    const { days, drop } = cfg(), t = Calc.todayIso(), tm = Calc.addDays(t, 1), lim = Calc.addDays(t, days), out = [], u = DB.get().settings.unit;
    const m = n => (typeof shw === 'function' ? shw : Calc.fmt)(n) + ' ' + u;
    Cal.all().forEach(e => {
      const w = e.text + ' (' + m(e.amount) + ') - ' + Calc.isoToJ(e.date), L = Cal.KIND[e.kind], n = out.length;
      const to = e.kind.startsWith('inst') ? 'installments' : e.kind === 'recv' || e.kind === 'pay' ? 'debts' : e.kind.startsWith('rec-') ? 'recurring' : 'calendar';
      if (e.date < t) out.push({ level: 'bad', text: L + ' عقب‌افتاده: ' + w });
      else if (e.date === t) out.push({ level: 'bad', text: L + ' امروز سررسید است: ' + w });
      else if (e.date === tm) out.push({ level: 'warn', text: L + ' فردا سررسید است: ' + w });
      else if (e.date <= lim) out.push({ level: 'info', text: L + ' طی ' + days + ' روز آینده: ' + w });
      if (out.length > n) Object.assign(out[n], { to, ref: e.ref, date: e.date, find: to === 'calendar' || to === 'recurring' ? '' : e.text.replace(/^(مطالبه|بدهی) /, '') });
    });
    const now = cashAt(t), prev = cashAt(Calc.addDays(t, -30));
    if (prev > 0 && now < prev * (100 - drop) / 100) out.push({ level: 'warn', to: 'reports', text: 'کاهش غیرعادی موجودی نقد: از ' + m(prev) + ' (۳۰ روز پیش) به ' + m(now) });
    const st = DB.get(), last = st.settings.lastBackupAt;
    if (st.transactions.length && (!last || Date.now() - new Date(last).getTime() >= 14 * 86400000)) out.push({ level: 'warn', to: 'settings', text: last ? 'بیش از ۱۴ روز است پشتیبان نگرفته‌اید' : 'هنوز هیچ پشتیبانی نگرفته‌اید' });
    const rank = { bad: 0, warn: 1, info: 2 };
    return out.sort((a, b) => rank[a.level] - rank[b.level]);
  }
  return { build, cashAt };
})();


/* === js/categories.js === */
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


/* === js/search.js === */
/* جستجوی سراسری: تراکنش‌ها، درآمدها، هزینه‌ها، قراردادها، اقساط، حساب‌ها و اشخاص/شرکت‌ها */
const Search = (() => {
  const norm = Calc.normText;
  const MAX_GROUP_ITEMS = 30;
  let _cacheEpoch = -1;
  let _txIndex = [];

  const fmtAmount = n => (typeof shw === 'function' ? shw : Calc.fmt)(n);

  function buildTxIndex(state, accName) {
    const sorted = Tx.sorted(false);
    return sorted.map(t => {
      const jalali = Calc.isoToJ(t.date);
      const label = Tx.LABEL[t.type] || '';
      const fromName = accName(t.accountId);
      const toName = t.toAccountId ? accName(t.toAccountId) : '';
      const tags = Array.isArray(t.tags) ? t.tags.join(' ') : '';
      const hay = norm([t.title, t.category, t.ref, tags, jalali, fromName, toName, label].join(' '));
      return {
        tx: t,
        amount: t.amount,
        hay,
        item: {
          id: t.id,
          text: t.title + ' - ' + label,
          get sub() { return jalali + ' | ' + fmtAmount(t.amount) + ' | ' + fromName; },
          page: 'transactions'
        }
      };
    });
  }

  function getTxIndex(state, accName) {
    const epoch = typeof DB.getCacheEpoch === 'function' ? DB.getCacheEpoch() : -1;
    if (epoch < 0 || epoch !== _cacheEpoch) {
      _txIndex = buildTxIndex(state, accName);
      _cacheEpoch = epoch;
    }
    return _txIndex;
  }

  function matches(q, num, amount, ...fields) {
    if (num !== null && amount === num) return true;
    for (let i = 0; i < fields.length; i++) {
      if (norm(fields[i]).includes(q)) return true;
    }
    return false;
  }

  /* دستورهای سریع: [عنوان، کلیدواژه‌ها، صفحه، زبانه تنظیمات] */
  const COMMANDS = [
    ['ثبت تراکنش جدید', 'افزودن هزینه درآمد', 'transactions'],
    ['قرارداد اقساط جدید', 'افزودن قسط وام', 'installments'],
    ['مطالبه یا بدهی جدید', 'افزودن طلب', 'debts'],
    ['حساب‌ها', 'افزودن حساب موجودی', 'accounts'],
    ['گزارش‌ها', 'گزارش خروجی', 'reports'],
    ['تقویم مالی', 'سررسید', 'calendar'],
    ['تراکنش‌های دوره‌ای', 'تکرار ماهانه', 'recurring'],
    ['مدیریت بودجه و دسته‌ها', 'برچسب', 'settings', 'دسته‌ها'],
    ['پشتیبان‌گیری و بازیابی', 'خروجی backup', 'settings', 'پشتیبان'],
    ['امنیت و رمز', 'PIN قفل رمزنگاری', 'settings', 'امنیت'],
    ['اندازه متن و ظاهر', 'تنظیمات فونت', 'settings', 'عمومی']
  ];

  function run(raw) {
    const q = norm(raw).trim();
    if (!q) return [];

    const digits = q.replace(/[,٬\s]/g, '');
    const num = /^\d+$/.test(digits) ? parseInt(digits, 10) : null;
    const S = DB.get();
    const accNames = new Map((S.accounts || []).map(a => [a.id, a.name || '—']));
    const accName = id => accNames.get(id) || '—';

    const groups = [];
    const push = (title, items) => {
      if (items.length) {
        groups.push({
          title,
          items: items.slice(0, MAX_GROUP_ITEMS),
          more: Math.max(0, items.length - MAX_GROUP_ITEMS)
        });
      }
    };

    push('دستورها', q.length < 2 ? [] : COMMANDS
      .filter(c => norm(c[0] + ' ' + c[1]).includes(q))
      .map(c => ({ text: c[0], sub: 'دستور', page: c[2], tab: c[3], cmd: true })));

    const txIndex = getTxIndex(S, accName);
    const txMatched = txIndex.filter(entry => (num !== null && entry.amount === num) || entry.hay.includes(q));
    push('درآمدها', txMatched.filter(e => e.tx.type === 'income').map(e => e.item));
    push('هزینه‌ها', txMatched.filter(e => e.tx.type === 'expense').map(e => e.item));
    push('تراکنش‌ها', txMatched.filter(e => e.tx.type !== 'income' && e.tx.type !== 'expense').map(e => e.item));

    const contracts = (S.contracts || [])
      .filter(c => matches(q, num, c.total, c.title, c.party, c.number, c.notes))
      .map(c => ({ id: c.id, text: c.title, sub: c.party + ' | ' + fmtAmount(c.total), page: 'installments' }));
    push('قراردادها', contracts);

    const ins = [];
    (S.contracts || []).forEach(c => {
      (c.installments || []).forEach(i => {
        const dueJ = Calc.isoToJ(i.due);
        const st = Inst.status(i);
        if (matches(q, num, i.amount, c.title, c.party, dueJ, st)) {
          ins.push({
            id: c.id,
            text: c.title + ' - قسط ' + i.n,
            sub: dueJ + ' | مانده ' + fmtAmount(Inst.rem(i)) + ' | ' + st,
            page: 'installments'
          });
        }
      });
    });
    push('اقساط', ins);

    const accMatched = [];
    (S.accounts || []).forEach(a => {
      const bal = Accounts.balance(a);
      if (matches(q, num, bal, a.name)) {
        accMatched.push({
          text: a.name + (a.archived ? ' (بایگانی)' : ''),
          sub: 'موجودی ' + fmtAmount(bal),
          page: 'accounts'
        });
      }
    });
    push('حساب‌ها', accMatched);

    const parties = Object.create(null);
    (S.contracts || []).forEach(c => {
      if (c.party) (parties[c.party] = parties[c.party] || { c: 0, d: 0 }).c++;
    });
    (S.debts || []).forEach(d => {
      if (d.party) (parties[d.party] = parties[d.party] || { c: 0, d: 0 }).d++;
    });
    push(
      'اشخاص و شرکت‌ها',
      Object.entries(parties)
        .filter(([name]) => matches(q, num, -1, name))
        .map(([name, v]) => ({
          text: name,
          sub: v.c + ' قرارداد | ' + v.d + ' مطالبه/بدهی',
          page: v.c ? 'installments' : 'debts'
        }))
    );

    push(
      'مطالبات و بدهی‌ها',
      (S.debts || [])
        .filter(d => matches(q, num, d.total, d.party, d.notes, d.due ? Calc.isoToJ(d.due) : ''))
        .map(d => ({
          id: d.id,
          text: (d.kind === 'recv' ? 'مطالبه: ' : 'بدهی: ') + d.party,
          sub: 'مانده ' + fmtAmount(Debts.rem(d)),
          page: 'debts'
        }))
    );

    push(
      'دارایی‌ها',
      (S.assets || [])
        .filter(a => matches(q, num, a.current, a.title, a.notes))
        .map(a => ({ text: a.title, sub: 'ارزش فعلی ' + fmtAmount(a.current), page: 'capital' }))
    );

    push(
      'اهداف پس‌انداز',
      (S.goals || [])
        .filter(g => matches(q, num, g.target, g.title))
        .map(g => ({ text: g.title, sub: fmtAmount(g.saved) + ' از ' + fmtAmount(g.target), page: 'capital' }))
    );

    const planned = (S.planned || [])
      .filter(p => !p.done && matches(q, num, p.amount, p.title))
      .map(p => ({ id: p.id, date: p.date, text: p.title, sub: Calc.isoToJ(p.date) + ' | ' + fmtAmount(p.amount), page: 'calendar' }));
    const recurring = (S.recurring || [])
      .filter(r => matches(q, num, r.amount, r.title, r.category))
      .map(r => ({ date: r.nextDate, text: r.title + ' (دوره‌ای)', sub: Calc.isoToJ(r.nextDate) + ' | ' + fmtAmount(r.amount), page: 'recurring' }));
    push('برنامه‌ها و دوره‌ای‌ها', planned.concat(recurring));

    return groups;
  }

  return { norm, run, clearCache: () => { _cacheEpoch = -1; _txIndex = []; } };
})();


/* === js/charts.js === */
/* نمودارهای سبک بدون وابستگی خارجی (CSS conic-gradient و SVG بدون inline style غیرضروری) */
const Charts = (() => {
  const COL_CLS = ['chart-c0', 'chart-c1', 'chart-c2', 'chart-c3', 'chart-c4', 'chart-c5', 'chart-c6', 'chart-c7'];
  const COL_HEX = ['var(--chart-c0)', 'var(--chart-c1)', 'var(--chart-c2)', 'var(--chart-c3)', 'var(--chart-c4)', 'var(--chart-c5)', 'var(--chart-c6)', 'var(--chart-c7)'];
  const e = Calc.esc;

  /* SVG دونات به‌جای conic-gradient در inline style تا CSP بدون unsafe-inline کاملاً سازگار بماند (P2-12) */
  function donut(items) {
    items = items.filter(x => x.value > 0);
    const t = Calc.safeSum(items, x => x.value, 'جمع نمودار');
    // گرد کردن به روش بزرگ‌ترین باقی‌مانده تا جمع درصدها دقیقاً ۱۰۰ شود
    const raw = items.map(x => x.value * 100 / t), pct = raw.map(Math.floor);
    raw.map((v, i) => [v - pct[i], i]).sort((a, b) => b[0] - a[0]).slice(0, t ? 100 - pct.reduce((a, b) => a + b, 0) : 0).forEach(([, i]) => pct[i]++);
    if (!t) return '<small>داده‌ای نیست</small>';
    const r = 38, cx = 50, cy = 50, circ = 2 * Math.PI * r;
    let offset = 0;
    const slices = items.map((x, i) => {
      const frac = x.value / t;
      const dash = frac * circ;
      const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${x.tone ? `var(--${x.tone})` : COL_HEX[i % 8]}" stroke-width="20" stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" class="chart-pick" tabindex="0" role="button" aria-label="${e(x.label)}" data-detail="${e(x.label)}: ${(typeof shw === 'function' ? shw : Calc.fmt)(x.value)} (${pct[i]}٪)"><title>${e(x.label)}: ${(typeof shw === 'function' ? shw : Calc.fmt)(x.value)}</title></circle>`;
      offset += dash;
      return el;
    }).join('');
    return `<div class="donut-wrap"><svg class="donut-svg" viewBox="0 0 100 100" role="group" aria-label="نمودار سهم">${slices}</svg><div class="donut-legend">${items.map((x, i) => `<div><span class="dot ${x.tone ? 'tone-' + x.tone : COL_CLS[i % 8]}"></span>${e(x.label)}: ${(typeof shw === 'function' ? shw : Calc.fmt)(x.value)} (${pct[items.indexOf(x)]}٪)</div>`).join('')}</div></div>`;
  }

  function line(pts) {
    if (pts.length < 2) return '<small>برای رسم نمودار حداقل دو ماه داده لازم است</small>';
    const w = 300, h = 110, vs = pts.map(p => p.value), mn = Math.min(...vs), r = (Math.max(...vs) - mn) || 1;
    const xy = pts.map((p, i) => [10 + i * (w - 20) / (pts.length - 1), h - 10 - (p.value - mn) / r * (h - 25)]);
    const MN = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
    const val = n => (typeof shw === 'function' ? shw : Calc.fmt)(n);
    const name = p => MN[Number(p.label.slice(5)) - 1] || p.label;
    const dots = xy.map((a, i) => { const info = e(name(pts[i]) + ': ' + val(pts[i].value)); return `<g class="chart-pick" tabindex="0" role="button" aria-label="${info}" data-detail="${info}"><circle cx="${a[0]}" cy="${a[1]}" r="12" fill="transparent"/><circle cx="${a[0]}" cy="${a[1]}" r="3" fill="var(--ink)"/>${pts.length <= 6 || i % 2 === (pts.length - 1) % 2 ? `<text x="${a[0]}" y="${h + 10}" font-size="9" text-anchor="middle" fill="currentColor">${e(name(pts[i]))}</text>` : ''}</g>`; }).join('');
    return `<p class="muted-note">${e(name(pts[pts.length - 1]))}: <b>${val(pts[pts.length - 1].value)}</b></p><svg class="line-svg" viewBox="-8 0 ${w + 16} ${h + 14}" role="group" aria-label="نمودار روند"><polyline fill="none" stroke="var(--ok)" stroke-width="2" points="${xy.map(a => a.join(',')).join(' ')}"/>${dots}</svg>`;
  }

  /* P0-7: فقط تراکنش‌های فعال (ابطال‌نشده) */
  function capitalSeries(n) {
    const st = DB.get();
    const today = Calc.todayIso();
    const active = Calc.activeTx(st.transactions);
    const accIds = new Set(st.accounts.map(a => a.id));
    const netByMonth = Object.create(null);
    for (let i = 0; i < active.length; i++) {
      const t = active[i];
      if (!t.date || t.date > today) continue;
      const k = Calc.monthKey(t.date);
      let d = 0;
      if (accIds.has(t.accountId)) {
        if (Calc.IN_TYPES.includes(t.type)) d = Calc.safeAdd(d, t.amount, 'گردش نمودار سرمایه');
        else if (Calc.OUT_TYPES.includes(t.type) || t.type === 'transfer') d = Calc.safeSubtract(d, t.amount, 'گردش نمودار سرمایه');
      }
      if (t.type === 'transfer' && accIds.has(t.toAccountId)) d = Calc.safeAdd(d, t.amount, 'ورودی انتقال نمودار سرمایه');
      netByMonth[k] = Calc.safeAdd(netByMonth[k] || 0, d, 'تجمیع ماهانه نمودار سرمایه');
    }
    const todayMonth = Calc.monthKey(today);
    const openingByMonth = Object.create(null);
    let running = 0;
    for (let i = 0; i < st.accounts.length; i++) {
      const x = st.accounts[i];
      const op = x.opening || 0;
      if (!op) continue;
      if (x.openedAt && Calc.isValidIso(x.openedAt)) {
        if (x.openedAt > today) continue;
        const ok = Calc.monthKey(x.openedAt);
        openingByMonth[ok] = Calc.safeAdd(openingByMonth[ok] || 0, op, 'موجودی افتتاحیه نمودار سرمایه');
        if (!(ok in netByMonth)) netByMonth[ok] = 0;
      } else {
        running = Calc.safeAdd(running, op, 'مانده افتتاحیه نمودار سرمایه');
      }
    }
    const allKeys = Object.keys(netByMonth).filter(k => k <= todayMonth).sort();
    const sliceKeys = allKeys.slice(-n);
    const out = [];
    const wanted = new Set(sliceKeys);
    for (let i = 0; i < allKeys.length; i++) {
      const k = allKeys[i];
      running = Calc.safeAdd(running, Calc.safeAdd(openingByMonth[k] || 0, netByMonth[k] || 0, 'گردش ماهانه نمودار سرمایه'), 'مانده نمودار سرمایه');
      if (wanted.has(k)) out.push({ label: k, value: running });
    }
    return out;
  }

  function installmentStatus() {
    const m = {};
    Inst.all().forEach(c => c.installments.forEach(i => { const s = Inst.status(i); m[s] = (m[s] || 0) + 1; }));
    const TONE = { 'سررسید گذشته': 'bad', 'پرداخت شده': 'ok', 'پرداخت جزئی': 'warn', 'پرداخت نشده': 'pri', 'لغو شده': 'mut' };
    return Object.entries(m).map(([label, value]) => ({ label, value, tone: TONE[label] }));
  }

  function expenseShare() {
    const m = {};
    Calc.activeTx(DB.get().transactions).filter(t => t.type === 'expense').forEach(t => {
      const k = t.category || 'بدون دسته';
      m[k] = Calc.safeAdd(m[k] || 0, t.amount, 'جمع دسته‌بندی نمودار هزینه');
    });
    return Object.entries(m).map(([label, value]) => ({ label, value }));
  }

  return { donut, line, capitalSeries, installmentStatus, expenseShare };
})();


/* === js/dashboard.js === */
/* داشبورد: همه ارقام از داده‌های ثبت‌شده و فعال محاسبه می‌شوند */
const Dash = (() => {
  let range = 6;
  const setRange = n => { if ([3, 6, 12].includes(Number(n))) range = Number(n); };
  const getRange = () => range;
  function monthKeys(n) {
    const [jy, jm] = Calc.monthKey(Calc.todayIso()).split('/').map(Number);
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      let y = jy, m = jm - i;
      while (m <= 0) { m += 12; y--; }
      out.push(y + '/' + String(m).padStart(2, '0'));
    }
    return out;
  }
  function stats() {
    const s = DB.get(), cur = Calc.monthKey(Calc.todayIso());
    const today = Calc.todayIso();
    const active = Calc.activeTx(s.transactions).filter(t => t.date <= today);
    let inc = 0, exp = 0, mi = 0, me = 0;
    // یک پیمایش با محاسبهٔ یک‌بارهٔ کلید ماه، به‌جای چهار filter مستقل.
    for (const t of active) {
      if (t.type !== 'income' && t.type !== 'expense') continue;
      const isCurrentMonth = t.date && Calc.monthKey(t.date) === cur;
      if (t.type === 'income') {
        inc = Calc.safeAdd(inc, t.amount, 'جمع درآمد داشبورد');
        if (isCurrentMonth) mi = Calc.safeAdd(mi, t.amount, 'درآمد ماه جاری داشبورد');
      } else {
        exp = Calc.safeAdd(exp, t.amount, 'جمع هزینه داشبورد');
        if (isCurrentMonth) me = Calc.safeAdd(me, t.amount, 'هزینه ماه جاری داشبورد');
      }
    }
    const capital = Calc.safeSum(s.accounts, x => Accounts.balance(x), 'جمع موجودی داشبورد');
    const k = Inst.summary();
    const realizedProfit = Calc.safeSum(s.contracts, c => Inst.realized(c), 'جمع سود تحقق‌یافته');
    return { ...k, nw: Capital.summary(), capital, inc, exp, net: Calc.safeSubtract(inc, exp, 'خالص درآمد داشبورد'), mi, me, mnet: Calc.safeSubtract(mi, me, 'خالص ماهانه داشبورد'), realizedProfit };
  }
  const MK = new Map(); // تبدیل تاریخ تابع خالص است؛ نتیجه برای هر روز یک بار
  const monthOf = iso => MK.get(iso) || (MK.set(iso, Calc.monthKey(iso)), MK.get(iso));
  function monthly(n) {
    const today = Calc.todayIso();
    const byMonth = new Map();
    const active = Calc.activeTx(DB.get().transactions);
    for (let idx = 0; idx < active.length; idx++) {
      const t = active[idx];
      if (t.date > today) continue;
      const k = monthOf(t.date);
      let row = byMonth.get(k);
      if (!row) { row = { k, i: 0, e: 0 }; byMonth.set(k, row); }
      if (t.type === 'income') row.i = Calc.safeAdd(row.i, t.amount, 'درآمد ماهانه');
      else if (t.type === 'expense') row.e = Calc.safeAdd(row.e, t.amount, 'هزینه ماهانه');
    }
    return monthKeys(n).map(k => byMonth.get(k) || { k, i: 0, e: 0 });
  }
  /* مقایسه ماه جاری تا امروز با همان تعداد روز از ماه قبل */
  function compare() {
    const today = Calc.todayIso();
    const cur = Calc.monthKey(today), [y, m] = cur.split('/').map(Number);
    const prev = m === 1 ? (y - 1) + '/12' : y + '/' + String(m - 1).padStart(2, '0');
    const c = { i: 0, e: 0 }, p = { i: 0, e: 0 };
    const day = Number(Calc.isoToJ(today).slice(8)), monthEnd = day === Calc.monthDaysJ(y, m); // روز آخر ماه: کل ماه قبل
    const active = Calc.activeTx(DB.get().transactions);
    for (let idx = 0; idx < active.length; idx++) {
      const t = active[idx];
      if (t.date > today || (t.type !== 'income' && t.type !== 'expense')) continue;
      const k = Calc.monthKey(t.date);
      if (k === cur) { const key = t.type === 'income' ? 'i' : 'e'; c[key] = Calc.safeAdd(c[key], t.amount, 'مقایسه ماه جاری'); }
      else if (k === prev && (monthEnd || Number(Calc.isoToJ(t.date).slice(8)) <= day)) { const key = t.type === 'income' ? 'i' : 'e'; p[key] = Calc.safeAdd(p[key], t.amount, 'مقایسه ماه قبل'); }
    }
    return { cur: { ...c, n: Calc.safeSubtract(c.i, c.e, 'خالص ماه جاری') }, prev: { ...p, n: Calc.safeSubtract(p.i, p.e, 'خالص ماه قبل') }, prevKey: prev };
  }
  function categorySpend(monthCount = range) {
    const keys = new Set(monthKeys(monthCount));
    const map = new Map();
    for (const t of Calc.activeTx(DB.get().transactions)) {
      if (t.type !== 'expense' || !t.date || t.date > Calc.todayIso() || !keys.has(Calc.monthKey(t.date))) continue;
      const label = String(t.category || 'بدون دسته').slice(0, 80);
      map.set(label, Calc.safeAdd(map.get(label) || 0, t.amount, 'هزینه دسته داشبورد'));
    }
    return [...map].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  }
  function commitments(days = 30) {
    const today = Calc.todayIso(), end = Calc.addDays(today, days), out = [];
    const add = (date, title, amount, kind, page, act) => { if (date && date <= end && Number.isSafeInteger(amount) && amount > 0) out.push({ date, title, amount, kind: date < today ? 'معوق · ' + kind : kind, page, ...act }); };
    for (const c of Inst.all()) if (c.direction === 'pay') for (const i of (c.installments || [])) if (!i.cancelled) add(i.due, c.title + ' · قسط ' + i.n, Inst.rem(i), 'قسط', 'installments', { act: 'pay-inst', id: c.id, n: i.n });
    for (const d of Debts.all('pay')) add(d.due, d.party, Debts.rem(d), 'بدهی', 'debts', { act: 'pay-debt', id: d.id });
    for (const p of (DB.get().planned || [])) if (!p.done && p.kind === 'expense') add(p.date, p.title, p.amount, 'برنامه‌ریزی', 'calendar', { act: 'real-plan', id: p.id });
    for (const r of (DB.get().recurring || [])) {
      if (r.kind !== 'expense') continue;
      const day = r.day || (r.nextDate ? Number(Calc.isoToJ(r.nextDate).slice(8)) : 0);
      for (let d = r.nextDate, k = 0; d && d <= end && k < 600; d = Savings.nextDate(d, r.period, day), k++) add(d, r.title, r.amount, 'تکرارشونده', 'recurring', k ? null : { act: 'record-recurring', id: r.id }); // فقط دوره اول قابل ثبت است
    }
    out.sort((a, b) => a.date.localeCompare(b.date));
    return out;
  }
  return { stats, monthly, compare, setRange, getRange, categorySpend, commitments };
})();


/* === js/backup.js === */
/* پشتیبان JSON (با checksum و گزینه رمزنگاری AES-GCM)، بازیابی، خروجی CSV و داده دمو */
const Backup = (() => {
  const MAX_IMPORT_BYTES = 50 * 1024 * 1024; // حداکثر ۵۰ مگابایت (P1-6)
  const dl = (name, text, mime) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name;
    a.click();
    setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (_) {} }, 5000);
  };

  /* P0-1: پیاده‌سازی مشترک safeCsvCell از Calc */
  const safeCsvCell = Calc.safeCsvCell;

  async function sha256Hex(str) {
    if (typeof crypto === 'undefined' || !crypto.subtle || typeof crypto.subtle.digest !== 'function') return null;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(str)));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function buildBackupEnvelope(data) {
    const body = JSON.stringify(data);
    return { ...data, _checksum: Calc.fnv1a(body) };
  }

  async function buildBackupEnvelopeAsync(data) {
    const body = JSON.stringify(data);
    const sha = await sha256Hex(body);
    return sha ? { ...data, _checksumAlg: 'SHA-256', _checksum: sha } : { ...data, _checksum: Calc.fnv1a(body) };
  }

  function verifyChecksum(obj) {
    if (!obj || typeof obj !== 'object' || !obj._checksum) return true; // پشتیبان‌های قدیمی بدون checksum همچنان مجازند
    if (obj._checksumAlg === 'SHA-256') return true; // بررسی قطعی توسط verifyChecksumAsync انجام می‌شود
    const { _checksum, _checksumAlg, ...rest } = obj;
    const expected = Calc.fnv1a(JSON.stringify(rest));
    return _checksum === expected;
  }

  /* هشدارهای غیرمسدودکننده: پشتیبان قدیمی ممکن است checksum یا تراکنش پس‌انداز نداشته باشد */
  function warnings(raw, data) {
    const out = [];
    if (!raw || !raw._checksum) out.push('فایل checksum ندارد؛ سالم بودن آن قابل بررسی نیست');
    for (const g of (data && data.goals) || []) {
      const sum = (data.transactions || []).filter(t => t && t.goalOf === g.id && !t.voidedAt)
        .reduce((n, t) => n + (t.type === 'withdraw' ? t.amount : t.type === 'deposit' ? -t.amount : 0), 0);
      if (sum !== g.saved) out.push('مانده پس‌انداز «' + g.title + '» با تراکنش‌ها نمی‌خواند');
    }
    return out;
  }
  async function verifyChecksumAsync(obj) {
    if (!obj || typeof obj !== 'object' || !obj._checksum) return true;
    const { _checksum, _checksumAlg, ...rest } = obj;
    const body = JSON.stringify(rest);
    if (_checksumAlg === 'SHA-256') {
      const expected = await sha256Hex(body);
      return expected ? _checksum === expected : false;
    }
    return _checksum === Calc.fnv1a(body);
  }

  /* P1-6: پس از خروجی JSON موفق، settings.lastBackupAt ثبت می‌شود (در حالت قفل بدون خطا رد می‌شود) */
  const exportJSON = async () => {
    const data = DB.get();
    const env = await buildBackupEnvelopeAsync(data);
    dl('capital-backup-' + Calc.todayIso() + '.json', JSON.stringify(env), 'application/json');
    try {
      const info = DB.recoveryInfo ? DB.recoveryInfo() : {};
      if (!info.writeLocked && !info.storageUnavailable) {
        await DB.commitWithLock(s => { s.settings.lastBackupAt = new Date().toISOString(); });
      }
    } catch (err) { console.warn('ثبت تاریخ آخرین پشتیبان ناموفق بود:', err && err.message ? err.message : err); }
  };

  /* ذخیره مستقیم در فایل انتخابی کاربر (File System Access)؛ تاریخ پشتیبان فقط پس از نوشتن موفق ثبت می‌شود */
  const saveToFile = async () => {
    let handle;
    try {
      handle = await window.showSaveFilePicker({ id: 'capital-backup', suggestedName: 'capital-backup-' + Calc.todayIso() + '.json', types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] });
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
      throw err;
    }
    const env = await buildBackupEnvelopeAsync(DB.get());
    const writer = await handle.createWritable();
    await writer.write(JSON.stringify(env));
    await writer.close();
    const info = DB.recoveryInfo ? DB.recoveryInfo() : {};
    if (!info.writeLocked && !info.storageUnavailable) await DB.commitWithLock(s => { s.settings.lastBackupAt = new Date().toISOString(); });
    return true;
  };

  const exportCSV = () => {
    const rows = [['تاریخ', 'نوع', 'عنوان', 'دسته', 'حساب', 'مقصد', 'مبلغ', 'پیگیری', 'برچسب‌ها']]
      .concat(Tx.sorted(false).map(t => [Calc.isoToJ(t.date), Tx.LABEL[t.type], t.title, t.category || '', Accounts.name(t.accountId), t.toAccountId ? Accounts.name(t.toAccountId) : '', t.amount, t.ref || '', Array.isArray(t.tags) ? t.tags.join(' | ') : '']));
    dl('transactions.csv', '\uFEFF' + rows.map(r => r.map(safeCsvCell).join(',')).join('\n'), 'text/csv');
  };

  /* P1-5: خروجی JSON از رکوردهای قرنطینه برای بررسی/بازیابی دستی */
  const exportQuarantine = () => {
    const q = DB.get().quarantine || [];
    dl('capital-quarantine-' + Calc.todayIso() + '.json', JSON.stringify(q, null, 2), 'application/json');
  };

  /* P3-5: رمزنگاری و رمزگشایی اختیاری پشتیبان با Web Crypto (AES-GCM + PBKDF2) */
  async function encryptText(text, password) {
    if (!password || password.length < 8) throw new Error('رمز عبور باید حداقل ۸ کاراکتر باشد');
    if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('مرورگر از رمزنگاری Web Crypto پشتیبانی نمی‌کند');
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, keyMat, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
    const b64 = u8 => { let bin = ''; const step = 0x8000; for (let i = 0; i < u8.length; i += step) bin += String.fromCharCode.apply(null, u8.subarray(i, i + step)); return btoa(bin); };
    return JSON.stringify({ _encrypted: true, alg: 'AES-GCM-PBKDF2', iterations: 600000, salt: b64(salt), iv: b64(iv), data: b64(ct) }, null, 2);
  }
  async function decryptText(envelope, password) {
    if (!password) throw new Error('رمز عبور پشتیبان الزامی است');
    if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('مرورگر از رمزگشایی Web Crypto پشتیبانی نمی‌کند');
    if (!envelope || envelope.alg !== 'AES-GCM-PBKDF2') throw new Error('الگوریتم رمزگذاری پشتیبان پشتیبانی نمی‌شود');
    const iters = envelope.iterations == null ? 100000 : envelope.iterations;
    if (!Number.isSafeInteger(iters) || iters < 100000 || iters > 1000000) throw new Error('تعداد تکرار PBKDF2 در فایل پشتیبان نامعتبر یا ناامن است');
    const unb64 = s => { if (typeof s !== 'string' || !s.length) throw new Error('پارامتر رمزنگاری پشتیبان نامعتبر است'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
    const enc = new TextEncoder(), dec = new TextDecoder();
    const salt = unb64(envelope.salt), iv = unb64(envelope.iv), data = unb64(envelope.data);
    if (salt.length < 16 || iv.length !== 12 || data.length < 1) throw new Error('اندازه پارامترهای رمزنگاری پشتیبان نامعتبر است');
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' }, keyMat, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
      return dec.decode(pt);
    } catch (_) {
      throw new Error('رمز عبور نادرست است یا فایل پشتیبان دستکاری شده است');
    }
  }
  const exportEncryptedJSON = async password => {
    const raw = JSON.stringify(await buildBackupEnvelopeAsync(DB.get()));
    const enc = await encryptText(raw, password);
    dl('capital-backup-enc-' + Calc.todayIso() + '.json', enc, 'application/json');
    try {
      const info = DB.recoveryInfo ? DB.recoveryInfo() : {};
      if (!info.writeLocked && !info.storageUnavailable) {
        await DB.commitWithLock(s => { s.settings.lastBackupAt = new Date().toISOString(); });
      }
    } catch (err) { console.warn('ثبت تاریخ آخرین پشتیبان رمزنگاری‌شده ناموفق بود:', err && err.message ? err.message : err); }
  };

  const importJSON = async (file, password, preReadText) => {
    if (!file) throw new Error('فایلی انتخاب نشده است');
    if (file.size && file.size > MAX_IMPORT_BYTES) throw new Error('حجم فایل پشتیبان بیش از حد مجاز (۵۰ مگابایت) است');
    const text = typeof preReadText === 'string' ? preReadText : await file.text();
    const byteLen = typeof TextEncoder === 'function' ? new TextEncoder().encode(text).length : text.length;
    if (byteLen > MAX_IMPORT_BYTES) throw new Error('حجم فایل پشتیبان بیش از حد مجاز (۵۰ مگابایت) است');
    let obj;
    try { obj = JSON.parse(text); } catch (_) { throw new Error('فایل JSON معتبر نیست'); }
    if (obj && obj._encrypted) {
      const plain = await decryptText(obj, password);
      try { obj = JSON.parse(plain); } catch (_) { throw new Error('محتوای رمزگشایی‌شده معتبر نیست'); }
    }
    if (!(await verifyChecksumAsync(obj))) throw new Error('کنترل یکپارچگی (checksum) پشتیبان نامعتبر است؛ فایل ممکن است دستکاری یا ناقص باشد.');
    const warn = warnings(obj, obj && obj.data && typeof obj.data === 'object' ? obj.data : obj);
    if (warn.length && typeof document !== 'undefined' && !(await UI.confirm('هشدار سلامت پشتیبان', warn.slice(0, 6).join('\n'), 'با این حال بازیابی شود', true))) throw new Error('بازیابی لغو شد');
    if (obj && '_checksum' in obj) delete obj._checksum;
    if (obj && '_checksumAlg' in obj) delete obj._checksumAlg;
    // Snapshot اجباری: در صورت عدم تأیید نوشتن و read-back، دیتابیس فعلی دست‌نخورده می‌ماند.
    const snapshotSaved = await DB.saveAutoSnapshot(DB.get());
    if (snapshotSaved !== true) throw new Error('ذخیره و تأیید Snapshot پیش از بازیابی ناموفق بود؛ داده‌های فعلی تغییر نکردند.');
    const res = await DB.recoverWithLock(obj);
    try { if (DB.log) await DB.log('backup_import', 'بازیابی پشتیبان (' + (obj.transactions ? obj.transactions.length : 0) + ' تراکنش)'); } catch (_) {}
    return res;
  };

  return { MAX_IMPORT_BYTES, dl, safeCsvCell, buildBackupEnvelope, buildBackupEnvelopeAsync, verifyChecksum, warnings, verifyChecksumAsync, exportJSON, saveToFile, exportEncryptedJSON, exportCSV, exportQuarantine, importJSON };
})();


/* === js/ui.js === */
/* رابط ورودی: جداکننده سه‌رقمی خودکار مبالغ، انتخابگر تاریخ شمسی صفحه‌کلیدپذیر، و پنجره ورودی */
const UI = (() => {
  const MONEY = new Set(['amount', 'opening', 'total', 'prepay', 'profit', 'initial', 'current']);
  const DATES = new Set(['date', 'startDate', 'firstDue', 'from', 'to', 'due', 'payDate', 'dDate']);
  const NUM = new Set(['count', 'days', 'alertDays', 'dropPct']);
  const OPT = new Set(['from', 'to', 'due']);
  const e = Calc.esc;
  const ICON = {"home": "<path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/>", "plus": "<path d=\"M12 5v14M5 12h14\"/>", "swap": "<path d=\"M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4\"/>", "users": "<circle cx=\"9\" cy=\"8\" r=\"3.2\"/><path d=\"M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6\"/><path d=\"M16 5.5a3 3 0 010 5.8M18 14.5c1.8.8 3 2.6 3 5\"/>", "card": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path d=\"M3 10h18M7 15h3\"/>", "calendar": "<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15\" rx=\"3\"/><path d=\"M8 3v4M16 3v4M3.5 10h17\"/>", "bell": "<path d=\"M6 16V11a6 6 0 1112 0v5l1.5 2h-15L6 16z\"/><path d=\"M10 21h4\"/>", "chart": "<path d=\"M4 20V10M10 20V4M16 20v-7M3 21h18\"/>", "wallet": "<rect x=\"3\" y=\"6\" width=\"18\" height=\"13\" rx=\"3\"/><path d=\"M3 10h18\"/><circle cx=\"16.5\" cy=\"14.5\" r=\"1.2\"/>", "settings": "<path d=\"M4 7h10M18 7h2M4 17h2M10 17h10\"/><circle cx=\"16\" cy=\"7\" r=\"2\"/><circle cx=\"8\" cy=\"17\" r=\"2\"/>", "search": "<circle cx=\"11\" cy=\"11\" r=\"6.5\"/><path d=\"M20 20l-4-4\"/>", "menu": "<path d=\"M4 7h16M4 12h16M4 17h10\"/>", "arrowDown": "<path d=\"M12 4v16M6 14l6 6 6-6\"/>", "arrowUp": "<path d=\"M12 20V4M6 10l6-6 6 6\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19\"/>", "moon": "<path d=\"M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z\"/>", "download": "<path d=\"M12 4v11M7 11l5 5 5-5M5 20h14\"/>", "clock": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/>", "check": "<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>", "file": "<path d=\"M7 3h7l5 5v13H7z\"/><path d=\"M14 3v5h5M12 12v6M9 15h6\"/>", "trend": "<path d=\"M4 16l5-5 4 4 7-8M15 7h5v5\"/>", "lock": "<rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V7a4 4 0 018 0v4\"/>", "eye": "<path d=\"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>", "eyeOff": "<path d=\"M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8\"/><path d=\"M9.9 5.2A10.4 10.4 0 0112 5c6.5 0 10 7 10 7a16.8 16.8 0 01-3.2 4.2M6.2 6.2A16.8 16.8 0 002 12s3.5 7 10 7a10.4 10.4 0 005.1-1.3\"/>"};
  Object.assign(ICON, {
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    'alert-triangle': '<path d="M12 3 2 21h20zM12 10v5M12 18h.01"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    lightbulb: '<path d="M9 18h6M10 22h4M8 14a6 6 0 1 1 8 0l-1 2H9z"/>',
    dashboard: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    handshake: '<path d="m3 11 4-4 4 2 2-1 5 3-5 6-4-2-3 1z"/><path d="m7 7 3-3 4 1 3 3M10 13l4 4M13 11l4 3M17 7l4 4"/>',
    payments: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4M16 3l2 3"/>',
    account_balance: '<path d="m3 9 9-6 9 6M5 10v9M9 10v9M15 10v9M19 10v9M3 21h18M2 9h20"/>',
    repeat: '<path d="M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 0 1-2 2H3"/>',
    event: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18M8 14h3M8 17h3"/>',
    analytics: '<path d="M4 20V11M10 20V5M16 20v-8M22 20H2"/><path d="m4 8 6-4 6 5 5-6"/>'
  });
  const icon = (n, s) => `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="${s || 22}" height="${s || 22}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ''}</svg>`;

  /* نمایش ارقام فارسی (فقط نمایشی؛ روی عناصر data-latin، code و input اعمال نمی‌شود - P2-8) */
  const faStr = s => String(s).replace(/(\d),(?=\d{3}(?!\d))/g, '$1٬').replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const skipNode = n => {
    let cur = n && n.nodeType === 3 ? n.parentNode : n;
    while (cur && cur.nodeType === 1) {
      if (['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'INPUT'].includes(cur.nodeName)) return true;
      if (cur.dataset && cur.dataset.latin !== undefined) return true;
      cur = cur.parentNode;
    }
    return false;
  };
  function fa(root) {
    if (skipNode(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = [];
    while (w.nextNode()) L.push(w.currentNode);
    L.forEach(n => { if (!skipNode(n) && /\d/.test(n.nodeValue)) n.nodeValue = faStr(n.nodeValue); });
  }

  const p2 = n => String(n).padStart(2, '0');
  const fmtDigits = s => { const raw = Calc.latin(s); if (!/^[0-9,،٬\s]*$/.test(raw)) return null; return raw.replace(/[,،٬\s]/g, '').replace(/\B(?=(\d{3})+$)/g, ','); };
  function fmtInput(el) {
    const pos = el.selectionStart == null ? el.value.length : el.selectionStart;
    const f = fmtDigits(el.value);
    if (f === null) { el.setCustomValidity('فقط عدد صحیح مجاز است؛ اعشار و علامت منفی پذیرفته نمی‌شود.'); el.setAttribute('aria-invalid', 'true'); return; }
    el.setCustomValidity(''); el.removeAttribute('aria-invalid');
    const left = Calc.latin(el.value.slice(0, pos)).replace(/[^0-9]/g, '').length;
    el.value = faStr(f); let i = 0, c = 0;
    if (left > 0) for (i = 0; i < f.length; i++) { if (/\d/.test(f[i])) c++; if (c === left) { i++; break; } }
    try { el.setSelectionRange(i, i); } catch (_) {}
  }

  function enhance(root) {
    root.querySelectorAll('input').forEach(el => {
      const k = el.dataset.kind || (MONEY.has(el.name) ? 'money' : (DATES.has(el.name) || DATES.has(el.id)) ? 'date' : '');
      if (k === 'money') {
        el.dataset.money = '1'; el.inputMode = 'numeric'; el.autocomplete = 'off';
        if (el.value) { const f = fmtDigits(el.value); if (f !== null) el.value = faStr(f); }
      }
      if (k === 'date') {
        el.readOnly = true;
        if (el.value) el.value = faStr(el.value);
        el.dataset.date = '1';
        el.classList.add('cursor-pointer');
        if (OPT.has(el.name) || el.dataset.optional) el.dataset.optional = '1';
        if (!el.placeholder) el.placeholder = 'انتخاب تاریخ (Enter یا کلیک)';
      }
      if (NUM.has(el.name) && !el.dataset.kind) {
        el.dataset.fa = '1'; el.inputMode = 'numeric';
        if (el.value) el.value = faStr(el.value);
      }
    });
    tables(root);
  }

  function tables(root) {
    root.querySelectorAll('table').forEach(t => {
      const r0 = t.rows[0];
      if (!r0 || !r0.querySelector('th')) return;
      const h = [...r0.cells].map(c => c.textContent.trim());
      t.classList.add('rt');
      const card = t.closest('.card');
      if (card) card.classList.add('table-card');
      [...t.rows].slice(1).forEach(r => [...r.cells].forEach((c, i) => { c.dataset.l = h[i] || ''; }));
    });
  }

  /* P2-2: شمارنده قفل اسکرول تا بستن مودال تودرتو (مثل انتخابگر تاریخ داخل ask) قفل والد را باز نکند */
  let lockCount = 0;
  function lockScroll() {
    lockCount++;
    if (lockCount === 1) {
      document.body.dataset.scrollLock = '1';
      document.body.classList.add('no-scroll');
    }
  }
  function unlockScroll() {
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      delete document.body.dataset.scrollLock;
      document.body.classList.remove('no-scroll');
    }
  }

  function trapFocus(container) {
    const focusable = () => [...container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled && el.offsetParent !== null);
    container.addEventListener('keydown', ev => {
      if (ev.key !== 'Tab') return;
      const list = focusable();
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    });
  }

  function pick(el) {
    const tj = Calc.toJalali(...Calc.todayIso().split('-').map(Number)), iso = Calc.jToIso(el.value);
    const sj = iso ? Calc.toJalali(...iso.split('-').map(Number)) : null;
    let y = sj ? sj[0] : tj[0], m = sj ? sj[1] : tj[1];
    const ov = document.createElement('div');
    ov.className = 'ov pkov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'انتخاب تاریخ');
    lockScroll();
    document.body.appendChild(ov);
    trapFocus(ov);
    const prevFocus = document.activeElement;
    const closePick = () => { ov.remove(); unlockScroll(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (_) {} };
    ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closePick(); } });
    const set = (yy, mm, dd) => { el.value = faStr(yy + '/' + p2(mm) + '/' + p2(dd)); el.dispatchEvent(new Event('change', { bubbles: true })); closePick(); };
    function draw() {
      const g = Cal.grid(y, m), years = [];
      for (let i = tj[0] - 20; i <= tj[0] + 10; i++) years.push(i);
      if (!years.includes(y)) years.push(y);
      ov.innerHTML = `<div class="pk"><div class="flex-row-sm"><button type="button" data-a="prev" aria-label="ماه قبل">›</button><select data-a="m" aria-label="ماه">${Cal.MN.map((n, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${n}</option>`).join('')}</select><select data-a="y" aria-label="سال">${years.sort((a, b) => a - b).map(v => `<option value="${v}" ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select><button type="button" data-a="next" aria-label="ماه بعد">‹</button></div>
      <div class="g">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map(h => `<small class="text-center">${h}</small>`).join('')}${'<span></span>'.repeat(g.offset)}${g.days.map(d => `<button type="button" data-d="${d.d}" aria-label="${y}/${p2(m)}/${p2(d.d)}" aria-pressed="${!!(sj && sj[0] === y && sj[1] === m && sj[2] === d.d)}" class="${sj && sj[0] === y && sj[1] === m && sj[2] === d.d ? 'on' : ''} ${d.iso === Calc.todayIso() ? 'td' : ''}">${d.d}</button>`).join('')}</div>
      <div class="flex-row-sm"><button type="button" data-a="today">امروز</button> ${el.dataset.optional ? '<button type="button" data-a="clear">پاک کردن</button>' : ''}<button type="button" data-a="close">بستن</button></div></div>`;
    }
    ov.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (ev.target === ov) return closePick(); if (!b) return;
      if (b.dataset.d) return set(y, m, +b.dataset.d);
      const a = b.dataset.a;
      if (a === 'prev') { m--; if (m < 1) { m = 12; y--; } } else if (a === 'next') { m++; if (m > 12) { m = 1; y++; } }
      else if (a === 'today') return set(tj[0], tj[1], tj[2]);
      else if (a === 'clear') { el.value = ''; el.dispatchEvent(new Event('change', { bubbles: true })); return closePick(); }
      else if (a === 'close') return closePick();
      draw();
    });
    ov.addEventListener('change', ev => { if (ev.target.dataset.a === 'm') m = +ev.target.value; if (ev.target.dataset.a === 'y') y = +ev.target.value; draw(); });
    draw();
    setTimeout(() => { const f = ov.querySelector('button,select'); if (f) f.focus(); }, 30);
  }

  const groupFields = (fields, html) => {
    const opt = f => /اختیاری/.test(f.label), main = fields.filter(f => !opt(f)), extra = fields.filter(opt);
    if (!main.length || !extra.length) return fields.map(html).join('');
    return main.map(html).join('') + `<details class="more"${extra.some(f => f.value) ? ' open' : ''}><summary>بیشتر (اختیاری)</summary>${extra.map(html).join('')}</details>`;
  };

  function ask(title, fields, submit, next) {
    return new Promise(res => {
      const ov = document.createElement('div');
      ov.className = 'ov';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.setAttribute('aria-labelledby', 'ask-title');
      const prevFocus = document.activeElement;
      let busy = false;
      const closeAsk = () => { ov.remove(); unlockScroll(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (_) {} };
      ov.innerHTML = `<form class="pk" role="document" novalidate><div class="grab"></div><b id="ask-title">${e(title)}</b>${groupFields(fields, fl => `<label>${fl.kind === 'money' ? `<span>${e(fl.label)} <small>(${e((typeof DB !== 'undefined' && DB.get().settings.unit) || 'تومان')})</small></span>` : e(fl.label)}${fl.kind === 'select' ? `<select ${fl.optional ? '' : 'aria-required="true" '}name="${e(fl.name)}" aria-label="${e(fl.label)}">${fl.options.map(o => `<option value="${e(o[0])}"${String(o[0]) === String(fl.value ?? '') ? ' selected' : ''}>${e(o[1])}</option>`).join('')}</select>` : `<input ${fl.optional ? '' : 'aria-required="true" '}name="${e(fl.name)}" ${fl.kind === 'password' ? 'type="password"' : ''} data-kind="${fl.kind || 'text'}" ${fl.optional ? 'data-optional="1"' : ''} value="${e(String(fl.value ?? ''))}" aria-label="${e(fl.label)}">`}</label>${fl.kind === 'money' ? '<div class="amt-chips"><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="100000">+۱۰۰٬۰۰۰</button><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="500000">+۵۰۰٬۰۰۰</button><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="1000000">+۱٬۰۰۰٬۰۰۰</button></div>' : ''}`)}<div class="ask-error" role="alert" hidden></div><div class="modal-actions"><button type="submit" class="p flex-1">${/^(پرداخت|تسویه)/.test(title) ? 'پرداخت' : /^(ثبت|افزودن)/.test(title) ? 'ثبت' : 'تأیید'}</button>${next ? '<button type="submit" data-next>ثبت و بعدی</button>' : ''}<button type="button" data-x>انصراف</button></div></form>`;
      ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); if (busy) return; closeAsk(); res(null); } });
      lockScroll(); document.body.appendChild(ov); trapFocus(ov); enhance(ov);
      const f = ov.querySelector('form'), errBox = f.querySelector('.ask-error'), first = f.querySelector('input:not([data-date]),select');
      const clearErr = el => { if (el) el.removeAttribute('aria-invalid'); if (errBox) { errBox.hidden = true; errBox.textContent = ''; } };
      f.addEventListener('input', ev => clearErr(ev.target));
      f.addEventListener('change', ev => clearErr(ev.target));
      const showErr = (el, msg) => {
        if (errBox) { errBox.textContent = msg; errBox.hidden = false; }
        if (el) { const more = el.closest('details'); if (more) more.open = true; el.setAttribute('aria-invalid', 'true'); try { el.focus(); } catch (_) {} }
      };
      if (first) first.focus();
      const done = v => { closeAsk(); res(v); };
      f.onsubmit = ev => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(f));
        for (const fl of fields) {
          const el = f.elements[fl.name];
          const raw = String(data[fl.name] == null ? '' : data[fl.name]).trim();
          const isOpt = !!fl.optional;
          if (fl.kind === 'select') {
            if (!isOpt && !raw) return showErr(el, `لطفاً «${fl.label}» را انتخاب کنید.`);
            continue;
          }
          if (!raw) {
            if (isOpt) continue;
            return showErr(el, `لطفاً «${fl.label}» را پر کنید.`);
          }
          if (fl.kind === 'money') {
            const n = Calc.parseMoney(raw);
            if (!Number.isSafeInteger(n) || n < 0 || (!fl.allowZero && n <= 0)) {
              return showErr(el, `مقدار «${fl.label}» باید عدد صحیح معتبر باشد.`);
            }
          } else if (fl.kind === 'date') {
            const iso = Calc.jToIso(raw);
            if (!iso || !Calc.isValidIso(iso)) return showErr(el, `تاریخ «${fl.label}» نامعتبر است.`);
          }
        }
        if (ev.submitter && ev.submitter.hasAttribute('data-next')) data.again = true;
        if (!submit) return done(data);
        if (busy) return;
        busy = true;
        Promise.resolve().then(() => submit(data)).then(
          () => { busy = false; done(data); },
          err => { busy = false; showErr(null, (err && err.message) || 'عملیات ناموفق بود'); });
      };
      ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.dataset.x !== undefined) { if (!busy) done(null); } });
    });
  }

  if (typeof document !== 'undefined') {
    const conv = n => { if (n.nodeType === 3) { if (!skipNode(n) && /\d/.test(n.nodeValue)) n.nodeValue = faStr(n.nodeValue); } else if (n.nodeType === 1) fa(n); };
    const _faObs = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(conv)));
    ['view', 'toast', 'bell', 'tabs'].forEach(id => { const el = document.getElementById(id); if (el) _faObs.observe(el, { childList: true, subtree: true }); });
    _faObs.observe(document.body, { childList: true });
    conv(document.body);
    document.addEventListener('input', ev => { const t = ev.target; if (t.dataset && t.dataset.fa) { const p = t.selectionStart; t.value = faStr(t.value); try { t.setSelectionRange(p, p); } catch (_) {} } });
    document.addEventListener('input', ev => { if (ev.target.matches && ev.target.matches('input[data-money]')) fmtInput(ev.target); });
    document.addEventListener('click', ev => { const el = ev.target.closest && ev.target.closest('input[data-date]'); if (el) { ev.preventDefault(); pick(el); } });
    /* P2-1: باز کردن انتخابگر تاریخ با کلیدهای Enter یا Space */
    document.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      const el = ev.target.closest && ev.target.closest('input[data-date]');
      if (el) { ev.preventDefault(); pick(el); }
    });
  }

  function confirm(title, message, okLabel = 'تأیید', danger = false) {
    return new Promise(res => {
      const ov = document.createElement('div');
      ov.className = 'ov';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.setAttribute('aria-labelledby', 'confirm-title');
      const prevFocus = document.activeElement;
      const close = v => { ov.remove(); unlockScroll(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (_) {} res(v); };
      ov.innerHTML = `<div class="pk" role="document"><div class="grab"></div><b id="confirm-title">${e(title)}</b>
        <p class="confirm-msg">${e(message)}</p>
        <div class="modal-actions"><button type="button" class="${danger ? 'd' : 'p'} flex-1" data-ok>${e(okLabel)}</button>
        <button type="button" class="flex-1" data-x>انصراف</button></div></div>`;
      lockScroll();
      document.body.appendChild(ov);
      trapFocus(ov);
      ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); close(false); } });
      ov.addEventListener('click', ev => {
        if (ev.target === ov || ev.target.dataset.x !== undefined) close(false);
        if (ev.target.dataset.ok !== undefined) close(true);
      });
      const btn = ov.querySelector('[data-ok]'); if (btn) btn.focus();
    });
  }

  const toastQueue = [];
  let toastBusy = false;
  function toast(msg, ms = 2800, isError = false) {
    toastQueue.push({ msg: String(msg), ms, isError, actionLabel: null, onAction: null });
    if (!toastBusy) drainToast();
  }
  function toastAction(msg, actionLabel, onAction, ms = 6000) {
    toastQueue.push({ msg: String(msg), ms, isError: false, actionLabel: String(actionLabel || ''), onAction });
    if (!toastBusy) drainToast();
  }
  function drainToast() {
    if (!toastQueue.length) { toastBusy = false; return; }
    toastBusy = true;
    const { msg, ms, isError, actionLabel, onAction } = toastQueue.shift();
    const t = document.getElementById('toast');
    if (!t) { toastBusy = false; return; }
    t.setAttribute('role', isError ? 'alert' : 'status');
    t.textContent = msg;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      t.classList.remove('toast-visible');
      setTimeout(drainToast, 200);
    };
    const timer = setTimeout(close, ms);
    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = actionLabel;
      btn.onclick = () => {
        clearTimeout(timer);
        close();
        try { onAction(); } catch (err) { console.warn('toast action failed:', err); }
      };
      t.appendChild(document.createTextNode(' '));
      t.appendChild(btn);
    }
    t.classList.add('toast-visible');
  }

  function statusChip(text) {
    const t = String(text || '');
    let cls = 'chip-muted';
    if (/پرداخت شده|وصول شده|تسویه/.test(t)) cls = 'chip-ok';
    else if (/سررسید گذشته|معوق/.test(t)) cls = 'chip-bad';
    else if (/جزئی/.test(t)) cls = 'chip-warn';
    else if (/لغو|ابطال/.test(t)) cls = 'chip-muted';
    return `<span class="st ${cls}">${e(t)}</span>`;
  }

  return { fmtDigits, faStr, fa, icon, enhance, ask, pick, confirm, toast, toastAction, statusChip, lockScroll, unlockScroll, trapFocus };
})();


/* === js/app.js === */
/* مسیریابی و رندر صفحات — بدون inline style و فقط با data-action صریح */
const $ = s => document.querySelector(s);
const esc = Calc.esc;
const toast = (...a) => UI.toast(...a);
const money = n => document.body.classList.contains('privacy-on') ? '••••' : (n < 0 ? Calc.fmtSigned(n) : Calc.fmt(n)) + ' ' + esc(DB.get().settings.unit || 'تومان');
const safe = async fn => { try { await fn(); } catch (e) {
  const msg = e && e.message ? e.message : 'عملیات انجام نشد';
  UI.toast(msg, 6000, true);
  const f = document.activeElement && document.activeElement.closest && document.activeElement.closest('#view form');
  if (f) { let p = f.querySelector('.form-err'); if (!p) { p = f.appendChild(document.createElement('p')); p.className = 'form-err neg'; p.setAttribute('role', 'alert'); f.addEventListener('input', () => p.remove(), { once: true }); } p.textContent = msg; }
} };

const THEME_KEY = 'capital-manager-theme';
const APP_NAME = 'Capital Manager | مدیریت سرمایه';
const PIN_KEY = 'capital-manager-pin-v1';
const ERR_LOG_KEY = 'capital-manager-errors';
const PIN_LOCK_KEY = 'capital-manager-pin-lock';

let page = 'dashboard', q = '';
let EDIT = null, TXPAGE = 0, TXPAGE_SIZE = 50, TXF = { type: '', accountId: '', sort: 'newest', minAmt: '', maxAmt: '', from: '', to: '' };
let SHOW_ARCHIVED_ACC = false, SHOW_VOIDED = false;
let openC = null;
let RF = { id: 'income', from: '', to: '', type: '', category: '', accountId: '', party: '', status: '' }, lastRes = null;
const _j = Calc.toJalali(...Calc.todayIso().split('-').map(Number));
let CAL = { y: _j[0], m: _j[1], sel: Calc.todayIso() };
let pinUnlocked = false;
let swWaiting = null;

/* P2-9: مدیریت تم در کلید جداگانه (بدون commit مالی و بدون افزایش rev) */
const darkQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function themePref() {
  try { return localStorage.getItem(THEME_KEY); } catch (_) { return null; }
}
function getTheme() {
  const saved = themePref();
  if (saved === 'system') return darkQuery && darkQuery.matches ? 'dark' : 'light';
  if (saved === 'dark' || saved === 'light' || saved === 'hc') return saved;
  // مهاجرت یک‌باره از settings.theme نسخه‌های قدیمی؛ پس از آن THEME_KEY تنها مرجع تم است.
  const legacy = DB.get().settings.theme;
  const migrated = legacy === 'dark' || legacy === 'hc' ? legacy : 'light';
  try { localStorage.setItem(THEME_KEY, migrated); } catch (err) { console.warn('theme preference migration failed:', err); }
  return migrated;
}
function setThemePreference(choice) {
  if (!['light', 'dark', 'hc', 'system'].includes(choice)) throw new Error('ترجیح ظاهری نامعتبر است');
  try { localStorage.setItem(THEME_KEY, choice); }
  catch (err) { throw new Error('ذخیره ترجیح ظاهری در این مرورگر ممکن نیست: ' + (err && err.message || err)); }
  applyTheme(getTheme());
}
function applyTheme(t) {
  const theme = t === 'hc' ? 'hc' : t === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  const tb = document.getElementById('themeBtn');
  if (tb) {
    tb.innerHTML = UI.icon(theme === 'dark' || theme === 'hc' ? 'sun' : 'moon', 20);
    const mode = themePref() === 'system' ? 'هماهنگ با سیستم' : theme === 'dark' ? 'تیره' : theme === 'hc' ? 'کنتراست بالا' : 'روشن';
    tb.title = `قالب فعلی: ${mode}؛ برای تغییر کلیک کنید`;
    tb.setAttribute('aria-label', tb.title);
  }
  const meta = document.getElementById('themeColorMeta');
  if (meta) meta.setAttribute('content', theme === 'hc' ? '#000000' : theme === 'dark' ? '#111318' : '#F7F8FC');
}
function toggleTheme() {
  const pref = themePref() || getTheme();
  const choice = pref === 'light' ? 'dark' : pref === 'dark' ? 'system' : 'light';
  setThemePreference(choice);
  if (UI.toast) UI.toast('قالب: ' + { light: 'روشن', dark: 'تیره', system: 'هماهنگ با سیستم' }[choice]);
}
if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', () => { if (themePref() === 'system') applyTheme(getTheme()); });

/* P2-11: ثبت محلی خطاها بدون بلعیدن آن‌ها */
function recordError(kind, msg) {
  try {
    const vaultOn = typeof Vault !== 'undefined' && Vault.active && Vault.active();
    const safeMsg = vaultOn ? '[مخفی — رمزنگاری داده‌ها فعال است]' : String(msg || '').slice(0, 300);
    const list = JSON.parse(localStorage.getItem(ERR_LOG_KEY) || '[]');
    list.push({ at: new Date().toISOString(), kind, msg: safeMsg });
    localStorage.setItem(ERR_LOG_KEY, JSON.stringify(list.slice(-30)));
  } catch (_) {}
}

/* P3-5: قفل اختیاری PIN با Web Crypto (PBKDF2 SHA-256) */
function getPinRecord() {
  try { const raw = localStorage.getItem(PIN_KEY); return raw ? JSON.parse(raw) : null; }
  catch (_) { return null; }
}
function recordPinFailure() {
  const fails = (Number(localStorage.getItem(PIN_LOCK_KEY + '-n')) || 0) + 1;
  localStorage.setItem(PIN_LOCK_KEY + '-n', String(fails % 5));
  if (fails >= 5) {
    const level = Math.min(Number(localStorage.getItem(PIN_LOCK_KEY + '-l')) || 0, 6);
    localStorage.setItem(PIN_LOCK_KEY + '-l', String(level + 1));
    const lockSecs = 30 * 2 ** level;
    const until = Date.now() + lockSecs * 1000;
    localStorage.setItem(PIN_LOCK_KEY, String(until));
    return { locked: true, lockSecs, until, remaining: 0 };
  }
  return { locked: false, lockSecs: 0, until: 0, remaining: 5 - fails };
}
function clearPinFailures() {
  localStorage.removeItem(PIN_LOCK_KEY + '-n');
  localStorage.removeItem(PIN_LOCK_KEY + '-l');
  localStorage.removeItem(PIN_LOCK_KEY);
}
async function hashPin(pin, saltHex, iter = 600000) {
  const enc = new TextEncoder();
  const salt = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g).map(b => parseInt(b, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, keyMat, 256);
  const hashHex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  const outSalt = [...salt].map(b => b.toString(16).padStart(2, '0')).join('');
  return { salt: outSalt, hash: hashHex, iter };
}
function showLockScreen() {
  if (document.getElementById('pinLock')) return;
  const ov = document.createElement('div');
  ov.id = 'pinLock';
  // پس‌زمینه تا زمان باز شدن قفل از دسترس صفحه‌خوان و کیبورد خارج می‌شود
  const behind = [...document.body.children].filter(e => !e.inert && e.id !== 'toast');
  behind.forEach(e => { e.inert = true; });
  const removeLock = ov.remove.bind(ov);
  ov.remove = () => { behind.forEach(e => { e.inert = false; }); removeLock(); };
  ov.className = 'lock-screen';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-labelledby', 'pin-title');
  ov.innerHTML = `<form class="pk" id="pinForm">
    <b id="pin-title">قفل برنامه</b>
    <p class="confirm-msg">برای باز کردن «مدیریت سرمایه» پین خود را وارد کنید.</p>
    <label>رمز پین<input name="pin" type="password" inputmode="text" autocomplete="off" required></label>
    <p class="pin-error" id="pinError" role="alert" aria-live="assertive"></p>
    <div class="modal-actions"><button type="submit" class="p flex-1">ورود</button></div>
    <p class="info-note">توجه: هش پین در همین مرورگر ذخیره می‌شود و جایگزین امنیت سیستم‌عامل نیست.</p>
  </form>`;
  let pinFails = Number(localStorage.getItem(PIN_LOCK_KEY + '-n')) || 0;
  let pinLockUntil = Number(localStorage.getItem(PIN_LOCK_KEY)) || 0;
  let lockTimer = null;
  UI.lockScroll();
  document.body.appendChild(ov);
  UI.trapFocus(ov);
  const errEl = ov.querySelector('#pinError');
  const pinInp = ov.querySelector('input[name="pin"]');
  const showPinErr = msg => {
    if (errEl) errEl.textContent = msg;
    if (pinInp) pinInp.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };
  const startCountdown = () => {
    clearInterval(lockTimer);
    lockTimer = setInterval(() => {
      const left = Math.ceil((pinLockUntil - Date.now()) / 1000);
      if (left <= 0) { clearInterval(lockTimer); showPinErr(''); }
      else showPinErr(`ورود قفل است؛ لطفاً ${left} ثانیه دیگر تلاش کنید`);
    }, 500);
  };
  ov.querySelector('#pinForm').onsubmit = async ev => {
    ev.preventDefault();
    if (Date.now() < pinLockUntil) {
      const secs = Math.ceil((pinLockUntil - Date.now()) / 1000);
      const msg = `تلاش‌های زیاد؛ لطفاً ${secs} ثانیه صبر کنید`;
      showPinErr(msg); toast(msg);
      return;
    }
    const pin = new FormData(ev.target).get('pin') || '';
    const rec = getPinRecord();
    if (!rec) { clearInterval(lockTimer); ov.remove(); UI.unlockScroll(); pinUnlocked = true; render(); return; }
    try {
      const check = await hashPin(String(pin), rec.salt, rec.iter || 310000);
      if (check.hash === rec.hash) {
        clearInterval(lockTimer);
        clearPinFailures();
        pinUnlocked = true;
        ov.remove();
        UI.unlockScroll();
        render();
      } else {
        const res = recordPinFailure();
        if (res.locked) {
          pinLockUntil = res.until;
          const msg = `۵ تلاش ناموفق؛ ورود به مدت ${res.lockSecs} ثانیه قفل شد`;
          showPinErr(msg); toast(msg); startCountdown();
        } else {
          const msg = `پین نادرست است (${res.remaining} تلاش باقی‌مانده)`;
          showPinErr(msg); toast(msg);
        }
      }
    } catch (_) {
      showPinErr('خطا در بررسی پین');
      toast('خطا در بررسی پین');
    }
  };
  if (Date.now() < pinLockUntil) startCountdown();
  const inp = ov.querySelector('input');
  if (inp) inp.focus();
}

async function askOldPin() {
  const rec = getPinRecord();
  if (!rec) return true;
  if (Date.now() < Number(localStorage.getItem(PIN_LOCK_KEY))) throw new Error('کمی بعد دوباره تلاش کنید');
  const r = await UI.ask('تأیید پین فعلی', [{ name: 'old', label: 'پین فعلی', kind: 'password' }]);
  if (!r) return false;
  if ((await hashPin(r.old, rec.salt, rec.iter || 310000)).hash !== rec.hash) {
    const res = recordPinFailure();
    if (res.locked) throw new Error(`پین فعلی نادرست است؛ ورود به مدت ${res.lockSecs} ثانیه قفل شد`);
    throw new Error(`پین فعلی نادرست است (${res.remaining} تلاش باقی‌مانده)`);
  }
  clearPinFailures();
  return true;
}
/* قفل خودکار پس از ۵ دقیقه بیکاری یا ماندن در پس‌زمینه */
let lastActive = Date.now(), idleWarned = false;
const checkIdle = () => {
  const lockedMode = (pinUnlocked && getPinRecord()) || Vault.active();
  if (!lockedMode) return;
  const elapsed = Date.now() - lastActive;
  if (elapsed > 300000) {
    // در حالت فقط-پین پیش‌نویس فرم‌ها ذخیره می‌شود تا کاربر داده تایپ‌شده را از دست ندهد
    if (!Vault.active() && typeof snapshotForms === 'function') {
      try { sessionStorage.setItem('capital-manager-draft-forms', JSON.stringify(snapshotForms())); } catch (_) {}
    }
    location.reload();
  }
  else if (elapsed > 270000 && !idleWarned) { idleWarned = true; toast('برنامه پس از ۳۰ ثانیه بیکاری به‌صورت خودکار قفل می‌شود.'); }
};
['pointerdown', 'keydown', 'input', 'scroll'].forEach(ev => document.addEventListener(ev, () => { checkIdle(); lastActive = Date.now(); idleWarned = false; }, true));
document.addEventListener('visibilitychange', checkIdle);
setInterval(checkIdle, 15000);

const fd = f => Object.fromEntries(new FormData(f));
const accOpts = (includeArchived = false) => Accounts.all(includeArchived).map(a => `<option value="${esc(a.id)}">${esc(a.name)}${a.archived ? ' (بایگانی)' : ''}</option>`).join('');
const accList = () => Accounts.active().map(a => [a.id, a.name]);
const jNow = () => Calc.isoToJ(Calc.todayIso());

const APP_VERSION = '68.4.0';
const DEV_EMAIL = 'alinoory896@gmail.com';

function nav() {
  const ic = { dashboard: 'dashboard', transactions: 'receipt', debts: 'handshake', installments: 'payments', capital: 'account_balance', budget: 'payments', calendar: 'event', recurring: 'repeat', notifications: 'bell', reports: 'analytics', accounts: 'wallet', settings: 'settings', about: 'info' };
  const link = k => `<a class="${k === page ? 'on' : ''}" href="#${k}"${k === page ? ' aria-current="page"' : ''} data-action="go" data-id="${k}">${UI.icon(ic[k], 20)}${PAGES[k]}</a>`;
  const groups = [['روزمره', ['dashboard', 'transactions']], ['تعهدات', ['installments', 'debts', 'recurring', 'calendar']], ['سرمایه و تحلیل', ['accounts', 'budget', 'capital', 'reports', 'notifications']], ['سیستم', ['settings', 'about']]];
  const grouped = groups.flatMap(g => g[1]);
  groups[3][1].unshift(...Object.keys(PAGES).filter(k => !grouped.includes(k)));
  $('#nav').innerHTML = groups.map(([title, keys]) => `<small class="nav-group">${title}</small>` + keys.filter(k => PAGES[k]).map(link).join('')).join('');
  $('#appName').textContent = 'مدیریت سرمایه';
  if ($('#menuBtn')) $('#menuBtn').innerHTML = UI.icon('menu', 22);
  $('#tabs').innerHTML = [['dashboard', 'home', 'خانه'], ['transactions', 'receipt', 'تراکنش'], ['gap'], ['installments', 'payments', 'تعهدات'], ['accounts', 'wallet', 'دارایی']]
    .map(t => t[0] === 'gap' ? '<span class="gap"></span>' : `<a class="${t[0] === page || (GROUPS[t[0]] || []).includes(page) ? 'on' : ''}" href="${t[0] === 'menu' ? '#' : ('#' + t[0])}"${t[0] === page ? ' aria-current="page"' : ''} data-action="${t[0] === 'menu' ? 'menu' : 'go'}" data-id="${t[0]}">${UI.icon(t[1], 22)}<span>${t[2]}</span></a>`).join('');
}

/* P3-3: pushState برای تغییر صفحه و حفظ تاریخچه مرورگر */
function go(p, focusHeading = true) {
  if (!PAGES[p] && p !== 'search') p = 'dashboard';
  if (p === 'search' && page !== 'search') window.lastPage = page;
  page = p;
  ACC_VIEW = null;
  if (p !== 'search') {
    q = '';
    if ($('#search')) $('#search').value = '';
    if (typeof syncSearchClear === 'function') syncSearchClear();
  }
  closeMenu();
  const targetHash = p === 'search' ? '#search' : '#' + p;
  if (location.hash !== targetHash) {
    try { history.pushState({ page: p }, '', targetHash); } catch (_) { try { location.hash = targetHash; } catch (__) {} }
  }
  render({ focusHeading });
}
window.addEventListener('popstate', ev => {
  const open = [...document.querySelectorAll('.ov')].pop();
  if (open) {
    // بازگشت فقط پنجره را می‌بندد؛ صفحه فعلی بدون افزودن ورودی تکراری تاریخچه حفظ می‌شود
    open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    if (location.hash !== '#' + page) {
      try { history.replaceState({ page }, '', '#' + page); } catch (_) {}
    }
    return;
  }
  const h = (location.hash || '#dashboard').slice(1);
  if ((PAGES[h] || h === 'search') && h !== page) { page = h; render({ focusHeading: true }); }
});
window.addEventListener('hashchange', () => {
  const h = (location.hash || '#dashboard').slice(1);
  if ((PAGES[h] || h === 'search') && h !== page) { page = h; render({ focusHeading: true }); }
});


const shw = n => document.body.classList.contains('privacy-on') ? '••••' : Calc.fmt(n);


/* === js/views.js === */
/* نمودار میله‌ای ماهانه با SVG بدون inline style (P2-12) */
function monthlyBarSvg(m) {
  if (!m.length) return '<small>داده‌ای نیست</small>';
  const mx = Math.max(1, ...m.flatMap(x => [x.i, x.e]));
  const w = 420, h = 140, padB = 22, barArea = h - padB - 10;
  const slot = w / m.length, bw = Math.min(22, slot * 0.34);
  const bars = m.map((x, idx) => {
    const cx = idx * slot + slot / 2;
    const ih = x.i ? Math.max(2, Math.round((x.i / mx) * barArea)) : 0;
    const eh = x.e ? Math.max(2, Math.round((x.e / mx) * barArea)) : 0;
    const month = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'][Number(x.k.split(/[\\/-]/)[1]) - 1] || x.k;
    const info = esc(month + ': درآمد ' + shw(x.i) + '، هزینه ' + shw(x.e) + '، خالص ' + shw(x.i - x.e));
    return `<g class="chart-pick" tabindex="0" role="button" aria-label="${info}" data-detail="${info}"><rect x="${(cx - slot / 2).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${h}" fill="transparent"/><rect x="${(cx - bw - 1).toFixed(1)}" y="${(h - padB - ih).toFixed(1)}" width="${bw.toFixed(1)}" height="${ih}" rx="4" fill="var(--ok)"><title>درآمد ${esc(x.k)}: ${Calc.fmt(x.i)}</title></rect>` +
      `<rect x="${(cx + 1).toFixed(1)}" y="${(h - padB - eh).toFixed(1)}" width="${bw.toFixed(1)}" height="${eh}" rx="4" fill="var(--bad)"><title>هزینه ${esc(x.k)}: ${Calc.fmt(x.e)}</title></rect>` +
      `<text x="${cx.toFixed(1)}" y="${h - 6}" font-size="12" text-anchor="middle" fill="var(--mut)">${esc(['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'][Number(x.k.split(/[\/-]/)[1]) - 1] || x.k)}</text></g>`;
  }).join('');
  const grid = [10, 10 + barArea / 2].map(y => `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="var(--outline-v)" stroke-dasharray="4"/>`).join('');
  return `<small class="muted-note">خط بالا: ${esc(shw(mx))} · خط میانی: ${esc(shw(Math.round(mx / 2)))}</small><svg class="bar-svg" viewBox="0 0 ${w} ${h}" role="group" aria-label="نمودار درآمد و هزینه ماهانه">${grid}${bars}</svg>`;
}

/* ===== بودجه ماهانه، تراکنش دوره‌ای، اهداف پس‌انداز و یادآوری بدهی (v17) ===== */
function pushAudit(s, action, detail) {
  if (DB.pushAudit) return DB.pushAudit(s, action, detail);
}
function currentMonthKeyJ() {
  const iso = Calc.todayIso();
  const [jy, jm] = Calc.toJalali(+iso.slice(0, 4), +iso.slice(5, 7), +iso.slice(8, 10));
  return `${jy}-${String(jm).padStart(2, '0')}`;
}
function budgetSummary() {
  const st = DB.get();
  const budgets = st.budgets && typeof st.budgets === 'object' ? st.budgets : {};
  const keys = Object.keys(budgets).filter(k => Number.isSafeInteger(budgets[k]) && budgets[k] > 0);
  if (!keys.length) return [];
  const [jy, jm] = currentMonthKeyJ().split('-').map(Number);
  const gStart = Calc.toGregorian(jy, jm, 1), gEnd = Calc.toGregorian(jy, jm, Calc.monthDaysJ(jy, jm));
  const p2 = n => String(n).padStart(2, '0');
  const startIso = `${gStart[0]}-${p2(gStart[1])}-${p2(gStart[2])}`;
  const endIso = `${gEnd[0]}-${p2(gEnd[1])}-${p2(gEnd[2])}`;
  const spent = Object.create(null);
  for (const t of (st.transactions || [])) {
    if (!t || t.voidedAt || t.type !== 'expense' || !t.date || t.date < startIso || t.date > endIso || !Calc.isValidIso(t.date)) continue;
    const cat = String(t.category || '').trim();
    if (cat && Number.isSafeInteger(t.amount) && t.amount > 0) {
      spent[cat] = Calc.safeAdd(spent[cat] || 0, t.amount, 'جمع هزینه بودجه ماهانه');
    }
  }
  return keys.map(cat => {
    const limit = budgets[cat];
    const used = spent[cat] || 0;
    const pct = Math.round((used / limit) * 100);
    const level = used > limit ? 'over' : pct >= 80 ? 'warn' : 'ok';
    return { cat, limit, used, rem: limit - used, pct, level };
  });
}
function budgetsDashboardCard() {
  const items = budgetSummary().sort((a, b) => b.pct - a.pct).slice(0, 4);
  if (!items.length) return '';
  return `<div class="budget-box"><div class="budget-list">${items.map(b => {
    const badge = b.level === 'over'
      ? '<span class="st chip-bad">عبور از سقف</span>'
      : b.level === 'warn'
        ? '<span class="st chip-warn">هشدار ۸۰٪+</span>'
        : '<span class="st chip-ok">در محدوده</span>';
    const remTxt = b.rem >= 0 ? `مانده: ${money(b.rem)}` : `اضافه‌خرج: ${money(-b.rem)}`;
    return `<div class="budget-item">
      <div class="budget-head"><b>${esc(b.cat)}</b>${badge}</div>
      <progress class="budget-progress ${b.level === 'ok' ? '' : b.level}" value="${Math.min(100, b.pct)}" max="100" aria-label="پیشرفت بودجه ${esc(b.cat)}"></progress>
      <div class="budget-meta"><span>${money(b.used)} از ${money(b.limit)} (${b.pct}٪)</span><span>${remTxt}</span></div>
    </div>`;
  }).join('')}</div></div>`;
}
/* تنها فرم و فهرست بودجه؛ مخزن آن DB.get().budgets است */
function budgetSettingsCard() {
  const merged = (DB.get().audit || []).filter(x => x && x.action === 'budget_merge').slice(-5);
  const mergeNote = merged.length ? `<details class="txf"><summary class="txf-toggle">بودجه‌های قدیمی یکی شدند؛ مبالغ را بررسی کنید</summary>${merged.map(x => `<p class="info-note">${esc(x.detail)}</p>`).join('')}</details>` : '';
  return `<div class="card"><b>بودجه ماهانه دسته‌های هزینه</b>
    <p class="info-note">برای کنترل بهتر هزینه‌ها، سقف بودجه ماهانه هر دسته را تعیین کنید؛ پس از رسیدن به ۸۰٪ هشدار نمایش داده می‌شود.</p>
    ${mergeNote}
    <form class="f" data-submit="save-budget">
      <label>دسته هزینه<select name="category">${Cats.get('expense').map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label>
      <label>سقف ماهانه<input name="amount" data-kind="money" inputmode="numeric" placeholder="مثلاً ۵٬۰۰۰٬۰۰۰"></label>
      <button type="submit" class="p">ثبت سقف بودجه</button>
    </form>
    ${(() => {
      const items = typeof Budgets !== 'undefined' ? Budgets.status() : [];
      if (!items.length) return '<p class="info-note">هنوز سقف بودجه‌ای ثبت نشده است.</p>';
      return '<div class="budget-list">' + items.map(b => `<div class="budget-row"><div class="budget-head"><b>${esc(b.category)}</b><span>${money(b.spent)} از ${money(b.limit)} (${b.pct}٪)</span><button type="button" data-action="rm-budget" data-name="${esc(b.category)}" aria-label="حذف بودجه ${esc(b.category)}">حذف</button></div><progress class="budget-progress ${b.level === 'ok' ? '' : b.level}" value="${Math.min(100, b.pct)}" max="100" aria-label="مصرف بودجه ${esc(b.category)}"></progress></div>`).join('') + '</div>';
    })()}
  </div>`;
}
function recurringCard() {
  const list = (DB.get().recurring || []).slice().sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate)));
  const today = Calc.todayIso();
  const cats = [...new Set([...Cats.get('expense'), ...Cats.get('income')])].map(c => `<option value="${esc(c)}">`).join('');
  const hasActiveAcc = Accounts.active().length > 0;
  return `<div class="card"><b>تراکنش‌های دوره‌ای (هفتگی / ماهانه)</b>
    ${!hasActiveAcc ? '<p class="info-note">برای افزودن تراکنش دوره‌ای، ابتدا یک حساب فعال در بخش «حساب‌ها» بسازید.</p>' : ''}
    <form class="f mt-8" data-submit="add-recurring">
      <label>نوع<select name="kind"><option value="expense">هزینه دوره‌ای</option><option value="income">درآمد دوره‌ای</option></select></label>
      <label>عنوان<input name="title" maxlength="120" placeholder="مثلاً اجاره یا حقوق" required></label>
      <label>مبلغ<input name="amount" inputmode="numeric" required></label>
      <label>دوره<select name="period"><option value="monthly">ماهانه</option><option value="weekly">هفتگی</option></select></label>
      <label>حساب<select name="accountId">${accOpts(false)}</select></label>
      <label>تاریخ شروع / سررسید بعدی<input name="nextDate" data-kind="date" value="${jNow()}"></label>
      <label>دسته<input name="category" list="recCatList" maxlength="80"></label><datalist id="recCatList">${cats}</datalist>
      <button type="submit" class="p"${hasActiveAcc ? '' : ' disabled'}>افزودن</button>
    </form>
    ${list.length ? `<div class="rec-list">${list.map(r => {
      const due = r.nextDate <= today;
      return `<div class="rec-item">
        <div class="rec-head"><b>${esc(r.title)}</b>${due ? '<span class="st chip-warn">سررسید رسیده</span>' : '<span class="st chip-muted">' + (r.period === 'weekly' ? 'هفتگی' : 'ماهانه') + '</span>'}</div>
        <div class="rec-meta"><span>${r.kind === 'income' ? 'درآمد' : 'هزینه'} · ${money(r.amount)} · ${esc(Accounts.name(r.accountId))}</span><span>سررسید: ${Calc.isoToJ(r.nextDate)}</span></div>
        <div class="rec-actions">
          <button type="button" class="p" data-action="record-recurring" data-id="${esc(r.id)}">ثبت این دوره</button>
          <button type="button" data-action="edit-rec" data-id="${esc(r.id)}">ویرایش</button>
          <button type="button" class="d" data-action="del-recurring" data-id="${esc(r.id)}">حذف</button>
        </div>
      </div>`;
    }).join('')}</div>` : '<p class="info-note">تراکنش دوره‌ای ثبت نشده است.</p>'}
  </div>`;
}
function goalsCard() {
  const list = DB.get().goals || [];
  return `<div class="card"><b>اهداف پس‌انداز</b>
    <form class="f mt-8" data-submit="add-goal">
      <label>عنوان هدف<input name="title" maxlength="120" placeholder="مثلاً خرید لپ‌تاپ" required></label>
      <label>مبلغ هدف<input name="target" data-kind="money" inputmode="numeric" required></label>
      <label>موجودی اولیه پس‌انداز<input name="saved" data-kind="money" inputmode="numeric" value="0"></label>
      <label>حساب منبع (اگر موجودی اولیه بیشتر از ۰ باشد)<select name="accountId"><option value="">— بدون موجودی اولیه —</option>${accOpts(false)}</select></label>
      <button type="submit" class="p">افزودن هدف</button>
    </form>
    ${list.length ? `<div class="goal-list">${list.map(g => {
      const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
      const rem = Math.max(0, g.target - g.saved);
      const done = g.saved >= g.target;
      return `<div class="goal-item">
        <div class="goal-head"><b>${esc(g.title)}</b>${g.archived ? '<span class="st chip-muted">آرشیو شده</span>' : (done ? '<span class="st chip-ok">تکمیل شده</span>' : `<span class="st chip-muted">${pct}٪</span>`)}</div>
        <progress class="budget-progress" value="${pct}" max="100" aria-label="پیشرفت هدف ${esc(g.title)}"></progress>
        <div class="goal-meta"><span>${money(g.saved)} از ${money(g.target)}</span><span>مانده: ${money(rem)}</span></div>
        <div class="goal-actions">
          <button type="button" class="p" data-action="topup-goal" data-id="${esc(g.id)}"${g.archived ? ' disabled' : ''}>افزودن پس‌انداز</button>
          <button type="button" data-action="withdraw-goal" data-id="${esc(g.id)}"${!g.archived && g.saved > 0 ? '' : ' disabled'}>برداشت از پس‌انداز</button>
          <button type="button" data-action="edit-goal" data-id="${esc(g.id)}">ویرایش</button>
          ${g.archived ? `<button type="button" data-action="unarchive-goal" data-id="${esc(g.id)}">بازیابی</button>` : `<button type="button" data-action="archive-goal" data-id="${esc(g.id)}">آرشیو</button>`}
          <button type="button" class="d" data-action="del-goal" data-id="${esc(g.id)}">حذف</button>
        </div>
      </div>`;
    }).join('')}</div>` : '<p class="info-note">هنوز هدف پس‌اندازی ثبت نشده است.</p>'}
  </div>`;
}
function debtReminderText(d) {
  const unit = (DB.get().settings && DB.get().settings.unit) || 'تومان';
  const rem = Debts.rem(d);
  const label = d.kind === 'recv' ? 'مطالبه' : 'بدهی';
  const due = d.due ? ` (سررسید: ${Calc.isoToJ(d.due)})` : '';
  return `یادآوری ${label} — طرف حساب: ${d.party} | مبلغ باقی‌مانده: ${shw(rem)} ${unit}${due}`;
}

const BACKUP_SNOOZE = 'capital-manager-backup-snooze';
function backupReminderBanner() {
  const st = DB.get();
  if (!st.accounts.length && !st.transactions.length) return '';
  const last = st.settings && st.settings.lastBackupAt;
  const ageDays = last ? Math.floor((Date.now() - Date.parse(last)) / 86400000) : Infinity;
  if (ageDays < 14) return '';
  try { if (Date.now() < Number(localStorage.getItem(BACKUP_SNOOZE))) return ''; } catch (_) {}
  const msg = Number.isFinite(ageDays) ? `${ageDays} روز از آخرین پشتیبان‌گیری گذشته است.` : 'هنوز فایل پشتیبانی تهیه نکرده‌اید.';
  return `<div class="noprint backup-note"><p class="info-note">${msg} برای امنیت داده‌ها یک نسخه پشتیبان جدید ذخیره کنید.</p><button type="button" data-action="hide-backup">بعداً</button></div>`;
}

function dashboard() {
  if (!DB.get().accounts.length) {
    return `<div class="card empty-welcome">
      <h2>خوش آمدید به مدیریت سرمایه</h2>
      <p>همه اطلاعات شما کاملاً آفلاین و روی همین مرورگر ذخیره می‌شود. برای شروع این مراحل را دنبال کنید:</p>
      <div class="modal-actions"><button type="button" class="p" data-action="go" data-id="accounts">ساخت اولین حساب</button></div>
      <div class="onboard-steps">
        <div class="onboard-step"><b>۱. ساخت اولین حساب</b><small>بانک، صندوق نقدی یا کیف‌پول خود را تعریف کنید.</small></div>
        <div class="onboard-step"><b>۲. ثبت سرمایه یا تراکنش</b><small>درآمد، هزینه یا موجودی اولیه را ثبت کنید.</small></div>
        <div class="onboard-step"><b>۳. پشتیبان‌گیری منظم</b><small>از بخش تنظیمات هر زمان خروجی پشتیبان JSON یا رمزگذاری‌شده بگیرید.</small></div>
      </div>
    </div>`;
  }
  const s = Dash.stats(), c = Dash.compare(), today = Calc.todayIso();
  const due = dashDueItems(), soon = Calc.addDays(today, DB.get().settings.alertDays ?? 7);
  const free = Calc.safeSubtract(s.capital, due.total, 'پول آزاد داشبورد');
  const usedPct = s.capital > 0 ? Math.min(100, Math.round(due.total * 100 / s.capital)) : due.total ? 100 : 0;
  const over = budgetSummary().filter(b => b.level === 'over');
  const rows = due.items.map(x => dashDueRow(x, today, soon));
  rows.splice(due.items.filter(x => x.date <= today).length, 0, ...over.map(b => `<div class="dash-row"><span class="dash-row-t"><b>بودجه ${esc(b.cat)} رد شد</b><small class="neg">${money(-b.rem)} بیشتر از سقف</small></span><b class="dash-row-v">${b.pct}٪</b></div>`));
  const diff = c.prev.e > 0 ? Math.round((c.cur.e - c.prev.e) * 100 / c.prev.e) : null;
  const cmpText = diff === null ? 'در مدت مشابه ماه قبل هزینه‌ای ثبت نشده است.' : diff === 0 ? 'هزینه هم‌اندازه مدت مشابه ماه قبل است.' : `هزینه ${Math.abs(diff)}٪ ${diff > 0 ? 'بیشتر' : 'کمتر'} از مدت مشابه ماه قبل`;
  const rate = s.mi > 0 && s.mnet >= 0 ? ` · نرخ پس‌انداز ${Math.round(s.mnet * 100 / s.mi)}٪` : '';
  const accounts = DB.get().accounts.filter(a => !a.archived).map(a => ({ name: a.name, balance: Accounts.balance(a) })).sort((a, b) => b.balance - a.balance);
  const part = (label, value, sign = '') => `<span>${sign ? `<bdi dir="ltr">${sign}</bdi> ` : ''}${label} <b>${dashNum(value)}</b></span>`;
  const head = (title, sub, page, link) => `<div class="dash-section-head"><div><h2 class="dash-h">${title}</h2>${sub ? `<small>${sub}</small>` : ''}</div>${page ? `<button type="button" data-action="go" data-id="${page}">${link}</button>` : ''}</div>`;
  return dashArrange(`
  <!--s:free--><section class="hero dash-main-balance"><small>${free < 0 ? 'کسری برای پرداخت‌های ۳۰ روز آینده' : 'پول آزاد، بعد از پرداخت‌های ۳۰ روز آینده'}</small><div class="big">${money(free)}</div><progress class="dash-free-bar" value="${usedPct}" max="100" aria-label="${usedPct}٪ از نقد برای تعهدات کنار گذاشته شده"></progress><div class="dash-free-meta"><span>تعهدشده: <b>${dashNum(due.total)}</b></span><span>کل نقد: <b>${dashNum(s.capital)}</b></span></div><small>درآمدِ در راه و هزینه‌های ثبت‌نشده حساب نشده‌اند.</small></section>
  <!--s:due--><section><div class="card">${head('کارهای پیش رو', 'معوق‌ها و ۳۰ روز آینده · مبالغ به ' + esc(DB.get().settings.unit || 'تومان'), 'calendar', 'تقویم مالی')}${rows.slice(0, 6).join('') || '<p class="muted-note">موردی برای پیگیری نیست.</p>'}${rows.length > 6 ? `<details class="dash-more"><summary>${rows.length - 6} مورد دیگر</summary>${rows.slice(6).join('')}</details>` : ''}</div>${recurringSuggestionsCard()}</section>
  <!--s:month--><section class="card">${head('این ماه', 'از اول ماه تا امروز', 'reports', 'نمودارها')}<div class="dash-stats"><div><small>درآمد</small><b class="pos">${dashNum(s.mi)}</b></div><div><small>هزینه</small><b>${dashNum(s.me)}</b></div><div><small>مانده</small><b class="${s.mnet >= 0 ? 'pos' : 'neg'}">${dashNum(s.mnet)}</b></div></div><p class="muted-note${diff > 20 ? ' neg' : ''}">${cmpText}${rate}</p>${budgetsDashboardCard() || '<p class="muted-note">برای کنترل مخارج، بودجه دسته‌های هزینه را تعریف کنید.</p>'}<button type="button" class="dash-link" data-action="go" data-id="budget">مدیریت بودجه</button></section>
  <!--s:accounts--><section class="card">${head('حساب‌ها و ارزش خالص', '', 'accounts', 'مدیریت حساب‌ها')}${accounts.slice(0, 4).map(a => `<div class="dash-account-row"><span>${esc(a.name)}</span><b>${money(a.balance)}</b></div>`).join('')}${accounts.length > 4 ? `<p class="muted-note">و ${accounts.length - 4} حساب دیگر</p>` : ''}<div class="dash-nw"><div class="dash-networth"><span>ارزش خالص</span><b>${money(s.nw.netWorth)}</b></div><div class="dash-nw-parts">${part('نقد', s.nw.cash)}${s.nw.goals ? part('پس‌انداز هدف', s.nw.goals, '+') : ''}${part('دارایی', s.nw.assets, '+')}${part('طلب', s.nw.recv, '+')}${part('بدهی و اقساط', s.nw.liab, '−')}</div></div></section>
  <!--s:recent--><section class="card dash-recent">${head('آخرین تراکنش‌ها', '', 'transactions', 'مشاهده همه')}${txTable(Tx.sorted().slice(0, 5), false)}</section>`);
}

const dashNum = n => document.body.classList.contains('privacy-on') ? '••••' : n < 0 ? Calc.fmtSigned(n) : Calc.fmt(n);
/* تعهدات پرداخت (۳۰ روز) به‌علاوه دریافتنی‌های معوق/نزدیک؛ دریافتنی‌ها در جمع تعهدات نیستند */
function dashDueItems() {
  const soon = Calc.addDays(Calc.todayIso(), DB.get().settings.alertDays ?? 7);
  const pay = Dash.commitments(30), recv = [];
  const total = Calc.safeSum(pay, x => x.amount, 'جمع تعهدات داشبورد');
  for (const c of Inst.all()) if (c.direction === 'receive') for (const i of (c.installments || [])) if (!i.cancelled && i.due <= soon && Inst.rem(i) > 0) recv.push({ date: i.due, title: c.title + ' · قسط ' + i.n, amount: Inst.rem(i), kind: 'قسط دریافتنی', act: 'pay-inst', id: c.id, n: i.n, incoming: true });
  for (const d of Debts.all('recv')) if (d.due && d.due <= soon && Debts.rem(d) > 0) recv.push({ date: d.due, title: d.party, amount: Debts.rem(d), kind: 'طلب', act: 'pay-debt', id: d.id, incoming: true });
  return { total, items: [...pay, ...recv].sort((a, b) => a.date.localeCompare(b.date)) };
}
function dashDueRow(x, today, soon) {
  const days = Math.round((Date.parse(x.date) - Date.parse(today)) / 86400000);
  const when = days < 0 ? `${-days} روز عقب‌افتاده` : days === 0 ? 'امروز' : `${days} روز دیگر`;
  const can = x.act && (x.act === 'record-recurring' ? days <= 0 : x.date <= soon);
  const label = x.incoming ? 'وصول' : x.act === 'pay-inst' || x.act === 'pay-debt' ? 'پرداخت' : 'ثبت';
  return `<div class="dash-row"><span class="dash-row-t"><b>${esc(x.title)}</b><small class="${days < 0 ? 'dash-late' : ''}">${when} · ${esc(x.kind.replace('معوق · ', ''))}</small></span><b class="dash-row-v">${dashNum(x.amount)}</b>${can ? `<button type="button" class="p" data-action="${x.act}" data-id="${esc(x.id)}"${x.n ? ` data-n="${x.n}"` : ''} aria-label="${label} ${esc(x.title)}">${label}</button>` : ''}</div>`;
}

const DASH_ORDER_KEY = 'capital-manager-dash-order-v68';
const DASH_NAMES = { free: 'پول آزاد', due: 'کارهای پیش رو', month: 'این ماه', accounts: 'حساب‌ها و ارزش خالص', recent: 'آخرین تراکنش‌ها' };
let DASH_EDIT = false;
function dashOrder() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(DASH_ORDER_KEY)) || []; } catch (_) {}
  const all = Object.keys(DASH_NAMES);
  return [...new Set([...(Array.isArray(saved) ? saved : []), ...all])].filter(k => all.includes(k));
}
function dashMove(key, step) {
  const o = dashOrder(), i = o.indexOf(key), j = i + step;
  if (i < 0 || j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
  DASH_EDIT = true;
  try { localStorage.setItem(DASH_ORDER_KEY, JSON.stringify(o)); } catch (_) { toast('ذخیره ترتیب ممکن نشد'); }
}
function dashArrange(html) {
  const [top, ...parts] = html.split(/<!--s:(\w+)-->/), map = {};
  for (let i = 0; i < parts.length; i += 2) map[parts[i]] = parts[i + 1];
  const order = dashOrder();
  const btn = (k, step, label, off) => `<button type="button" data-action="dash-move" data-id="${k}" data-step="${step}" aria-label="${label} ${DASH_NAMES[k]}" ${off ? 'disabled' : ''}>${label}</button>`;
  return top + '<div class="dash68">' + order.map(k => map[k] || '').join('') + '</div>' + `<details class="card dash-order" ${DASH_EDIT ? 'open' : ''}><summary>ترتیب بخش‌های داشبورد</summary>${order.map((k, i) => `<div><span>${DASH_NAMES[k]}</span>${btn(k, -1, 'بالا', !i)}${btn(k, 1, 'پایین', i === order.length - 1)}</div>`).join('')}</details>`;
}

function txTable(list, del = true, groupByDay = true) {
  if (!list.length) return '<p>تراکنشی ثبت نشده است.</p>';
  const todayIso = Calc.todayIso();
  const yestIso = Calc.addDays(todayIso, -1);
  let lastDate = '';
  return `<div class="tx-list${del ? ' wide' : ''}${groupByDay ? ' by-day' : ''}">${del ? '<div class="tx-cols" aria-hidden="true"><span>عنوان و دسته</span><span>حساب</span><span>مبلغ</span></div>' : ''}${list.map(t => {
    const dayHead = groupByDay && t.date && t.date !== lastDate
      ? (() => { lastDate = t.date; const j = Calc.isoToJ(t.date); const lbl = t.date === todayIso ? `امروز — ${j}` : t.date === yestIso ? `دیروز — ${j}` : j; const net = list.filter(x => x.date === t.date && !x.voidedAt && !x.goalOf && (x.type === 'income' || x.type === 'expense')).reduce((n, x) => n + (x.type === 'income' ? x.amount : -x.amount), 0);
        return `<div class="tx-day-head"><span>${lbl}</span>${net && del ? `<span>خالص: <bdi dir="ltr">${net > 0 ? '+' : '−'}</bdi> ${money(Math.abs(net))}</span>` : ''}</div>`; })()
      : '';
    const amtCls = Calc.IN_TYPES.includes(t.type) ? 'pos' : t.type === 'transfer' ? '' : 'neg';
    const accText = esc(Accounts.name(t.accountId)) + (t.toAccountId ? ' ← ' + esc(Accounts.name(t.toAccountId)) : '');
    const canDup = !t.voidedAt && !t.instOf && !t.debtOf && !t.goalOf && !t.deletedGoalId && !t.assetOf && ['income','expense','deposit','withdraw','transfer'].includes(t.type);
    const actions = del ? `<div class="tx-actions">${canDup ? `<button type="button" data-action="dup-tx" data-id="${esc(t.id)}">تکرار</button>` : ''}${t.goalOf && !t.voidedAt ? `<button type="button" class="d" data-action="void-goal-tx" data-id="${esc(t.id)}">ابطال</button>` : ''}${Tx.editable(t) ? `<button type="button" data-action="edit-tx" data-id="${esc(t.id)}">ویرایش</button>` : ''}${Tx.canVoid(t) ? `<button type="button" class="d" data-action="void-tx" data-id="${esc(t.id)}">ابطال</button>` : t.voidedAt ? '<span class="tag">ابطال‌شده</span>' : ''}</div>` : '';
    return `${dayHead}<details class="tx-item${t.voidedAt ? ' tx-voided' : ''}">
      <summary class="tx-sum">
        <span class="tx-date">${Calc.isoToJ(t.date)}</span>
        <span class="tx-ic ${t.goalOf ? '' : amtCls}" aria-hidden="true">${UI.icon(t.type === 'transfer' || t.goalOf ? 'swap' : amtCls === 'pos' ? 'arrowDown' : 'arrowUp', 16)}</span>
        <span class="tx-title">${esc(t.title)}<small>${esc(t.category || Tx.LABEL[t.type] || '')}</small></span>
        <span class="tx-acc">${accText}</span>
        <span class="tx-amt ${t.goalOf ? '' : amtCls}"><bdi dir="ltr">${amtCls === 'pos' ? '+' : amtCls === 'neg' ? '−' : ''}</bdi> ${money(t.amount)}</span>
      </summary>
      <div class="tx-body">
        <div class="tx-row"><span>نوع</span><b>${esc(Tx.LABEL[t.type] || t.type)}</b></div>
        <div class="tx-row"><span>عنوان</span><b>${esc(t.title)}</b></div>
        <div class="tx-row"><span>حساب</span><b>${accText}</b></div>
        <div class="tx-row"><span>دسته</span><b>${esc(t.category || '—')}</b></div>
        ${t.ref ? `<div class="tx-row"><span>شماره پیگیری</span><b data-latin>${esc(t.ref)}</b></div>` : ''}
        ${Array.isArray(t.tags) && t.tags.length ? `<div class="tx-row"><span>برچسب‌ها</span><b>${t.tags.map(tg => `<span class="tag">${esc(tg)}</span>`).join(' ')}</b></div>` : ''}
        ${t.voidedAt ? `<div class="tx-row"><span>وضعیت</span><b>ابطال‌شده${t.voidReason ? ' (' + esc(t.voidReason) + ')' : ''}</b></div>` : ''}
        ${actions}
      </div>
    </details>`;
  }).join('')}</div>`;
}

function transactions() {
  const e = EDIT ? DB.get().transactions.find(t => t.id === EDIT) : null;
  const v = e || { type: 'expense', date: Calc.todayIso(), title: '', amount: '', category: '', ref: '' };
  const accSel = id => accOpts(true).replace(`value="${id}"`, `value="${id}" selected`);
  const nq = Calc.normText(q);
  const minN = TXF.minAmt ? Calc.parseMoney(TXF.minAmt) : NaN;
  const maxN = TXF.maxAmt ? Calc.parseMoney(TXF.maxAmt) : NaN;
  const fromIso = TXF.from ? Calc.jToIso(TXF.from) : '';
  const toIso = TXF.to ? Calc.jToIso(TXF.to) : '';
  const all = Tx.sorted(SHOW_VOIDED).filter(t => {
    if (nq && !Calc.normText(t.title + ' ' + (t.category || '') + ' ' + (t.ref || '') + ' ' + Accounts.name(t.accountId)).includes(nq)) return false;
    if (TXF.type && t.type !== TXF.type) return false;
    if (TXF.accountId && t.accountId !== TXF.accountId && t.toAccountId !== TXF.accountId) return false;
    if (Number.isSafeInteger(minN) && t.amount < minN) return false;
    if (Number.isSafeInteger(maxN) && t.amount > maxN) return false;
    if (fromIso && Calc.isValidIso(fromIso) && t.date < fromIso) return false;
    if (toIso && Calc.isValidIso(toIso) && t.date > toIso) return false;
    return true;
  });
  if (TXF.sort === 'oldest') all.reverse();
  else if (TXF.sort === 'amount_desc') all.sort((a, b) => b.amount - a.amount || String(b.date).localeCompare(String(a.date)));
  else if (TXF.sort === 'amount_asc') all.sort((a, b) => a.amount - b.amount || String(b.date).localeCompare(String(a.date)));
  const totalPages = Math.max(1, Math.ceil(all.length / TXPAGE_SIZE));
  if (TXPAGE >= totalPages) TXPAGE = totalPages - 1;
  if (TXPAGE < 0) TXPAGE = 0;
  const list = all.slice(TXPAGE * TXPAGE_SIZE, (TXPAGE + 1) * TXPAGE_SIZE);
  const cats = [...Cats.get('income'), ...Cats.get('expense')].map(c => `<option value="${esc(c)}">`).join('');
  const SORT_LABELS = { newest: 'جدیدترین', oldest: 'قدیمی‌ترین', amount_desc: 'بیشترین مبلغ', amount_asc: 'کمترین مبلغ' };
  const sortActive = TXF.sort && TXF.sort !== 'newest';
  const activeCount = [TXF.type, TXF.accountId, sortActive ? TXF.sort : '', TXF.minAmt, TXF.maxAmt, TXF.from, TXF.to].filter(Boolean).length;
  const activeChips = activeCount ? `<div class="txf-chips">
    ${TXF.type ? `<span class="txf-chip">${esc(Tx.LABEL[TXF.type] || TXF.type)}</span>` : ''}
    ${TXF.accountId ? `<span class="txf-chip">${esc(Accounts.name(TXF.accountId))}</span>` : ''}
    ${sortActive ? `<span class="txf-chip">${esc(SORT_LABELS[TXF.sort] || TXF.sort)}</span>` : ''}
    ${TXF.minAmt ? `<span class="txf-chip">از ${esc(TXF.minAmt)}</span>` : ''}
    ${TXF.maxAmt ? `<span class="txf-chip">تا ${esc(TXF.maxAmt)}</span>` : ''}
    ${TXF.from ? `<span class="txf-chip">از ${esc(TXF.from)}</span>` : ''}
    ${TXF.to ? `<span class="txf-chip">تا ${esc(TXF.to)}</span>` : ''}
    <button type="button" class="txf-reset-link" data-action="clear-tx-filter">پاک‌کردن</button>
  </div>` : '';
  const txAccOpts = Accounts.all(true).map(a => `<option value="${esc(a.id)}" ${TXF.accountId === a.id ? 'selected' : ''}>${esc(a.name)}${a.archived ? ' (بایگانی)' : ''}</option>`).join('');
  const filterBar = `<details class="txf"${activeCount ? ' open' : ''}>
    <summary class="txf-toggle">${UI.icon('settings', 16)}<span>فیلتر</span>${activeCount ? `<span class="txf-badge">${activeCount}</span>` : ''}</summary>
    <form class="txf-panel" data-submit="apply-tx-filter">
      <div class="txf-pair">
        <label>نوع تراکنش<select name="type"><option value="">همه انواع</option>${Object.entries(Tx.LABEL).map(([k, l]) => `<option value="${k}" ${TXF.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>حساب<select name="accountId"><option value="">همه حساب‌ها</option>${txAccOpts}</select></label>
      </div>
      <div class="txf-field"><label>مرتب‌سازی<select name="sort">${Object.entries(SORT_LABELS).map(([k, l]) => `<option value="${k}" ${(TXF.sort || 'newest') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="txf-pair">
        <label>از مبلغ<input name="minAmt" value="${esc(TXF.minAmt)}" inputmode="numeric" placeholder="حداقل"></label>
        <label>تا مبلغ<input name="maxAmt" value="${esc(TXF.maxAmt)}" inputmode="numeric" placeholder="حداکثر"></label>
      </div>
      <div class="txf-pair">
        <label>از تاریخ<input name="from" data-kind="date" data-optional="1" value="${esc(TXF.from)}" placeholder="1405/01/01"></label>
        <label>تا تاریخ<input name="to" data-kind="date" data-optional="1" value="${esc(TXF.to)}" placeholder="1405/12/29"></label>
      </div>
      <div class="txf-actions">
        <button type="submit" class="p">اعمال فیلتر</button>
        <button type="button" class="txf-ghost" data-action="clear-tx-filter">پاک‌کردن</button>
      </div>
    </form>
  </details>${activeChips}`;
  const pager = all.length > TXPAGE_SIZE ? `<div class="flex-center mt-10">
    <button type="button" data-action="tx-prev" ${TXPAGE === 0 ? 'disabled' : ''}>قبلی</button>
    <small>صفحه ${TXPAGE + 1} از ${totalPages} (${all.length} مورد)</small>
    <button type="button" data-action="tx-next" data-max="${totalPages - 1}" ${TXPAGE >= totalPages - 1 ? 'disabled' : ''}>بعدی</button>
  </div>` : '';
  const editForm = e ? `<div class="card"><b>ویرایش تراکنش</b><form class="f" data-submit="add-tx" data-preserve="txForm">
  <div class="edit-banner form-span-all">در حال ویرایش تراکنش — پس از ذخیره یا انصراف، حالت ویرایش بسته می‌شود.</div>
  <label>نوع<select name="type" id="txType" data-change="tx-type-change">${Object.entries(Tx.LABEL).filter(([k]) => Tx.BASIC.includes(k)).map(([k, l]) => `<option value="${k}" ${v.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label>عنوان<input name="title" value="${esc(v.title)}" maxlength="160" required></label>
  <label>مبلغ<input name="amount" id="txAmountInp" value="${v.amount}" inputmode="numeric" required><div class="amt-chips"><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="100000">+۱۰۰٬۰۰۰</button><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="500000">+۵۰۰٬۰۰۰</button><button type="button" class="amt-chip" data-action="add-amt-chip" data-amt="1000000">+۱٬۰۰۰٬۰۰۰</button></div></label>
  <label>تاریخ شمسی<input name="date" value="${Calc.isoToJ(v.date)}"></label>
  <label>حساب<select name="accountId">${accSel(v.accountId)}</select></label>
  <label id="toAccWrap" class="${v.type === 'transfer' ? '' : 'hidden'}">حساب مقصد (فقط انتقال)<select name="toAccountId"><option value="">—</option>${v.toAccountId ? accSel(v.toAccountId) : accOpts(false)}</select></label>
  <label>دسته<input name="category" list="catlist" value="${esc(v.category)}" maxlength="80"></label><datalist id="catlist">${cats}</datalist>
  <label>شماره پیگیری<input name="ref" value="${esc(v.ref)}" maxlength="80" data-latin></label>
  <label>برچسب‌ها (با ویرگول جدا کنید)<input name="tags" value="${esc(Array.isArray(v.tags) ? v.tags.join('، ') : '')}" maxlength="350" placeholder="مثلاً: ضروری، پروژه"></label>
  <button type="submit" class="p">ذخیره ویرایش</button><button type="button" data-action="cancel-edit-tx">انصراف</button></form></div>` : '';
  return `${editForm}<div class="card"><div class="flex-row"><b>دفتر تراکنش‌ها</b></div><div class="mt-6 flex-row"><button type="button" class="p" data-action="quick-menu">+ تراکنش جدید</button><label class="toggle-row"><input type="checkbox" ${SHOW_VOIDED ? 'checked' : ''} data-change="toggle-voided"> نمایش ابطال‌شده‌ها</label></div>${filterBar}${txTable(list, true, !(TXF.sort && TXF.sort.startsWith('amount')))}${pager}</div>`;
}

let ACC_VIEW = null;
function accountLedger(a) {
  const month = Calc.isoToJ(Calc.todayIso()).slice(0, 7), today = Calc.todayIso();
  const list = Tx.sorted().filter(t => t.accountId === a.id || t.toAccountId === a.id);
  let inn = 0, out = 0;
  for (const t of list) {
    if (t.voidedAt || t.date > today || Calc.isoToJ(t.date).slice(0, 7) !== month) continue;
    if (t.toAccountId === a.id || Calc.IN_TYPES.includes(t.type)) inn += t.amount; else out += t.amount;
  }
  return `<button type="button" data-action="acc-back">بازگشت به حساب‌ها</button>
  <div class="card acc-total mt-8"><small>${esc(a.name)} — موجودی فعلی</small><b>${money(Accounts.balance(a))}</b><div class="acc-flow"><span>ورودی این ماه: <b class="pos">${money(inn)}</b></span><span>خروجی این ماه: <b class="neg">${money(out)}</b></span></div></div>
  <div class="card"><b>روند موجودی (پایان هر ماه)</b>${Charts.line(accountTrend(a))}</div>
  <div class="card"><b>گردش حساب</b>${txTable(list.slice(0, 50), false)}${list.length > 50 ? `<p class="muted-note">۵۰ تراکنش آخر از ${list.length} تراکنش</p>` : ''}</div>`;
}
function accountTrend(a) {
  const pts = [];
  let d = Calc.todayIso();
  for (let i = 0; i < 6; i++) {
    const j = Calc.isoToJ(d);
    pts.unshift({ label: j.slice(0, 7), value: Accounts.balanceAt(a, d) });
    d = Calc.addDays(d, -Number(j.slice(8)));
  }
  return pts;
}
function accounts() {
  const shown = ACC_VIEW && Accounts.all().find(a => a.id === ACC_VIEW);
  if (shown) return accountLedger(shown);
  const nq = Calc.normText(q);
  const all = Accounts.all(SHOW_ARCHIVED_ACC).filter(x => !nq || Calc.normText(x.name).includes(nq));
  const total = Accounts.active().reduce((t, a) => t + Accounts.balance(a), 0);
  return `<div class="card acc-total"><small>جمع موجودی حساب‌های فعال</small><b>${money(total)}</b></div><div class="card"><b>افزودن حساب جدید</b><form class="f" data-submit="add-acc" data-preserve="accForm">
    <label>نام حساب<input name="name" maxlength="80" required></label>
    <label>نوع<select name="type">${Object.entries(Accounts.TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label>موجودی اولیه<input name="opening" value="0" inputmode="numeric"></label>
    <label class="toggle-row"><input type="checkbox" name="neg"> موجودی اولیه منفی است (فقط اعتباری)</label>
    <button type="submit" class="p">افزودن</button>
  </form><p class="info-note">حساب‌های نوع «اعتباری» می‌توانند موجودی منفی داشته باشند (خط اعتباری). سایر حساب‌ها از قانون اضافه‌برداشت پیروی می‌کنند.</p></div>
  <div class="card tw">
    <label class="toggle-row"><input type="checkbox" ${SHOW_ARCHIVED_ACC ? 'checked' : ''} data-change="toggle-archived-acc"> نمایش حساب‌های بایگانی‌شده</label>
    ${all.length ? `<table><thead><tr><th scope="col">نام</th><th scope="col">نوع</th><th scope="col">موجودی فعلی</th><th scope="col">وضعیت</th><th scope="col"></th></tr></thead><tbody>
    ${all.map(x => `<tr><td><button type="button" class="link-plain acc-link" data-action="acc-open" data-id="${esc(x.id)}">${esc(x.name)} ‹</button></td><td>${esc(Accounts.TYPES[x.type] || x.type)}</td><td>${money(Accounts.balance(x))}</td><td>${x.archived ? '<span class="st chip-muted">بایگانی</span>' : '<span class="st chip-ok">فعال</span>'}</td><td><button type="button" data-action="rename-acc" data-id="${esc(x.id)}">تغییر نام</button> <button type="button" data-action="archive-acc" data-id="${esc(x.id)}" data-flag="${x.archived ? '0' : '1'}">${x.archived ? 'بازگردانی' : 'بایگانی'}</button> <button type="button" class="d" data-action="del-acc" data-id="${esc(x.id)}">حذف</button></td></tr>`).join('')}
  </tbody></table>` : '<div class="empty-cta"><p>هنوز حسابی ثبت نشده است. برای شروع از فرم «+ حساب جدید» اولین حساب بانکی یا نقدی خود را بسازید.</p></div>'}</div>`;
}

function settings() {
  const s = DB.get().settings;
  const st = DB.storageStats ? DB.storageStats() : { pct: 0, nearLimit: false, bytes: 0 };
  const pinSet = !!getPinRecord();
  const alertVal = s.alertDays == null ? 7 : s.alertDays;
  const dropVal = s.dropPct == null ? 30 : s.dropPct;
  const qList = DB.get().quarantine || [];
  return `<div class="card"><b>تنظیمات عمومی</b><form class="f set-general" data-submit="save-set" data-preserve="settingsForm">
    <label>واحد پول<select name="unit"><option ${s.unit === 'تومان' ? 'selected' : ''}>تومان</option><option ${s.unit === 'ریال' ? 'selected' : ''}>ریال</option></select></label>
    <label>روزهای هشدار سررسید (۰ تا ۳۶۵۰)<input name="alertDays" value="${alertVal}" inputmode="numeric"></label>
    <label>هشدار افت سرمایه نقد (۰ تا ۱۰۰ درصد)<input name="dropPct" value="${dropVal}" inputmode="numeric"></label>
    <label>اجازه اضافه‌برداشت (موجودی منفی)<select name="allowOverdraft"><option value="false" ${!s.allowOverdraft ? 'selected' : ''}>خیر</option><option value="true" ${s.allowOverdraft ? 'selected' : ''}>بله</option></select></label>
    <button type="submit" class="p">ذخیره</button>
    <button type="button" data-action="toggle-hc" aria-pressed="${getTheme() === 'hc'}">${getTheme() === 'hc' ? 'خروج از کنتراست بالا' : 'حالت کنتراست بالا (High Contrast)'}</button><div class="mt-8">رنگ برنامه: ${[['', 'پیش‌فرض'], ['teal', 'سبزآبی'], ['purple', 'بنفش'], ['brown', 'قهوه‌ای']].map(([v, l]) => `<button type="button" data-action="set-accent" data-id="${v}" aria-pressed="${(document.documentElement.dataset.accent || '') === v}">${l}</button>`).join(' ')}</div>
  </form></div>
  <div class="card"><b>ظرفیت ذخیره‌سازی</b>
    <p class="info-note">مصرف تخمینی localStorage: ${Math.round(st.bytes / 1024)} کیلوبایت (${st.pct}٪ از سقف تقریبی ۵ مگابایت).${st.nearLimit ? ' <b>هشدار: ظرفیت نزدیک به تکمیل است! پشتیبان بگیرید.</b>' : ''}</p>
    <progress class="storage-progress ${st.nearLimit ? 'warn' : ''}" value="${st.pct}" max="100" aria-label="درصد مصرف حافظه مرورگر"></progress>
    ${s.lastBackupAt ? `<p class="info-note">آخرین پشتیبان: ${esc(localStamp(s.lastBackupAt))}</p>` : '<p class="info-note">هنوز پشتیبان گرفته نشده است.</p>'}
  </div>
  ${catCard()}
  ${!DB.supportsAtomicLocks() ? '<div class="card"><p class="info-note">مرورگر شما Web Locks ندارد. تا وقتی IndexedDB تراکنشی یا Vault رمزنگاری‌شده فعال نباشد، تضمین هم‌زمانی چندتب وجود ندارد؛ برای جلوگیری از بازنویسی، فقط یک تب را برای ثبت اطلاعات باز نگه دارید.</p></div>' : ''}
  <div class="card"><b>پشتیبان‌گیری و بازیابی</b>${backupReminderBanner()}
    <p class="info-note">وضعیت واقعی ذخیره‌سازی: <b>${({ 'localStorage-primary': 'ذخیره‌سازی اصلی: localStorage', 'dual-write': 'ثبت تأییدشده در IndexedDB و نسخه محلی', 'IndexedDB-only': 'ثبت تأییدشده فقط در IndexedDB', 'degraded': 'وضعیت ذخیره‌سازی هنوز در این نشست تأیید نشده', 'error': 'خطای ذخیره‌سازی — ثبت جدید تأیید نمی‌شود' })[DB.storageMode()] || 'نامشخص'}</b></p>
    <p class="info-note">آخرین ذخیره پایدار: ${DB.storageHealth().lastPersistedAt ? esc(localStamp(DB.storageHealth().lastPersistedAt)) + ' (نسخه ' + DB.storageHealth().lastPersistedRev + ')' : 'هنوز ثبت تأییدشده‌ای در این نشست گزارش نشده است.'}</p>
    ${DB.storageHealth().lastError ? `<p class="neg" role="alert">خطای آخر ذخیره‌سازی: ${esc(DB.storageHealth().lastError)}</p>` : ''}
    <div class="backup-grid mt-8">
      <button type="button" class="bk-btn" data-action="export-json">پشتیبان JSON</button>${typeof window !== 'undefined' && window.showSaveFilePicker ? '<button type="button" class="btn" data-action="export-json-file">ذخیره مستقیم در فایل</button>' : ''}
      <button type="button" class="bk-btn" data-action="export-ics">تقویم سررسیدها (ics)</button>
      <button type="button" class="bk-btn" data-action="import-bank">ورود CSV (با پیش‌نمایش)</button>
      <button type="button" class="bk-btn" data-action="export-json-enc">پشتیبان رمزگذاری‌شده</button>
      <button type="button" class="bk-btn" data-action="export-csv">خروجی CSV</button>
      <label class="bk-btn bk-file">بازیابی از فایل<input type="file" accept=".json,application/json" data-change="restore-file"></label>
      <label class="bk-btn bk-file">تست سلامت پشتیبان<input type="file" accept=".json,application/json" data-change="dryrun-restore-file"></label>
      ${DB.getAutoSnapshot && DB.getAutoSnapshot() ? '<button type="button" class="bk-btn" data-action="restore-autosnap">بازگردانی آخرین Snapshot</button>' : ''}
    </div>
    <p class="info-note">حداکثر حجم فایل ورودی: ۵۰ مگابایت. پیش از بازیابی، نسخه پشتیبان خودکار درون localStorage ذخیره می‌شود.</p>
  </div>
  <div class="card"><b>امنیت محلی (PIN)</b>
    <p class="info-note"><b>قفل پین (فقط UI):</b> ${pinSet ? 'فعال' : 'غیرفعال'} — فقط نمایش رابط کاربری را قفل می‌کند و داده را رمز نمی‌کند. <b>رمزنگاری داده‌ها (Vault):</b> ${Vault.active() ? 'فعال (AES-GCM)' : 'غیرفعال — برای محافظت واقعی از داده‌ها در برابر دسترسی محلی توصیه می‌شود آن را فعال کنید'}.</p>
    <div class="mt-8">
      <button type="button" data-action="vault-toggle">${Vault.active() ? 'خاموش کردن رمزنگاری داده‌ها' : 'رمزنگاری داده‌ها'}</button>
      <button type="button" data-action="set-pin">${pinSet ? 'تغییر پین' : 'فعال‌سازی پین'}</button>
      ${pinSet ? '<button type="button" class="d" data-action="remove-pin">حذف پین</button>' : ''}
    </div>
  </div>
  ${qList.length ? `<div class="card neg"><b>مدیریت رکوردهای قرنطینه (${qList.length})</b>
    <div class="mt-8">
      <button type="button" data-action="export-quarantine">خروجی JSON قرنطینه</button>
      <button type="button" class="d" data-action="clear-quarantine">پاک‌سازی لیست قرنطینه</button>
    </div></div>` : ''}
  <div class="card">
    <strong class="neg">منطقه خطر</strong><p class="info-note">همه داده‌های برنامه برای همیشه پاک می‌شود. پیش از آن پشتیبان بگیرید.</p><button type="button" class="d" data-action="wipe">پاک‌سازی کامل</button>
  </div>
  ${(() => {
    const logs = (DB.get().audit || []).slice(-30).reverse();
    let errLogs = [];
    try { errLogs = JSON.parse(localStorage.getItem(ERR_LOG_KEY) || '[]').slice(-20).reverse(); } catch (_) {}
    const errCard = errLogs.length ? `<div class="card"><details class="txf"><summary class="txf-toggle">گزارش خطاهای محلی (${errLogs.length})</summary>
    <div class="mt-8"><button type="button" class="d" data-action="clear-err-log">پاک‌سازی گزارش خطا</button></div>
    <div class="tw mt-8"><table><thead><tr><th scope="col">تاریخ</th><th scope="col">نوع</th><th scope="col">پیام</th></tr></thead><tbody>
    ${errLogs.map(x => `<tr><td data-latin>${esc(localStamp(x.at))}</td><td data-latin>${esc(x.kind)}</td><td>${esc(x.msg)}</td></tr>`).join('')}
    </tbody></table></div></details></div>` : '';
    return `<div class="card"><details class="txf"><summary class="txf-toggle">آخرین فعالیت‌ها (${logs.length} مورد اخیر از سقف ۵۰۰ رویداد)</summary>
    <div class="tw mt-8"><table><thead><tr><th scope="col">تاریخ</th><th scope="col">عملیات</th><th scope="col">جزئیات</th></tr></thead><tbody>
    ${logs.map(a => `<tr><td data-latin>${esc(localStamp(a.at))}</td><td data-latin>${esc(a.action)}</td><td>${esc(a.detail)}</td></tr>`).join('') || '<tr><td colspan="3">موردی نیست</td></tr>'}
    </tbody></table></div></details></div>` + errCard;
  })()}`;
}

/* ===== صفحه اقساط ===== */
function instPage() {
  const opts = accOpts(false);
  const j = Calc.isoToJ(Calc.todayIso());
  const nq = Calc.normText(q);
  const list = Inst.all().filter(c => !nq || Calc.normText(c.title + ' ' + c.party + ' ' + c.number).includes(nq));
  const form = `<div class="card"><form class="f" data-submit="add-contract" data-preserve="contractForm">
    <div class="section-title form-span-all">مشخصات قرارداد</div>
    <label>عنوان<input name="title" maxlength="160" required></label>
    <label>طرف قرارداد<input name="party" maxlength="120"></label>
    <label>شماره قرارداد<input name="number" maxlength="80" data-latin></label>
    <label>جهت<select name="direction"><option value="receive">دریافت قسط (طلب من)</option><option value="pay">پرداخت قسط (بدهی من)</option></select></label>
    <div class="section-title form-span-all">مبالغ</div>
    <label>مبلغ کل (شامل سود)<input name="total" inputmode="numeric" required></label>
    <label>سود (اختیاری)<input name="profit" value="0" inputmode="numeric"></label>
    <label>پیش‌پرداخت<input name="prepay" value="0" inputmode="numeric"></label>
    <label>حساب ثبت پیش‌پرداخت<select name="prepayAccountId">${opts ? opts : '<option value="">ابتدا حساب بسازید</option>'}</select></label>
    <div class="section-title form-span-all">زمان‌بندی اقساط</div>
    <label>تعداد اقساط<input name="count" inputmode="numeric" required></label>
    <label>مبلغ هر قسط<input name="amount" inputmode="numeric" required></label>
    <label>تاریخ شروع<input name="startDate" value="${j}"></label>
    <label>اولین سررسید<input name="firstDue" value="${j}"></label>
    <label>دوره<select name="period">${Object.entries(Inst.PERIOD).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label>روز (دوره سفارشی)<input name="days" value="15" inputmode="numeric"></label>
    <label>توضیحات<input name="notes" maxlength="300"></label>
    <button type="submit" class="p">ایجاد قرارداد</button>
  </form><p class="info-note">در صورت ثبت پیش‌پرداخت مثبت، انتخاب حساب الزامی است تا تراکنش نقدی متناظر در دفتر کل ثبت شود.</p></div>`;
  const cards = list.map(c => {
    const x = Inst.sumC(c), open = openC === c.id;
    const st = Inst.contractStatus(c);
    const today = Calc.todayIso(), live = st === 'cancelled' ? [] : c.installments.filter(i => Inst.rem(i) > 0);
    const late = live.filter(i => i.due < today).length, next = live.slice().sort((a, b) => String(a.due).localeCompare(String(b.due)))[0];
    const lateSum = live.filter(i => i.due < today).reduce((t, i) => t + Inst.rem(i), 0);
    const hasActivePrepay = c.prepayRegistered !== false && DB.get().transactions.some(t => t.prepayOf === c.id && !t.voidedAt);
    return `<div class="card"><b>${esc(c.title)}</b> <small>${esc(c.party)} | ${c.direction === 'receive' ? 'دریافتی' : 'پرداختی'} | ${Inst.CONTRACT_STATUS_LABEL[st] || st}</small>
      ${late ? `<span class="st chip-bad">${late} قسط معوق</span>` : ''}
      <progress class="budget-progress" max="${x.paidCount + x.remCount || 1}" value="${x.paidCount}" aria-label="پیشرفت اقساط"></progress>
      <div><b>${x.paidCount}</b> از ${x.paidCount + x.remCount} قسط پرداخت شده</div>${lateSum ? `<div class="neg">مبلغ معوق: <b>${money(lateSum)}</b></div>` : ''}${next ? `<div>${next.due < today ? 'قدیمی‌ترین قسط معوق' : 'قسط بعدی'}: ${Calc.isoToJ(next.due)} — ${money(Inst.rem(next))}</div><button type="button" class="p inst-pay" data-action="pay-inst" data-id="${esc(c.id)}" data-n="${next.n}">${c.direction === 'receive' ? 'وصول' : 'پرداخت'} قسط ${next.n}</button>` : ''}
      ${c.profit ? `<div>سود قرارداد: ${money(c.profit)} | تحقق‌یافته: ${money(Inst.realized(c))}</div>` : ''}
      <div>پرداخت‌شده: ${money(x.paid)} (${x.paidCount} قسط) | مانده: <b class="${x.remaining ? 'neg' : 'pos'}">${money(x.remaining)}</b> (${x.remCount} قسط)</div>
      <div class="mt-6">
        <button type="button" data-action="toggle-contract" data-id="${esc(c.id)}">${open ? 'بستن' : 'جزئیات'}</button>
        <button type="button" data-action="edit-contract" data-id="${esc(c.id)}">ویرایش</button>
        ${c.prepayReceived === 0 || c.installments.some(i => i.discount) ? `<button type="button" data-action="reset-disc" data-id="${esc(c.id)}">حذف تخفیف‌ها</button>` : ''}
        <button type="button" class="d" data-action="del-contract" data-id="${esc(c.id)}">حذف</button>
        ${hasActivePrepay ? `<button type="button" class="d" data-action="void-prepay" data-id="${esc(c.id)}">ابطال پیش‌پرداخت</button>` : (c.prepay > 0 && c.prepayRegistered === false ? `<button type="button" class="g" data-action="register-prepay" data-id="${esc(c.id)}">ثبت مجدد پیش‌پرداخت</button>` : '')}
      </div>
      ${open ? contractDetail(c, opts, j) : ''}
    </div>`;
  }).join('');
  return form + (cards || '<div class="empty-cta"><p>هنوز قراردادی ثبت نشده است.</p><button type="button" class="p" data-action="scroll-form">ایجاد اولین قرارداد</button></div>');
}

function contractDetail(c, opts, j) {
  return `<div class="mt-10"><form class="f" data-submit="noop">
    <label>حساب پرداخت/دریافت<select id="payAcc">${opts}</select></label>
    <label>تاریخ شمسی<input id="payDate" value="${j}"></label>
    <button type="button" class="p" data-action="pay-multi" data-id="${esc(c.id)}">پرداخت چند قسط هم‌زمان</button>
    <button type="button" data-action="settle-c" data-id="${esc(c.id)}">تسویه زودتر با تخفیف</button>
  </form>
  ${instGroups(c)}</div>`;
}
function instGroups(c) {
  const today = Calc.todayIso();
  const row = i => `<div class="inst-row"><div><b>قسط ${i.n}</b><small>${Calc.isoToJ(i.due)}${i.penalty ? ' · جریمه ' + money(i.penalty) : ''}${Inst.paid(i) && Inst.rem(i) ? ' · پرداخت‌شده ' + money(Inst.paid(i)) : ''}</small></div><div class="inst-sum"><b>${money(Inst.rem(i) || i.amount)}</b>${UI.statusChip(Inst.status(i))}</div><div class="inst-act">${instActions(c, i)}</div>${(i.payments || []).filter(p => !p.voidedAt).map(p => `<div class="inst-pays"><small>پرداخت ${Calc.isoToJ(p.date)}: ${money(p.amount)}</small><button type="button" class="d" data-action="void-inst-pay" data-id="${esc(c.id)}" data-n="${i.n}" data-pid="${p.id}">ابطال</button></div>`).join('')}</div>`;
  const done = i => i.cancelled || Inst.rem(i) === 0;
  const late = c.installments.filter(i => !done(i) && i.due < today), soon = c.installments.filter(i => !done(i) && i.due >= today), past = c.installments.filter(done);
  const group = (title, list) => list.length ? `<h3 class="inst-h">${title} (${list.length})</h3>${list.map(row).join('')}` : '';
  return group('معوق', late) + group('پیش رو', soon) + (past.length ? `<details><summary class="inst-h">پرداخت‌شده و لغوشده (${past.length})</summary>${past.map(row).join('')}</details>` : '');
}
const pctx = () => ({ acc: $('#payAcc') ? $('#payAcc').value : '', date: $('#payDate') ? Calc.jToIso($('#payDate').value) : Calc.todayIso() });

/* ===== مطالبات و بدهی‌ها ===== */
function debtsPage() {
  const nq = Calc.normText(q);
  const tbl = k => `<div class="card tw debt-tbl"><b>${k === 'recv' ? 'مطالبات' : 'بدهی‌ها'}</b><table><thead><tr><th scope="col">طرف حساب</th><th scope="col">کل</th><th scope="col">${k === 'recv' ? 'دریافت‌شده' : 'پرداخت‌شده'}</th><th scope="col">مانده</th><th scope="col">سررسید</th><th scope="col">وضعیت</th><th scope="col"></th></tr></thead><tbody>${Debts.all(k).filter(d => !nq || Calc.normText(d.party).includes(nq)).map(d => `<tr><td>${esc(d.party)}${d.notes ? `<br><small>${esc(d.notes)}</small>` : ''}</td><td>${money(d.total)}</td><td>${money(Debts.paid(d))}</td><td>${money(Debts.rem(d))}</td><td>${d.due ? Calc.isoToJ(d.due) : '—'}</td><td>${UI.statusChip(Debts.status(d))}</td><td><button type="button" data-action="edit-debt" data-id="${d.id}">ویرایش</button> <button type="button" data-action="pay-debt" data-id="${d.id}">${k === 'recv' ? 'ثبت وصول' : 'ثبت پرداخت'}</button> ${Debts.rem(d) > 0 ? `<button type="button" data-action="copy-debt" data-id="${d.id}">کپی یادآوری</button> ` : ''}<button type="button" class="d" data-action="del-debt" data-id="${d.id}">حذف</button></td></tr>${(d.payments || []).map(p => `<tr><td colspan="6">پرداخت ${Calc.isoToJ(p.date)} — ${money(p.amount)} ${p.voidedAt ? '<span class="tag">ابطال‌شده</span>' : ''}</td><td>${!p.voidedAt ? `<button type="button" class="d" data-action="void-debt-pay" data-id="${d.id}" data-pid="${p.id}">ابطال پرداخت</button>` : ''}</td></tr>`).join('')}`).join('')}</tbody></table></div>`;
  return `<div class="card"><form class="f" data-submit="add-debt" data-preserve="debtForm">
    <label>نوع<select name="kind"><option value="recv">مطالبه (باید دریافت کنم)</option><option value="pay">بدهی (باید بپردازم)</option></select></label>
    <label>نام طرف حساب<input name="party" maxlength="120" required></label>
    <label>مبلغ کل<input name="total" inputmode="numeric" required></label>
    <label>تاریخ سررسید (اختیاری)<input name="due" placeholder="1405/10/01"></label>
    <label>حرکت نقدی همزمان<select name="cashAccountId"><option value="">— نقد تغییر نکند —</option>${accOpts(false)}</select></label><label>تاریخ دریافت/پرداخت وجه<input name="cashDate" data-date value="${jNow()}"></label>
    <label>توضیحات<input name="notes" maxlength="300"></label>
    <button type="submit" class="p">ثبت</button>
  </form>
  <p class="info-note">اگر حساب «حرکت نقدی همزمان» را انتخاب کنید، برای بدهی (وام) مبلغ به حساب واریز و برای مطالبه از حساب برداشت می‌شود. در غیر این صورت، فقط بدهی/مطالبه ثبت می‌شود و موجودی نقد تغییر نمی‌کند.</p>
  </div>${tbl('recv')}${tbl('pay')}`;
}

/* ===== گزارش‌ها ===== */
function repFilter() {
  const cv = s => { if (!s.trim()) return ''; const i = Calc.jToIso(s); if (!i) throw new Error('تاریخ فیلتر نامعتبر است'); return i; };
  return { from: cv(RF.from), to: cv(RF.to), type: RF.type, category: RF.category.trim(), accountId: RF.accountId, party: RF.party.trim(), status: RF.status.trim() };
}
function repSummary(r) {
  const items = (r.foot || []).map((v, i) => typeof v === 'number' ? `<div><small>جمع ${esc(r.cols[i])} · ${esc(r.title)}</small><b>${money(v)}</b></div>` : '').join('');
  return items ? `<div class="card"><div class="dash-mini-grid">${items}</div></div>` : '';
}

function reportsPage() {
  const sel = (n, o, blank) => `<select name="${esc(n)}">${blank ? '<option value="">' + esc(blank) + '</option>' : ''}${Object.entries(o).map(([k, v]) => `<option value="${esc(k)}" ${RF[n] === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  const accs = Object.fromEntries(Accounts.all(true).map(a => [a.id, a.name + (a.archived ? ' (بایگانی)' : '')]));
  let filterErr = '';
  try { lastRes = Rep.run(RF.id, repFilter()); }
  catch (e) { filterErr = e.message || 'خطا در فیلتر گزارش'; lastRes = { title: 'خطا در فیلتر', cols: ['پیام'], rows: [[filterErr]], foot: null }; }
  const r = lastRes, v = n => esc(RF[n]);
  return `<div class="card noprint"><form class="f" data-submit="apply-report">
    <label>گزارش${sel('id', Rep.LIST)}</label>
    <label>از تاریخ<input name="from" data-kind="date" data-optional="1" value="${v('from')}" placeholder="1405/01/01"></label>
    <label>تا تاریخ<input name="to" data-kind="date" data-optional="1" value="${v('to')}" placeholder="1405/12/29"></label>
    <label data-rf="type" ${Rep.uses(RF.id, 'type') ? '' : 'hidden'}>نوع تراکنش${sel('type', Tx.LABEL, 'همه')}</label>
    <label data-rf="category" ${Rep.uses(RF.id, 'category') ? '' : 'hidden'}>دسته‌بندی<input name="category" value="${v('category')}"></label>
    <label data-rf="accountId" ${Rep.uses(RF.id, 'accountId') ? '' : 'hidden'}>حساب${sel('accountId', accs, 'همه')}</label>
    <label data-rf="party" ${Rep.uses(RF.id, 'party') ? '' : 'hidden'}>شخص/شرکت<input name="party" value="${v('party')}"></label>
    <label data-rf="status" ${Rep.uses(RF.id, 'status') ? '' : 'hidden'}>وضعیت پرداخت<select name="status"><option value="">همه</option><option value="پرداخت نشده" ${RF.status === 'پرداخت نشده' ? 'selected' : ''}>پرداخت نشده</option><option value="پرداخت جزئی" ${RF.status === 'پرداخت جزئی' ? 'selected' : ''}>پرداخت جزئی</option><option value="پرداخت شده" ${RF.status === 'پرداخت شده' ? 'selected' : ''}>پرداخت شده</option><option value="سررسید گذشته" ${RF.status === 'سررسید گذشته' ? 'selected' : ''}>سررسید گذشته</option><option value="لغو شده" ${RF.status === 'لغو شده' ? 'selected' : ''}>لغو شده</option></select></label>
    <button type="submit" class="p">اعمال</button>
  </form>
  <div class="preset-row" role="group" aria-label="بازه‌های تاریخ آماده">
    <button type="button" data-action="rep-preset" data-id="today">امروز</button>
    <button type="button" data-action="rep-preset" data-id="7d">۷ روز اخیر</button>
    <button type="button" data-action="rep-preset" data-id="month">این ماه</button>
    <button type="button" data-action="rep-preset" data-id="year">امسال</button>
    <button type="button" data-action="rep-preset" data-id="clear">پاک‌کردن بازه</button>
  </div>
  ${filterErr ? `<div class="al-bad mt-8" role="alert">${esc(filterErr)}</div>` : ''}
  <details class="mt-8 exp"><summary>خروجی و ذخیره فیلتر</summary>
    <button type="button" data-action="print">چاپ / ذخیره PDF</button>
    <button type="button" data-action="exp-rep" data-kind="csv">CSV</button>
    <button type="button" data-action="exp-rep" data-kind="xlsx">اکسل (.xlsx)</button>
    <button type="button" data-action="save-filter">ذخیره فیلتر</button>
    ${savedFilters().map((x, n) => `<span><button type="button" data-action="use-filter" data-id="${n}">${esc(x.name)}</button><button type="button" data-action="del-filter" data-id="${n}" aria-label="حذف فیلتر ${esc(x.name)}">×</button></span>`).join('')}
  </details></div>
  ${periodSummary()}${chartsBlock()}${repSummary(r)}
  <div class="card">${RF.id === 'pl' ? '<small>سود اقساط و جریمه در این گزارش حساب نشده است.</small><br>' : ''}<b>${esc(r.title)}</b> <small>(${esc(DB.get().settings.unit)}) ${RF.from || RF.to ? '| بازه: ' + esc(RF.from || '…') + ' تا ' + esc(RF.to || '…') : ''}</small><div class="tw"><table><thead><tr>${r.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${repSlice(r).map(x => `<tr>${x.map(c => `<td>${esc(typeof c === 'number' ? shw(c) : c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${r.cols.length}">داده‌ای یافت نشد</td></tr>`}${r.foot ? `<tr>${r.foot.map(c => `<th scope="row">${esc(typeof c === 'number' ? shw(c) : c)}</th>`).join('')}</tr>` : ''}</tbody></table></div>${repPager(r)}</div>`;
}
function periodSummary() {
  const iso = x => (x ? (Calc.isValidIso(x) ? x : Calc.jToIso(x)) : '');
  const from = iso(RF.from), to = iso(RF.to);
  let i = 0, e = 0;
  for (const t of Calc.activeTx(DB.get().transactions)) {
    if ((from && t.date < from) || (to && t.date > to)) continue;
    if (t.type === 'income') i += t.amount; else if (t.type === 'expense') e += t.amount;
  }
  const cell = (label, n, cls) => `<div><small>${label}</small><b class="${cls}">${money(n)}</b></div>`;
  return `<div class="card"><small class="muted-note">${from || to ? 'بازه انتخاب‌شده' : 'همه زمان‌ها'}</small><div class="rep-sum">${cell('درآمد', i, 'pos')}${cell('هزینه', e, 'neg')}${cell('مانده', i - e, i >= e ? 'pos' : 'neg')}</div></div>`;
}
function expRep(kind) {
  if (!lastRes) return;
  const n = 'report-' + RF.id + '-' + Calc.todayIso();
  if (kind === 'csv') Backup.dl(n + '.csv', Rep.csv(lastRes), 'text/csv');
  else Backup.dl(n + '.xls', Rep.xls(lastRes), 'application/vnd.ms-excel');
}

/* ===== تقویم و اعلان‌ها ===== */
function calendarPage() {
  const g = Cal.grid(CAL.y, CAL.m), monthEnd = g.days[g.days.length - 1].iso;
  const ev = Cal.all(CAL.sel > monthEnd ? CAL.sel : monthEnd), by = {};
  ev.forEach(e => (by[e.date] = by[e.date] || []).push(e));
  const t = Calc.todayIso(), sel = by[CAL.sel] || [];
  /* P2-4: خانه‌های تقویم دکمه واقعی با aria-label و aria-pressed هستند */
  const cells = Array(g.offset).fill('<div></div>').concat(g.days.map(d => {
    const l = by[d.iso] || [];
    const jLabel = Calc.isoToJ(d.iso) + (l.length ? ` — ${l.length} رویداد` : '');
    return `<button type="button" class="c ${d.iso === t ? 'td' : ''} ${d.iso === CAL.sel ? 'sel' : ''}" data-action="cal-sel" data-date="${d.iso}" aria-label="${esc((d.d + ' ' + jLabel).replace(/\d/g, x => '۰۱۲۳۴۵۶۷۸۹'[x]))}" aria-pressed="${d.iso === CAL.sel}"><span>${d.d}</span><span>${l.slice(0, 4).map(e => `<span class="dot k-${e.kind}${e.projected ? ' proj' : ''}"></span>`).join('')}${l.length > 4 ? '+' : ''}</span></button>`;
  }));
  return `<div class="card cal-card"><button type="button" class="noprint" data-action="cal-today">امروز</button><div class="noprint flex-row-sm"><button type="button" data-action="cal-go" data-delta="-1">قبلی</button> <b>${Cal.MN[CAL.m - 1]} ${CAL.y}</b> <button type="button" data-action="cal-go" data-delta="1">بعدی</button></div>
    <div class="cal">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map(h => `<div class="h">${h}</div>`).join('')}${cells.join('')}</div>
    <small><span class="dot k-inst-in"></span> دریافت <span class="dot k-inst-out"></span> پرداخت (کم‌رنگ: برنامه‌ریزی‌شده یا پیش‌بینی)</small></div>
    <div class="card"><b>رویدادهای ${Calc.isoToJ(CAL.sel)}</b>${sel.length ? `<div class="tw"><table><thead><tr><th scope="col">نوع</th><th scope="col">عنوان</th><th scope="col">مبلغ</th><th scope="col"></th></tr></thead><tbody>${sel.map(e => `<tr><td>${Cal.KIND[e.kind]}${e.projected ? ' (پیش‌بینی)' : ''}</td><td>${esc(e.text)}</td><td>${money(e.amount)}</td><td>${e.pid ? `<button type="button" data-action="real-plan" data-id="${e.pid}">ثبت واقعی</button> <button type="button" class="d" data-action="del-plan" data-id="${e.pid}">حذف</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p>رویدادی در این روز نیست.</p>' + (n => n.length ? `<b>رویدادهای پیش رو</b>${n.map(e => `<div><button type="button" class="link-plain" data-action="cal-sel" data-date="${e.date}">${Calc.isoToJ(e.date)} — ${esc(e.text)} · ${money(e.amount)}</button></div>`).join('')}` : '')(ev.filter(e => e.date > CAL.sel).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5))}</div>
    <div class="card"><b>افزودن برنامه مالی</b><form class="f" data-submit="add-plan">
      <label>نوع<select name="kind"><option value="income">درآمد برنامه‌ریزی‌شده</option><option value="expense">هزینه برنامه‌ریزی‌شده</option></select></label>
      <label>عنوان<input name="title" maxlength="160" required></label>
      <label>مبلغ<input name="amount" inputmode="numeric" required></label>
      <label>تاریخ شمسی<input name="date" value="${Calc.isoToJ(CAL.sel)}"></label>
      <button type="submit" class="p">افزودن</button>
    </form>
    </div>
    <div class="card noprint"><button type="button" data-action="go" data-id="recurring">${UI.icon('repeat', 18)} مدیریت تراکنش‌های دوره‌ای</button></div>`;
}
function notifPage() {
  const n = Notif.build();
  return `<div class="card"><b>اعلان‌ها (${n.length})</b> <small>تنظیم روزهای هشدار در «تنظیمات و پشتیبان»</small></div>` +
    (n.map(x => { const card = `<button type="button" class="card al-${x.level} notif-item" data-action="go" data-id="${x.to}" data-find="${esc(x.find || '')}" data-date="${x.date || ''}">${esc(x.text)} ‹</button>`; const r = x.ref; return r ? `<div class="notif-row">${card}<button type="button" class="p notif-act" data-action="${r.a}" data-id="${esc(r.id)}"${r.n ? ` data-n="${r.n}"` : ''}>${r.t}</button></div>` : card; }).join('') || '<div class="card">اعلانی وجود ندارد.</div>');
}

/* ===== جستجوی سراسری و دسته‌بندی‌ها ===== */
function searchPage() {
  const g = Search.run(q);
  return `<div class="card"><b>نتایج جستجو برای «${esc(q)}»</b></div>` +
    (g.map(x => `<div class="card"><b>${x.title}</b> <small>(${x.items.length}${x.more ? '+' + x.more : ''})</small>${x.items.map(i => `<div><button type="button" class="link-plain" data-action="go" data-id="${i.page}" data-find="${esc(i.cmd ? '' : i.text)}"${i.tab ? ` data-tab="${esc(i.tab)}"` : ''} data-rec="${esc(i.id || '')}" data-date="${esc(i.date || '')}">${esc(i.text)}</button> <small>${esc(i.sub)}</small></div>`).join('')}</div>`).join('') || '<div class="card">نتیجه‌ای یافت نشد.</div>');
}
function catCard() {
  const blk = (k, t) => `<div class="my-6"><b>${t}</b><div>${Cats.get(k).map(c => `<span class="cat-tag">${esc(c)} <button type="button" class="cat-rm" data-action="rm-cat" data-kind="${k}" data-name="${esc(c)}" aria-label="حذف دسته ${esc(c)}">✕</button></span>`).join('')}</div>
    <form class="f" data-submit="add-cat" data-kind="${k}"><label>دسته جدید<input name="n" maxlength="80"></label><button type="submit">افزودن</button></form></div>`;
  return `<div class="card"><b>دسته‌بندی‌های مالی</b>${blk('income', 'درآمد')}${blk('expense', 'هزینه')}<small>حذف دسته روی تراکنش‌های قبلی اثری ندارد.</small></div>`;
}

/* ===== نمودارهای داشبورد ===== */
function chartsBlock() {
  const c = Dash.compare(), pct = (a, b) => b ? `<bdi dir="ltr">${Math.round((a - b) * 100 / Math.abs(b))}٪</bdi>` : '—';
  const range = Dash.getRange();
  const trend = dashSection('charts', 'روند درآمد و هزینه', true, `<div class="card"><div class="dash-range" role="group" aria-label="بازه نمودار">${[3,6,12].map(n => `<button type="button" data-action="dash-range" data-range="${n}" class="${range === n ? 'active' : ''}" aria-pressed="${range === n}">${n} ماه</button>`).join('')}</div><div class="dash-main-chart">${monthlyBarSvg(Dash.monthly(range))}</div><div class="dash-legend"><span><i class="legend-swatch legend-ok"></i> درآمد</span><span><i class="legend-swatch legend-bad"></i> هزینه</span></div></div>`);
  const row = (l, a, b) => `<tr><td>${l}</td><td>${money(a)}</td><td>${money(b)}</td><td>${pct(a, b)}</td></tr>`;
  const card = (t, h) => `<div class="card"><b>${t}</b><div class="mt-8">${h}</div></div>`;
  return trend + `<div class="charts-grid">
    ${card('تغییرات سرمایه (موجودی نقد پایان ماه)', Charts.line(Charts.capitalSeries(Dash.getRange())))}
    ${card('وضعیت اقساط', Charts.donut(Charts.installmentStatus()))}
    ${card('سهم دسته‌های هزینه', Charts.donut(Dash.categorySpend(Dash.getRange())))}
  </div>
  <div class="card tw"><b>عملکرد ماه جاری نسبت به مدت مشابه ماه قبل</b><table><thead><tr><th scope="col"></th><th scope="col">ماه جاری</th><th scope="col">ماه قبل (${c.prevKey})</th><th scope="col">تغییر</th></tr></thead><tbody>${row('درآمد', c.cur.i, c.prev.i)}${row('هزینه', c.cur.e, c.prev.e)}${row('سود/زیان عملیاتی', c.cur.n, c.prev.n)}</tbody></table></div>
  ${(() => {
    const [curY] = Calc.isoToJ(Calc.todayIso()).split('/').map(Number);
    const prevY = curY - 1;
    const sumY = y => {
      let i = 0, e = 0;
      for (const t of Calc.activeTx(DB.get().transactions)) {
        if (!t.date || t.date > Calc.todayIso()) continue;
        const ty = Number(Calc.isoToJ(t.date).slice(0, 4));
        if (ty !== y) continue;
        if (t.type === 'income') i = Calc.safeAdd(i, t.amount, 'درآمد مقایسه سالانه');
        else if (t.type === 'expense') e = Calc.safeAdd(e, t.amount, 'هزینه مقایسه سالانه');
      }
      return { i, e, n: Calc.safeSubtract(i, e, 'خالص مقایسه سالانه') };
    };
    const cy = sumY(curY), py = sumY(prevY);
    return `<div class="card tw"><b>مقایسه سال جاری (${curY}) با سال قبل (${prevY})</b><table><thead><tr><th scope="col"></th><th scope="col">سال ${curY}</th><th scope="col">سال ${prevY}</th><th scope="col">تغییر</th></tr></thead><tbody>${row('درآمد', cy.i, py.i)}${row('هزینه', cy.e, py.e)}${row('سود/زیان عملیاتی', cy.n, py.n)}</tbody></table></div>`;
  })()}`;
}

/* ===== سرمایه و دارایی ===== */
function capitalPage() {
  const s = Capital.summary();
  const assets = DB.get().assets;
  const opts = accOpts(false);
  const j = Calc.isoToJ(Calc.todayIso());
  const nonCashTypes = Object.entries(Capital.ATYPES).filter(([k]) => !['cash', 'bank'].includes(k));
  return `<div class="grid">
    <div class="kpi"><small>نقد و حساب‌ها</small><b>${money(s.cash)}</b></div>
    ${s.goals ? `<div class="kpi"><small>اهداف پس‌انداز</small><b>${money(s.goals)}</b></div>` : ''}
    <div class="kpi"><small>دارایی‌های غیرنقدی</small><b>${money(s.assets)}</b></div>
    <div class="kpi"><small>مطالبات + اقساط دریافتنی</small><b class="pos">${money(s.recv)}</b></div>
    <div class="kpi"><small>بدهی‌ها + اقساط پرداختنی</small><b class="neg">${money(s.liab)}</b></div>
    <div class="kpi"><small>ارزش خالص</small><b>${money(s.netWorth)}</b></div>
  </div>${s.partialHistorical ? '<p class="info-note">برخی دارایی‌ها یا اهداف قدیمی فاقد تاریخچه ارزش‌گذاری روزانه هستند و در گزارش‌های گذشته ممکن است مقدار فعلی نمایش داده شود.</p>' : ''}
  <div class="card"><b>ثبت حرکت سرمایه</b>
    <form class="f" data-submit="add-capital">
      <label>نوع<select name="cap">${Object.entries(Capital.CAP).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>مبلغ<input name="amount" inputmode="numeric" required></label>
      <label>حساب<select name="accountId">${opts}</select></label>
      <label>تاریخ<input name="date" value="${j}"></label>
      <button type="submit" class="p">ثبت</button>
    </form></div>
  <div class="card"><b>دارایی غیرنقدی جدید</b>
    <form class="f" data-submit="add-asset" data-preserve="assetForm">
      <label>عنوان<input name="title" maxlength="120" required></label>
      <label>نوع<select name="type">${nonCashTypes.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>ارزش اولیه<input name="initial" value="0" inputmode="numeric"></label>
      <label>ارزش فعلی<input name="current" value="0" inputmode="numeric"></label>
      <label>تاریخ<input name="date" value="${j}"></label>
      <label>پرداخت از حساب<select name="payAccountId"><option value="">— کم نشود (از قبل داشته‌ام) —</option>${opts}</select></label>
      <button type="submit" class="p">افزودن دارایی</button>
    </form>
    <p class="info-note">اگر همین حالا خریده‌اید، حساب پرداخت را انتخاب کنید تا «ارزش اولیه» از آن کم شود و ارزش خالص دو بار حساب نشود.</p>
    <p class="info-note">دارایی‌های نقدی و بانکی برای جلوگیری از شمارش مضاعف باید در بخش «حساب‌ها» ثبت شوند و از جمع دارایی‌های غیرنقدی مستثنی هستند.</p>
  </div>
  <div class="card tw"><b>دارایی‌ها</b>${assets.length ? `<table><thead><tr><th scope="col">عنوان</th><th scope="col">نوع</th><th scope="col">اولیه</th><th scope="col">فعلی</th><th scope="col">سود/زیان</th><th scope="col"></th></tr></thead><tbody>
  ${assets.map(a => `<tr><td>${esc(a.title)}</td><td>${esc(Capital.ATYPES[a.type] || a.type)}</td><td>${money(a.initial)}</td><td>${money(a.current)}</td><td class="${Capital.pl(a) >= 0 ? 'pos' : 'neg'}">${money(Capital.pl(a))}</td>
    <td><button type="button" data-action="set-asset-val" data-id="${esc(a.id)}">تغییر ارزش</button> <button type="button" class="d" data-action="del-asset" data-id="${esc(a.id)}">حذف</button></td></tr>`).join('')}
  </tbody></table>${assets.filter(a => Array.isArray(a.history) && a.history.length >= 2).map(a => `<div class="mt-8"><small>روند ارزش «${esc(a.title)}»</small>${Charts.line(a.history.map(h => ({ label: Calc.isoToJ(h.date), value: h.value })))}</div>`).join('')}` : '<div class="empty-cta"><p>هنوز دارایی غیرنقدی ثبت نشده است. از بخش «+ دارایی جدید» ملک، خودرو، طلا یا سایر دارایی‌ها را ثبت کنید.</p></div>'}</div>${goalsCard()}`;
}

/* ===== دسترسی سریع با نقش dialog، تله فوکوس، Escape و قفل اسکرول (P2-3) ===== */
function aboutPage() {
  return `<div class="card"><b>مدیریت سرمایه (Capital Manager)</b>
    <p>برنامه مدیریت مالی شخصی و کسب‌وکار با تقویم شمسی: حساب‌ها، درآمد و هزینه، اقساط، مطالبات و بدهی‌ها، سرمایه و گزارش‌ها.</p>
    <p>نسخه برنامه: <b data-latin dir="ltr" id="appVersion">${APP_VERSION}</b></p>
    <button type="button" class="p" data-action="check-update">بررسی به‌روزرسانی</button>
    <p id="updateStatus" class="info-note" role="status"></p>
  </div>
  <div class="card"><b>ارتباط با توسعه‌دهنده</b>
    <p>پیشنهاد یا گزارش خطا را به این نشانی بفرستید. شماره نسخه را هم بنویسید.</p>
    <p><a href="mailto:${DEV_EMAIL}?subject=${encodeURIComponent('Capital Manager ' + APP_VERSION)}" data-latin dir="ltr">${DEV_EMAIL}</a></p>
  </div>
  <div class="card"><b>داده‌ها و امنیت</b>
    <p>اطلاعات مالی فقط روی همین دستگاه و مرورگر ذخیره می‌شود و به سروری فرستاده نمی‌شود.</p>
    <p>پاک کردن داده‌های مرورگر، اطلاعات برنامه را هم حذف می‌کند. مرتب پشتیبان بگیرید.</p>
    <p>پین فقط صفحه را قفل می‌کند. برای محافظت از خود داده‌ها، رمزنگاری را فعال کنید. رمز فراموش‌شده قابل بازیابی نیست.</p>
    <button type="button" data-action="go" data-id="settings">پشتیبان‌گیری و تنظیمات امنیت</button>
    <p class="info-note">قلم برنامه: وزیرمتن (مجوز OFL).</p>
  </div>`;
}

function quickMenu() {
  const T = [
    ['income', 'arrowDown', 'ok', 'درآمد جدید', 'پول تازه، مثل حقوق'],
    ['expense', 'arrowUp', 'bad', 'هزینه جدید', 'خرج کردن پول'],
    ['deposit', 'arrowDown', 'n', 'واریز', 'اصلاح موجودی، بدون درآمد'],
    ['withdraw', 'arrowUp', 'n', 'برداشت', 'اصلاح موجودی، بدون هزینه'],
    ['transfer', 'swap', 'n', 'انتقال بین حساب‌ها', 'جابه‌جایی پول خودتان'],
    ['debt', 'users', 'ok', 'مطالبه یا بدهی', 'طلب یا قرض']
  ];
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-labelledby', 'qm-title');
  const prevFocus = document.activeElement;
  const close = () => { ov.remove(); UI.unlockScroll(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (_) {} };
  ov.innerHTML = `<div class="pk" role="document"><div class="grab"></div><b id="qm-title">دسترسی سریع</b><div class="qa">${T.map(t => `<button type="button" data-q="${t[0]}"><span class="chip ${t[2]}">${UI.icon(t[1], 20)}</span>${t[3]}<small>${t[4]}</small></button>`).join('')}</div><div class="modal-actions"><button type="button" class="flex-1" data-close>بستن</button></div></div>`;
  UI.lockScroll();
  document.body.appendChild(ov);
  UI.trapFocus(ov);
  ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); close(); } });
  ov.onclick = ev => {
    if (ev.target === ov || ev.target.closest('[data-close]')) return close();
    const b = ev.target.closest('button[data-q]');
    if (!b) return;
    close();
    quickDo(b.dataset.q);
  };
  const first = ov.querySelector('button[data-q]');
  if (first) first.focus();
}
function quickDo(k) {
  if (['income', 'expense', 'deposit', 'withdraw'].includes(k)) return quickTx(k);
  if (k === 'transfer') return quickTransfer();
  if (k === 'debt') return quickDebt();
}
function needAcc() { if (Accounts.active().length) return false; toast('ابتدا یک حساب فعال بسازید'); go('accounts'); return true; }
// تغییر نوع تراکنش بدون از دست رفتن مقادیر فرم (دسته‌بندی برای هر نوع جداست)
function addTypeTabs(form, type) {
  const box = document.createElement('div');
  box.className = 'tx-tabs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'نوع تراکنش');
  for (const k of ['expense', 'income', 'deposit', 'withdraw']) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tab = k; b.textContent = Tx.LABEL[k]; b.setAttribute('aria-pressed', String(k === type));
    b.onclick = () => {
      if (k === type) return;
      const values = Object.fromEntries(new FormData(form));
      delete values.category;
      form.querySelector('[data-x]').click();
      if (form.isConnected) return;
      quickTx(k, values);
      document.querySelector('.tx-tabs [aria-pressed="true"]')?.focus();
    };
    box.append(b);
  }
  form.querySelector('#ask-title').after(box);
}
async function quickTx(type, preset = {}) {
  if (needAcc()) return;
  const basic = type === 'income' || type === 'expense';
  const fields = [{ name: 'amount', label: 'مبلغ', kind: 'money' }, { name: 'title', label: 'عنوان' }, { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }, { name: 'accountId', label: 'حساب', kind: 'select', options: accList() }];
  if (basic) fields.push({ name: 'category', label: 'دسته‌بندی', kind: 'select', optional: true, options: [['', 'بدون دسته']].concat(Cats.get(type).map(c => [c, c])) });
  fields.push({ name: 'ref', label: 'شماره پیگیری (اختیاری)', optional: true }, { name: 'tags', label: 'برچسب‌ها (اختیاری، با ویرگول جدا کنید)', optional: true });
  fields.forEach(f => {
    if (preset[f.name] == null) return;
    if (f.kind === 'select') f.options = [...f.options].sort((a, b) => (b[0] === preset[f.name]) - (a[0] === preset[f.name]));
    else f.value = String(preset[f.name]);
  });
  const shown = UI.ask('ثبت ' + Tx.LABEL[type] + ' جدید', fields, async r => {
    await Tx.add({ type, title: r.title.trim(), amount: Calc.parseMoney(r.amount), date: Calc.jToIso(r.date), accountId: r.accountId, toAccountId: '', category: r.category || '', ref: String(r.ref || '').trim(), tags: r.tags || '' });
    toast('ثبت شد'); render();
  }, true);
  addTypeTabs([...document.querySelectorAll('.ov form')].pop(), type);
  const res = await shown;
  if (res && res.again) return quickTx(type, { date: res.date, accountId: res.accountId, category: res.category });
}
async function quickTransfer() {
  if (needAcc()) return;
  await UI.ask('انتقال بین حساب‌ها', [{ name: 'amount', label: 'مبلغ', kind: 'money' }, { name: 'from', label: 'از حساب', kind: 'select', options: accList() }, { name: 'to', label: 'به حساب', kind: 'select', options: accList() }, { name: 'date', label: 'تاریخ', kind: 'date', value: jNow() }], async r => { await Tx.add({ type: 'transfer', title: 'انتقال بین حساب‌ها', amount: Calc.parseMoney(r.amount), date: Calc.jToIso(r.date), accountId: r.from, toAccountId: r.to, category: '', ref: '' }); toast('ثبت شد'); render(); });
}
async function quickDebt() {
  const opts = [['', '— نقد تغییر نکند —']].concat(accList());
  await UI.ask('مطالبه یا بدهی جدید', [{ name: 'kind', label: 'نوع', kind: 'select', options: [['recv', 'مطالبه (باید دریافت کنم)'], ['pay', 'بدهی (باید بپردازم)']] }, { name: 'party', label: 'نام طرف حساب' }, { name: 'total', label: 'مبلغ کل', kind: 'money' }, { name: 'cashDate', label: 'تاریخ دریافت/پرداخت وجه', kind: 'date', value: jNow() }, { name: 'due', label: 'سررسید (اختیاری)', kind: 'date', optional: true }, { name: 'cashAccountId', label: 'حرکت نقدی همزمان', kind: 'select', optional: true, options: opts }], async r => {
    let due = '';
    if (r.due.trim()) { due = Calc.jToIso(r.due); if (!due) throw new Error('تاریخ نامعتبر است'); }
    const cashOpts = r.cashAccountId ? { accountId: r.cashAccountId, date: Calc.jToIso(r.cashDate) } : null;
    await Debts.add(r.kind, r.party, Calc.parseMoney(r.total), due, '', cashOpts);
    toast('ثبت شد'); render();
  });
}


const GROUPS = { installments: ['installments', 'debts', 'recurring', 'calendar'], accounts: ['accounts', 'capital', 'budget'] };
function groupTabs() {
  const g = Object.values(GROUPS).find(x => x.includes(page));
  return g ? `<nav class="grp noprint" aria-label="بخش‌های مرتبط">${g.map(p => `<button type="button" data-action="go" data-id="${p}"${p === page ? ' aria-current="page"' : ''}>${({ debts: 'بدهی و طلب', recurring: 'دوره‌ای', calendar: 'تقویم' })[p] || PAGES[p]}</button>`).join('')}</nav>` : '';
}
const PAGES = { budget: 'بودجه',
  dashboard: 'داشبورد',
  transactions: 'تراکنش‌ها',
  debts: 'مطالبات و بدهی‌ها',
  installments: 'اقساط',
  capital: 'سرمایه و دارایی‌ها',
  calendar: 'تقویم مالی', recurring: 'تراکنش‌های دوره‌ای',
  notifications: 'اعلان‌ها',
  reports: 'گزارش‌ها',
  accounts: 'حساب‌ها',
  settings: 'تنظیمات و پشتیبانی',
  about: 'درباره ما'
};
(function () {
  const h = (location.hash || '').slice(1);
  if (PAGES[h]) page = h;
})();

/* P-02: صفحه‌بندی ۱۰۰تایی؛ خروجی فایل و چاپ کامل می‌ماند */
var REP_PAGE = 0, REP_KEY = '', REP_PRINT = false;
function repSlice(r) {
  const key = r.title + '|' + r.rows.length + '|' + JSON.stringify(r.rows[0] || '');
  if (key !== REP_KEY) { REP_KEY = key; REP_PAGE = 0; }
  return REP_PRINT ? r.rows : r.rows.slice(REP_PAGE * 100, (REP_PAGE + 1) * 100);
}
function repPager(r) {
  const n = Math.ceil(r.rows.length / 100);
  if (REP_PRINT || n < 2) return '';
  const btn = (step, label, off) => `<button type="button" data-action="rep-page" data-step="${step}"${off ? ' disabled' : ''}>${label}</button>`;
  return `<div class="noprint">${btn(-1, 'قبلی', REP_PAGE === 0)} <span>صفحه ${REP_PAGE + 1} از ${n}</span> ${btn(1, 'بعدی', REP_PAGE >= n - 1)}</div>`;
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeprint', () => { if (page === 'reports') { REP_PRINT = true; render(); } });
  window.addEventListener('afterprint', () => { if (REP_PRINT) { REP_PRINT = false; render(); } });
}

/* نمایش زمان ISO به وقت محلی و تاریخ شمسی */
function localStamp(iso) {
  const d = new Date(iso || '');
  if (isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return Calc.isoToJ(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/* فقط «پرداخت» در ردیف می‌ماند؛ عملیات فرعی داخل منوی ⋯ */
function instActions(c, i) {
  if (i.cancelled) return '';
  const open = Inst.rem(i) > 0;
  const btn = (action, label, cls) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-action="${action}" data-id="${esc(c.id)}" data-n="${i.n}">${label}</button>`;
  const more = [btn('pen-inst', 'جریمه'), i.penalty ? btn('clear-pen', 'حذف جریمه') : '', open ? btn('due-inst', 'تغییر سررسید') : '', open ? btn('canc-inst', 'لغو', 'd') : ''].join('');
  return (open ? btn('pay-inst', 'پرداخت', 'p') : '') + `<details class="inst-more"><summary aria-label="عملیات بیشتر قسط ${i.n}">⋯</summary><div>${more}</div></details>`;
}

const FILTERS_KEY = 'capital-manager-report-filters';
let memFilters = [];
function savedFilters() {
  try {
    const disk = JSON.parse(localStorage.getItem(FILTERS_KEY) || 'null');
    const ok = v => (Array.isArray(v) ? v.filter(x => x && x.name && x.f) : []);
    if (typeof Vault !== 'undefined' && Vault.active()) {
      // با Vault، فیلترها (که ممکن است نام شخص داشته باشند) روی دیسک نمی‌مانند
      if (disk) { memFilters = ok(disk); localStorage.removeItem(FILTERS_KEY); }
      return memFilters;
    }
    return ok(disk);
  } catch (_) { return []; }
}
function storeFilters(list) {
  if (typeof Vault !== 'undefined' && Vault.active()) { memFilters = list.slice(-8); return; }
  try { localStorage.setItem(FILTERS_KEY, JSON.stringify(list.slice(-8))); }
  catch (_) { throw new Error('ذخیره فیلتر ناموفق بود'); }
}

/* پیشنهاد تراکنش تکراری: همان نوع، عنوان و مبلغ در دست‌کم ۳ ماه، از جمله ماه قبل، و هنوز ثبت‌نشده در این ماه */
function recurringSuggestions() {
  const today = Calc.todayIso(), cur = Calc.isoToJ(today).slice(0, 7);
  const [y, m] = cur.split('/').map(Number);
  const last = m === 1 ? (y - 1) + '/12' : y + '/' + String(m - 1).padStart(2, '0');
  const groups = new Map();
  // موردی که در دوره‌ای‌ها یا برنامه‌ها هست دوباره پیشنهاد نمی‌شود تا دو بار ثبت نشود
  const known = new Set([...(DB.get().recurring || []), ...(DB.get().planned || []).filter(p => !p.done)].map(x => String(x.title).trim()));
  for (const t of Calc.activeTx(DB.get().transactions)) {
    if ((t.type !== 'income' && t.type !== 'expense') || !t.title || t.date > today) continue;
    const key = JSON.stringify([t.type, t.title, t.amount]);
    const g = groups.get(key) || { months: new Set(), tx: t };
    g.months.add(Calc.isoToJ(t.date).slice(0, 7));
    if (t.date >= g.tx.date) g.tx = t;
    groups.set(key, g);
  }
  return [...groups.values()].filter(g => g.months.size >= 3 && g.months.has(last) && !g.months.has(cur) && !known.has(g.tx.title.trim())).map(g => g.tx).slice(0, 3);
}
function recurringSuggestionsCard() {
  const list = recurringSuggestions();
  if (!list.length) return '';
  return `<div class="card"><b>تراکنش‌های تکراری این ماه</b>${list.map(t => `<div class="mt-8">${esc(t.title)} - <span class="rec-amt">${money(t.amount)}</span> <button type="button" data-action="rec-add" data-id="${esc(t.id)}">ثبت</button></div>`).join('')}</div>`;
}

const DASH_KEY = 'capital-manager-dash-sections';
function dashSections() {
  try { return JSON.parse(localStorage.getItem(DASH_KEY) || '{}') || {}; } catch (_) { return {}; }
}
function dashSection(id, title, open, body) {
  const saved = dashSections()[id];
  return `<details class="dash-sec" data-sec="${id}" ${(saved === undefined ? open : saved) ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
}


/* === js/actions.js === */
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


/* === js/boot.js === */
/* P2-6: حفظ مقادیر فرم نیمه‌پرشده هنگام به‌روزرسانی از تب دیگر */
function snapshotForms() {
  const out = {};
  document.querySelectorAll('#view form[data-preserve]').forEach(f => {
    const key = f.dataset.preserve;
    out[key] = [...f.elements].filter(e => e.name && !['file','password','submit','button'].includes(e.type)).map(e => [e.name, e.value, e.checked]);
  });
  return out;
}
function restoreForms(snap) {
  if (!snap) return;
  Object.entries(snap).forEach(([key, vals]) => {
    const f = document.querySelector(`#view form[data-preserve="${key}"]`);
    if (!f) return;
    if (!Array.isArray(vals)) return;
    vals.forEach(([name, val, checked]) => {
      const inp = [...f.elements].find(e => e.name === name && (e.type !== 'radio' || e.value === val));
      if (!inp) return;
      if (inp.type === 'checkbox' || inp.type === 'radio') inp.checked = checked;
      else if (!inp.readOnly || inp.dataset.date) inp.value = val;
    });
  });
}

function render(opts = {}) {
  applyTheme(getTheme());
  if (getPinRecord() && !pinUnlocked) {
    const v = $('#view');
    if (v) v.innerHTML = '<div class="card"><div class="empty">برنامه قفل است. برای مشاهده اطلاعات، پین خود را وارد کنید.</div></div>';
    showLockScreen();
    return;
  }
  const preserve = opts.preserveForms ? snapshotForms() : null;
  const recovery = DB.recoveryInfo ? DB.recoveryInfo() : {};
  const swBanner = swWaiting ? '<div class="card al-info update-banner" role="status"><span>نسخه جدید برنامه آماده است.</span><button type="button" class="p" data-action="sw-reload">بارگذاری مجدد</button></div>' : '';
  const lockCapabilityBanner = DB.supportsAtomicLocks && !DB.supportsAtomicLocks() ? '<div class="card al-info" role="status"><b>هشدار هم‌زمانی</b><p>این مرورگر قفل اتمیک بین تب‌ها (Web Locks) را ارائه نمی‌کند. برای تضمین کامل هم‌زمانی، برنامه را هم‌زمان در چند تب باز نکنید.</p></div>' : '';
  const recoveryBanner = (recovery.writeLocked || recovery.storageUnavailable || recovery.storageFailure) ? `<div class="card neg" role="alert"><b>هشدار ذخیره‌سازی</b><p>${recovery.writeLocked ? 'داده ذخیره‌شده خراب یا متعلق به نسخه جدیدتر است؛ نوشتن برای جلوگیری از نابودی اطلاعات قفل شده است.' : recovery.storageUnavailable ? 'فضای ذخیره‌سازی مرورگر در دسترس نیست؛ تغییرات ذخیره نخواهند شد.' : 'ذخیره‌سازی با خطای ظرفیت یا دسترسی روبه‌رو شده است؛ ابتدا خروجی فوری بگیرید.'}</p>${recovery.corruptRaw != null ? '<button type="button" data-action="download-corrupt">دانلود داده خام</button> ' : ''}<button type="button" data-action="export-json">خروجی فوری</button> <label class="card file-btn inline-block">بازیابی پشتیبان <input type="file" accept=".json,application/json" data-change="restore-file"></label> <button type="button" data-action="fresh-recovery">شروع تازه (با حفظ نسخه خام)</button></div>` : '';
  let n = 0, pageHtml = '';
  try { n = Notif.build().length; } catch (err) { console.error('Notification build failed', err); }
  $('#bell').innerHTML = UI.icon('bell', 22) + (n ? `<em class="bd">${n}</em>` : '');
  $('#bell').setAttribute('aria-label', n ? `اعلان‌ها، ${n} اعلان جدید` : 'اعلان‌ها');
  $('#bell').title = n ? `${n} اعلان` : 'اعلان‌ها';
  nav();
  try {
    const pageFn = { budget: budgetSettingsCard, search: searchPage, dashboard, installments: instPage, capital: capitalPage, reports: reportsPage, calendar: calendarPage, recurring: recurringCard, notifications: notifPage, debts: debtsPage, transactions, accounts, settings, about: aboutPage }[page];
    if (typeof pageFn !== 'function') throw new Error('صفحه ناشناخته است');
    pageHtml = pageFn();
  } catch (err) {
    console.error('Page rendered in safe mode', page, err);
    recordError('render', err && err.message);
    pageHtml = `<div class="card neg" role="alert"><b>این بخش به‌دلیل ناسازگاری یک رکورد بارگذاری نشد.</b><p>اطلاعات خام حفظ شده‌اند. از پشتیبان‌گیری استفاده کنید و برای بررسی به تنظیمات بروید.</p><button type="button" data-action="go" data-id="settings">رفتن به تنظیمات و بازیابی</button></div>`;
  }
  const quarantined = (DB.get().quarantine || []).length;
  const quarantineNotice = quarantined ? `<div class="card neg" role="status"><b>${quarantined} رکورد ناسازگار قرنطینه شده است.</b><p>رکوردهای سالم در دسترس‌اند و داده‌های قرنطینه‌شده حذف نشده‌اند؛ پیش از پاک‌سازی، خروجی پشتیبان بگیرید.</p>${DB.get().quarantine.some(x => x.detached) ? '<p>تراکنش‌ها و پرداخت‌های وابسته حفظ شده‌اند ولی پیوندشان برداشته شده است؛ موجودی و مانده‌ها را بررسی کنید.</p>' : ''}<div class="mt-6"><button type="button" data-action="export-quarantine">خروجی قرنطینه</button> <button type="button" data-action="go" data-id="settings">مدیریت در تنظیمات</button></div><details><summary>مشاهده جزئیات قرنطینه</summary><ul>${DB.get().quarantine.slice(-30).map(x => `<li>${esc(x.label)}: ${esc(x.reason)}</li>`).join('')}</ul></details></div>` : '';
  const act = document.activeElement, keep = act && $('#view').contains(act) && act.dataset.action ? { ...act.dataset } : null;
  $('#view').innerHTML = swBanner + lockCapabilityBanner + recoveryBanner + quarantineNotice + `<h1 class="pt" tabindex="-1">${esc(PAGES[page] || 'نتایج جستجو')}</h1>` + groupTabs() + pageHtml;
  document.title = (PAGES[page] || 'نتایج جستجو') + ' · ' + APP_NAME;
  $('#fab').hidden = page === 'dashboard' && !DB.get().accounts.length;
  UI.enhance($('#view'));
  if (preserve) restoreForms(preserve);
  else if (!Vault.active()) {
    try {
      const draftRaw = sessionStorage.getItem('capital-manager-draft-forms');
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        restoreForms(draft);
        sessionStorage.removeItem('capital-manager-draft-forms');
      }
    } catch (_) {}
  }
  if (window.POLISH_READY) polish();
  if (document.body.classList.contains('privacy-on')) $('#view').querySelectorAll('svg title').forEach(t => t.remove());
  if (keep) { const el = [...$('#view').querySelectorAll('[data-action]')].find(x => Object.keys(keep).every(k => x.dataset[k] === keep[k])); if (el) el.focus({ preventScroll: true }); }
  if (opts.focusHeading) {
    const h = $('#view h1.pt');
    if (h) try { h.focus({ preventScroll: true }); } catch (_) {}
  }
}

let _searchT;
const syncSearchClear = () => {
  const btn = $('#searchClear'), inp = $('#search');
  if (btn && inp) btn.hidden = !inp.value;
};
$('#search').oninput = e => {
  syncSearchClear();
  clearTimeout(_searchT);
  _searchT = setTimeout(() => {
    q = e.target.value.trim();
    if (q) go('search', false);
    else if (page === 'search') go(window.lastPage || 'dashboard', false);
    else render({ preserveForms: true });
  }, 150);
};
if ($('#searchClear')) {
  $('#searchClear').onclick = () => {
    $('#search').value = '';
    q = '';
    syncSearchClear();
    if (page === 'search') go(window.lastPage || 'dashboard', false);
    $('#search').focus();
  };
}
document.addEventListener('keydown', e => {
  const tag = (e.target && e.target.tagName) || '';
  const editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
  if (document.querySelector('.ov, .lock-screen')) return;
  if (((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'k') || (e.key === '/' && !editing)) {
    e.preventDefault();
    const s = document.querySelector('#search');
    if (s) { s.focus(); s.select(); }
  }
});
const setMenuExpanded = v => document.querySelectorAll('[data-action="menu"]').forEach(b => b.setAttribute('aria-expanded', String(v)));
let menuOpener = null;
const openMenu = () => { menuOpener = document.activeElement; $('#side').classList.add('open'); $('#scrim').classList.add('on'); setMenuExpanded(true); setTimeout(() => { const f = $('#nav button, #nav a'); if (f) f.focus(); }, 250); };
const closeMenu = () => {
  const was = $('#side').classList.contains('open');
  $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); setMenuExpanded(false);
  if (was && menuOpener && menuOpener.isConnected) menuOpener.focus();
};
$('#scrim').onclick = closeMenu;
$('.logo').innerHTML = UI.icon('wallet', 22);
$('.si').innerHTML = UI.icon('search', 18);
$('#fab').innerHTML = UI.icon('plus', 28);
$('#fab').onclick = () => quickMenu();
$('#bell').onclick = () => go('notifications');
const PRIVACY_KEY = 'capital-manager-privacy';
const applyPrivacy = on => {
  document.body.classList.toggle('privacy-on', !!on);
  const b = $('#privacyBtn');
  if (b) {
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.innerHTML = UI.icon(on ? 'eyeOff' : 'eye', 20);
  }
};
try { applyPrivacy(localStorage.getItem(PRIVACY_KEY) === '1'); } catch (_) { applyPrivacy(false); }
if ($('#privacyBtn')) {
  $('#privacyBtn').onclick = () => {
    const next = !document.body.classList.contains('privacy-on');
    try { localStorage.setItem(PRIVACY_KEY, next ? '1' : '0'); } catch (_) {}
    applyPrivacy(next);
    render();
    toast(next ? 'مبالغ مخفی شدند' : 'مبالغ نمایش داده می‌شوند');
  };
}
$('#themeBtn').onclick = () => toggleTheme();

if (DB.onChange) {
  DB.onChange(ev => {
    if (ev.type === 'remote') {
      toast('داده در تب دیگر تغییر کرده — در حال به‌روزرسانی');
      render({ preserveForms: true });
    } else if (ev.type === 'locked') {
      toast('هشدار: ' + (ev.reason || 'ذخیره‌سازی قفل شد'));
      render({ preserveForms: true });
    }
  });
}

/* P2-11: خطاها فرو برده نمی‌شوند (return false) و پیام کاربرپسند + لاگ محلی ثبت می‌شود */
window.onerror = function (msg, src, line, col, err) {
  console.error(msg, src, line, err);
  recordError('error', (err && err.message) || msg);
  try { toast('خطای غیرمنتظره‌ای رخ داد. جزئیات در گزارش محلی خطا ذخیره شد.'); } catch (_) {}
  return false;
};
window.addEventListener('unhandledrejection', e => {
  console.error(e.reason);
  recordError('rejection', (e.reason && e.reason.message) || String(e.reason));
  try { toast('عملیات کامل نشد: ' + (e.reason && e.reason.message ? e.reason.message : 'خطای نامشخص')); } catch (_) {}
});

applyTheme(getTheme());
if (Vault.locked(DB.KEY)) {
  const v = $('#view');
  if (v) v.innerHTML = '<div class="card"><div class="empty">داده‌ها رمزنگاری شده‌اند. برای مشاهده اطلاعات، رمز داده را وارد کنید.</div></div>';
} else {
  render();
  if (getPinRecord() && !pinUnlocked) showLockScreen();
}

try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (_) {}
(function () {
  const s = DB.get().settings || {};
  const last = s.lastBackupAt;
  if (last) {
    const days = Math.floor((Date.now() - new Date(last).getTime()) / 86400000);
    if (days >= 14) setTimeout(() => toast('بیش از ' + days + ' روز از آخرین پشتیبان گذشته — لطفاً پشتیبان بگیرید'), 2000);
  }
})();

/* ثبت Service Worker با اعلان «نسخه جدید آماده است» (P2-11) */
try {
  /* همگام‌سازی خودکار از IndexedDB در صورت وجود نسخه جدیدتر */
  if (DB.restoreFromIDBIfNewer) {
    DB.restoreFromIDBIfNewer().then(updated => { if (updated && !(getPinRecord() && !pinUnlocked)) { render(); toast('اطلاعات جدیدتر از IndexedDB بازیابی شد'); } });
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      if (reg.waiting) { swWaiting = reg.waiting; render({ preserveForms: true }); }
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            swWaiting = nw;
            render({ preserveForms: true });
          }
        });
      });
    }).catch(err => {
      if (typeof recordError === 'function') recordError('service-worker', String(err && err.message || 'registration failed').replace(/https?:\/\/\S+/g, '[url]').slice(0, 160));
    });
  }
} catch (err) {
  if (typeof recordError === 'function') recordError('service-worker', String(err && err.message || 'registration failed').replace(/https?:\/\/\S+/g, '[url]').slice(0, 160));
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMenu();
});


/* ===== رمزنگاری داده‌ها ===== */
function getVaultKeys() {
  const keys = [DB.KEY, DB.AUTOSNAP_KEY];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(DB.KEY + '-corrupt-')) keys.push(key);
    }
  } catch (e) { throw new Error('فهرست‌کردن کلیدهای حساس برای Vault ناموفق بود: ' + (e.message || e)); }
  return [...new Set(keys)];
}


function showVaultLock() {
  if (document.getElementById('vaultLock')) return;
  const VLOCK_KEY = 'capital-manager-vault-lock';
  const box = document.createElement('div');
  box.className = 'lock-screen vault-lock';
  box.id = 'vaultLock';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'vault-title');
  box.innerHTML = '<form class="pk"><h2 id="vault-title">داده‌ها رمزنگاری شده‌اند</h2><label>رمز داده<input type="password" autocomplete="current-password" required></label><p class="pin-error" role="alert" aria-live="assertive"></p><div class="modal-actions"><button type="submit" class="p flex-1">باز کردن</button></div><p class="info-note">در صورت فراموشی رمز، داده رمزنگاری‌شده قابل بازیابی نیست و باید از نسخه پشتیبان قبلی استفاده کنید.</p></form>';
  const others = [...document.body.children];
  others.forEach(el => { try { el.inert = true; } catch (_) {} });
  document.body.appendChild(box);
  UI.trapFocus(box);
  const errEl = box.querySelector('p[role="alert"]');
  let fails = Number(localStorage.getItem(VLOCK_KEY + '-n')) || 0;
  let lockUntil = Number(localStorage.getItem(VLOCK_KEY)) || 0;
  let timer = null;
  const startTimer = () => {
    clearInterval(timer);
    timer = setInterval(() => {
      const left = Math.ceil((lockUntil - Date.now()) / 1000);
      if (left <= 0) { clearInterval(timer); errEl.textContent = ''; }
      else errEl.textContent = `تلاش‌های زیاد؛ لطفاً ${left} ثانیه دیگر تلاش کنید`;
    }, 500);
  };
  if (Date.now() < lockUntil) startTimer();
  box.querySelector('input').focus();
  box.querySelector('form').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (Date.now() < lockUntil) {
      errEl.textContent = `تلاش‌های زیاد؛ لطفاً ${Math.ceil((lockUntil - Date.now()) / 1000)} ثانیه صبر کنید`;
      return;
    }
    try {
      const keys = getVaultKeys();
      await Vault.unlock(box.querySelector('input').value, keys);
      // پس از unlock نیز Mirror قدیمی/نیمه‌مهاجرت‌شده را ممیزی و در صورت امکان دوباره رمز می‌کنیم.
      try {
        await DB.secureVaultMirrors(keys);
        await Vault.flush();
      } catch (integrityError) {
        DB.lockForVaultIntegrity(integrityError);
        errEl.textContent = 'رمز درست است، اما وجود نسخهٔ plaintext یا نقص در IndexedDB تأیید شد. داده‌ها قفل ماندند؛ پس از بررسی فضای ذخیره‌سازی صفحه را تازه‌سازی کنید.';
        return;
      }
      clearInterval(timer);
      localStorage.removeItem(VLOCK_KEY + '-n');
      localStorage.removeItem(VLOCK_KEY);
      DB.checkRemote(); box.remove();
      others.forEach(el => { try { el.inert = false; } catch (_) {} });
      render();
      if (getPinRecord() && !pinUnlocked) showLockScreen();
    } catch (unlockError) {
      // خطای سازگاری/دادهٔ plaintext با رمز اشتباه یکی نیست؛ شمارنده brute-force فقط برای خطای رمز است.
      if (unlockError && /plaintext|رمزگذاری‌شده نیست|کلید حساس/.test(String(unlockError.message || ''))) {
        errEl.textContent = unlockError.message;
        return;
      }
      fails++;
      localStorage.setItem(VLOCK_KEY + '-n', String(fails % 5));
      if (fails >= 5) {
        lockUntil = Date.now() + 30000;
        localStorage.setItem(VLOCK_KEY, String(lockUntil));
        fails = 0;
        errEl.textContent = '۵ تلاش ناموفق؛ ورود به مدت ۳۰ ثانیه قفل شد';
        startTimer();
      } else {
        errEl.textContent = `رمز نادرست است (${5 - fails} تلاش باقی‌مانده)`;
      }
    }
  });
}
if (Vault.locked(DB.KEY)) showVaultLock();

ACTIONS['vault-toggle'] = () => safe(async () => {
  if (Vault.active()) {
    const r = await UI.ask('خاموش کردن رمزنگاری', [{ name: 'p', label: 'رمز فعلی داده', kind: 'password' }]);
    if (!r) return;
    await DB.withVaultLock(async () => {
      if (!Vault.active()) throw new Error('وضعیت Vault در تب دیگری تغییر کرده است؛ صفحه را دوباره بارگذاری کنید.');
      const keys = getVaultKeys();
      try {
        // Vault تا پایان mirror اتمیک IndexedDB فعال می‌ماند؛ شکست mirror باعث بازگشت ciphertext می‌شود.
        await Vault.disable(r.p, keys, async () => {
          if (IDBStore && IDBStore.isSupported()) await DB.syncToIDB();
        });
      } catch (e) {
        if (Vault.active()) {
          try { await DB.secureVaultMirrors(keys); await Vault.flush(); }
          catch (repairError) {
            DB.lockForVaultIntegrity(new Error('خاموش‌سازی Vault و بازگردانی mirror رمزنگاری‌شده شکست خورد: ' + (repairError.message || repairError)));
            throw new Error('یکپارچگی امنیتی مخزن قابل تأیید نیست؛ ثبت مالی قفل شد.');
          }
        }
        if (e && e.rollbackFailed) {
          DB.lockForVaultIntegrity(e);
          throw new Error('بازگردانی امن Vault کامل نشد؛ ثبت مالی قفل شد و باید نسخه پشتیبان بررسی شود.');
        }
        throw e;
      }
      DB.notifyVaultChanged(false);
    });
    toast('رمزنگاری خاموش شد و داده‌ها در مخازن قابل‌خواندن همگام شدند.');
  } else {
    const r = await UI.ask('رمزنگاری داده‌ها — فراموشی رمز یعنی از دست رفتن داده‌ها؛ اول پشتیبان بگیرید', [{ name: 'a', label: 'رمز جدید (حداقل ۸ کاراکتر)', kind: 'password' }, { name: 'b', label: 'تکرار رمز', kind: 'password' }]);
    if (!r) return;
    if (r.a !== r.b) throw new Error('دو رمز یکسان نیستند');
    await DB.withVaultLock(async ({ revision }) => {
      if (Vault.active()) throw new Error('Vault در تب دیگری فعال شده است؛ صفحه را دوباره بارگذاری کنید.');
      if (!Number.isSafeInteger(revision) || revision !== DB.get().rev) throw new Error('Revision داده در زمان مهاجرت تغییر کرده است؛ دوباره تلاش کنید.');
      const keys = getVaultKeys();
      try {
        await Vault.enable(r.a, keys);
    savedFilters();
        await DB.secureVaultMirrors(keys);
        await Vault.flush();
        // کنترل نهایی: داده اصلی و snapshot باید ciphertext باشند و هیچ کلید حساس اضافه‌ای باقی نماند.
        for (const key of keys) {
          const raw = localStorage.getItem(key);
          if (raw != null && !raw.startsWith('E1:')) throw new Error('نسخه plaintext در localStorage باقی مانده است: ' + key);
        }
      } catch (migrationError) {
        if (Vault.active()) {
          try {
            // بازگردانی، هم localStorage و هم mirror IDB را به وضعیت plaintext قبلی برمی‌گرداند.
            await Vault.disable(null, keys, async () => {
              if (IDBStore && IDBStore.isSupported()) await DB.syncToIDB();
            });
          } catch (rollbackError) {
            DB.lockForVaultIntegrity(new Error('مهاجرت Vault شکست خورد و rollback نیز کامل نشد: ' + (rollbackError.message || rollbackError)));
            throw new Error('وضعیت امنیتی ذخیره‌سازی قابل تضمین نیست. ثبت مالی قفل شد؛ صفحه را نبندید و از خروجی/بازیابی پشتیبان کمک بگیرید.');
          }
        }
        if (migrationError && migrationError.rollbackFailed) {
          DB.lockForVaultIntegrity(migrationError);
          throw new Error('بازگردانی اولیه Vault شکست خورد؛ ثبت مالی قفل شد.');
        }
        throw new Error('Vault فعال نشد؛ داده‌های حساس در مخزن اصلی به حالت قبل برگشتند. علت: ' + (migrationError.message || migrationError));
      }
      DB.notifyVaultChanged(true);
    });
    toast('رمزنگاری روشن شد؛ نسخه‌های حساس IndexedDB نیز تأیید شدند.');
  }
  render();
});

window.addEventListener('pagehide', () => {
  if (typeof DB !== 'undefined' && typeof DB.flushIDB === 'function') {
    DB.flushIDB().catch(err => console.warn('flushIDB on pagehide:', err));
  }
});

const skipLink = document.querySelector('.skip-link');
if (skipLink) skipLink.addEventListener('click', e => { e.preventDefault(); $('#view').focus(); });
/* C-01 */
if (!window.isSecureContext) toast('برای پین، رمزنگاری و پشتیبان رمزدار، برنامه را با HTTPS باز کنید.', 8000);

// میانبر Alt+N: ثبت سریع (مستقل از زبان کیبورد)
document.addEventListener('keydown', e => {
  if (e.code !== 'KeyN' || !e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (document.querySelector('.ov,#pinLock,#vaultLock')) return;
  e.preventDefault(); quickMenu();
});

// حرکت بین روزهای تقویم با کلیدهای جهت (چیدمان راست‌به‌چپ)
document.addEventListener('keydown', e => {
  const step = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
  const day = step && e.target.closest && e.target.closest('button[data-d]');
  if (!day) return;
  const all = [...day.parentElement.querySelectorAll('button[data-d]')];
  const next = all[all.indexOf(day) + step];
  e.preventDefault();
  if (next) next.focus();
});

// با تغییر نوع گزارش، فقط فیلترهای مؤثر آن نمایش داده می‌شوند
document.addEventListener('change', e => {
  const form = e.target.name === 'id' && e.target.closest('form[data-submit="apply-report"]');
  if (form) form.querySelectorAll('label[data-rf]').forEach(l => { l.hidden = !Rep.uses(e.target.value, l.dataset.rf); });
});

// نمودار تعاملی: لمس، کلیک یا Enter جزئیات را زیر نمودار نشان می‌دهد
const showChartDetail = e => {
  const pick = e.target.closest && e.target.closest('[data-detail]');
  if (!pick) return;
  if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); }
  const card = pick.closest('.card');
  if (!card) return;
  let out = card.querySelector('.chart-detail');
  if (!out) { out = document.createElement('p'); out.className = 'chart-detail rec-amt'; out.setAttribute('aria-live', 'polite'); card.appendChild(out); }
  out.textContent = pick.dataset.detail;
  card.querySelectorAll('[data-detail]').forEach(x => x.classList.toggle('picked', x === pick));
};
document.addEventListener('click', showChartDetail);
document.addEventListener('keydown', showChartDetail);
document.addEventListener('toggle', e => {
  if (!e.target.dataset || !e.target.dataset.sec) return;
  try { localStorage.setItem(DASH_KEY, JSON.stringify({ ...dashSections(), [e.target.dataset.sec]: e.target.open })); } catch (_) {}
}, true);

/* راهنمای میانبرها با کلید ؟ */
document.addEventListener('keydown', e => {
  if ((e.key !== '?' && e.key !== '؟') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (document.querySelector('.ov,#pinLock,#vaultLock')) return;
  UI.toast('Ctrl+K یا / : جستجو — Alt+N : ثبت سریع', 8000);
});


/* === js/polish.js === */
/* چیدمان: فرم‌ها و بخش‌های ثانویه جمع‌شونده، حالت خالی */
const OPEN_BOXES = new Set();
function boxUp(nodes, key, title) {
  if (!nodes.length) return;
  const d = document.createElement('details'), s = document.createElement('summary');
  d.className = key === 'apply-report' ? 'box noprint' : 'box'; s.textContent = title; d.open = OPEN_BOXES.has(key);
  d.addEventListener('toggle', () => { d.open ? OPEN_BOXES.add(key) : OPEN_BOXES.delete(key); });
  nodes[0].before(d); d.append(s, ...nodes);
}
const BOX_TITLES = { 'add-acc': 'حساب جدید', 'add-contract': 'قرارداد اقساطی جدید', 'add-debt': 'طلب یا بدهی جدید', 'add-capital': 'حرکت سرمایه', 'add-asset': 'دارایی جدید', 'add-plan': 'برنامه مالی', 'apply-report': 'انتخاب گزارش و فیلترها' };
/* فرم قرارداد در سه مرحله */
function stepForm(form) {
  if (!form || form.dataset.stepped) return;
  form.dataset.stepped = '1';
  const steps = [];
  [...form.children].forEach(el => {
    if (el.classList.contains('section-title')) steps.push([]);
    if (steps.length && !el.matches('button[type="submit"]')) steps[steps.length - 1].push(el);
  });
  const submit = form.querySelector('button[type="submit"]'), nav = document.createElement('div');
  nav.className = 'modal-actions form-span-all';
  const back = document.createElement('button'), next = document.createElement('button');
  back.type = next.type = 'button'; back.textContent = 'مرحله قبل'; next.textContent = 'مرحله بعد'; next.className = 'p';
  nav.append(back, next); submit.before(nav);
  let at = 0;
  const show = n => {
    at = n;
    steps.forEach((g, i) => g.forEach(el => el.classList.toggle('step-off', i !== n)));
    back.hidden = n === 0; next.hidden = n === steps.length - 1; submit.classList.toggle('step-off', n !== steps.length - 1);
  };
  const valid = () => steps[at].every(el => [...el.querySelectorAll('input, select')].every(f => f.closest('[hidden]') || f.reportValidity()));
  back.addEventListener('click', () => show(at - 1));
  next.addEventListener('click', () => { if (valid()) show(at + 1); });
  /* Enter در مرحله‌های اول و دوم به مرحله بعد می‌رود */
  form.addEventListener('keydown', ev => { if (ev.key === 'Enter' && at < steps.length - 1 && ev.target.matches('input')) { ev.preventDefault(); next.click(); } });
  show(0);
}

/* ردیف‌های فشرده در موبایل: فقط ستون‌های اصلی؛ با لمس، جزئیات و دکمه‌ها باز می‌شوند */
const KEY_COLS = /^(نام|طرف حساب|عنوان|تاریخ|ماه|مانده|موجودی فعلی|فعلی|مبلغ)$/;
const OPEN_ROWS = new Set();
function moreMenus(view) {
    view.querySelectorAll('button[data-action^="del-"]:not([data-action="del-filter"])').forEach(b => {
      if (b.closest('.row-more-menu') || (b.closest('td') && window.matchMedia('(max-width: 800px)').matches)) return;
      const d = document.createElement('details'), s = document.createElement('summary');
      d.className = 'row-more-menu'; s.textContent = '⋯'; s.setAttribute('aria-label', 'گزینه‌های بیشتر');
      b.replaceWith(d); d.append(s, b);
    });
  }
  function foldRows(view) {
  view.querySelectorAll('table.rt').forEach(t => {
    [...t.tBodies].forEach(body => [...body.rows].forEach(r => {
      const cells = [...r.cells], debt = !!t.closest('.debt-tbl');
      const keys = cells.filter(c => c.tagName === 'TD' && (KEY_COLS.test(c.dataset.l) || (debt && /^(سررسید|وضعیت)$/.test(c.dataset.l))));
      if (keys.length < 2 || cells.length - keys.length < 2) return;
      keys.forEach(c => c.classList.add('k'));
      r.classList.add('fold');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'row-more'; b.textContent = 'جزئیات'; b.setAttribute('aria-expanded', 'false');
      keys[keys.length - 1].append(b);
      const pay = debt && !/وصول شده|پرداخت شده/.test(r.textContent) && r.querySelector('[data-action="pay-debt"]');
      if (pay) { const c = pay.cloneNode(true); c.className = 'p debt-quick'; keys[keys.length - 1].append(c); }
      // ردیف باز پس از رندر دوباره (ویرایش، ثبت و …) باز می‌ماند
      const id = r.querySelector('[data-id]');
      r.dataset.key = page + '|' + (id ? id.dataset.id : cells.map(c => c.textContent).join('|'));
      if (OPEN_ROWS.has(r.dataset.key)) { r.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
    }));
  });
}
document.addEventListener('click', e => {
  const r = e.target.closest && e.target.closest('tr.fold');
  if (!r || (e.target.closest('button, a, input, select, label') && !e.target.closest('.row-more'))) return;
  const open = r.classList.toggle('open');
  r.querySelector('.row-more').setAttribute('aria-expanded', String(open));
  if (open) OPEN_ROWS.add(r.dataset.key); else OPEN_ROWS.delete(r.dataset.key);
});

/* کشیدن افقی روی تقویم: به راست ماه بعد، به چپ ماه قبل */
let swipe = null;
document.addEventListener('touchstart', e => {
  swipe = page === 'calendar' && e.touches.length === 1 && e.target.closest('.cal-card') ? e.touches[0] : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!swipe) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.clientX, dy = t.clientY - swipe.clientY;
  swipe = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) ACTIONS['cal-go']({ dataset: { delta: dx > 0 ? 1 : -1 } });
}, { passive: true });

/* زبانه‌های تنظیمات: دسته هر کارت از عنوان آن تعیین می‌شود */
let SET_TAB = 'عمومی';
const TEXT_KEY = 'capital-manager-text-size';
function textSize() {
  try { const v = localStorage.getItem(TEXT_KEY); return v === '115' || v === '130' ? v : '100'; } catch (_) { return '100'; }
}
function applyTextSize(v) {
  ['115', '130'].forEach(x => document.body.classList.toggle('ts-' + x, v === x));
}
applyTextSize(textSize());

function textSizeControl(card) {
  if (!card || card.querySelector('.ts-control')) return;
  const label = document.createElement('label'), select = document.createElement('select');
  label.className = 'ts-control';
  label.textContent = 'اندازه متن'; label.className = 'fs-label';
  [['100', '۱۰۰٪'], ['115', '۱۱۵٪'], ['130', '۱۳۰٪']].forEach(([value, text]) => select.add(new Option(text, value)));
  select.value = textSize();
  select.onchange = () => {
    applyTextSize(select.value);
    try { localStorage.setItem(TEXT_KEY, select.value); } catch (_) {}
  };
  label.appendChild(select);
  card.appendChild(label);
}

function settingsTabs(view) {
  const rules = [['امنیت', /PIN|پین|رمز|قفل/], ['پشتیبان', /پشتیبان|بازیابی/], ['دسته‌ها', /دسته|بودجه|برچسب/], ['داده و تاریخچه', /ظرفیت|فعالیت|تاریخچه|قرنطینه|حذف|داده/]];
  const cards = [...view.querySelectorAll(':scope > .card')];
  if (!cards.length || view.querySelector('.set-tabs')) return;
  cards.forEach(c => {
    const h = c.querySelector('h2, h3, b'), rule = h && rules.find(x => x[1].test(h.textContent));
    c.dataset.tab = rule ? rule[0] : 'عمومی';
  });
  const names = ['عمومی', 'دسته‌ها', 'امنیت', 'پشتیبان', 'داده و تاریخچه'].filter(n => cards.some(c => c.dataset.tab === n));
  if (!names.includes(SET_TAB)) SET_TAB = names[0];
  const bar = document.createElement('div');
  bar.className = 'set-tabs noprint';
  const show = () => {
    cards.forEach(c => { c.hidden = c.dataset.tab !== SET_TAB; });
    [...bar.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === SET_TAB)));
  };
  names.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = n; b.onclick = () => { SET_TAB = n; show(); };
    bar.appendChild(b);
  });
  cards[0].before(bar);
  textSizeControl(cards.find(c => c.querySelector('form[data-submit="save-set"]')));
  show();
}

/* پیش‌نمایش جدول اقساط پیش از ثبت؛ چیزی ذخیره نمی‌شود */
function instPreview(form) {
  if (!form || form.querySelector('.inst-preview')) return;
  const btn = document.createElement('button'), out = document.createElement('div');
  btn.type = 'button'; btn.textContent = 'پیش‌نمایش جدول اقساط';
  out.className = 'inst-preview tw form-span-all'; out.setAttribute('aria-live', 'polite');
  btn.onclick = () => {
    const v = fd(form), m = Calc.parseMoney;
    try {
      const c = Inst.build({ ...v, title: v.title || 'پیش‌نمایش', total: m(v.total), prepay: m(v.prepay || '0') || 0, profit: m(v.profit || '0') || 0, count: m(v.count), amount: m(v.amount), startDate: Calc.jToIso(v.startDate), firstDue: Calc.jToIso(v.firstDue), days: m(v.days) || 15 });
      out.innerHTML = `<table><thead><tr><th scope="col">قسط</th><th scope="col">سررسید</th><th scope="col">مبلغ</th></tr></thead><tbody>${c.installments.map(i => `<tr><td>${i.n}</td><td>${Calc.isoToJ(i.due)}</td><td>${money(i.amount)}</td></tr>`).join('')}</tbody></table>`;
      UI.enhance(out);
    } catch (e) { out.textContent = e.message; }
  };
  form.addEventListener('input', () => { out.textContent = ''; });
  form.append(btn, out);
}

/* جابه‌جایی بین تقویم مالی و تراکنش‌های دوره‌ای */
function planningSwitch(view) {
  if (view.querySelector('.plan-tabs')) return;
  const bar = document.createElement('nav');
  bar.className = 'set-tabs plan-tabs noprint';
  bar.setAttribute('aria-label', 'برنامه مالی');
  [['calendar', 'تقویم مالی'], ['recurring', 'تراکنش‌های دوره‌ای']].forEach(([id, text]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.action = 'go'; b.dataset.id = id; b.textContent = text;
    b.setAttribute('aria-pressed', String(page === id));
    bar.appendChild(b);
  });
  const title = view.querySelector('h1');
  if (title) title.after(bar); else view.prepend(bar);
}

/* پس از انتخاب روز، فوکوس صفحه‌کلید روی همان روز می‌ماند */
document.addEventListener('click', e => {
  const day = e.target.closest && e.target.closest('[data-action="cal-sel"]');
  if (!day) return;
  const date = day.dataset.date;
  setTimeout(() => {
    const again = document.querySelector('[data-action="cal-sel"][data-date="' + date + '"]');
    if (again) again.focus({ preventScroll: true });
  }, 60);
});

function polish() {
  document.querySelectorAll('#view .card > b:first-child').forEach(b => { b.setAttribute('role', 'heading'); b.setAttribute('aria-level', '2'); });
  const view = document.querySelector('#view');
  if (!view || document.querySelector('.lock-screen')) return;
  Object.entries(BOX_TITLES).forEach(([name, title]) => {
    const f = view.querySelector(`form[data-submit="${name}"]`), card = f && f.closest('.card');
    if (card && !card.closest('details.box')) {
      if (name === 'add-acc' && !DB.get().accounts.length) OPEN_BOXES.add(name);
      boxUp(name === 'apply-report' ? [card.querySelector('form') || card] : [card], name, title);
    }
  });
  if (page === 'settings') settingsTabs(view);
  
  if (page === 'debts') view.querySelectorAll('.card.tw').forEach(c => {
    if (c.querySelectorAll('tr').length === 1) c.insertAdjacentHTML('beforeend', '<p class="info-note">هنوز موردی ثبت نشده است. از «+ طلب یا بدهی جدید» اضافه کنید.</p>');
  });
  const goal = view.querySelector('form[data-submit="add-goal"]');
  if (goal && !goal.closest('details.box')) {
    if (!(DB.get().goals || []).length) OPEN_BOXES.add('add-goal');
    boxUp([goal], 'add-goal', 'هدف پس‌انداز جدید');
  }
  const rec = view.querySelector('form[data-submit="add-recurring"]');
  if (rec && !rec.closest('details.box')) {
    if (!(DB.get().recurring || []).length) OPEN_BOXES.add('add-recurring');
    boxUp([rec], 'add-recurring', 'تراکنش دوره‌ای جدید');
  }
  if (['accounts', 'debts', 'reports', 'capital'].includes(page)) foldRows(view);
    moreMenus(view);
  stepForm(view.querySelector('form[data-submit="add-contract"]'));
  instPreview(view.querySelector('form[data-submit="add-contract"]'));
  const period = view.querySelector('form[data-submit="add-contract"] select[name="period"]');
  const days = view.querySelector('form[data-submit="add-contract"] input[name="days"]');
  if (period && days) {
    const sync = () => { days.closest('label').hidden = period.value !== 'custom'; };
    period.addEventListener('change', sync); sync();
  }
}
window.POLISH_READY = true;
if (!Vault.locked(DB.KEY) && !(getPinRecord() && !pinUnlocked)) polish();


/* === js/pull-refresh.js === */
/* کشیدن صفحه به پایین برای به‌روزرسانی داشبورد (فقط لمسی) */
(function () {
  const main = document.querySelector('main');
  if (!main) return;
  const SLOP = 10;       // جابه‌جایی لازم برای تشخیص جهت حرکت (px)
  const DISTANCE = 110;  // مقدار کشیدن لازم برای به‌روزرسانی (px)

  const box = document.createElement('div');
  box.className = 'ptr';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = UI.icon('arrowDown', 18) + '<span></span>';
  document.body.appendChild(box);
  const label = box.querySelector('span');

  let g = null; // ژست فعال

  // کلاس ptr-on فقط وقتی داشبورد نمایش داده می‌شود تازه‌سازی پیش‌فرض مرورگر را می‌بندد
  const view = document.getElementById('view');
  const mark = () => document.documentElement.classList.toggle('ptr-on', !!view.querySelector('.dash-welcome'));
  new MutationObserver(mark).observe(view, { childList: true });
  mark();

  const ready = () => page === 'dashboard' && window.scrollY <= 2 &&
    !!document.querySelector('#view .dash-welcome') &&
    !document.body.dataset.scrollLock &&
    !document.querySelector('.ov, .lock-screen, #side.open');

  // لمس داخل فیلد ورودی یا ناحیه‌ای که خودش اسکرول خورده، ژست به‌روزرسانی نیست
  const blocked = el => {
    if (el.closest('input, textarea, select')) return true;
    for (; el && el !== main; el = el.parentElement) if (el.scrollTop > 2) return true;
    return false;
  };

  const show = dy => {
    const step = Math.max(0, Math.min(10, Math.floor(dy / DISTANCE * 10)));
    box.dataset.step = step;
    box.classList.toggle('armed', step === 10);
    label.textContent = step === 10 ? 'رها کنید تا به‌روزرسانی شود' : 'برای به‌روزرسانی پایین بکشید';
  };

  const reset = () => {
    if (g) {
      g.target.removeEventListener('touchend', end);
      g.target.removeEventListener('touchcancel', reset);
      g = null;
    }
    box.classList.remove('armed');
    delete box.dataset.step;
  };

  function end() {
    const go = g && g.pulling && g.dy >= DISTANCE && ready();
    reset();
    if (go) { render(); toast('داشبورد به‌روزرسانی شد'); }
  }

  main.addEventListener('touchstart', e => {
    reset();
    if (e.touches.length !== 1 || !ready() || blocked(e.target)) return;
    const t = e.touches[0];
    g = { x: t.clientX, y: t.clientY, dy: 0, pulling: false, target: e.target };
    // روی خود هدف ثبت می‌شود تا حتی اگر صفحه وسط ژست دوباره رندر شد، پایان لمس گم نشود
    g.target.addEventListener('touchend', end);
    g.target.addEventListener('touchcancel', reset);
  }, { passive: true });

  main.addEventListener('touchmove', e => {
    if (!g) return;
    if (e.touches.length !== 1 || !e.cancelable) return reset();
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.pulling) {
      // حرکت رو به بالا یا افقی: اسکرول عادی
      if (dy < -SLOP || (Math.abs(dx) > SLOP && Math.abs(dx) >= dy)) return reset();
      if (dy <= SLOP) return;
      g.pulling = true;
    }
    e.preventDefault();
    g.dy = dy;
    show(dy);
  }, { passive: false });
})();

