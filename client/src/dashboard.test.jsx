import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { BLOCKS, forever, pick } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt } from './test/renderApp.jsx';
import { TICKET_ROWS } from './test/ticketFixtures.js';
import { heatStep, legendSteps } from './pages/admin/dashboard/RoomHeatmap.jsx';
import { istToday, lastDays, rangeError } from './pages/admin/dashboard/range.js';

// /admin (P4-T2, decisions 0022 and 0023). Every number comes from the server; the page
// shows it, labels "right now" values apart from period values, and links to the lists.

// KPI numbers count up with Motion. Tests turn reduced motion on so the final value shows at
// once (StatCard's count-up itself is tested in components.test.jsx).
beforeAll(() => {
  window.matchMedia = (query) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  });
});

const KPIS = {
  openTickets: 25,
  overdueTickets: 3,
  repeatFailureAssets: 2,
  meanTimeToResolveHours: 50.9,
  slaMetRate: { met: 25, resolved: 39, rate: 0.641 },
  reopenRate: { reopened: 3, resolved: 39, rate: 0.077 },
  duplicateReportsLinked: 6,
  maintenanceSpend: { total: 41110, logCount: 58, logsMissingCost: 7 },
};

const EMPTY_KPIS = {
  ...KPIS,
  meanTimeToResolveHours: null,
  slaMetRate: { met: 0, resolved: 0, rate: null },
  reopenRate: { reopened: 0, resolved: 0, rate: null },
  duplicateReportsLinked: 0,
  maintenanceSpend: { total: 0, logCount: 0, logsMissingCost: 0 },
};

const overview = (kpis = KPIS, period = { from: '2026-10-22', to: '2026-11-20' }) => ({
  data: { period, asOf: '2026-11-20T06:30:00.000Z', kpis },
});

const WEEKS = [
  { weekStart: '2026-11-02', created: 9, resolved: 7 },
  { weekStart: '2026-11-09', created: 12, resolved: 10 },
  { weekStart: '2026-11-16', created: 9, resolved: 8 },
];

const asset = (id, assetCode, name) => ({
  id,
  assetCode,
  name,
  criticality: 'HIGH',
  status: 'OPERATIONAL',
  room: { id: 11, number: '204', block: { id: 1, code: '32' } },
});

const AT_RISK = [
  {
    asset: asset(21, 'AC-32-204-01', 'Split air conditioner'),
    score: 93,
    band: 'High',
    factors: { F: 100, S: 100, P: 100, D: 64.3 },
    reasons: [
      { factor: 'F', text: '4 tickets in the last 90 days' },
      { factor: 'S', text: 'Criticality HIGH' },
    ],
  },
  {
    asset: asset(23, 'PRJ-32-102-01', 'Projector'),
    score: 41,
    band: 'Moderate',
    factors: { F: 50, S: 60, P: 0, D: 30 },
    reasons: [{ factor: 'F', text: '2 tickets in the last 90 days' }],
  },
];

const REPEAT = [
  {
    asset: asset(24, 'FAN-32-203-01', 'Ceiling fan'),
    flagged: true,
    frequency: { count: 3 },
    quickRecurrence: [],
    reasons: ['3 tickets in the last 90 days'],
  },
];

const heatmap = (rooms) => ({
  data: { block: { id: 1, code: '32', name: 'Block 32' }, period: {}, rooms },
});

const ROOMS = [
  { id: 11, number: '101', floor: 1, label: null, isActive: true, count: 0 },
  { id: 12, number: '102', floor: 1, label: null, isActive: true, count: 1 },
  { id: 13, number: '204', floor: 2, label: 'Staff room', isActive: true, count: 4 },
  { id: 14, number: '205', floor: 2, label: null, isActive: false, count: 2 },
];

const OPEN_TOTALS = { SUBMITTED: 8, ASSIGNED: 9, IN_PROGRESS: 8 };
const OVERDUE_ROWS = TICKET_ROWS.filter((ticket) => ticket.overdue);

