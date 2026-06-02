import { factories } from '@strapi/strapi';
import { createInventoryService } from '../../../services/inventory/inventory.service';

export default factories.createCoreService('api::load-stock.load-stock' as any, ({ strapi }) => ({
  async createDocument(data) {
    const inventoryService = createInventoryService(strapi);

    await inventoryService.validateLoadStock(data);

    return strapi.documents('api::load-stock.load-stock' as any).create({
      data: inventoryService.normalizeTransactionStatus(data) as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);
  },

  async updateDocument(documentId, data) {
    const inventoryService = createInventoryService(strapi);

    await inventoryService.validateLoadStock(data);

    return strapi.documents('api::load-stock.load-stock' as any).update({
      documentId,
      data: inventoryService.normalizeTransactionStatus(data) as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);
  },
}));
