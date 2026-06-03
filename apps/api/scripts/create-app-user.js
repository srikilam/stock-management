'use strict';

function readArgument(name) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));

  return argument?.slice(prefix.length).trim();
}

const ROLE_TYPE_MAP = {
  admin: 'admin',
  sales: 'sales',
  driver: 'driver',
};

async function createAppUser() {
  const username = readArgument('username');
  const email = readArgument('email');
  const password = readArgument('password');
  const role = readArgument('role') || (username?.toLowerCase() === 'admin' ? 'admin' : 'sales');

  if (!username || !email || !password) {
    throw new Error(
      'Usage: pnpm --filter api create:app-user -- --username=<name> --email=<email> --password=<password> [--role=admin|sales|driver]',
    );
  }

  if (password.length < 6) {
    throw new Error('Password must contain at least 6 characters.');
  }

  const userQuery = strapi.query('plugin::users-permissions.user');
  const existingUser = await userQuery.findOne({
    where: {
      $or: [{ username }, { email: email.toLowerCase() }],
    },
  });

  const roleType = ROLE_TYPE_MAP[role];

  if (!roleType) {
    throw new Error('Role must be one of: admin, sales, driver.');
  }

  const targetRole = await strapi
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: roleType } });

  if (!targetRole) {
    throw new Error(`Role "${roleType}" was not found.`);
  }

  const payload = {
    username,
    email: email.toLowerCase(),
    confirmed: true,
    blocked: false,
    provider: 'local',
    role: targetRole.id,
    app_role: roleType,
  };

  if (existingUser) {
    await strapi.plugin('users-permissions').service('user').edit(existingUser.id, {
      ...payload,
      ...(password ? { password } : {}),
    });
    console.log(`Updated application user: ${username} (${email.toLowerCase()})`);
    return;
  }

  await strapi.plugin('users-permissions').service('user').add({
    ...payload,
    password,
  });

  console.log(`Created application user: ${username} (${email.toLowerCase()})`);
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await createAppUser();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
