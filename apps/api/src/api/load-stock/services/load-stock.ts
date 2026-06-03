import { factories } from '@strapi/strapi';
import { createInventoryService } from '../../../services/inventory/inventory.service';
import { createAuditService } from '../../../services/audit/audit.service';

async function fetchLoadStockDocument(strapi: any, documentId: string) {
  return strapi.documents('api::load-stock.load-stock' as any).findOne({
    documentId,
    populate: ['van', 'employee', 'items'] as any,
  } as any);
}

export default factories.createCoreService('api::load-stock.load-stock' as any, ({ strapi }) => ({
  async createDocument(data, actor) {
    const inventoryService = createInventoryService(strapi);
    const auditService = createAuditService(strapi);

    await inventoryService.validateLoadStock(data);

    const createdDocument = await strapi.documents('api::load-stock.load-stock' as any).create({
      data: inventoryService.normalizeTransactionStatus(data) as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);

    const fullDocument = await fetchLoadStockDocument(strapi, createdDocument.documentId);
    await auditService.recordTransaction({
      action: 'CREATE',
      entityType: 'LOAD_STOCK',
      afterDocument: fullDocument,
      actor,
    });

    return createdDocument;
  },

  async updateDocument(documentId, data, actor) {
    const inventoryService = createInventoryService(strapi);
    const auditService = createAuditService(strapi);
    const beforeDocument = await fetchLoadStockDocument(strapi, documentId);

    await inventoryService.validateLoadStock(data);

    const updatedDocument = await strapi.documents('api::load-stock.load-stock' as any).update({
      documentId,
      data: inventoryService.normalizeTransactionStatus(data) as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);

    const afterDocument = await fetchLoadStockDocument(strapi, updatedDocument.documentId);
    await auditService.recordTransaction({
      action:
        beforeDocument?.status !== 'CANCELLED' && afterDocument?.status === 'CANCELLED'
          ? 'CANCEL'
          : 'UPDATE',
      entityType: 'LOAD_STOCK',
      beforeDocument,
      afterDocument,
      actor,
    });

    return updatedDocument;
  },
}));
