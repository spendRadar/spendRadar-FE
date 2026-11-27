import { CircleHelp } from 'lucide-react';
import { transactionCategories, type TransactionMonth } from '~/types/transaction';
import type { AddTransactionSchema } from '~/schema/add-transaction';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? `요청 실패 (${response.status})`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export function seoulToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

interface ApiTransaction {
  id: number;
  name: string;
  date: string;
  categoryId: string;
  category: string;
  amount: number;
  type: 'income' | 'expense';
  description: string | null;
  paymentMethod: string | null;
}

interface ApiMonth {
  year: number;
  month: number;
  days: {
    date: string;
    summary: { expense: number; income: number };
    transactions: ApiTransaction[];
  }[];
}

export async function fetchTransactions(signal?: AbortSignal): Promise<TransactionMonth[]> {
  const months = await api<ApiMonth[]>('/transactions', { signal });
  return months.map((month) => ({
    ...month,
    days: month.days.map((day) => ({
      ...day,
      transactions: day.transactions.map((transaction) => ({
        ...transaction,
        id: String(transaction.id),
        account: transaction.paymentMethod ?? '',
        icon:
          transactionCategories.find(
            (option) => option.value === transaction.categoryId.toLowerCase(),
          )?.icon ?? CircleHelp,
      })),
    })),
  }));
}

export function transactionRequest(data: AddTransactionSchema, date: string) {
  return {
    name: data.merchantName,
    date,
    amount: data.amount,
    categoryId: data.transactionKind === 'income' ? 'income' : data.category,
    type: data.transactionKind,
    paymentMethod: data.transactionKind === 'income' ? null : data.paymentMethod,
  };
}

export function transactionsChanged() {
  window.dispatchEvent(new Event('transactions-changed'));
}

export interface ForecastMonth {
  month: string;
  status: string;
  stale: boolean;
  errorCode: string | null;
  generatedAt: string | null;
  estimatedTotal: number | null;
  categories: { categoryId: string; categoryName: string; predictedAmount: number }[];
  intervalLevel: number | null;
}

export interface Dashboard {
  month: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  predictedMonthEndExpense: number | null;
  forecast: ForecastMonth;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatExchange {
  status: string;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  result: { explanationSource: string };
}
