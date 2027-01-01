#!/usr/bin/env node
/* بیلد تولید بدون وابستگی خارجی:
 * - ادغام ۲۵ فایل JS به app.bundle.js (با حفظ دقیق ترتیب بارگذاری index.html)
 * - ادغام ۳ فایل CSS به app.bundle.css (با پاک‌سازی کامنت و فاصله اضافه)
 * - تولید hash محتوا برای Cache Busting در sw.js و index.html
 * - کپی دارایی‌های ایستا (fonts/, icons/, manifest.json, _headers) به پوشه dist/
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function hashOf(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 10);
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .trim();
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function main() {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });

  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

  // استخراج ترتیب دقیق اسکریپت‌ها و استایل‌ها از index.html
  const jsFiles = [...indexHtml.matchAll(/<script\s+src="([^"]+\.js)"\s+defer><\/script>/g)].map(m => m[1]);
  const cssFiles = [...indexHtml.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+\.css)">/g)].map(m => m[1]);

  if (!jsFiles.length || !cssFiles.length) {
    throw new Error('Could not extract JS/CSS asset lists from index.html');
  }

  // ادغام CSS
  const rawCss = cssFiles.map(f => {
    let text = fs.readFileSync(path.join(root, f), 'utf8');
    // اصلاح مسیر نسبی فونت‌ها چون app.bundle.css در ریشه dist قرار می‌گیرد
    if (f.startsWith('css/')) text = text.replace(/url\(['"]?\.\.\/fonts\//g, "url('fonts/");
    return `/* ${f} */\n${text}`;
  }).join('\n');
  const bundledCss = minifyCss(rawCss);
  const cssHash = hashOf(bundledCss);
  const cssName = `app.bundle.${cssHash}.css`;
  fs.writeFileSync(path.join(dist, cssName), bundledCss, 'utf8');

  // ادغام JS با حفظ مرز ایمن هر فایل (بدون حذف رشته یا تغییر رفتار)
  const bundledJs = jsFiles.map(f => {
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    return `/* === ${f} === */\n${text}\n`;
  }).join('\n');
  const jsHash = hashOf(bundledJs);
  const jsName = `app.bundle.${jsHash}.js`;
  fs.writeFileSync(path.join(dist, jsName), bundledJs, 'utf8');

  // جایگزینی تگ‌های CSS و JS در dist/index.html
  let outHtml = indexHtml;
  const cssTagRe = /(\s*<link\s+rel="stylesheet"\s+href="[^"]+\.css">)+/;
  outHtml = outHtml.replace(cssTagRe, `\n<link rel="stylesheet" href="${cssName}">`);
  const jsTagRe = /(\s*<script\s+src="[^"]+\.js"\s+defer><\/script>)+/;
  outHtml = outHtml.replace(jsTagRe, `\n<script src="${jsName}" defer></script>`);
  fs.writeFileSync(path.join(dist, 'index.html'), outHtml, 'utf8');

  // تولید dist/sw.js با نام cache دارای hash تولید
  const buildTag = `${pkg.version}-${jsHash.slice(0, 6)}${cssHash.slice(0, 6)}`;
  const assets = [
    './index.html',
    './manifest.json',
    `./${cssName}`,
    `./${jsName}`,
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './fonts/Vazirmatn-Variable.woff2'
  ];
  let sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  sw = sw.replace(/const CACHE = CACHE_PREFIX \+ 'v[^']+';/, `const CACHE = CACHE_PREFIX + 'v${buildTag}';`);
  sw = sw.replace(/const ASSETS = \[[\s\S]*?\];/, `const ASSETS = ${JSON.stringify(assets, null, 2)};`);
  fs.writeFileSync(path.join(dist, 'sw.js'), sw, 'utf8');

  // کپی دارایی‌های ایستا
  copyDir(path.join(root, 'fonts'), path.join(dist, 'fonts'));
  copyDir(path.join(root, 'icons'), path.join(dist, 'icons'));
  for (const f of ['manifest.json', '_headers']) {
    if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(dist, f));
  }

  console.log(`BUILD_OK v${buildTag}`);
  console.log(`  JS:  ${jsFiles.length} files -> ${jsName} (${(bundledJs.length / 1024).toFixed(1)} KB)`);
  console.log(`  CSS: ${cssFiles.length} files -> ${cssName} (${(bundledCss.length / 1024).toFixed(1)} KB, raw ${(rawCss.length / 1024).toFixed(1)} KB)`);
  console.log(`  Out: dist/`);
}

main();
