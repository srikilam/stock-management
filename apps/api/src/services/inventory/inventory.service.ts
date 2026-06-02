import { resolveInventoryProvider } from '../../providers/inventory/provider-resolver';
import { normalizeStatus } from '../../utils/status';

type TransactionLine = {
  qty?: number;
  loaded_qty?: number;
  sold_qty?: number;
  return_qty?: number;
  remain_qty?: number;
};

type TransactionData = {
  status?: string;
  items?: TransactionLine[];
  [key: string]: unknown;
};

export const createInventoryService = (_strapi: any) => {
  const provider = resolveInventoryProvider();

  return {
    normalizeTransactionStatus(data: TransactionData) {
      return {
        ...data,
        status: normalizeStatus(data.status),
      };
    },

    async validateLoadStock(data: TransactionData) {
      if (!Array.isArray(data.items)) {
        return;
      }

      for (const item of data.items) {
        if (Number(item.qty ?? 0) < 0) {
          throw new Error('Load stock quantity cannot be negative.');
        }
      }
    },

    async validateSales(data: TransactionData) {
      await provider.validateSales(data);
    },

    calculateRemain(item: { loaded_qty?: number; sold_qty?: number; return_qty?: number }) {
      return provider.calculateRemain(item);
    },
  };
};
