import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ASSET_TYPES, ASSETS, BLOCKS, forever, ROOMS } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt, TECH_USER } from './test/renderApp.jsx';

// /assets/:id (P3-T4, decision 0021). The page shows what the server computed and lists the
// tickets behind every number. Admin full view; technician read-only.

const ASSET = ASSETS[0]; // id 21, AC-32-204-01
const URL = `/assets/${ASSET.id}`;
const RISK_URL = `/analytics/assets/${ASSET.id}/risk`;
const QR_URL = `/assets/${ASSET.id}/qr`;

const ticket = (id, overrides = {}) => ({
  id,
  reference: `SC-2026-0${id}`,
  issueType: 'NOT_WORKING',
  status: 'CLOSED',
  priority: 'HIGH',
  createdAt: '2026-10-01T05:00:00.000Z',
  resolvedAt: '2026-10-03T05:00:00.000Z',
  closedAt: '2026-10-04T05:00:00.000Z',
  assignedToId: 9,
  cost: 0,
  logCount: 0,
  logsMissingCost: 0,
  ...overrides,
});

// Newest first, as the server sends it. 104 is assigned to TECH_USER (id 2).
const TICKETS = [
  ticket(104, { status: 'RESOLVED', issueType: 'OTHER', assignedToId: TECH_USER.id }),
  ticket(103, { issueType: 'NOISE_OR_SMELL', cost: 1200.5, logCount: 2, logsMissingCost: 1 }),
  ticket(102, { cost: 650, logCount: 1 }),
  ticket(101, { status: 'REJECTED', resolvedAt: null }),
  ticket(100, { cost: 0, logCount: 0 }),
];

function riskData({ flagged = true, flag = 'REVIEW', tickets = TICKETS } = {}) {
  const quickReturns = flagged
    ? [
        {
          ticketId: 102,
          earlierTicketId: 100,
          issueType: 'NOT_WORKING',
          days: 12,
          repairedAt: '2026-09-03T06:30:00.000Z',
        },
      ]
    : [];
  return {
    data: {
      asset: { id: ASSET.id, assetCode: ASSET.assetCode },
      risk: {
        score: 93,
        band: 'High',
        factors: { F: 100, S: 100, P: 100, D: 64.3 },
        weights: { F: 0.35, S: 0.25, P: 0.2, D: 0.2 },
        details: {
          ticketCount: 4,
          openDays: 9,
          quickReturns,
          ticketIds: [100, 102, 103, 104],
          openDaysByTicket: [
            { ticketId: 100, openDays: 2 },
            { ticketId: 102, openDays: 2 },
            { ticketId: 103, openDays: 3 },
            { ticketId: 104, openDays: 2 },
          ],
        },
        reasons: [
          { factor: 'F', text: '4 tickets in the last 90 days' },
          { factor: 'S', text: 'Criticality HIGH' },
          { factor: 'P', text: 'NOT_WORKING returned 12 days after repair on 3 Sep' },
          { factor: 'D', text: '9.0 open days across tickets in the last 90 days' },
        ],
      },
      recurrence: {
        flagged,
        frequency: {
          fired: flagged,
          count: flagged ? 4 : 1,
          threshold: 3,
          windowDays: 90,
          ticketIds: flagged ? [100, 102, 103, 104] : [104],
        },
        quickRecurrence: { fired: flagged, returns: quickReturns },
        reasons: flagged
          ? ['4 tickets in the last 90 days', 'NOT_WORKING returned 12 days after repair on 3 Sep']
          : [],
      },
      repairVsReplace: COSTS[flag],
      tickets,
    },
  };
}

const CAVEAT =
  'Energy use, downtime, warranty and remaining life also matter. ' +
  'This is a prompt for human review, not a decision.';
