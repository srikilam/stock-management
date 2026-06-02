'use strict';

const fs = require('fs');
const path = require('path');

const PRODUCT_UID = 'api::product.product';
const UNIT_OVERRIDES = {
  'อิชิตันข้าวญี่ปุ่น': {
    primary_unit: 'ลัง',
    base_unit: 'ขวด',
    conversion_qty: 24,
  },
  'อิชิตันองุ่นเคียวโฮ': {
    primary_unit: 'ลัง',
    base_unit: 'ขวด',
    conversion_qty: 24,
  },
};

function parseCsvLine(line) {
  const cells = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === '"' && nextChar === '"') {
      cell += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === ',' && !inQuotes) {
      cells.push(cell.trim());
      cell = '';
      continue;
    }

    cell += char;
  }

  cells.push(cell.trim());
  return cells;
}

function normalizeUnits(name, unit, packageSize) {
  const override = UNIT_OVERRIDES[name];

  if (override) {
    return {
      ...override,
      load_unit: override.primary_unit,
      sale_unit: override.primary_unit,
      return_unit: override.base_unit,
      damage_unit: override.base_unit,
    };
  }

  const packageMatch = packageSize.match(/^(\d+)?([^/\d]+)?\/([^/]+)$/);

  if (!packageMatch) {
    const [primaryUnit = unit, baseUnit = primaryUnit] = unit.split('/');

    return {
      primary_unit: primaryUnit,
      base_unit: baseUnit,
      conversion_qty: 1,
      load_unit: primaryUnit,
      sale_unit: primaryUnit,
      return_unit: baseUnit,
      damage_unit: baseUnit,
    };
  }

  const [, quantityText, childUnitText, parentUnitText] = packageMatch;
  const quantity = Number(quantityText || 1);
  const primaryUnit = parentUnitText.trim();
  const baseUnit = (childUnitText || parentUnitText).trim();

  return {
    primary_unit: primaryUnit,
    base_unit: baseUnit,
    conversion_qty: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
    load_unit: primaryUnit,
    sale_unit: primaryUnit,
    return_unit: baseUnit,
    damage_unit: baseUnit,
  };
}

function readProductsFromCsv() {
  const csvPath = path.resolve(__dirname, '../../../data/สินค้า ราคาขาย.csv');
  const content = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = content.split(/\r?\n/);
  const products = [];

  for (const line of lines) {
    const [, name, unit, packageSize, price] = parseCsvLine(line);

    if (!name || name === 'ชื่อสินค้า' || !price) {
      continue;
    }

    products.push({
      code: `P-${String(products.length + 1).padStart(3, '0')}`,
      name,
      unit,
      package_size: packageSize,
      ...normalizeUnits(name, unit, packageSize),
      price: Number(price.replace(/,/g, '')),
      active: true,
    });
  }

  return products;
}

async function upsertProduct(product) {
  const [existingProduct] = await strapi.documents(PRODUCT_UID).findMany({
    filters: {
      code: {
        $eq: product.code,
      },
    },
    limit: 1,
  });

  if (existingProduct) {
    await strapi.documents(PRODUCT_UID).update({
      documentId: existingProduct.documentId,
      data: product,
    });
    return 'updated';
  }

  await strapi.documents(PRODUCT_UID).create({
    data: product,
  });
  return 'created';
}

async function importProducts() {
  const products = readProductsFromCsv();
  let created = 0;
  let updated = 0;

  for (const product of products) {
    const result = await upsertProduct(product);

    if (result === 'created') {
      created += 1;
    } else {
      updated += 1;
    }
  }

  console.log(`Imported ${products.length} products (${created} created, ${updated} updated).`);
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await importProducts();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
