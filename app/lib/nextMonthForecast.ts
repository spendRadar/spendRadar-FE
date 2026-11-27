import { monthExpense } from '~/lib/cumulativeExpense';
import type { ForecastMonth } from '~/lib/api';
import type { DashboardCategory, TransactionMonth } from '~/types/transaction';

export interface NextMonthForecastView {
  stale: boolean;
  currentMonth: number;
  forecastMonth: number;
  currentExpense: number;
  predictedExpense: number;
  confidenceInterval: number | null;
  changeRate: number | null;
}

function seoulDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: value('year'),
    month: value('month'),
  };
}

export function resolveNextMonthForecast(
  months: readonly TransactionMonth[],
  selectedYear: number,
  category: DashboardCategory,
  forecasts: readonly ForecastMonth[],
  now = seoulDate(),
): NextMonthForecastView | null {
  if (selectedYear !== now.year) {
    return null;
  }

  const nextDate = new Date(Date.UTC(now.year, now.month, 1));
  const forecastYear = nextDate.getUTCFullYear();
  const forecastMonth = nextDate.getUTCMonth() + 1;
  const forecast = forecasts.find(
    (item) => item.month === `${forecastYear}-${String(forecastMonth).padStart(2, '0')}`,
  );
  if (
    !forecast ||
    forecast.estimatedTotal === null
  )
    return null;
  const predictedExpense =
    category === 'all'
      ? forecast.estimatedTotal
      : (forecast.categories.find((item) => item.categoryId.toLowerCase() === category)
          ?.predictedAmount ?? 0);
  const currentExpense = monthExpense(months, selectedYear, now.month, category);
  const changeRate =
    currentExpense > 0 ? ((predictedExpense - currentExpense) / currentExpense) * 100 : null;

  return {
    stale: forecast.stale || forecast.status !== 'READY',
    currentMonth: now.month,
    forecastMonth,
    currentExpense,
    predictedExpense,
    confidenceInterval: null,
    changeRate,
  };
}
