import { monthExpense } from '~/lib/cumulativeExpense';
import type { CurrentMonthForecastView } from '~/lib/currentMonthForecast';
import type { DashboardCategory, TransactionMonth } from '~/types/transaction';

export interface MonthlyExpenseBar {
  month: number;
  label: string;
  actual: number;
  forecastGap: number;
  predictedExpense: number | null;
}

const monthCount = 12;

export function buildMonthlyExpenseBars(
  months: readonly TransactionMonth[],
  year: number,
  category: DashboardCategory,
  forecast: CurrentMonthForecastView | null,
): MonthlyExpenseBar[] {
  const bars = Array.from({ length: monthCount }, (_, index) => {
    const month = index + 1;
    const isForecastMonth = forecast?.forecastMonth === month;
    const actual = isForecastMonth
      ? forecast.currentExpense
      : monthExpense(months, year, month, category);
    const predictedExpense = isForecastMonth ? forecast.predictedExpense : null;
    const forecastGap = predictedExpense === null ? 0 : Math.max(predictedExpense - actual, 0);

    return {
      month,
      label: `${month}월`,
      actual,
      forecastGap,
      predictedExpense,
    };
  });

  return bars;
}