// A fake /tickets that answers the open-status counts and the overdue list.
function ticketsRoute({ overdueRows = OVERDUE_ROWS } = {}) {
  return (params) => {
    if (params.status) return listPage([], { pageSize: 1, total: OPEN_TOTALS[params.status] });
    if (params.overdue === 'true') return listPage(overdueRows, { pageSize: 5 });
    return listPage([]);
  };
}

function setup(routes = {}) {
  return mockApi({
    user: ADMIN_USER,
    routes: {
      '/analytics/overview': overview(),
      '/analytics/trend': { data: { weeks: WEEKS } },
      '/analytics/at-risk': { data: AT_RISK },
      '/analytics/repeat-failures': { data: REPEAT },
      '/analytics/heatmap': heatmap(ROOMS),
      '/tickets': ticketsRoute(),
      '/blocks': listPage(BLOCKS),
      '/departments': listPage([]),
      '/users': listPage([]),
      ...routes,
    },
  });
}

const callsTo = (get, url) => get.mock.calls.filter(([u]) => u === url).map(([, c]) => c?.params);
const nowSection = () => screen.getByRole('region', { name: 'Right now' });
const periodSection = () => screen.getByRole('region', { name: 'In selected period' });
// A KPI card by its label, looked up only in the two KPI groups (the overdue list has the same
// title as the Overdue card).
function card(label) {
  for (const region of [nowSection(), periodSection()]) {
    const found = within(region).queryByText(label);
    if (found) return found.closest('.MuiCard-root');
  }
  throw new Error(`No KPI card ${label}`);
}

async function openDashboard(url = '/admin', routes) {
  const api = setup(routes);
  renderAt(url);
  await screen.findByRole('region', { name: 'Right now' });
  return api;
}

describe('KPI cards', () => {
  it('shows each KPI value from /overview', async () => {
    await openDashboard();
    expect(within(card('Open tickets')).getByText('25')).toBeInTheDocument();
    expect(within(card('Overdue tickets')).getByText('3')).toBeInTheDocument();
    expect(within(card('Repeat-failure assets')).getByText('2')).toBeInTheDocument();
    expect(within(card('Mean time to resolve')).getByText('50.9 h')).toBeInTheDocument();
    expect(within(card('SLA met')).getByText('64.1%')).toBeInTheDocument();
    expect(within(card('Reopen rate')).getByText('7.7%')).toBeInTheDocument();
    expect(within(card('Duplicate reports linked')).getByText('6')).toBeInTheDocument();
    expect(within(card('Maintenance spend')).getByText('₹41,110.00')).toBeInTheDocument();
  });

  it('shows the two counts behind each rate and the spend', async () => {
    await openDashboard();
    expect(within(card('SLA met')).getByText('25 of 39 resolved tickets on time')).toBeVisible();
    expect(
      within(card('Reopen rate')).getByText('3 of 39 resolved tickets reopened'),
    ).toBeVisible();
    expect(
      within(card('Mean time to resolve')).getByText('Over 39 resolved tickets'),
    ).toBeVisible();
    expect(within(card('Maintenance spend')).getByText('58 logs · 7 missing cost')).toBeVisible();
  });

  it('shows "—" for null MTTR and rates, never 0', async () => {
    await openDashboard('/admin', { '/analytics/overview': overview(EMPTY_KPIS) });
    for (const label of ['Mean time to resolve', 'SLA met', 'Reopen rate']) {
      const value = within(card(label)).getByText('—');
      expect(value).toBeInTheDocument();
      expect(within(card(label)).getByText('No data')).toBeInTheDocument();
      expect(within(card(label)).queryByText(/^0(\.0)?( h|%)$/)).toBeNull();
    }
    expect(within(card('SLA met')).getByText('0 of 0 resolved tickets on time')).toBeVisible();
    // Real zeros stay zeros.
    expect(within(card('Duplicate reports linked')).getByText('0')).toBeInTheDocument();
  });

  it('labels the right-now KPIs apart from the period KPIs', async () => {
    await openDashboard();
    const now = nowSection();
    expect(within(now).getByText('Current values. They do not change with the date range.'));
    expect(within(now).getAllByText('Now')).toHaveLength(3);
    for (const label of ['Open tickets', 'Overdue tickets', 'Repeat-failure assets']) {
      expect(within(now).getByText(label)).toBeInTheDocument();
    }

    const period = periodSection();
    expect(
      within(period).getByText('22 Oct 2026 – 20 Nov 2026 (IST, both days included)'),
    ).toBeInTheDocument();
    expect(within(period).queryByText('Now')).toBeNull();
    for (const label of [
      'Mean time to resolve',
      'SLA met',
      'Reopen rate',
      'Duplicate reports linked',
      'Maintenance spend',
    ]) {
      expect(within(period).getByText(label)).toBeInTheDocument();
    }
  });
});

