import { fireEvent, screen, within } from '@testing-library/react';

// Rows shaped like the master-data API answers (decision 0005), for the screen tests.

export const BLOCKS = [
  { id: 1, code: '32', name: 'Block 32', isActive: true },
  { id: 2, code: '33', name: 'Block 33', isActive: false },
];

export const ROOMS = [
  {
    id: 11,
    floor: 2,
    number: '204',
    label: 'Staff room',
    qrToken: 'abcdefghjk',
    isActive: true,
    block: { id: 1, code: '32', name: 'Block 32' },
  },
  {
    id: 12,
    floor: 1,
    number: '101',
    label: 'Computer lab',
    qrToken: 'mnpqrstuvw',
    isActive: false,
    block: { id: 1, code: '32', name: 'Block 32' },
  },
];

export const DEPARTMENTS = [
  { id: 3, code: 'HVAC', name: 'HVAC', isActive: true },
  { id: 4, code: 'ELEC', name: 'Electrical', isActive: false },
];

export const ASSET_TYPES = [
  {
    id: 5,
    name: 'Air conditioner',
    codePrefix: 'AC',
    department: { id: 3, code: 'HVAC', name: 'HVAC' },
  },
  {
    id: 6,
    name: 'Ceiling fan',
    codePrefix: 'FAN',
    department: { id: 4, code: 'ELEC', name: 'Electrical' },
  },
];

export const ASSETS = [
  {
    id: 21,
    assetCode: 'AC-32-204-01',
    name: 'Split air conditioner',
    criticality: 'HIGH',
    status: 'OPERATIONAL',
    installedOn: '2022-04-01',
    warrantyUntil: '2025-04-01',
    replacementCost: 45000,
    serviceIntervalDays: 90,
    lastServicedAt: '2026-08-01T00:00:00.000Z',
    nextServiceDue: '2026-10-30T00:00:00.000Z',
    qrToken: 'qrsasset01',
    assetType: { id: 5, name: 'Air conditioner', codePrefix: 'AC', departmentId: 3 },
    room: { id: 11, floor: 2, number: '204', label: 'Staff room', block: BLOCKS[0] },
  },
  {
    id: 22,
    assetCode: 'FAN-32-204-01',
    name: 'Ceiling fan',
    criticality: 'LOW',
    status: 'RETIRED',
    installedOn: null,
    warrantyUntil: null,
    replacementCost: null,
    serviceIntervalDays: null,
    lastServicedAt: null,
    nextServiceDue: null,
    qrToken: 'qrsasset02',
    assetType: { id: 6, name: 'Ceiling fan', codePrefix: 'FAN', departmentId: 4 },
    room: { id: 11, floor: 2, number: '204', label: 'Staff room', block: BLOCKS[0] },
  },
];

// The signed-in admin (ADMIN_USER, id 1) and others.
export const USERS = [
  {
    id: 1,
    name: 'Asha Admin',
    email: 'admin@campus.test',
    role: 'ADMIN',
    isActive: true,
    department: null,
  },
  {
    id: 7,
    name: 'Ravi Tech',
    email: 'ravi@campus.test',
    role: 'TECHNICIAN',
    isActive: true,
    department: { id: 3, code: 'HVAC', name: 'HVAC' },
  },
  {
    id: 8,
    name: 'Old Tech',
    email: 'old@campus.test',
    role: 'TECHNICIAN',
    isActive: false,
    department: { id: 3, code: 'HVAC', name: 'HVAC' },
  },
];

// A promise that never settles: the list stays loading.
export const forever = () => new Promise(() => {});

// Chooses `option` in the MUI select whose label starts with `label`.
export async function pick(label, option) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp(`^${label}`) }));
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: option }));
}

// The open dialog (form or confirm).
export const dialog = () => screen.getByRole('dialog');
