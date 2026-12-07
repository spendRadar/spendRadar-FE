import { monthExpense } from '~/lib/cumulativeExpense';
import type { ForecastMonth } from '~/lib/api';
import type { DashboardCategory, TransactionMonth } from '~/types/transaction';

export interface CurrentMonthForecastView {
  stale: boolean;
  currentMonth: number;
  forecastMonth: number;
  actualThrough: string;
  currentExpense: number;
  predictedExpense: number;
  confidenceInterval: number | null;
}

function seoulDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
  };
}

export function resolveCurrentMonthForecast(
  months: readonly TransactionMonth[],
  selectedYear: number,
  category: DashboardCategory,
  forecasts: readonly ForecastMonth[],
  now = seoulDate(),
): CurrentMonthForecastView | null {
  if (selectedYear !== now.year) {
    return null;
  }

  const forecastMonth = now.month;
  const forecast = forecasts.find(
    (item) => item.month === `${now.year}-${String(forecastMonth).padStart(2, '0')}`,
  );
  if (!forecast || forecast.estimatedTotal === null) return null;
  const predictedExpense =
    category === 'all'
      ? forecast.estimatedTotal
      : (forecast.categories.find((item) => item.categoryId.toLowerCase() === category)
          ?.predictedAmount ?? 0);
  // Stored monthly estimates include actuals only through the calculation's previous day.
  // Preserve that cutoff for stale results, so today's entries are never added twice.
  const calculated = forecast.generatedAt ? seoulDate(new Date(forecast.generatedAt)) : now;
  const actualThrough = new Date(
    Date.UTC(calculated.year, calculated.month - 1, calculated.day - 1),
  )
    .toISOString()
    .slice(0, 10);
  const confirmedMonths = months.map((month) => ({
    ...month,
    days: month.days.filter((day) => day.date <= actualThrough),
  }));
  const currentExpense = monthExpense(confirmedMonths, selectedYear, now.month, category);

  return {
    stale: forecast.stale || forecast.status !== 'READY',
    currentMonth: now.month,
    forecastMonth,
    actualThrough,
    currentExpense,
    predictedExpense,
    confidenceInterval: null,
  };
}