const costBase = {
  lifetimeCost: 1850.5,
  logCount: 3,
  logsMissingCost: 1,
  caveat: CAVEAT,
  byTicket: [
    { ticketId: 102, cost: 650, logCount: 1, logsMissingCost: 0 },
    { ticketId: 103, cost: 1200.5, logCount: 2, logsMissingCost: 1 },
  ],
  missingCostTicketIds: [103],
};
const COSTS = {
  REVIEW: {
    ...costBase,
    replacementCost: 3000,
    ratio: 0.6168,
    flag: 'REVIEW',
    message: 'Review for replacement',
    reasons: ['Lifetime repair cost ₹1,850.50 is 62% of the replacement estimate ₹3,000.00'],
  },
  WATCH: {
    ...costBase,
    replacementCost: 5000,
    ratio: 0.3701,
    flag: 'WATCH',
    message: 'Watch',
    reasons: ['Lifetime repair cost ₹1,850.50 is 37% of the replacement estimate ₹5,000.00'],
  },
  NONE: {
    ...costBase,
    replacementCost: 45000,
    ratio: 0.0411,
    flag: 'NONE',
    message: 'No repair-vs-replace flag',
    reasons: ['Lifetime repair cost ₹1,850.50 is 4% of the replacement estimate ₹45,000.00'],
  },
  NO_ESTIMATE: {
    ...costBase,
    replacementCost: null,
    ratio: null,
    flag: 'NO_ESTIMATE',
    message: 'Add a replacement estimate to enable this check',
    reasons: ['Lifetime repair cost ₹1,850.50'],
  },
};

const QR = {
  data: { url: 'http://192.168.1.5:5173/a/qrsasset01', pngDataUrl: 'data:image/png;base64,AAAA' },
};

function setup({ user = ADMIN_USER, url = URL, routes = {}, risk = {} } = {}) {
  const api = mockApi({
    user,
    routes: {
      [URL]: { data: ASSET },
      [RISK_URL]: riskData(risk),
      [QR_URL]: QR,
      '/assets': listPage(ASSETS),
      '/blocks': listPage(BLOCKS),
      '/rooms': listPage(ROOMS),
      '/asset-types': listPage(ASSET_TYPES),
      ...routes,
    },
  });
  renderAt(url);
  return api;
}

const loaded = () => screen.findByRole('heading', { level: 1, name: ASSET.name });
const refs = (label) => screen.getByRole('list', { name: label });
const hrefs = (list) =>
  within(list)
    .queryAllByRole('link')
    .map((link) => link.getAttribute('href'));
const called = (spy, url) => spy.mock.calls.some(([u]) => u === url);

