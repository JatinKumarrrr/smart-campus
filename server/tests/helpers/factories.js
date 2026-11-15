import { passwords } from '../../src/lib/passwords.js';
import { prisma } from '../../src/lib/prisma.js';
import { newQrToken } from '../../src/lib/qrToken.js';

export const TEST_PASSWORD = 'Correct-Horse-Battery-1';

let cachedHash;
async function testPasswordHash() {
  cachedHash ??= await passwords.hash(TEST_PASSWORD);
  return cachedHash;
}

export async function createDepartment(overrides = {}) {
  return prisma.department.create({ data: { code: 'HVAC', name: 'HVAC', ...overrides } });
}

export async function createAssetType(overrides = {}) {
  const departmentId = overrides.departmentId ?? (await createDepartment()).id;
  return prisma.assetType.create({
    data: { name: 'Air conditioner', codePrefix: 'AC', ...overrides, departmentId },
  });
}

export async function createBlock(overrides = {}) {
  return prisma.block.create({ data: { code: '32', name: 'Block 32', ...overrides } });
}

const testQrToken = newQrToken;

export async function createRoom(overrides = {}) {
  const blockId = overrides.blockId ?? (await createBlock()).id;
  return prisma.room.create({
    data: {
      floor: 2,
      number: '204',
      label: 'Staff room',
      qrToken: testQrToken(),
      ...overrides,
      blockId,
    },
  });
}

export async function createAsset(overrides = {}) {
  const assetTypeId = overrides.assetTypeId ?? (await createAssetType()).id;
  const roomId = overrides.roomId ?? (await createRoom()).id;
  return prisma.asset.create({
    data: {
      assetCode: 'AC-32-204-01',
      name: 'Split air conditioner',
      qrToken: testQrToken(),
      ...overrides,
      assetTypeId,
      roomId,
    },
  });
}

export async function createUser(overrides = {}) {
  return prisma.user.create({
    data: {
      name: 'Test User',
      email: 'user@campus.test',
      role: 'ADMIN',
      passwordHash: await testPasswordHash(),
      ...overrides,
    },
  });
}
