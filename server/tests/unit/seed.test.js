import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { ASSET_TYPES, seedV1Part1 } from '../../prisma/seed.js';
import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from '../helpers/resetDb.js';

const PASSWORD = 'seed-test-password';

describe('seed v1 part 1', () => {
  beforeEach(() => resetDb());
  afterAll(() => prisma.$disconnect());

  test('creates 5 departments, 9 asset types, 1 admin and 5 technicians', async () => {
    await seedV1Part1(prisma, { password: PASSWORD });

    const departments = await prisma.department.findMany({ orderBy: { code: 'asc' } });
    expect(departments.map((d) => d.code)).toEqual(['CIVIL', 'ELEC', 'HVAC', 'IT', 'PLUMB']);
    expect(await prisma.assetType.count()).toBe(9);

    const users = await prisma.user.findMany({ include: { department: true } });
    expect(users).toHaveLength(6);
    const admins = users.filter((u) => u.role === 'ADMIN');
    expect(admins.map((u) => u.email)).toEqual(['admin@campus.test']);
    expect(admins[0].departmentId).toBeNull();

    const technicians = users.filter((u) => u.role === 'TECHNICIAN');
    expect(technicians).toHaveLength(5);
    // One technician per department; the email matches the department code.
    for (const tech of technicians) {
      expect(tech.email).toBe(`${tech.department.code.toLowerCase()}@campus.test`);
    }
  });

  test('maps each asset type to the agreed department (decision 0004)', async () => {
    await seedV1Part1(prisma, { password: PASSWORD });

    const types = await prisma.assetType.findMany({ include: { department: true } });
    const mapping = Object.fromEntries(types.map((t) => [t.codePrefix, t.department.code]));
    expect(mapping).toEqual({
      AC: 'HVAC',
      FAN: 'ELEC',
      LGT: 'ELEC',
      PRJ: 'IT',
      PC: 'IT',
      SB: 'IT',
      WC: 'PLUMB',
      PLB: 'PLUMB',
      FUR: 'CIVIL',
    });
    expect(ASSET_TYPES).toHaveLength(9);
  });

  test('stores bcrypt cost-10 hashes of SEED_PASSWORD, never the password itself', async () => {
    await seedV1Part1(prisma, { password: PASSWORD });

    for (const user of await prisma.user.findMany()) {
      expect(user.passwordHash).not.toBe(PASSWORD);
      expect(bcrypt.getRounds(user.passwordHash)).toBe(10);
      expect(await bcrypt.compare(PASSWORD, user.passwordHash)).toBe(true);
    }
  });

  test('running it twice changes no counts', async () => {
    await seedV1Part1(prisma, { password: PASSWORD });
    await seedV1Part1(prisma, { password: PASSWORD });

    expect(await prisma.department.count()).toBe(5);
    expect(await prisma.assetType.count()).toBe(9);
    expect(await prisma.user.count()).toBe(6);
  });

  test('refuses to run without SEED_PASSWORD and writes nothing', async () => {
    await expect(seedV1Part1(prisma, { password: undefined })).rejects.toThrow(/SEED_PASSWORD/);
    expect(await prisma.department.count()).toBe(0);
  });
});