describe('date range', () => {
  it('sends no range by default (server default: last 30 days) and shows it in the inputs', async () => {
    const { get } = await openDashboard();
    expect(callsTo(get, '/analytics/overview')[0]).toEqual({});
    const today = lastDays(30);
    expect(screen.getByLabelText('From')).toHaveValue(today.from);
    expect(screen.getByLabelText('To')).toHaveValue(today.to);
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('changing a date sends the new range to /overview and /heatmap', async () => {
    const { get } = await openDashboard();
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    const expected = { from: '2026-11-01', to: istToday() };
    await waitFor(() => expect(callsTo(get, '/analytics/overview')).toContainEqual(expected));
    await waitFor(() =>
      expect(callsTo(get, '/analytics/heatmap')).toContainEqual({ blockId: '1', ...expected }),
    );
    expect(screen.getByTestId('location-search')).toHaveTextContent(
      `?from=2026-11-01&to=${istToday()}`,
    );
  });

  it('a preset sends that many days', async () => {
    const { get } = await openDashboard();
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(callsTo(get, '/analytics/overview')).toContainEqual(lastDays(7)));
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('reads the range from the URL', async () => {
    const { get } = await openDashboard('/admin?from=2026-09-01&to=2026-09-30');
    expect(callsTo(get, '/analytics/overview')[0]).toEqual({
      from: '2026-09-01',
      to: '2026-09-30',
    });
    expect(screen.getByLabelText('From')).toHaveValue('2026-09-01');
  });

  it('an end date before the start shows a message and sends nothing', async () => {
    const { get } = await openDashboard();
    const before = callsTo(get, '/analytics/overview').length;
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2000-01-01' } });
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument();
    expect(callsTo(get, '/analytics/overview')).toHaveLength(before);
  });

  it('checks the range the way the server does', () => {
    expect(rangeError({ from: '2026-01-01', to: '2026-12-31' })).toBeNull();
    expect(rangeError({ from: '2026-01-01', to: '2027-01-02' }).message).toBe(
      'Choose at most 366 days.',
    );
    expect(rangeError({ from: '2026-02-30', to: '2026-03-01' }).field).toBe('from');
    expect(rangeError({ from: '', to: '2026-03-01' }).field).toBe('from');
  });
});

describe('trend chart', () => {
  it('renders the chart with the trend data', async () => {
    await openDashboard();
    const chart = await screen.findByTestId('trend-chart');
    await waitFor(() => expect(chart.querySelectorAll('.recharts-line')).toHaveLength(2));
    // Legend above the chart (the hidden table repeats the words as column headings).
    expect(screen.getAllByText('Created')).toHaveLength(2);
    expect(screen.getAllByText('Resolved')).toHaveLength(2);

    const table = screen.getByRole('table', { name: /Tickets created and resolved per week/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      '2 Nov 202697',
      '9 Nov 20261210',
      '16 Nov 202698',
    ]);
    expect(screen.getByText(/Last 12 weeks: 30 created, 25 resolved/)).toBeInTheDocument();
  });

  it('asks for 12 weeks', async () => {
    const { get } = await openDashboard();
    expect(callsTo(get, '/analytics/trend')[0]).toEqual({ weeks: 12 });
  });

  it('shows an empty state when nothing happened in 12 weeks', async () => {
    const weeks = WEEKS.map((week) => ({ ...week, created: 0, resolved: 0 }));
    await openDashboard('/admin', { '/analytics/trend': { data: { weeks } } });
    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
    expect(screen.queryByTestId('trend-chart')).toBeNull();
  });
});

describe('KPI links', () => {
  it('Overdue opens the queue filtered to overdue tickets', async () => {
    await openDashboard();
    const link = screen.getByRole('link', { name: /Overdue tickets/ });
    expect(link).toHaveAttribute('href', '/admin/tickets?overdue=true');
    fireEvent.click(link);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/tickets'));
    expect(screen.getByTestId('location-search')).toHaveTextContent('?overdue=true');
  });

  it('Open splits by status, each count opening the queue for that status', async () => {
    const { get } = await openDashboard();
    for (const [label, status, total] of [
      ['Submitted', 'SUBMITTED', 8],
      ['Assigned', 'ASSIGNED', 9],
      ['In progress', 'IN_PROGRESS', 8],
    ]) {
      const link = await screen.findByRole('link', { name: `${label} ${total}` });
      expect(link).toHaveAttribute('href', `/admin/tickets?status=${status}`);
      expect(callsTo(get, '/tickets')).toContainEqual({ status, page: 1, pageSize: 1 });
    }
    fireEvent.click(screen.getByRole('link', { name: 'Assigned 9' }));
    await waitFor(() =>
      expect(screen.getByTestId('location-search')).toHaveTextContent('?status=ASSIGNED'),
    );
  });

  it('Repeat-failure assets opens the flagged assets, each linking to its page', async () => {
    await openDashboard();
    fireEvent.click(screen.getByRole('button', { name: /Repeat-failure assets/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Repeat-failure assets' });
    const link = await within(dialog).findByRole('link', { name: 'FAN-32-203-01' });
    expect(link).toHaveAttribute('href', '/assets/24');
    expect(within(dialog).getByText('3 tickets in the last 90 days')).toBeInTheDocument();
  });

  it('period KPIs are not links', async () => {
    await openDashboard();
    for (const label of ['Mean time to resolve', 'SLA met', 'Maintenance spend']) {
      expect(within(card(label)).queryByRole('link')).toBeNull();
      expect(within(card(label)).queryByRole('button')).toBeNull();
    }
  });
});

describe('overdue and at-risk lists', () => {
  it('lists overdue tickets with links to /tickets/:id', async () => {
    const { get } = await openDashboard();
    const list = await screen.findByRole('list', { name: 'Overdue tickets' });
    const ticket = OVERDUE_ROWS[0];
    expect(within(list).getByRole('link', { name: ticket.reference })).toHaveAttribute(
      'href',
      `/tickets/${ticket.id}`,
    );
    expect(within(list).getAllByText(/^Overdue by/).length).toBeGreaterThan(0);
    expect(callsTo(get, '/tickets')).toContainEqual({ overdue: 'true', page: 1, pageSize: 5 });
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      '/admin/tickets?overdue=true',
    );
  });

  it('says so when nothing is overdue', async () => {
    await openDashboard('/admin', { '/tickets': ticketsRoute({ overdueRows: [] }) });
    expect(await screen.findByText('Nothing overdue')).toBeInTheDocument();
  });

  it('lists the top 5 at-risk assets with score, band, reasons and a link', async () => {
    const { get } = await openDashboard();
    const list = await screen.findByRole('list', { name: 'At-risk assets' });
    expect(callsTo(get, '/analytics/at-risk')[0]).toEqual({ limit: 5 });
    expect(within(list).getByRole('link', { name: 'AC-32-204-01' })).toHaveAttribute(
      'href',
      '/assets/21',
    );
    expect(within(list).getByRole('link', { name: 'PRJ-32-102-01' })).toHaveAttribute(
      'href',
      '/assets/23',
    );
    expect(within(list).getByText('93')).toBeInTheDocument();
    expect(within(list).getByText('High risk')).toBeInTheDocument();
    expect(within(list).getByText('Moderate risk')).toBeInTheDocument();
    expect(within(list).getByText('4 tickets in the last 90 days')).toBeInTheDocument();
    expect(within(list).getByText('Criticality HIGH')).toBeInTheDocument();
  });
});

describe('room heatmap', () => {
  it('shows every room with its count as text, grouped by floor', async () => {
    const { get } = await openDashboard();
    await screen.findByText('4 tickets');
    expect(screen.getByRole('heading', { name: 'Floor 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Floor 2' })).toBeInTheDocument();
    const floor2 = screen.getByRole('list', { name: 'Floor 2' });
    expect(within(floor2).getByText('204')).toBeInTheDocument();
    expect(within(floor2).getByText('2 tickets')).toBeInTheDocument();
    expect(within(floor2).getByText('Inactive')).toBeInTheDocument();
    const floor1 = screen.getByRole('list', { name: 'Floor 1' });
    expect(within(floor1).getByText('0 tickets')).toBeInTheDocument();
    expect(within(floor1).getByText('1 ticket')).toBeInTheDocument();
    // First active block by default; no range → server default.
    expect(callsTo(get, '/analytics/heatmap')[0]).toEqual({ blockId: '1' });
  });

  it('changing the block asks for that block', async () => {
    const { get } = await openDashboard();
    await screen.findByText('4 tickets');
    await pick('Block', '33 · Block 33');
    await waitFor(() =>
      expect(callsTo(get, '/analytics/heatmap')).toContainEqual({ blockId: '2' }),
    );
    expect(screen.getByTestId('location-search')).toHaveTextContent('?block=2');
  });

  it('shows the scale with the counts each colour covers', () => {
    expect(heatStep(0, 4)).toBe(0);
    expect(heatStep(1, 4)).toBe(1);
    expect(heatStep(4, 4)).toBe(4);
    expect(heatStep(3, 10)).toBe(2);
    expect(legendSteps(4).map((s) => s.text)).toEqual(['0', '1', '2', '3', '4']);
    expect(legendSteps(10).map((s) => s.text)).toEqual(['0', '1–2', '3–5', '6–7', '8–10']);
    expect(legendSteps(0).map((s) => s.text)).toEqual(['0']);
  });

  it('says when a block has no rooms', async () => {
    await openDashboard('/admin', { '/analytics/heatmap': heatmap([]) });
    expect(await screen.findByText('No rooms in this block')).toBeInTheDocument();
  });

  it('says when there are no blocks', async () => {
    await openDashboard('/admin', { '/blocks': listPage([]) });
    expect(await screen.findByText('No blocks yet')).toBeInTheDocument();
  });
});

describe('loading and errors', () => {
  it('shows skeletons while loading', async () => {
    setup({ '/analytics/overview': forever, '/analytics/trend': forever });
    renderAt('/admin');
    expect(await screen.findByRole('status', { name: 'Loading statistics' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('shows an error with Try again, which loads the numbers again', async () => {
    let calls = 0;
    setup({
      '/analytics/overview': () => {
        calls += 1;
        if (calls === 1) throw apiError(500, { message: 'Database is down.' });
        return overview();
      },
    });
    renderAt('/admin');
    expect(await screen.findByText("Couldn't load the numbers")).toBeInTheDocument();
    expect(screen.getByText('Database is down.')).toBeInTheDocument();
    // The other sections still load.
    expect(await screen.findByRole('list', { name: 'At-risk assets' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Right now' })).toBeInTheDocument();
  });

  it('a failing list shows its own error', async () => {
    await openDashboard('/admin', {
      '/analytics/at-risk': () => {
        throw apiError(500);
      },
    });
    expect(await screen.findByText("Couldn't load this list")).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Right now' })).toBeInTheDocument();
  });
});
