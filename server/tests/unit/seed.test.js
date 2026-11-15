import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import bcrypt from 'bcryptjs';
import {
  ASSET_TYPES,
  buildLocations,
  seededQrToken,
  seedV1Part1,
  seedV1Part2,
} from '../../prisma/seed.js';
import { QR_TOKEN_PATTERN } from '../../src/lib/qrToken.js';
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

describe('seed v1 part 2', () => {
  beforeEach(() => resetDb());
  afterAll(() => prisma.$disconnect());

  async function seedBoth() {
    await seedV1Part1(prisma, { password: PASSWORD });
    return seedV1Part2(prisma);
  }

  test('creates blocks 32 and 33, 24 rooms and 72 assets of all 9 types', async () => {
    expect(await seedBoth()).toEqual({ blocks: 2, rooms: 24, assets: 72 });

    const blocks = await prisma.block.findMany({ orderBy: { code: 'asc' } });
    expect(blocks.map((b) => b.code)).toEqual(['32', '33']);
    expect(await prisma.room.count({ where: { blockId: blocks[0].id } })).toBe(12);

    const types = await prisma.asset.groupBy({ by: ['assetTypeId'], _count: true });
    expect(types).toHaveLength(9);
  });

  test('AC-32-204-01 exists in room 204 of block 32 (planted case)', async () => {
    await seedBoth();
    const asset = await prisma.asset.findUnique({
      where: { assetCode: 'AC-32-204-01' },
      include: { room: { include: { block: true } }, assetType: true },
    });
    expect(asset).toMatchObject({
      criticality: 'HIGH',
      status: 'OPERATIONAL',
      room: { number: '204', floor: 2, block: { code: '32' } },
      assetType: { codePrefix: 'AC' },
    });
  });

  test('every room and asset has a valid, unique qrToken', async () => {
    await seedBoth();
    const tokens = [
      ...(await prisma.room.findMany()).map((r) => r.qrToken),
      ...(await prisma.asset.findMany()).map((a) => a.qrToken),
    ];
    expect(tokens).toHaveLength(96);
    expect(new Set(tokens).size).toBe(96);
    for (const token of tokens) expect(token).toMatch(QR_TOKEN_PATTERN);
  });

  test('seeded tokens are the same after a full reset (fixed seed)', async () => {
    await seedBoth();
    const before = await prisma.asset.findUnique({ where: { assetCode: 'AC-32-204-01' } });
    await resetDb();
    await seedBoth();
    const after = await prisma.asset.findUnique({ where: { assetCode: 'AC-32-204-01' } });
    expect(after.qrToken).toBe(before.qrToken);
    expect(seededQrToken('asset:AC-32-204-01')).toBe(before.qrToken);
  });

  test('running it twice changes no counts', async () => {
    await seedBoth();
    await seedV1Part2(prisma);
    expect(await prisma.block.count()).toBe(2);
    expect(await prisma.room.count()).toBe(24);
    expect(await prisma.asset.count()).toBe(72);
  });

  test('refuses to run before part 1', async () => {
    await expect(seedV1Part2(prisma)).rejects.toThrow(/part 1/);
    expect(await prisma.block.count()).toBe(0);
  });

  test('buildLocations: asset codes follow <prefix>-<block>-<room>-<nn>', () => {
    const { rooms, assets } = buildLocations();
    expect(rooms).toHaveLength(24);
    for (const asset of assets) {
      expect(asset.assetCode).toBe(`${asset.prefix}-${asset.blockCode}-${asset.roomNumber}-01`);
    }
  });
});
