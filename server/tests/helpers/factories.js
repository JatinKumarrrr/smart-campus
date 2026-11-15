import { passwords } from '../../src/lib/passwords.js';
import { prisma } from '../../src/lib/prisma.js';

export const TEST_PASSWORD = 'Correct-Horse-Battery-1';

let cachedHash;
async function testPasswordHash() {
  cachedHash ??= await passwords.hash(TEST_PASSWORD);
  return cachedHash;
}

export async function createDepartment(overrides = {}) {
  return prisma.department.create({ data: { code: 'HVAC', name: 'HVAC', ...overrides } });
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
