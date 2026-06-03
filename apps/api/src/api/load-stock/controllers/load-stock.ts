import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::load-stock.load-stock' as any, ({ strapi }) => ({
  async create(ctx) {
    const data = ctx.request.body?.data ?? {};
    const entity = await strapi.service('api::load-stock.load-stock').createDocument(data, ctx.state.user);

    return { data: entity };
  },

  async update(ctx) {
    const documentId = ctx.params.documentId ?? ctx.params.id;
    const data = ctx.request.body?.data ?? {};
    const entity = await strapi.service('api::load-stock.load-stock').updateDocument(
      documentId,
      data,
      ctx.state.user,
    );

    return { data: entity };
  },

  async delete(ctx) {
    return ctx.badRequest('Transaction documents cannot be hard deleted. Use status CANCELLED instead.');
  },
}));
