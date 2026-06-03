import type { Core } from '@strapi/strapi';

const APP_ROLES = ['admin', 'sales', 'driver'] as const;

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

const rolePermissionMap: Record<(typeof APP_ROLES)[number], string[]> = {
  admin: [
    'plugin::users-permissions.user.me',
    'api::audit-log.audit-log.find',
    'api::audit-log.audit-log.findOne',
    ...Object.entries(applicationPermissions).flatMap(([controller, actions]) =>
      actions.map((actionName) => `api::${controller}.${controller}.${actionName}`),
    ),
  ],
  sales: [
    'plugin::users-permissions.user.me',
    'api::employee.employee.find',
    'api::employee.employee.findOne',
    'api::load-stock.load-stock.find',
    'api::load-stock.load-stock.findOne',
    'api::load-stock.load-stock.create',
    'api::load-stock.load-stock.update',
    'api::load-stock-item.load-stock-item.find',
    'api::load-stock-item.load-stock-item.findOne',
    'api::load-stock-item.load-stock-item.create',
    'api::load-stock-item.load-stock-item.update',
    'api::load-stock-item.load-stock-item.delete',
    'api::product.product.find',
    'api::product.product.findOne',
    'api::report.report.dailySales',
    'api::sales-entry.sales-entry.find',
    'api::sales-entry.sales-entry.findOne',
    'api::sales-entry.sales-entry.create',
    'api::sales-entry.sales-entry.update',
    'api::sales-entry-item.sales-entry-item.find',
    'api::sales-entry-item.sales-entry-item.findOne',
    'api::sales-entry-item.sales-entry-item.create',
    'api::sales-entry-item.sales-entry-item.update',
    'api::sales-entry-item.sales-entry-item.delete',
    'api::van.van.find',
    'api::van.van.findOne',
  ],
  driver: [
    'plugin::users-permissions.user.me',
    'api::employee.employee.find',
    'api::employee.employee.findOne',
    'api::load-stock.load-stock.find',
    'api::load-stock.load-stock.findOne',
    'api::load-stock.load-stock.create',
    'api::load-stock.load-stock.update',
    'api::load-stock-item.load-stock-item.find',
    'api::load-stock-item.load-stock-item.findOne',
    'api::load-stock-item.load-stock-item.create',
    'api::load-stock-item.load-stock-item.update',
    'api::load-stock-item.load-stock-item.delete',
    'api::product.product.find',
    'api::product.product.findOne',
    'api::van.van.find',
    'api::van.van.findOne',
  ],
};

async function ensureRole(strapi: Core.Strapi, type: (typeof APP_ROLES)[number], name: string) {
  const roleQuery = strapi.query('plugin::users-permissions.role');
  const existing = await roleQuery.findOne({ where: { type } });

  if (existing) {
    if (existing.name !== name) {
      await roleQuery.update({
        where: { id: existing.id },
        data: {
          name,
          description: name,
        },
      });
    }

    return existing;
  }

  return roleQuery.create({
    data: {
      name,
      description: name,
      type,
    },
  });
}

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

async function ensureRolePermissions(strapi: Core.Strapi) {
  const roles = {
    admin: await ensureRole(strapi, 'admin', 'ผู้ดูแลระบบ'),
    sales: await ensureRole(strapi, 'sales', 'พนักงานขาย (เซลส์)'),
    driver: await ensureRole(strapi, 'driver', 'คนขับรถ'),
  } as const;

  const permissionQuery = strapi.query('plugin::users-permissions.permission');

  for (const [roleType, permissionActions] of Object.entries(rolePermissionMap) as Array<
    [keyof typeof rolePermissionMap, string[]]
  >) {
    const role = roles[roleType];

    const existingPermissions = await permissionQuery.findMany({
      where: { role: role.id },
    });

    for (const permission of existingPermissions) {
      if (!permissionActions.includes(permission.action)) {
        await permissionQuery.delete({
          where: { id: permission.id },
        });
      }
    }

    for (const action of permissionActions) {
      const existing = await permissionQuery.findOne({
        where: { role: role.id, action },
      });

      if (!existing) {
        await permissionQuery.create({
          data: {
            action,
            role: role.id,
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
    await ensureRolePermissions(strapi);
    await ensureApplicationPermissions(strapi);
  },
};
