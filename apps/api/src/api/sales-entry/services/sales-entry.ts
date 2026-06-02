import { factories } from '@strapi/strapi';
import { createSalesService } from '../../../services/sales/sales.service';

export default factories.createCoreService('api::sales-entry.sales-entry' as any, ({ strapi }) => ({
  async createDocument(data) {
    const salesService = createSalesService(strapi);
    const normalizedData = await salesService.prepareSalesEntry(data);

    return strapi.documents('api::sales-entry.sales-entry' as any).create({
      data: normalizedData as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);
  },

  async updateDocument(documentId, data) {
    const salesService = createSalesService(strapi);
    const normalizedData = await salesService.prepareSalesEntry(data);

    return strapi.documents('api::sales-entry.sales-entry' as any).update({
      documentId,
      data: normalizedData as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);
  },
}));
