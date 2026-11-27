import { useEffect, useState } from 'react';
import { api, fetchTransactions } from './api';
import { transactionCategories, type TransactionMonth } from '~/types/transaction';

export function useLedgerMonths() {
  const [months, setMonths] = useState<TransactionMonth[]>([]);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const changed = () => setVersion((current) => current + 1);
    window.addEventListener('transactions-changed', changed);
    return () => window.removeEventListener('transactions-changed', changed);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetchTransactions(controller.signal)
      .then((data) => {
        setMonths(data);
        setError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [version]);
  return { months, error, version };
}

export function useCategoryOptions() {
  const [options, setOptions] = useState(transactionCategories);
  useEffect(() => {
    const controller = new AbortController();
    api<{ id: string; name: string }[]>('/categories', { signal: controller.signal })
      .then((categories) =>
        setOptions(
          categories.flatMap((category) => {
            const option = transactionCategories.find(
              (item) => item.value === category.id.toLowerCase(),
            );
            return option ? [{ ...option, label: category.name }] : [];
          }),
        ),
      )
      .catch(() => {
        /* Transaction errors are displayed when a request is submitted. */
      });
    return () => controller.abort();
  }, []);
  return options;
}
