import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BLOCKS, DEPARTMENTS, forever, pick } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt } from './test/renderApp.jsx';
import { TECHNICIANS, TICKET_ROWS } from './test/ticketFixtures.js';

// /admin/tickets (P2-T7, SDLC §17 #8): filters in the URL, chips, overdue and duplicate badge.

function setup({ url = '/admin/tickets', routes = {} } = {}) {
  const api = mockApi({
    user: ADMIN_USER,
    routes: {
      '/tickets': listPage(TICKET_ROWS, { total: 3 }),
      '/departments': listPage(DEPARTMENTS),
      '/blocks': listPage(BLOCKS),
      '/users': listPage(TECHNICIANS),
      ...routes,
    },
  });
  renderAt(url);
  return api;
}

const table = () => screen.findByRole('table', { name: 'Tickets' });
const ticketCalls = (get) =>
  get.mock.calls.filter(([url]) => url === '/tickets').map(([, config]) => config?.params);
const lastTicketCall = (get) => ticketCalls(get).at(-1);
const rowOf = (tickets, reference) =>
  within(tickets).getByRole('link', { name: reference }).closest('tr');
const search = () => screen.getByTestId('location-search').textContent;

describe('ticket queue: rows', () => {
  it('shows reference, asset, room, issue, chips, technician and due time', async () => {
    setup();
    const tickets = await table();

    const assigned = rowOf(tickets, 'SC-2026-0040');
    expect(within(assigned).getByText('AC-32-204-01')).toBeInTheDocument();
    expect(within(assigned).getByText('Split air conditioner')).toBeInTheDocument();
    expect(within(assigned).getByText('Block 32 · Room 204')).toBeInTheDocument();
    expect(within(assigned).getByText('Not working')).toBeInTheDocument();
    expect(within(assigned).getByText('High')).toBeInTheDocument();
    expect(within(assigned).getByText('Assigned')).toBeInTheDocument();
    expect(within(assigned).getByText('Ravi Tech')).toBeInTheDocument();
    expect(within(assigned).getByText(/^Due in 5 h$/)).toBeInTheDocument();
    expect(within(tickets).getByRole('link', { name: 'SC-2026-0040' })).toHaveAttribute(
      'href',
      '/tickets/40',
    );
    expect(screen.getByText('3 found')).toBeInTheDocument();
  });

  it('marks an overdue row with an icon and the words "Overdue by", not colour only', async () => {
    setup();
    const row = rowOf(await table(), 'SC-2026-0041');
    expect(within(row).getByText('Overdue by 3 h')).toBeInTheDocument();
    expect(row).toHaveAttribute('data-overdue', 'true');
    expect(rowOf(screen.getByRole('table'), 'SC-2026-0040')).not.toHaveAttribute('data-overdue');
  });

  it('shows the possible-duplicate badge, the report count and "Unassigned"', async () => {
    setup();
    const row = rowOf(await table(), 'SC-2026-0041');
    expect(within(row).getByText('Possible duplicate of SC-2026-0040')).toBeInTheDocument();
    expect(within(row).getByText('2 reports')).toBeInTheDocument();
    expect(within(row).getByText('Unassigned')).toBeInTheDocument();
    expect(within(row).getByText('Urgent')).toBeInTheDocument();
    expect(within(row).getByText('Submitted')).toBeInTheDocument();
  });

  it('shows no due time for a closed ticket', async () => {
    setup();
    const row = rowOf(await table(), 'SC-2026-0039');
    expect(within(row).queryByText(/Due in|Overdue/)).not.toBeInTheDocument();
    expect(within(row).getByText('—')).toBeInTheDocument();
  });
});

