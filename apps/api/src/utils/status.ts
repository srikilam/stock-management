export const TRANSACTION_STATUSES = ['DRAFT', 'POSTED', 'CANCELLED'] as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const isTransactionStatus = (value: unknown): value is TransactionStatus =>
  typeof value === 'string' && TRANSACTION_STATUSES.includes(value as TransactionStatus);

export const normalizeStatus = (status?: unknown): TransactionStatus => {
  if (status === undefined || status === null || status === '') {
    return 'POSTED';
  }

  if (!isTransactionStatus(status)) {
    throw new Error('Invalid transaction status.');
  }

  return status;
};
