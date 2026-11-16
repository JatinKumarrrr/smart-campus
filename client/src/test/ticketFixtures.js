// Rows shaped like the staff ticket API answers (decision 0014 section 5), for the screen tests.

const HOUR = 60 * 60 * 1000;
export const NOW = Date.now();
const at = (offsetHours) => new Date(NOW + offsetHours * HOUR).toISOString();

const block = { id: 1, code: '32', name: 'Block 32' };
const room = { id: 11, floor: 2, number: '204', label: 'Staff room', block };

export const ASSET = {
  id: 21,
  assetCode: 'AC-32-204-01',
  name: 'Split air conditioner',
  status: 'OPERATIONAL',
  room,
};

const OTHER_ASSET = {
  id: 22,
  assetCode: 'FAN-32-204-01',
  name: 'Ceiling fan',
  status: 'OPERATIONAL',
  room,
};

export const HVAC = { id: 3, code: 'HVAC', name: 'HVAC' };
export const ELEC = { id: 4, code: 'ELEC', name: 'Electrical' };

// List rows (GET /api/tickets).
export const TICKET_ROWS = [
  {
    id: 41,
    reference: 'SC-2026-0041',
    title: 'Air conditioner – Not working',
    issueType: 'NOT_WORKING',
    priority: 'URGENT',
    status: 'SUBMITTED',
    dueAt: at(-3),
    createdAt: at(-7),
    reopenCount: 0,
    asset: ASSET,
    department: HVAC,
    assignedTo: null,
    possibleDuplicateOf: { id: 40, reference: 'SC-2026-0040' },
    overdue: true,
    reportCount: 2,
  },
  {
    id: 40,
    reference: 'SC-2026-0040',
    title: 'Air conditioner – Not working',
    issueType: 'NOT_WORKING',
    priority: 'HIGH',
    status: 'ASSIGNED',
    dueAt: at(5),
    createdAt: at(-19),
    reopenCount: 0,
    asset: ASSET,
    department: HVAC,
    assignedTo: { id: 7, name: 'Ravi Tech' },
    possibleDuplicateOf: null,
    overdue: false,
    reportCount: 1,
  },
  {
    id: 39,
    reference: 'SC-2026-0039',
    title: 'Ceiling fan – Noise or smell',
    issueType: 'NOISE_OR_SMELL',
    priority: 'LOW',
    status: 'CLOSED',
    dueAt: at(-100),
    createdAt: at(-200),
    reopenCount: 0,
    asset: OTHER_ASSET,
    department: ELEC,
    assignedTo: { id: 9, name: 'Esha Electric' },
    possibleDuplicateOf: null,
    overdue: false,
    reportCount: 1,
  },
];

// Technicians for the assign dialog and the queue filter (GET /api/users?role=TECHNICIAN).
export const TECHNICIANS = [
  { id: 9, name: 'Esha Electric', role: 'TECHNICIAN', isActive: true, department: ELEC },
  { id: 7, name: 'Ravi Tech', role: 'TECHNICIAN', isActive: true, department: HVAC },
  { id: 8, name: 'Old Tech', role: 'TECHNICIAN', isActive: false, department: HVAC },
  { id: 2, name: 'Tara Tech', role: 'TECHNICIAN', isActive: true, department: HVAC },
];

// Ticket detail (GET /api/tickets/:id) as an admin sees it. Override fields per test.
export function ticketDetail(overrides = {}) {
  return {
    id: 41,
    reference: 'SC-2026-0041',
    title: 'Air conditioner – Not working',
    issueType: 'NOT_WORKING',
    priority: 'HIGH',
    status: 'SUBMITTED',
    rejectionReason: null,
    dueAt: at(5),
    assignedAt: null,
    startedAt: null,
    resolvedAt: null,
    closedAt: null,
    reopenCount: 0,
    createdAt: at(-19),
    updatedAt: at(-19),
    assignedToId: null,
    asset: {
      ...ASSET,
      criticality: 'HIGH',
      installedOn: '2022-04-01',
      lastServicedAt: '2026-08-01T00:00:00.000Z',
      assetType: { id: 5, name: 'Air conditioner' },
    },
    department: HVAC,
    assignedTo: null,
    possibleDuplicateOf: null,
    reports: [
      {
        id: 101,
        issueType: 'NOT_WORKING',
        description: 'The AC does not switch on at all.',
        linkType: 'NEW_TICKET',
        suggestedTicketId: null,
        createdAt: at(-19),
        trackingCode: 'TRK-7K3P9Q',
        reporterName: 'Priya Student',
        reporterEmail: 'priya@student.test',
      },
    ],
    logs: [],
    events: [
      {
        id: 501,
        type: 'CREATED',
        actorType: 'PUBLIC',
        actorUser: null,
        fromStatus: null,
        toStatus: 'SUBMITTED',
        message: 'Report received.',
        isPublic: true,
        createdAt: at(-19),
      },
    ],
    overdue: false,
    ...overrides,
  };
}

// The same ticket as the assigned technician (id 2) sees it: no reporter data.
export function technicianView(overrides = {}) {
  const ticket = ticketDetail({
    status: 'ASSIGNED',
    assignedToId: 2,
    assignedTo: { id: 2, name: 'Tara Tech' },
    assignedAt: at(-2),
    ...overrides,
  });
  return {
    ...ticket,
    reports: ticket.reports.map(
      // eslint-disable-next-line no-unused-vars
      ({ trackingCode, reporterName, reporterEmail, ...report }) => report,
    ),
  };
}
