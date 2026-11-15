import { prisma } from '../lib/prisma.js';
import { assetQr, roomQr } from '../lib/qr.js';
import { findOr404 } from './lookups.js';

export async function getRoomQr(id) {
  const room = await findOr404(prisma.room, id, { select: { qrToken: true }, label: 'Room' });
  return roomQr(room.qrToken);
}

export async function getAssetQr(id) {
  const asset = await findOr404(prisma.asset, id, { select: { qrToken: true }, label: 'Asset' });
  return assetQr(asset.qrToken);
}

// Everything the print page needs for one block. Only active rooms and assets that are not
// RETIRED are printed (decision 0006); the rest are left out.
export async function getBlockQrSheet(id) {
  const block = await findOr404(prisma.block, id, {
    select: {
      id: true,
      code: true,
      name: true,
      rooms: {
        where: { isActive: true },
        orderBy: [{ floor: 'asc' }, { number: 'asc' }],
        select: {
          id: true,
          floor: true,
          number: true,
          label: true,
          qrToken: true,
          assets: {
            where: { status: { not: 'RETIRED' } },
            orderBy: { assetCode: 'asc' },
            select: { id: true, assetCode: true, name: true, qrToken: true },
          },
        },
      },
    },
    label: 'Block',
  });

  const rooms = await Promise.all(
    block.rooms.map(async ({ qrToken, assets, ...room }) => ({
      ...room,
      ...(await roomQr(qrToken)),
      assets: await Promise.all(
        assets.map(async ({ qrToken: assetToken, ...asset }) => ({
          ...asset,
          ...(await assetQr(assetToken)),
        })),
      ),
    })),
  );

  return { block: { id: block.id, code: block.code, name: block.name }, rooms };
}