describe('ticket queue: states', () => {
  it('shows a skeleton while loading', async () => {
    setup({ routes: { '/tickets': forever } });
    expect(await screen.findByRole('status', { name: 'Loading table' })).toBeInTheDocument();
  });

  it('shows an empty state when there are no tickets', async () => {
    setup({ routes: { '/tickets': listPage([]) } });
    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
  });

  it('shows a different empty state with Clear filters when filters match nothing', async () => {
    setup({ url: '/admin/tickets?status=CLOSED', routes: { '/tickets': listPage([]) } });
    expect(await screen.findByText('No tickets match these filters')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' }).at(-1));
    await waitFor(() => expect(search()).toBe(''));
  });

  it('shows an error with Try again, which loads again', async () => {
    let fail = true;
    const { get } = setup({
      routes: {
        '/tickets': () => {
          if (fail) throw apiError(500, { message: 'Database is down.' });
          return listPage(TICKET_ROWS);
        },
      },
    });
    expect(await screen.findByText("Couldn't load tickets")).toBeInTheDocument();
    expect(screen.getByText('Database is down.')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await table()).toBeInTheDocument();
    expect(ticketCalls(get).length).toBeGreaterThanOrEqual(2);
  });
});

describe('ticket queue: filters live in the URL', () => {
  it.each([
    ['Status', 'In progress', 'status=IN_PROGRESS', { status: 'IN_PROGRESS' }],
    ['Priority', 'Urgent', 'priority=URGENT', { priority: 'URGENT' }],
    ['Department', 'HVAC', 'dept=3', { departmentId: '3' }],
    ['Technician', 'Ravi Tech', 'tech=7', { assignedToId: '7' }],
    ['Block', 'Block 32', 'block=1', { blockId: '1' }],
    ['Overdue', 'Overdue only', 'overdue=true', { overdue: 'true' }],
  ])('%s → %s goes into the URL and the request', async (label, option, inUrl, params) => {
    const { get } = setup();
    await table();
    await pick(label, option);
    await waitFor(() => expect(search()).toBe(`?${inUrl}`));
    await waitFor(() =>
      expect(lastTicketCall(get)).toEqual({ page: '1', pageSize: '20', ...params }),
    );
  });

  it('puts the search into the URL after typing stops', async () => {
    const { get } = setup();
    await table();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search tickets' }), {
      target: { value: 'AC-32' },
    });
    await waitFor(() => expect(search()).toBe('?q=AC-32'));
    await waitFor(() => expect(lastTicketCall(get)).toMatchObject({ q: 'AC-32' }));
  });

  it('reads filters and page from a shared link', async () => {
    const { get } = setup({
      url: '/admin/tickets?status=SUBMITTED&dept=3&overdue=false&q=SC-2026&page=2',
      routes: { '/tickets': listPage(TICKET_ROWS, { page: 2, total: 30 }) },
    });
    await table();
    expect(ticketCalls(get)[0]).toEqual({
      status: 'SUBMITTED',
      departmentId: '3',
      overdue: 'false',
      q: 'SC-2026',
      page: '2',
      pageSize: '20',
    });
    expect(screen.getByRole('textbox', { name: 'Search tickets' })).toHaveValue('SC-2026');
  });

  it('changing a filter goes back to page 1', async () => {
    setup({
      url: '/admin/tickets?page=2',
      routes: { '/tickets': listPage(TICKET_ROWS, { page: 2, total: 30 }) },
    });
    await table();
    await pick('Priority', 'Low');
    await waitFor(() => expect(search()).toBe('?priority=LOW'));
  });

  it('pagination writes the page into the URL', async () => {
    const { get } = setup({ routes: { '/tickets': listPage(TICKET_ROWS, { total: 45 }) } });
    await table();
    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    await waitFor(() => expect(search()).toBe('?page=2'));
    await waitFor(() => expect(lastTicketCall(get)).toMatchObject({ page: '2' }));
  });

  it('marks inactive technicians in the filter', async () => {
    setup();
    await table();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /^Technician/ }));
    const listbox = await screen.findByRole('listbox');
    expect(
      within(listbox).getByRole('option', { name: 'Old Tech · inactive' }),
    ).toBeInTheDocument();
  });
});
