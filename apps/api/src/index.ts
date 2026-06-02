import type { Core } from '@strapi/strapi';

const publicPermissions: Record<string, string[]> = {
  employee: ['find', 'findOne', 'create', 'update'],
  'load-stock': ['find', 'findOne', 'create', 'update'],
  'load-stock-item': ['find', 'findOne', 'create', 'update', 'delete'],
  product: ['find', 'findOne', 'create', 'update'],
  report: ['dailySales'],
  'sales-entry': ['find', 'findOne', 'create', 'update'],
  'sales-entry-item': ['find', 'findOne', 'create', 'update', 'delete'],
  van: ['find', 'findOne', 'create', 'update'],
};

async function ensurePublicPermissions(strapi: Core.Strapi) {
  if (strapi.config.environment !== 'development') {
    return;
  }

  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
  });

  if (!publicRole) {
    strapi.log.warn('Public role was not found; skipping local public permissions setup.');
    return;
  }

  const permissionQuery = strapi.query('plugin::users-permissions.permission');

  for (const [controller, actions] of Object.entries(publicPermissions)) {
    for (const actionName of actions) {
      const action = `api::${controller}.${controller}.${actionName}`;
      const existing = await permissionQuery.findOne({
        where: {
          action,
          role: publicRole.id,
        },
      });

      if (!existing) {
        await permissionQuery.create({
          data: {
            action,
            role: publicRole.id,
          },
        });
      }
    }
  }
}

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await ensurePublicPermissions(strapi);
  },
};
