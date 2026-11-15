// Seed v1 part 1 (P1-T1): departments, asset types, 1 admin and 5 technicians.
// Deterministic and safe to run again: every row is upserted by its unique key.
// Run with `npm run seed` from the repository root. All passwords come from SEED_PASSWORD.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { passwords } from '../src/lib/passwords.js';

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

async function main() {
  // Imported here so a test importing this file does not load the dev database settings early.
  const { env } = await import('../src/config/env.js');
  const { prisma } = await import('../src/lib/prisma.js');
  try {
    const counts = await seedV1Part1(prisma, { password: env.SEED_PASSWORD });
    console.log(
      `Seed v1 part 1 done: ${counts.departments} departments, ${counts.assetTypes} asset types, ${counts.users} users.`,
    );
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
