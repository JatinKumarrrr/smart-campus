import { cookieFor } from './auth.js';
import {
  createAsset,
  createAssetType,
  createBlock,
  createReport,
  createRoom,
  createTicket,
  createUser,
} from './factories.js';

// One block, room and asset (HVAC), an admin and two technicians, with their cookies.
// Used by the staff ticket tests (P2-T5).
export async function createTicketWorld() {
  const block = await createBlock();
  const room = await createRoom({ blockId: block.id });
  const assetType = await createAssetType();
  const asset = await createAsset({ roomId: room.id, assetTypeId: assetType.id });
  const admin = await createUser({ email: 'admin@campus.test', name: 'Admin', role: 'ADMIN' });
  const technician = await createUser({
    email: 'tech@campus.test',
    name: 'Ravi Tech',
    role: 'TECHNICIAN',
    departmentId: assetType.departmentId,
  });
  const otherTechnician = await createUser({
    email: 'tech2@campus.test',
    name: 'Other Tech',
    role: 'TECHNICIAN',
    departmentId: assetType.departmentId,
  });
  return {
    block,
    room,
    assetType,
    asset,
    admin,
    technician,
    otherTechnician,
    adminCookie: cookieFor(admin),
    technicianCookie: cookieFor(technician),
    otherTechnicianCookie: cookieFor(otherTechnician),
  };
}

let referenceCounter = 0;

// A ticket with a unique reference and one report (with reporter data).
export async function createTicketWithReport(overrides = {}) {
  referenceCounter += 1;
  const ticket = await createTicket({
    reference: `SC-2026-${String(9000 + referenceCounter).padStart(4, '0')}`,
    ...overrides,
  });
  const report = await createReport(ticket);
  return { ticket, report };
}
