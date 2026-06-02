type SalesLine = {
  loaded_qty?: number;
  sold_qty?: number;
  return_qty?: number;
  remain_qty?: number;
};

type SalesDocument = {
  items?: SalesLine[];
};

const toQuantity = (value: unknown) => Number(value ?? 0);

export const createLocalInventoryProvider = () => ({
  async validateSales(data: SalesDocument) {
    if (!Array.isArray(data.items)) {
      return;
    }

    for (const item of data.items) {
      const loadedQty = toQuantity(item.loaded_qty);
      const soldQty = toQuantity(item.sold_qty);
      const returnQty = toQuantity(item.return_qty);
      const remainQty = toQuantity(item.remain_qty);

      if ([loadedQty, soldQty, returnQty, remainQty].some((qty) => qty < 0)) {
        throw new Error('Sales quantities cannot be negative.');
      }

      const expectedRemainQty = calculateRemain({ loaded_qty: loadedQty, sold_qty: soldQty, return_qty: returnQty });

      if (item.remain_qty !== undefined && remainQty !== expectedRemainQty) {
        throw new Error('remain_qty must equal loaded_qty - sold_qty - return_qty.');
      }
    }
  },

  calculateRemain,
});

export type InventoryProvider = ReturnType<typeof createLocalInventoryProvider>;

const calculateRemain = (item: SalesLine) =>
  toQuantity(item.loaded_qty) - toQuantity(item.sold_qty) - toQuantity(item.return_qty);
