import type { Core } from '@strapi/strapi';

const applicationPermissions: Record<string, string[]> = {
  employee: ['find', 'findOne', 'create', 'update'],
  'load-stock': ['find', 'findOne', 'create', 'update'],
  'load-stock-item': ['find', 'findOne', 'create', 'update', 'delete'],
  product: ['find', 'findOne', 'create', 'update'],
  report: ['dailySales'],
  'sales-entry': ['find', 'findOne', 'create', 'update'],
  'sales-entry-item': ['find', 'findOne', 'create', 'update', 'delete'],
  van: ['find', 'findOne', 'create', 'update'],
};

async function ensureApplicationPermissions(strapi: Core.Strapi) {
  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
  });
  const authenticatedRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'authenticated' },
  });

  if (!publicRole || !authenticatedRole) {
    strapi.log.warn('Users & Permissions roles were not found; skipping permissions setup.');
    return;
  }

  const permissionQuery = strapi.query('plugin::users-permissions.permission');

  for (const [controller, actions] of Object.entries(applicationPermissions)) {
    for (const actionName of actions) {
      const action = `api::${controller}.${controller}.${actionName}`;
      const publicPermission = await permissionQuery.findOne({
        where: {
          action,
          role: publicRole.id,
        },
      });

      if (publicPermission) {
        await permissionQuery.delete({
          where: {
            id: publicPermission.id,
          },
        });
      }

      const authenticatedPermission = await permissionQuery.findOne({
        where: {
          action,
          role: authenticatedRole.id,
        },
      });

      if (!authenticatedPermission) {
        await permissionQuery.create({
          data: {
            action,
            role: authenticatedRole.id,
          },
        });
      }
    }
  }
}

async function disablePublicRegistration(strapi: Core.Strapi) {
  const pluginStore = strapi.store({ type: 'plugin', name: 'users-permissions' });
  const advancedSettings = (await pluginStore.get({ key: 'advanced' })) as
    | Record<string, unknown>
    | undefined;

  if (advancedSettings?.allow_register) {
    await pluginStore.set({
      key: 'advanced',
      value: {
        ...advancedSettings,
        allow_register: false,
      },
    });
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
    await disablePublicRegistration(strapi);
    await ensureApplicationPermissions(strapi);
  },
};