describe('asset detail: info card', () => {
  it('shows code, name, status, criticality, location and service dates', async () => {
    setup();
    await loaded();
    expect(screen.getByText(ASSET.assetCode)).toBeInTheDocument();
    expect(screen.getByText('Operational')).toBeInTheDocument();
    expect(screen.getAllByText('Block 32 · Room 204 · Staff room')).not.toHaveLength(0);
    expect(screen.getByText('Last serviced')).toBeInTheDocument();
    expect(screen.getByText('1 Aug 2026')).toBeInTheDocument();
    expect(screen.getByText('Next service due')).toBeInTheDocument();
    expect(screen.getByText('30 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('Service overdue')).toBeInTheDocument();
  });

  it('admin sees the QR code, Edit and Print QR sheet', async () => {
    const { get } = setup();
    await loaded();
    expect(
      await screen.findByRole('img', { name: `QR code for ${ASSET.assetCode}` }),
    ).toHaveAttribute('src', QR.data.pngDataUrl);
    expect(called(get, QR_URL)).toBe(true);
    expect(screen.getByRole('link', { name: 'Print QR sheet' })).toHaveAttribute(
      'href',
      '/admin/qr-sheet/1',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('asset detail: risk gauge', () => {
  it('shows the server score and band', async () => {
    setup();
    await loaded();
    expect(screen.getByRole('img', { name: 'Risk score 93 out of 100, High' })).toBeInTheDocument();
  });

  it('uses the server band, not its own thresholds', async () => {
    const data = riskData();
    data.data.risk = { ...data.data.risk, score: 61, band: 'Moderate' };
    setup({ routes: { [RISK_URL]: data } });
    await loaded();
    expect(
      screen.getByRole('img', { name: 'Risk score 61 out of 100, Moderate' }),
    ).toBeInTheDocument();
  });

  it('renders the F, S, P and D factor bars with weights from the server', async () => {
    setup();
    await loaded();
    for (const name of [
      'Failure frequency: 100 of 100',
      'Criticality: 100 of 100',
      'Recurrence after repair: 100 of 100',
      'Downtime: 64 of 100',
    ]) {
      expect(screen.getByRole('progressbar', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('· weight 35%')).toBeInTheDocument();
    expect(screen.getAllByText('· weight 20%')).toHaveLength(2);
  });

  it('renders the reason list', async () => {
    setup();
    await loaded();
    expect(screen.getByRole('heading', { name: 'Why this score' })).toBeInTheDocument();
    for (const text of ['Criticality HIGH', '9.0 open days across tickets in the last 90 days']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    // Also in the banner, so it appears twice.
    expect(screen.getAllByText('4 tickets in the last 90 days').length).toBeGreaterThanOrEqual(2);
  });
});

describe('asset detail: repeat-failure banner', () => {
  it('appears when the server flags the asset, with its reasons and tickets', async () => {
    setup();
    await loaded();
    const banner = screen.getByRole('region', { name: 'Repeat failure' });
    expect(
      within(banner).getByText('NOT_WORKING returned 12 days after repair on 3 Sep'),
    ).toBeInTheDocument();
    expect(
      hrefs(within(banner).getByRole('list', { name: 'Tickets behind the frequency flag' })),
    ).toEqual(['/tickets/100', '/tickets/102', '/tickets/103', '/tickets/104']);
    expect(
      hrefs(within(banner).getByRole('list', { name: 'Tickets behind the quick-recurrence flag' })),
    ).toEqual(['/tickets/100', '/tickets/102']);
  });

  it('does not appear when the asset is not flagged', async () => {
    setup({ risk: { flagged: false } });
    await loaded();
    expect(screen.queryByRole('region', { name: 'Repeat failure' })).not.toBeInTheDocument();
    expect(screen.queryByText('Repeat failure')).not.toBeInTheDocument();
  });
});

describe('asset detail: repair-vs-replace', () => {
  it.each([
    ['REVIEW', 'Review for replacement', '62%'],
    ['WATCH', 'Watch', '37%'],
    ['NONE', 'No repair-vs-replace flag', '4%'],
    ['NO_ESTIMATE', 'Add a replacement estimate to enable this check', '—'],
  ])('%s shows "%s" with the caveat', async (flag, message, ratio) => {
    setup({ risk: { flag } });
    await loaded();
    const note = screen.getByRole('note', { name: 'Repair or replace' });
    expect(note).toHaveAttribute('data-flag', flag);
    expect(within(note).getByText(message)).toBeInTheDocument();
    expect(within(note).getByText(COSTS[flag].reasons[0])).toBeInTheDocument();
    expect(screen.getByText(CAVEAT)).toBeInTheDocument();
    expect(screen.getByText('Ratio').parentElement).toHaveTextContent(ratio);
  });

  it('shows lifetime cost, replacement cost and logs missing cost', async () => {
    setup();
    await loaded();
    expect(screen.getByText('Lifetime cost').parentElement).toHaveTextContent('₹1,850.50');
    expect(screen.getByText('Lifetime cost').parentElement).toHaveTextContent(
      '3 logs on 2 tickets',
    );
    expect(screen.getByText('Logs missing cost').parentElement).toHaveTextContent('1');
  });
});

describe('asset detail: every number lists its tickets', () => {
  it('failure frequency and downtime list the tickets in the window', async () => {
    setup();
    await loaded();
    expect(hrefs(refs('Tickets behind failure frequency'))).toEqual([
      '/tickets/100',
      '/tickets/102',
      '/tickets/103',
      '/tickets/104',
    ]);
    const downtime = refs('Tickets behind downtime');
    expect(hrefs(downtime)).toHaveLength(4);
    expect(within(downtime).getByText('SC-2026-0103 · 3.0 d')).toBeInTheDocument();
  });

  it('recurrence after repair lists the repaired and the returning ticket', async () => {
    setup();
    await loaded();
    const list = refs('Tickets behind recurrence after repair');
    expect(within(list).getByText('SC-2026-0100 · repaired')).toHaveAttribute(
      'href',
      '/tickets/100',
    );
    expect(within(list).getByText('SC-2026-0102 · returned after 12 days')).toHaveAttribute(
      'href',
      '/tickets/102',
    );
  });

  it('lifetime cost and logs missing cost list their tickets', async () => {
    setup();
    await loaded();
    const lifetime = refs('Tickets behind the lifetime cost');
    expect(hrefs(lifetime)).toEqual(['/tickets/102', '/tickets/103']);
    expect(within(lifetime).getByText('SC-2026-0103 · ₹1,200.50')).toBeInTheDocument();
    expect(hrefs(refs('Tickets with logs missing cost'))).toEqual(['/tickets/103']);
  });

  it('ticket history lists every ticket newest first, linking to /tickets/:id', async () => {
    setup();
    await loaded();
    const history = screen.getByRole('list', { name: 'Ticket history' });
    expect(hrefs(history)).toEqual([
      '/tickets/104',
      '/tickets/103',
      '/tickets/102',
      '/tickets/101',
      '/tickets/100',
    ]);
    const row = screen.getByTestId('history-103');
    expect(within(row).getByText('Noise or smell')).toBeInTheDocument();
    expect(within(row).getByText('Closed')).toBeInTheDocument();
    expect(within(row).getByText('₹1,200.50')).toBeInTheDocument();
    expect(within(row).getByText('2 logs, 1 without cost')).toBeInTheDocument();
    expect(screen.getByText('5 tickets')).toBeInTheDocument();
  });

  it('shows an empty state when the asset has no tickets', async () => {
    setup({ risk: { tickets: [] } });
    await loaded();
    expect(screen.getByText('No tickets yet')).toBeInTheDocument();
  });
});

describe('asset detail: technician (read-only)', () => {
  it('sees no Edit or Print actions and no QR request', async () => {
    const { get } = setup({ user: TECH_USER });
    await loaded();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Print QR sheet' })).not.toBeInTheDocument();
    expect(screen.getByText('QR code: admin only')).toBeInTheDocument();
    expect(called(get, QR_URL)).toBe(false);
    expect(called(get, '/blocks')).toBe(false);
    expect(screen.getByText(/Read-only/)).toBeInTheDocument();
  });

  it('gets links only on tickets assigned to them', async () => {
    setup({ user: TECH_USER });
    await loaded();
    const history = screen.getByRole('list', { name: 'Ticket history' });
    expect(hrefs(history)).toEqual(['/tickets/104']);
    expect(
      within(history).getByLabelText('SC-2026-0103 (not assigned to you)'),
    ).toBeInTheDocument();
    expect(hrefs(refs('Tickets behind failure frequency'))).toEqual(['/tickets/104']);
  });
});

describe('asset detail: states', () => {
  it('shows a skeleton while loading', async () => {
    setup({ routes: { [RISK_URL]: forever } });
    expect(await screen.findByRole('status', { name: 'Loading asset' })).toBeInTheDocument();
  });

  it('shows "Asset not found" for a 404', async () => {
    setup({
      routes: {
        [URL]: () => {
          throw apiError(404, { code: 'NOT_FOUND', message: 'Asset not found.' });
        },
        [RISK_URL]: () => {
          throw apiError(404, { code: 'NOT_FOUND', message: 'Asset not found.' });
        },
      },
    });
    expect(await screen.findByRole('heading', { name: 'Asset not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to assets' })).toHaveAttribute('href', '/assets');
  });

  it('shows "Asset not found" for a bad id without asking the server', async () => {
    const { get } = setup({ url: '/assets/abc' });
    expect(await screen.findByRole('heading', { name: 'Asset not found' })).toBeInTheDocument();
    expect(get.mock.calls.some(([u]) => u.startsWith('/analytics'))).toBe(false);
  });

  it('shows an error with Try again, which reloads', async () => {
    let fail = true;
    setup({
      routes: {
        [RISK_URL]: () => {
          if (fail) throw apiError(500, { code: 'INTERNAL', message: 'Something went wrong.' });
          return riskData();
        },
      },
    });
    expect(
      await screen.findByRole('heading', { name: "Couldn't load this asset" }),
    ).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await loaded();
    expect(screen.getByRole('img', { name: 'Risk score 93 out of 100, High' })).toBeInTheDocument();
  });
});

describe('/assets rows open the detail page', () => {
  it('clicking a row goes to /assets/:id', async () => {
    setup({ url: '/assets' });
    const table = await screen.findByRole('table', { name: 'Assets' });
    const row = within(table).getByRole('link', { name: 'AC-32-204-01' }).closest('tr');
    fireEvent.click(within(row).getByText('Air conditioner'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/assets/21'));
  });
});
