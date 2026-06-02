'use strict';

const TARGETS = [
  'api::sales-entry-item.sales-entry-item',
  'api::sales-entry.sales-entry',
  'api::load-stock-item.load-stock-item',
  'api::load-stock.load-stock',
];

async function deleteAllDocuments(uid) {
  let deleted = 0;

  while (true) {
    const entries = await strapi.documents(uid).findMany({
      limit: 100,
    });

    if (entries.length === 0) {
      return deleted;
    }

    for (const entry of entries) {
      await strapi.documents(uid).delete({
        documentId: entry.documentId,
      });
      deleted += 1;
    }
  }
}

async function clearTransactions() {
  const results = [];

  for (const uid of TARGETS) {
    const deleted = await deleteAllDocuments(uid);
    results.push(`${uid}: ${deleted}`);
  }

  console.log(`Cleared transaction data:\n${results.join('\n')}`);
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await clearTransactions();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
