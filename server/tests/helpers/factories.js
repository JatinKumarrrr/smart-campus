import { passwords } from '../../src/lib/passwords.js';
import { prisma } from '../../src/lib/prisma.js';
import { newQrToken } from '../../src/lib/qrToken.js';
import { TRACKING_CODE_ALPHABET, TRACKING_CODE_LENGTH } from '../../src/lib/trackingCode.js';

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

// A ticket on an asset. Department comes from the asset's type unless given.
export async function createTicket(overrides = {}) {
  const assetId = overrides.assetId ?? (await createAsset()).id;
  const departmentId =
    overrides.departmentId ??
    (
      await prisma.asset.findUnique({
        where: { id: assetId },
        select: { assetType: { select: { departmentId: true } } },
      })
    ).assetType.departmentId;
  return prisma.ticket.create({
    data: {
      issueType: 'NOT_WORKING',
      title: 'Air conditioner – Not working',
      priority: 'HIGH',
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      ...overrides,
      assetId,
      departmentId,
    },
  });
}

let reportCounter = 0;

// A valid, unique tracking code: the counter written in the real alphabet (no 0/O, 1/I/L),
// so the code passes the same format check as a real one.
function testTrackingCode(n) {
  let rest = n;
  let part = '';
  for (let i = 0; i < TRACKING_CODE_LENGTH; i += 1) {
    part = TRACKING_CODE_ALPHABET[rest % TRACKING_CODE_ALPHABET.length] + part;
    rest = Math.floor(rest / TRACKING_CODE_ALPHABET.length);
  }
  return `TRK-${part}`;
}

// A report on a ticket, with reporter data so tests can prove it is never returned.
export async function createReport(ticket, overrides = {}) {
  reportCounter += 1;
  return prisma.report.create({
    data: {
      trackingCode: testTrackingCode(reportCounter),
      ticketId: ticket.id,
      assetId: ticket.assetId,
      issueType: ticket.issueType,
      description: 'It stopped working this morning.',
      reporterName: 'Secret Reporter',
      reporterEmail: 'secret.reporter@example.com',
      linkType: 'NEW_TICKET',
      ...overrides,
    },
  });
}
