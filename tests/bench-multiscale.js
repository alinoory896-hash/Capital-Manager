'use strict';
/* Multi-scale deterministic benchmark: npm run test:bench */
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const local = new Map();
global.localStorage = {
  getItem(key) { return local.has(key) ? local.get(key) : null; },
  setItem(key, value) { local.set(key, String(value)); },
  removeItem(key) { local.delete(key); },
  key(index) { return [...local.keys()][index] ?? null; },
  get length() { return local.size; }
};

const root = path.join(__dirname, '..');
const modules = [
  'calculations', 'vault', 'database', 'accounts', 'transactions', 'installments', 'debts',
  'capital', 'categories', 'calendar', 'notifications', 'reports', 'search',
  'charts', 'ui', 'dashboard', 'backup'
];
const source = modules.map(name => fs.readFileSync(path.join(root, 'js', `${name}.js`), 'utf8')).join('\n');
eval(`${source}\n;Object.assign(global,{UI,Calc,DB,Accounts,Tx,Inst,Debts,Capital,Cats,Cal,Notif,Rep,Search,Charts,Dash,Backup});`); // eslint-disable-line no-eval

const SCALES = [100, 1_000, 5_000, 10_000, 20_000, 50_000, 100_000];
const RUNS = 3;
const today = Calc.todayIso();
const now = () => performance.now();
const round = value => Math.round(value * 100) / 100;
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const p95 = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)];
};
const measure = fn => {
  const start = now();
  const value = fn();
  return { ms: round(now() - start), value };
};

function makeDataset(count) {
  const state = DB.empty();
  const a = { id: 'bencha', name: 'حساب اصلی', type: 'bank', opening: 1_000_000_000, archived: false };
  const b = { id: 'benchb', name: 'حساب دوم', type: 'cash', opening: 500_000_000, archived: false };
  state.accounts.push(a, b);
  for (let i = 0; i < count; i++) {
    const day = Calc.addDays(today, -(i % 730));
    const type = i % 4 === 0 ? 'income' : i % 4 === 1 ? 'expense' : i % 4 === 2 ? 'transfer' : 'income';
    state.transactions.push({
      id: `benchtx${i}`, seq: i + 1, type,
      title: `تراکنش آزمایشی ${i} ${i % 13 === 0 ? 'برق' : 'خدمات'}`,
      amount: 1_000 + ((i * 97) % 500_000), date: day,
      accountId: i % 2 === 0 ? a.id : b.id,
      toAccountId: type === 'transfer' ? (i % 2 === 0 ? b.id : a.id) : '',
      category: type === 'expense' ? (i % 2 ? 'خوراک' : 'حمل‌ونقل') : 'خدمات',
      ref: '', tags: i % 20 === 0 ? ['benchmark'] : []
    });
  }
  state.seq = count;
  return state;
}

/* Function scope releases temporary sorted/search/report arrays before memory sampling. */
function runScenario(count) {
  const seed = makeDataset(count);
  const load = measure(() => DB.replace(seed));
  const validation = measure(() => DB.validate(DB.get(), { strict: true }));
  if (validation.value.length) throw new Error(`Strict validation failed at ${count}: ${validation.value.slice(0, 3).join('; ')}`);

  const accountA = DB.get().accounts[0];
  const accountB = DB.get().accounts[1];
  const coldBalance = measure(() => [Accounts.balance(accountA), Accounts.balance(accountB)]);
  const cachedBalance = measure(() => [Accounts.balance(accountA), Accounts.balance(accountB)]);
  const search = measure(() => Search.run('برق'));
  const filter = measure(() => DB.get().transactions.filter(tx => tx.type === 'expense' && tx.amount >= 100_000));
  const sort = measure(() => Tx.sorted(false));
  const report = measure(() => Rep.run('pl', {}));
  const chartMarkup = measure(() => {
    const capital = Charts.capitalSeries(12);
    const expenses = Charts.expenseShare();
    return { line: Charts.line(capital), donut: Charts.donut(expenses) };
  });
  const dashboard = measure(() => Dash.stats());
  const storage = DB.storageStats();

  return {
    timings: {
      initialLoadAndCommitMs: load.ms,
      strictValidationMs: validation.ms,
      balanceColdMs: coldBalance.ms,
      balanceCachedMs: cachedBalance.ms,
      searchMs: search.ms,
      filterMs: filter.ms,
      sortMs: sort.ms,
      reportPLMs: report.ms,
      chartMarkupMs: chartMarkup.ms,
      dashboardStatsMs: dashboard.ms
    },
    storageMB: round(storage.bytes / (1024 * 1024)),
    storageMode: storage.mode,
    counts: {
      searchHits: search.value.reduce((sum, group) => sum + group.items.length, 0),
      filteredRows: filter.value.length,
      sortedRows: sort.value.length,
      reportRows: report.value.rows.length,
      balancesAreSafeIntegers: coldBalance.value.every(Number.isSafeInteger) && cachedBalance.value.every(Number.isSafeInteger),
      validationErrors: validation.value.length
    }
  };
}

const rows = [];
for (const count of SCALES) {
  const samples = [];
  let storageMB = 0, storageMode = 'unavailable', finalCounts = null;
  for (let run = 0; run < RUNS; run++) {
    if (typeof global.gc === 'function') global.gc();
    const result = runScenario(count);
    if (!result.counts.balancesAreSafeIntegers) throw new Error(`Balance result invalid at ${count}`);
    samples.push(result.timings);
    storageMB = result.storageMB;
    storageMode = result.storageMode;
    finalCounts = result.counts;
    if (typeof global.gc === 'function') global.gc();
    const memory = process.memoryUsage();
    samples.at(-1).heapUsedMB = round(memory.heapUsed / (1024 * 1024));
    samples.at(-1).rssMB = round(memory.rss / (1024 * 1024));
  }

  const metrics = {};
  const names = Object.keys(samples[0]);
  for (const name of names) {
    const values = samples.map(sample => sample[name]);
    metrics[name] = { median: median(values), p95: p95(values), samples: values };
  }
  const row = { transactions: count, runs: RUNS, ...metrics, storageMB, storageMode, ...finalCounts };
  rows.push(row);
  console.log(JSON.stringify(row));
}

const output = path.join(root, 'tests', 'bench-results-v66.json');
fs.writeFileSync(output, `${JSON.stringify({ generatedAt: new Date().toISOString(), node: process.version, gcExposed: typeof global.gc === 'function', scales: rows }, null, 2)}\n`);
console.log(`Benchmark results written: ${path.relative(root, output)}`);
