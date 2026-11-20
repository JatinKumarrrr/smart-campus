// Seed v1 part 1 (P1-T1): departments, asset types, 1 admin and 5 technicians.
// Seed v1 part 2 (P1-T2): blocks 32 and 33, 24 rooms, 72 assets.
// Seed v2 (P3-T3): about 150 tickets of history with the planted cases, in seedHistory.js.
// Deterministic and safe to run again: every row is upserted by its unique key.
// Run with `npm run seed` from the repository root. All passwords come from SEED_PASSWORD.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { customRandom } from 'nanoid';
import { passwords } from '../src/lib/passwords.js';
import { QR_TOKEN_ALPHABET, QR_TOKEN_LENGTH } from '../src/lib/qrToken.js';

export const DEPARTMENTS = [
  { code: 'HVAC', name: 'HVAC' },
  { code: 'ELEC', name: 'Electrical' },
  { code: 'IT', name: 'IT Services' },
  { code: 'CIVIL', name: 'Civil' },
  { code: 'PLUMB', name: 'Plumbing' },
];

// Asset type → department routing. See docs/decisions/0004-auth-and-seed-v1.md.
export const ASSET_TYPES = [
  { codePrefix: 'AC', name: 'Air conditioner', department: 'HVAC' },
  { codePrefix: 'FAN', name: 'Ceiling fan', department: 'ELEC' },
  { codePrefix: 'LGT', name: 'Light fitting', department: 'ELEC' },
  { codePrefix: 'PRJ', name: 'Projector', department: 'IT' },
  { codePrefix: 'PC', name: 'Desktop PC', department: 'IT' },
  { codePrefix: 'SB', name: 'Smart board', department: 'IT' },
  { codePrefix: 'WC', name: 'Water cooler', department: 'PLUMB' },
  { codePrefix: 'PLB', name: 'Plumbing fixture', department: 'PLUMB' },
  { codePrefix: 'FUR', name: 'Furniture', department: 'CIVIL' },
];

// Synthetic demo accounts (SDLC §19.3).
export const USERS = [
  { email: 'admin@campus.test', name: 'Facilities Admin', role: 'ADMIN', department: null },
  { email: 'hvac@campus.test', name: 'HVAC Technician', role: 'TECHNICIAN', department: 'HVAC' },
  {
    email: 'elec@campus.test',
    name: 'Electrical Technician',
    role: 'TECHNICIAN',
    department: 'ELEC',
  },
  { email: 'it@campus.test', name: 'IT Technician', role: 'TECHNICIAN', department: 'IT' },
  { email: 'civil@campus.test', name: 'Civil Technician', role: 'TECHNICIAN', department: 'CIVIL' },
  {
    email: 'plumb@campus.test',
    name: 'Plumbing Technician',
    role: 'TECHNICIAN',
    department: 'PLUMB',
  },
];

export async function seedV1Part1(client, { password }) {
  if (!password) {
    throw new Error('SEED_PASSWORD is not set. Add it to .env before running the seed.');
  }

  const departmentIds = {};
  for (const { code, name } of DEPARTMENTS) {
    const row = await client.department.upsert({
      where: { code },
      update: { name, isActive: true },
      create: { code, name },
    });
    departmentIds[code] = row.id;
  }

  for (const { codePrefix, name, department } of ASSET_TYPES) {
    const data = { name, departmentId: departmentIds[department] };
    await client.assetType.upsert({
      where: { codePrefix },
      update: data,
      create: { codePrefix, ...data },
    });
  }

  const passwordHash = await passwords.hash(password);
  for (const { email, name, role, department } of USERS) {
    const data = {
      name,
      role,
      departmentId: department ? departmentIds[department] : null,
      isActive: true,
      passwordHash,
    };
    await client.user.upsert({ where: { email }, update: data, create: { email, ...data } });
  }

  return {
    departments: DEPARTMENTS.length,
    assetTypes: ASSET_TYPES.length,
    users: USERS.length,
  };
}

// ---------------------------------------------------------------------------------------------
// Seed v1 part 2: locations and assets (SDLC §19.3).

export const BLOCKS = [
  { code: '32', name: 'Block 32' },
  { code: '33', name: 'Block 33' },
];
export const FLOORS = [1, 2, 3];

