import { prisma } from '../lib/prisma.js';

export async function check() {
  await prisma.$queryRaw`SELECT 1`;
  return { status: 'ok' };
}
