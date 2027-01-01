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
