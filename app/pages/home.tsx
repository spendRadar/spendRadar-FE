import { ArrowUp, CircleAlert } from 'lucide-react';
import SummaryCard from '~/components/ui/summaryCard';
import TransactionsCard from '~/components/ui/transactionsCard';
import { api, seoulToday, type Dashboard } from '~/lib/api';
import { useLedgerMonths } from '~/lib/useLedgerData';
import TransactionToolBar from '~/components/layout/transactionToolBar';
import type { TransactionMonth } from '~/types/transaction';
import { useEffect, useState } from 'react';
import type { MetaFunction } from 'react-router';

export const meta: MetaFunction = () => {
  return [
    { title: 'SpendRadar' },
    { name: 'description', content: 'Expense tracker page of SpendRadar' },
  ];
};

function monthAmount(month: TransactionMonth, kind: 'income' | 'expense') {
  return month.days.reduce((total, day) => total + day.summary[kind], 0);
}

export default function Home() {
  const [selectedYear, setSelectedYear] = useState(Number(seoulToday().slice(0, 4)));
  const [selectedMonth, setSelectedMonth] = useState(Number(seoulToday().slice(5, 7)));
  const { months, error, version } = useLedgerMonths();
  const [summaryResult, setSummary] = useState<Dashboard | null>(null);
  const [summaryError, setSummaryError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    function load() {
      api<Dashboard>(`/dashboard?month=${selectedYear}-${String(selectedMonth).padStart(2, '0')}`, {
        signal: controller.signal,
      })
        .then((data) => {
          if (controller.signal.aborted) return;
          setSummary(data);
          setSummaryError('');
          if (data.forecast.status === 'PENDING') timer = setTimeout(load, 4000);
        })
        .catch((error) => {
          if (!controller.signal.aborted) setSummaryError(error.message);
        });
    }
    load();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [selectedYear, selectedMonth, version]);
  const summary =
    summaryResult?.month === `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`
      ? summaryResult
      : null;
  const currentMonth = months.find(
    (item) => item.year === selectedYear && item.month === selectedMonth,
  ) ?? {
    year: selectedYear,
    month: selectedMonth,
    days: [],
  };

  function handlePeriodChange(year: number, month: number) {
    setSelectedYear(year);
    setSelectedMonth(month);
  }

  return (
    <div className='mx-auto flex w-full max-w-240 flex-col gap-5 px-4 pt-24'>
      {error || summaryError ? <p role='alert'>{error || summaryError}</p> : null}
      <TransactionToolBar
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        onPeriodChange={handlePeriodChange}
      />
      <div className='grid grid-cols-2 gap-5 lg:grid-cols-4'>
        <SummaryCard
          kind='income'
          amount={monthAmount(currentMonth, 'income')}
          markContent='월 수입'
          markIcon={ArrowUp}
          subContent='저장된 거래 기준'
        />
        <SummaryCard
          kind='expense'
          amount={monthAmount(currentMonth, 'expense')}
          markContent='월 지출'
          markIcon={CircleAlert}
          subContent='저장된 거래 기준'
        />
        <SummaryCard
          kind='balance'
          amount={
            summary?.balance ??
            monthAmount(currentMonth, 'income') - monthAmount(currentMonth, 'expense')
          }
          markContent='월 수입 − 지출'
          subContent='선택한 월 기준'
        />
        <SummaryCard
          kind='forecast'
          amount={summary?.predictedMonthEndExpense ?? null}
          markContent='월 예상 지출'
          subContent={summary?.forecast.stale ? '이전 계산 결과' : 'TimesFM 예측'}
        />
      </div>
      <div className='pb-6'>
        <TransactionsCard month={currentMonth} />
      </div>
    </div>
  );
}
