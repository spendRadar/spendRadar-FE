import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Load the real TS modules and their runtime dependencies without a test framework.
const modules = new Map();
async function sourceUrl(path) {
  if (modules.has(path)) return modules.get(path);
  const source = await readFile(new URL(`../app/${path}.ts`, import.meta.url), 'utf8');
  let js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  for (const match of [...js.matchAll(/from ['"](~\/[^'"]+|lucide-react)['"]/g)]) {
    const target = match[1].startsWith('~/')
      ? await sourceUrl(match[1].slice(2))
      : import.meta.resolve(match[1]);
    js = js.replace(match[0], `from '${target}'`);
  }
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  modules.set(path, url);
  return url;
}
const { resolveCurrentMonthForecast } = await import(await sourceUrl('lib/currentMonthForecast'));
const { buildMonthlyExpenseBars } = await import(await sourceUrl('lib/monthlyExpenseChart'));
const day = (date, amount) => ({
  date,
  summary: { expense: amount, income: 0 },
  transactions: [{ category: '식비 / 카페', amount: -amount }],
});
const months = [
  {
    year: 2026,
    month: 12,
    days: [day('2026-12-04', 75000), day('2026-12-05', 20000), day('2026-12-06', 900000)],
  },
];
const snapshot = (month, total) => ({
  month,
  estimatedTotal: total,
  stale: false,
  status: 'READY',
  generatedAt: '2026-12-06T01:00:00+09:00',
  categories: [{ categoryId: 'FOOD', predictedAmount: total }],
});
const now = { year: 2026, month: 12, day: 6 };
const forecasts = [snapshot('2026-12', 659615), snapshot('2027-01', 1000000)];
const view = resolveCurrentMonthForecast(months, 2026, 'all', forecasts, now);
assert.equal(view.forecastMonth, 12);
assert.equal(view.predictedExpense, 659615);
assert.equal(view.currentExpense, 95000); // Excludes today's entries, as the model does.
assert.equal(view.actualThrough, '2026-12-05');
const bars = buildMonthlyExpenseBars(months, 2026, 'all', view);
assert.equal(bars[11].actual, 95000);
assert.equal(bars[11].forecastGap, 564615);
assert.equal(bars[11].actual + bars[11].forecastGap, view.predictedExpense);
assert.equal(bars[0].predictedExpense, null); // January 2027 must not appear in 2026.
assert.equal(resolveCurrentMonthForecast(months, 2025, 'all', forecasts, now), null);
assert.equal(resolveCurrentMonthForecast(months, 2026, 'all', forecasts.slice(1), now), null);
assert.equal(
  resolveCurrentMonthForecast(months, 2026, 'food', forecasts, now).currentExpense,
  95000,
);

const stale = resolveCurrentMonthForecast(
  months,
  2026,
  'all',
  [
    {
      ...forecasts[0],
      stale: true,
      status: 'INSUFFICIENT_HISTORY',
      generatedAt: '2026-12-05T00:01:00+09:00',
    },
  ],
  now,
);
assert.equal(stale.actualThrough, '2026-12-04');
assert.equal(stale.currentExpense, 75000);
assert.equal(stale.stale, true);

const january = resolveCurrentMonthForecast(
  [],
  2027,
  'all',
  [
    {
      ...snapshot('2027-01', 800000),
      generatedAt: '2027-01-01T00:00:00+09:00',
    },
    snapshot('2027-02', 900000),
  ],
  { year: 2027, month: 1, day: 1 },
);
assert.equal(january.forecastMonth, 1);
assert.equal(january.predictedExpense, 800000);
assert.equal(january.currentExpense, 0);
assert.equal(january.actualThrough, '2026-12-31');
const utcSnapshot = resolveCurrentMonthForecast(
  months,
  2026,
  'all',
  [
    {
      ...forecasts[0],
      generatedAt: '2026-12-05T16:00:00Z',
    },
  ],
  now,
);
assert.equal(utcSnapshot.actualThrough, '2026-12-05');
console.log(
  'PASS: current-month API selection, chart totals, category actuals, snapshot cutoff, stale data, Seoul date and year rollover',
);
