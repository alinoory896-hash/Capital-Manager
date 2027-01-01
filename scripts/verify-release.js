#!/usr/bin/env node
/* بررسی یکپارچگی خروجی تولید (dist/):
 * مطمئن می‌شود تمام فایل‌های ارجاع‌شده در dist/index.html و dist/sw.js واقعاً وجود دارند
 */
const fs = require('fs');
const path = require('path');

const dist = path.resolve(__dirname, '..', 'dist');
if (!fs.existsSync(dist)) {
  console.error('DIST_MISSING: Run "npm run build" first.');
  process.exit(1);
}

const errors = [];
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const refs = [
  ...[...html.matchAll(/(?:href|src)="([^"#?:]+)"/g)].map(m => m[1]),
];
for (const r of refs) {
  if (/^https?:\/\//i.test(r)) continue;
  if (!fs.existsSync(path.join(dist, r))) errors.push(`index.html missing asset: ${r}`);
}

const sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
const m = sw.match(/const ASSETS = (\[[\s\S]*?\]);/);
if (!m) {
  errors.push('sw.js ASSETS array not found');
} else {
  const assets = JSON.parse(m[1]);
  for (const a of assets) {
    const rel = a.replace(/^\.\//, '');
    if (!fs.existsSync(path.join(dist, rel))) errors.push(`sw.js missing asset: ${a}`);
  }
}

if (errors.length) {
  console.error('VERIFY_RELEASE_FAILED:\n' + errors.map(e => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(`VERIFY_RELEASE_OK: ${refs.length} index.html refs and sw.js ASSETS verified in dist/`);