// The four rooms on every floor, by position (x01..x04), and the asset types each one holds.
// 2 blocks × 3 floors × 4 rooms = 24 rooms; 3 assets each = 72 assets.
// Room 204 is a staff room with an AC, so AC-32-204-01 exists for the planted case (§19.3).
export const ROOM_LAYOUT = [
  { position: 1, label: 'Computer lab', assetTypes: ['AC', 'PC', 'PRJ'] },
  { position: 2, label: 'Classroom', assetTypes: ['FAN', 'LGT', 'PRJ'] },
  { position: 3, label: 'Classroom', assetTypes: ['FAN', 'SB', 'FUR'] },
  { position: 4, label: 'Staff room', assetTypes: ['AC', 'WC', 'PLB'] },
];

// Synthetic values per asset type: name, criticality, replacement cost (INR), service interval,
// warranty length and the first install date. Not real LPU data.
export const ASSET_PROFILES = {
  AC: {
    name: 'Split air conditioner 1.5 t',
    criticality: 'HIGH',
    cost: 45000,
    serviceDays: 90,
    warrantyYears: 5,
    firstInstall: '2019-04-01',
  },
  FAN: {
    name: 'Ceiling fan 1200 mm',
    criticality: 'LOW',
    cost: 3000,
    serviceDays: null,
    warrantyYears: 2,
    firstInstall: '2018-07-01',
  },
  LGT: {
    name: 'LED panel light',
    criticality: 'LOW',
    cost: 1500,
    serviceDays: null,
    warrantyYears: 2,
    firstInstall: '2021-01-15',
  },
  PRJ: {
    name: 'Ceiling projector',
    criticality: 'MEDIUM',
    cost: 40000,
    serviceDays: 180,
    warrantyYears: 3,
    firstInstall: '2020-06-01',
  },
  PC: {
    name: 'Desktop PC',
    criticality: 'MEDIUM',
    cost: 35000,
    serviceDays: 180,
    warrantyYears: 3,
    firstInstall: '2021-07-01',
  },
  SB: {
    name: 'Interactive smart board',
    criticality: 'MEDIUM',
    cost: 90000,
    serviceDays: 180,
    warrantyYears: 3,
    firstInstall: '2022-01-10',
  },
  WC: {
    name: 'Water cooler 40 L',
    criticality: 'MEDIUM',
    cost: 25000,
    serviceDays: 90,
    warrantyYears: 2,
    firstInstall: '2019-10-01',
  },
  PLB: {
    name: 'Wash basin and tap',
    criticality: 'LOW',
    cost: 5000,
    serviceDays: null,
    warrantyYears: null,
    firstInstall: '2018-04-01',
  },
  FUR: {
    name: 'Student desk set',
    criticality: 'LOW',
    cost: 8000,
    serviceDays: null,
    warrantyYears: null,
    firstInstall: '2018-06-01',
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_SERVICE_BASE = Date.UTC(2026, 7, 1); // 2026-08-01, fixed so the seed is repeatable

// Fixed-seed qrTokens for SEEDED rows only (decision 0005). The token depends only on the row's
// key, so a fresh reseed gives the same tokens and printed stickers keep working. Rooms and
// assets created through the API use fully random tokens (src/lib/qrToken.js).
const SEED_SALT = 'smart-campus-seed-v1';

export function hash32(text) {
  // FNV-1a, 32 bit.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededQrToken(key) {
  const random = mulberry32(hash32(`${SEED_SALT}:${key}`));
  const bytes = (size) => Uint8Array.from({ length: size }, () => Math.floor(random() * 256));
  return customRandom(QR_TOKEN_ALPHABET, QR_TOKEN_LENGTH, bytes)();
}

const addDays = (isoDate, days) => new Date(Date.parse(`${isoDate}T00:00:00.000Z`) + days * DAY_MS);
const addYears = (date, years) => {
  const copy = new Date(date);
  copy.setUTCFullYear(copy.getUTCFullYear() + years);
  return copy;
};

// Every room and asset the seed creates, in a fixed order. Pure, so tests can check it.
export function buildLocations() {
  const rooms = [];
  const assets = [];
  for (const block of BLOCKS) {
    for (const floor of FLOORS) {
      for (const { position, label, assetTypes } of ROOM_LAYOUT) {
        const number = String(floor * 100 + position);
        rooms.push({ blockCode: block.code, floor, number, label });
        assetTypes.forEach((prefix) => {
          const index = assets.length;
          const profile = ASSET_PROFILES[prefix];
          // Spread install dates a little per asset so they are not all identical.
          const installedOn = addDays(profile.firstInstall, (index * 37) % 400);
          assets.push({
            assetCode: `${prefix}-${block.code}-${number}-01`,
            name: profile.name,
            prefix,
            blockCode: block.code,
            roomNumber: number,
            criticality: profile.criticality,
            status: 'OPERATIONAL',
            installedOn,
            warrantyUntil: profile.warrantyYears
              ? addYears(installedOn, profile.warrantyYears)
              : null,
            replacementCost: profile.cost,
            serviceIntervalDays: profile.serviceDays,
            lastServicedAt: profile.serviceDays
              ? new Date(LAST_SERVICE_BASE + ((index * 3) % 60) * DAY_MS)
              : null,
          });
        });
      }
    }
  }
  return { rooms, assets };
}

export async function seedV1Part2(client) {
  const types = await client.assetType.findMany({ select: { id: true, codePrefix: true } });
  const typeIds = Object.fromEntries(types.map((t) => [t.codePrefix, t.id]));
  const missing = Object.keys(ASSET_PROFILES).filter((prefix) => !typeIds[prefix]);
  if (missing.length) {
    throw new Error(`Run seed part 1 first: asset types missing (${missing.join(', ')}).`);
  }

  const blockIds = {};
  for (const { code, name } of BLOCKS) {
    const row = await client.block.upsert({
      where: { code },
      update: { name, isActive: true },
      create: { code, name },
    });
    blockIds[code] = row.id;
  }

  const { rooms, assets } = buildLocations();

  const roomIds = {};
  for (const { blockCode, floor, number, label } of rooms) {
    const blockId = blockIds[blockCode];
    const data = {
      floor,
      label,
      isActive: true,
      qrToken: seededQrToken(`room:${blockCode}-${number}`),
    };
    const row = await client.room.upsert({
      where: { blockId_number: { blockId, number } },
      update: data,
      create: { blockId, number, ...data },
    });
    roomIds[`${blockCode}-${number}`] = row.id;
  }

  for (const { assetCode, prefix, blockCode, roomNumber, ...fields } of assets) {
    const data = {
      ...fields,
      assetTypeId: typeIds[prefix],
      roomId: roomIds[`${blockCode}-${roomNumber}`],
      qrToken: seededQrToken(`asset:${assetCode}`),
    };
    await client.asset.upsert({
      where: { assetCode },
      update: data,
      create: { assetCode, ...data },
    });
  }

  return { blocks: BLOCKS.length, rooms: rooms.length, assets: assets.length };
}

// The seed replaces all ticket history, so it never runs against a production deployment.
export function assertSafeToSeed(nodeEnv) {
  if (nodeEnv === 'production') {
    throw new Error(
      'Refusing to seed: NODE_ENV is "production". The seed replaces all ticket history and is for development and demo databases only.',
    );
  }
}

async function main() {
  const startedAt = Date.now();
  // Imported here so a test importing this file does not load the dev database settings early.
  const { env } = await import('../src/config/env.js');
  assertSafeToSeed(env.NODE_ENV);
  const { prisma } = await import('../src/lib/prisma.js');
  const { seedHistory } = await import('./seedHistory.js');
  try {
    const counts = await seedV1Part1(prisma, { password: env.SEED_PASSWORD });
    console.log(
      `Seed v1 part 1 done: ${counts.departments} departments, ${counts.assetTypes} asset types, ${counts.users} users.`,
    );
    const locations = await seedV1Part2(prisma);
    console.log(
      `Seed v1 part 2 done: ${locations.blocks} blocks, ${locations.rooms} rooms, ${locations.assets} assets.`,
    );
    const history = await seedHistory(prisma);
    const statuses = Object.entries(history.byStatus)
      .map(([status, n]) => `${status} ${n}`)
      .join(', ');
    console.log(
      `Seed v2 done in "${history.database}": ${history.tickets} tickets (${statuses}), ${history.reports} reports, ${history.logs} logs, ${history.events} events.`,
    );
    console.log(`Seed finished in ${((Date.now() - startedAt) / 1000).toFixed(1)} s.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
