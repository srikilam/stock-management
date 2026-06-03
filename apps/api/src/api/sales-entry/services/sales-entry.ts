import { factories } from '@strapi/strapi';
import { createSalesService } from '../../../services/sales/sales.service';
import { createAuditService } from '../../../services/audit/audit.service';

async function fetchSalesEntryDocument(strapi: any, documentId: string) {
  return strapi.documents('api::sales-entry.sales-entry' as any).findOne({
    documentId,
    populate: ['van', 'employee', 'items'] as any,
  } as any);
}

export default factories.createCoreService('api::sales-entry.sales-entry' as any, ({ strapi }) => ({
  async createDocument(data, actor) {
    const salesService = createSalesService(strapi);
    const auditService = createAuditService(strapi);
    const normalizedData = await salesService.prepareSalesEntry(data);

    const createdDocument = await strapi.documents('api::sales-entry.sales-entry' as any).create({
      data: normalizedData as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);

    const fullDocument = await fetchSalesEntryDocument(strapi, createdDocument.documentId);
    await auditService.recordTransaction({
      action: 'CREATE',
      entityType: 'SALES_ENTRY',
      afterDocument: fullDocument,
      actor,
    });

    return createdDocument;
  },

  async updateDocument(documentId, data, actor) {
    const salesService = createSalesService(strapi);
    const auditService = createAuditService(strapi);
    const beforeDocument = await fetchSalesEntryDocument(strapi, documentId);
    const normalizedData = await salesService.prepareSalesEntry(data);

    const updatedDocument = await strapi.documents('api::sales-entry.sales-entry' as any).update({
      documentId,
      data: normalizedData as any,
      populate: ['van', 'employee', 'items'] as any,
    } as any);

    const afterDocument = await fetchSalesEntryDocument(strapi, updatedDocument.documentId);
    await auditService.recordTransaction({
      action:
        beforeDocument?.status !== 'CANCELLED' && afterDocument?.status === 'CANCELLED'
          ? 'CANCEL'
          : 'UPDATE',
      entityType: 'SALES_ENTRY',
      beforeDocument,
      afterDocument,
      actor,
    });

    return updatedDocument;
  },
}));
