import { z } from 'zod';
import { transactionCategoryValues, transactionKindValues } from '~/types/transaction';

export const addTransactionSchema = z
  .object({
    transactionKind: z.enum(transactionKindValues, {
      message: '지출 또는 수입을 선택해주세요.',
    }),
    amount: z
      .number()
      .int('금액은 정수로 입력해주세요.')
      .min(1, { message: '금액은 1원 이상이어야 합니다.' })
      .max(1000000000000),
    merchantName: z
      .string()
      .trim()
      .min(1, { message: '사용처 또는 수입 출처를 입력해주세요.' })
      .max(100),
    category: z.enum(transactionCategoryValues, {
      message: '카테고리를 선택해주세요.',
    }),
    paymentMethod: z.string().trim().max(100),
    date: z.date({ message: '날짜는 필수 입력 항목입니다.' }),
  })
  .superRefine((data, ctx) => {
    if (data.transactionKind === 'expense' && !data.paymentMethod) {
      ctx.addIssue({
        code: 'custom',
        path: ['paymentMethod'],
        message: '결제 수단을 입력해주세요.',
      });
    }
    if (data.transactionKind === 'expense' && data.category === 'income') {
      ctx.addIssue({
        code: 'custom',
        path: ['category'],
        message: '지출 카테고리를 선택해주세요.',
      });
    }
  });

export type AddTransactionSchema = z.infer<typeof addTransactionSchema>;
