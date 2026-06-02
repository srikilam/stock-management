'use strict';

const fs = require('fs');
const path = require('path');

const EMPLOYEE_UID = 'api::employee.employee';
const VAN_UID = 'api::van.van';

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

function readSalesVansFromCsv() {
  const csvPath = path.resolve(__dirname, '../../../data/ทะเบียนเซลส์.csv');
  const content = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];

  for (const line of content.split(/\r?\n/)) {
    const [, salespersonName, plateNo] = parseCsvLine(line);

    if (!salespersonName || salespersonName === 'ชื่อเซลส์' || !plateNo) {
      continue;
    }

    rows.push({
      salespersonName,
      plateNo,
    });
  }

  return rows;
}

async function findByField(uid, field, value) {
  const [entry] = await strapi.documents(uid).findMany({
    filters: {
      [field]: {
        $eq: value,
      },
    },
    limit: 1,
  });

  return entry;
}

async function upsertVan(row, index) {
  const existingVan = await findByField(VAN_UID, 'plate_no', row.plateNo);
  const data = {
    code: existingVan?.code ?? `VAN-${String(index + 1).padStart(3, '0')}`,
    plate_no: row.plateNo,
    active: true,
  };

  if (existingVan) {
    await strapi.documents(VAN_UID).update({
      documentId: existingVan.documentId,
      data,
    });
    return { entry: existingVan, result: 'updated' };
  }

  const entry = await strapi.documents(VAN_UID).create({ data });
  return { entry, result: 'created' };
}

async function upsertEmployee(row, index, vanDocumentId) {
  const existingEmployee = await findByField(EMPLOYEE_UID, 'name', row.salespersonName);
  const data = {
    code: existingEmployee?.code ?? `S-${String(index + 1).padStart(3, '0')}`,
    name: row.salespersonName,
    position: 'เซลส์',
    default_van: vanDocumentId,
    active: true,
  };

  if (existingEmployee) {
    await strapi.documents(EMPLOYEE_UID).update({
      documentId: existingEmployee.documentId,
      data,
    });
    return 'updated';
  }

  await strapi.documents(EMPLOYEE_UID).create({ data });
  return 'created';
}

async function importSalesVans() {
  const rows = readSalesVansFromCsv();
  let createdVans = 0;
  let updatedVans = 0;
  let createdEmployees = 0;
  let updatedEmployees = 0;

  for (const [index, row] of rows.entries()) {
    const van = await upsertVan(row, index);
    if (van.result === 'created') {
      createdVans += 1;
    } else {
      updatedVans += 1;
    }

    const employeeResult = await upsertEmployee(row, index, van.entry.documentId);
    if (employeeResult === 'created') {
      createdEmployees += 1;
    } else {
      updatedEmployees += 1;
    }
  }

  console.log(
    `Imported ${rows.length} sales vans (${createdEmployees} employees created, ${updatedEmployees} employees updated, ${createdVans} vans created, ${updatedVans} vans updated).`,
  );
}

async function main() {
  const { createStrapi, compileStrapi } = require('@strapi/strapi');

  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  app.log.level = 'error';

  await importSalesVans();
  await app.destroy();

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
