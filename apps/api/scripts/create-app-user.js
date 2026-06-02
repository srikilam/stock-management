'use strict';

function readArgument(name) {
  const prefix = `--${name}=`;
  const argument = process.argv.find((value) => value.startsWith(prefix));

  return argument?.slice(prefix.length).trim();
}

async function createAppUser() {
  const username = readArgument('username');
  const email = readArgument('email');
  const password = readArgument('password');

  if (!username || !email || !password) {
    throw new Error(
      'Usage: pnpm --filter api create:app-user -- --username=<name> --email=<email> --password=<password>',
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

  if (existingUser) {
    throw new Error('A user with this username or email already exists.');
  }

  const authenticatedRole = await strapi
    .query('plugin::users-permissions.role')
    .findOne({ where: { type: 'authenticated' } });

  if (!authenticatedRole) {
    throw new Error('Authenticated role was not found.');
  }

  await strapi.plugin('users-permissions').service('user').add({
    username,
    email: email.toLowerCase(),
    password,
    confirmed: true,
    blocked: false,
    provider: 'local',
    role: authenticatedRole.id,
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
