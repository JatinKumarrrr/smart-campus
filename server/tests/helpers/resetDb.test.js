import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from './resetDb.js';

describe('resetDb', () => {
  beforeEach(() => resetDb());
  afterAll(() => prisma.$disconnect());

  test('the test run is connected to smartcampus_test', async () => {
    const [{ current_database: database }] = await prisma.$queryRaw`SELECT current_database()`;
    expect(database).toBe('smartcampus_test');
  });

  test('the migration created all 10 locked tables', async () => {
    const rows = await prisma.$queryRaw`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ORDER BY tablename`;
    expect(rows.map((row) => row.tablename)).toEqual([
      'asset_types',
      'assets',
      'blocks',
      'departments',
      'maintenance_logs',
      'reports',
      'rooms',
      'ticket_events',
      'tickets',
      'users',
    ]);
  });

  test('clears data and restarts IDs', async () => {
    const first = await prisma.department.create({ data: { code: 'HVAC', name: 'HVAC' } });
    expect(first.id).toBe(1);
    await prisma.department.create({ data: { code: 'ELEC', name: 'Electrical' } });

    await resetDb();

    expect(await prisma.department.count()).toBe(0);
    const next = await prisma.department.create({ data: { code: 'IT', name: 'IT' } });
    expect(next.id).toBe(1);
  });

  test('refuses a database other than smartcampus_test and truncates nothing', async () => {
    // A fake client: this test never connects to smartcampus_dev.
    const fakeClient = {
      $queryRaw: jest.fn().mockResolvedValue([{ current_database: 'smartcampus_dev' }]),
      $executeRawUnsafe: jest.fn(),
    };

    await expect(resetDb(fakeClient)).rejects.toThrow(/refused to run on "smartcampus_dev"/);
    expect(fakeClient.$executeRawUnsafe).not.toHaveBeenCalled();
  });
});
