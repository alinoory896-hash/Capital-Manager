'use strict';
/* Recursive syntax check for every executable JavaScript module in the repository. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'playwright-report', 'test-results', 'coverage', 'dist', 'build'
]);
const EXECUTABLE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs']);

function collect(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) collect(path.join(dir, entry.name), files);
      continue;
    }
    if (entry.isFile() && EXECUTABLE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files;
}

const files = collect(ROOT).sort();
let checked = 0;
for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  checked++;
}
console.log(`SYNTAX_OK: ${checked} JavaScript files (.js/.mjs/.cjs), recursive`);
