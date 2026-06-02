import { createInventoryService } from '../inventory/inventory.service';
import { normalizeStatus } from '../../utils/status';

type SalesItem = {
  loaded_qty?: number;
  sold_qty?: number;
  return_qty?: number;
  remain_qty?: number;
  [key: string]: unknown;
};

type SalesEntryData = {
  status?: string;
  items?: SalesItem[];
  [key: string]: unknown;
};

export const createSalesService = (strapi: any) => {
  const inventoryService = createInventoryService(strapi);

  return {
    async prepareSalesEntry(data: SalesEntryData) {
      const normalizedData: SalesEntryData = {
        ...data,
        status: normalizeStatus(data.status),
      };

      if (Array.isArray(normalizedData.items)) {
        normalizedData.items = normalizedData.items.map((item) => ({
          ...item,
          loaded_qty: Number(item.loaded_qty ?? 0),
          sold_qty: Number(item.sold_qty ?? 0),
          return_qty: Number(item.return_qty ?? 0),
          remain_qty: item.remain_qty ?? inventoryService.calculateRemain(item),
        }));
      }

      await inventoryService.validateSales(normalizedData);

      return normalizedData;
    },
  };
};
