import { prisma } from '../../src/lib/prisma.js';

const TEST_DATABASE = 'smartcampus_test';

// Empties every table and restarts IDs. Asks the connection which database it is really on,
// and refuses anything except the test database.
export async function resetDb(client = prisma) {
  const [{ current_database: database }] = await client.$queryRaw`SELECT current_database()`;
  if (database !== TEST_DATABASE) {
    throw new Error(`resetDb refused to run on "${database}"; it only runs on "${TEST_DATABASE}".`);
  }

  const tables = await client.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const names = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  // Unsafe is OK here: the names come from pg_tables above, never from user input.
  await client.$executeRawUnsafe(`TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`);
}
