#!/usr/bin/env node
/* همگام‌سازی شماره نسخه از package.json به sw.js و js/app.js */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Invalid package.json version:', version);
  process.exit(1);
}

const updates = [
  {
    file: 'sw.js',
    re: /(const CACHE = CACHE_PREFIX \+ 'v)[^']+(';)/,
    replacement: `$1${version}$2`
  },
  {
    file: 'js/app.js',
    re: /(const APP_VERSION = ')[^']+(';)/,
    replacement: `$1${version}$2`
  }
];

for (const u of updates) {
  const full = path.join(root, u.file);
  const src = fs.readFileSync(full, 'utf8');
  if (!u.re.test(src)) {
    console.error(`Version pattern not found in ${u.file}`);
    process.exit(1);
  }
  const next = src.replace(u.re, u.replacement);
  if (next !== src) {
    fs.writeFileSync(full, next, 'utf8');
    console.log(`Updated ${u.file} -> v${version}`);
  } else {
    console.log(`Already synced ${u.file} (v${version})`);
  }
}
