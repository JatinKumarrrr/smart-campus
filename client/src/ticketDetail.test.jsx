import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { availableActions, canComment } from './pages/tickets/ticketActions.js';
import { dialog, forever } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt, TECH_USER } from './test/renderApp.jsx';
import { TECHNICIANS, TICKET_ROWS, technicianView, ticketDetail } from './test/ticketFixtures.js';

// /tickets/:id (P2-T7, SDLC §17 #9): actions per state and role, dialogs, reporter privacy.

const ALL_ACTIONS = [
  'Assign',
  'Reassign',
  'Start job',
  'Add log',
  'Merge',
  'Reject',
  'Close ticket',
  'Reopen',
];

// `ticket` is what GET /tickets/41 answers; `after` (optional) is what it answers once an
// action was posted, to prove the page reloads from the server.
function setup({ user = ADMIN_USER, ticket = ticketDetail(), after, routes = {}, url } = {}) {
  let posted = false;
  const api = mockApi({
    user,
    routes: {
      '/tickets/41': () => ({ data: posted && after ? after : ticket }),
      '/users': listPage(TECHNICIANS),
      '/tickets': listPage(TICKET_ROWS),
      ...routes,
    },
  });
  api.post.mockImplementation(async () => {
    posted = true;
    return { data: { data: after ?? ticket } };
  });
  renderAt(url ?? `/tickets/${ticket.id}`);
  return api;
}

const heading = () => screen.findByRole('heading', { level: 1 });
const detailCalls = (get) => get.mock.calls.filter(([url]) => url === '/tickets/41').length;
const shownActions = () =>
  ALL_ACTIONS.filter((name) => screen.queryByRole('button', { name, exact: true }));
const openAction = (name) => fireEvent.click(screen.getByRole('button', { name }));
const submitDialog = (name) => fireEvent.click(within(dialog()).getByRole('button', { name }));

// Opens the Technician list once the technicians have loaded (it is disabled until then).
async function openTechnicians() {
  const select = within(dialog()).getByRole('combobox', { name: /^Technician/ });
  await waitFor(() => expect(select).not.toHaveAttribute('aria-disabled', 'true'));
  fireEvent.mouseDown(select);
  return screen.findByRole('listbox');
}

describe('ticket detail: which actions are shown', () => {
  it.each([
    ['admin', ADMIN_USER, 'SUBMITTED', ['Assign', 'Merge', 'Reject']],
    ['admin', ADMIN_USER, 'ASSIGNED', ['Reassign', 'Start job']],
    ['admin', ADMIN_USER, 'IN_PROGRESS', ['Add log']],
    ['admin', ADMIN_USER, 'RESOLVED', ['Close ticket', 'Reopen']],
    ['admin', ADMIN_USER, 'CLOSED', []],
    ['admin', ADMIN_USER, 'REJECTED', []],
    ['assigned technician', TECH_USER, 'ASSIGNED', ['Start job']],
    ['assigned technician', TECH_USER, 'IN_PROGRESS', ['Add log']],
    ['assigned technician', TECH_USER, 'RESOLVED', []],
    ['assigned technician', TECH_USER, 'CLOSED', []],
  ])('%s on a %s ticket sees %j', async (who, user, status, expected) => {
    const ticket =
      user === TECH_USER
        ? technicianView({ status })
        : ticketDetail({
            status,
            assignedToId: status === 'SUBMITTED' ? null : 7,
            assignedTo: status === 'SUBMITTED' ? null : { id: 7, name: 'Ravi Tech' },
          });
    setup({ user, ticket });
    await heading();
    expect(shownActions()).toEqual(expected);
    if (expected.length === 0) {
      expect(
        screen.getByText(/Nothing more can be done|No actions for you in this state/),
      ).toBeInTheDocument();
    }
  });

  it('the rule gives nothing to a technician the ticket is not assigned to', () => {
    const ticket = { status: 'ASSIGNED', assignedToId: 99 };
    expect(availableActions(ticket, TECH_USER)).toEqual([]);
    expect(canComment(ticket, TECH_USER)).toBe(false);
    expect(canComment(ticket, ADMIN_USER)).toBe(true);
    expect(availableActions({ status: 'SUBMITTED' }, TECH_USER)).toEqual([]);
  });
});

describe('ticket detail: content', () => {
  it('shows title, reference, chips, reports, empty logs, asset and timeline', async () => {
    setup();
    expect(await heading()).toHaveTextContent('Air conditioner – Not working');
    expect(screen.getByText('Ticket SC-2026-0041')).toBeInTheDocument();
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.getByText('Reports (1)')).toBeInTheDocument();
    expect(screen.getByText('The AC does not switch on at all.')).toBeInTheDocument();
    expect(screen.getByText('No maintenance logs yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'AC-32-204-01' })).toHaveAttribute(
      'href',
      '/assets/21',
    );
    const timeline = screen.getByRole('list', { name: 'Ticket timeline' });
    expect(within(timeline).getByText('Ticket created')).toBeInTheDocument();
    expect(within(timeline).getByText(/Reporter · Public/)).toBeInTheDocument();
  });

  it('shows maintenance logs with outcome, costs in ₹ and the resolve marker', async () => {
    setup({
      ticket: ticketDetail({
        status: 'RESOLVED',
        logs: [
          {
            id: 1,
            diagnosis: 'Gas low',
            workPerformed: 'Refilled gas',
            outcome: 'REPAIRED',
            partsCost: '1200.50',
            labourCost: '500',
            downtimeHours: '2',
            resolvesTicket: true,
            createdAt: '2026-11-15T10:00:00.000Z',
            technician: { id: 7, name: 'Ravi Tech' },
          },
        ],
      }),
    });
    await heading();
    expect(screen.getByText('Repaired')).toBeInTheDocument();
    expect(screen.getByText('Resolved the ticket')).toBeInTheDocument();
    expect(screen.getByText(/Parts ₹1,200.5 · Labour ₹500 · Downtime 2 h/)).toBeInTheDocument();
  });

  it('marks staff-only events in the timeline', async () => {
    const ticket = ticketDetail();
    ticket.events.push({
      id: 502,
      type: 'PRIORITY_CHANGED',
      actorType: 'STAFF',
      actorUser: { id: 1, name: 'Asha Admin' },
      fromStatus: null,
      toStatus: null,
      message: 'Priority HIGH → URGENT.',
      isPublic: false,
      createdAt: new Date().toISOString(),
    });
    setup({ ticket });
    await heading();
    expect(screen.getByText(/Asha Admin · Staff only/)).toBeInTheDocument();
    expect(screen.getByText('Priority HIGH → URGENT.')).toBeInTheDocument();
  });

  it('shows the rejection reason on a rejected ticket', async () => {
    setup({ ticket: ticketDetail({ status: 'REJECTED', rejectionReason: 'Not a campus asset' }) });
    await heading();
    expect(screen.getByText('Rejected: Not a campus asset')).toBeInTheDocument();
  });
});

describe('ticket detail: reporter data is for admins only', () => {
  it('an admin sees reporter name, email and tracking code', async () => {
    setup();
    await heading();
    const details = screen.getByTestId('reporter-details');
    expect(details).toHaveTextContent('Priya Student');
    expect(details).toHaveTextContent('priya@student.test');
    expect(details).toHaveTextContent('TRK-7K3P9Q');
  });

  it('a technician sees none of them', async () => {
    setup({ user: TECH_USER, ticket: technicianView() });
    await heading();
    expect(screen.queryByTestId('reporter-details')).not.toBeInTheDocument();
    expect(screen.queryByText(/Priya|priya@|TRK-/)).not.toBeInTheDocument();
  });

  it('even if the server sent them, a technician does not see them', async () => {
    setup({
      user: TECH_USER,
      ticket: ticketDetail({ status: 'ASSIGNED', assignedToId: 2, assignedTo: TECH_USER }),
    });
    await heading();
    expect(screen.queryByText(/Priya|priya@|TRK-/)).not.toBeInTheDocument();
  });
});

describe('ticket detail: assign dialog', () => {
  it('lists the routed department first, leaves out inactive technicians', async () => {
    setup();
    await heading();
    openAction('Assign');
    const listbox = await openTechnicians();
    const options = within(listbox)
      .getAllByRole('option')
      .map((option) => option.textContent);
    // MUI gives the group headers an option role too; Old Tech (inactive) is left out.
    expect(options).toEqual([
      'HVAC (routed department)',
      'Ravi Tech · HVAC',
      'Tara Tech · HVAC',
      'Other departments',
      'Esha Electric · Electrical',
    ]);
  });

  async function chooseTechnician(name) {
    fireEvent.click(within(await openTechnicians()).getByRole('option', { name }));
  }

  it('sends technicianId only when the priority is unchanged, then reloads', async () => {
    const { post, get } = setup({
      after: ticketDetail({
        status: 'ASSIGNED',
        assignedToId: 7,
        assignedTo: { id: 7, name: 'Ravi Tech' },
      }),
    });
    await heading();
    const before = detailCalls(get);
    openAction('Assign');
    await chooseTechnician('Ravi Tech · HVAC');
    submitDialog('Assign');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/assign', { technicianId: 7 }),
    );
    expect(await screen.findByText('Technician assigned.')).toBeInTheDocument();
    await waitFor(() => expect(detailCalls(get)).toBeGreaterThan(before));
    expect(await screen.findByRole('button', { name: 'Reassign' })).toBeInTheDocument();
  });

  it('sends a priority override at the first assignment', async () => {
    const { post } = setup();
    await heading();
    openAction('Assign');
    await chooseTechnician('Esha Electric · Electrical');
    fireEvent.mouseDown(within(dialog()).getByRole('combobox', { name: /^Priority/ }));
    fireEvent.click(
      within(await screen.findByRole('listbox')).getByRole('option', { name: 'Urgent' }),
    );
    submitDialog('Assign');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/assign', {
        technicianId: 9,
        priority: 'URGENT',
      }),
    );
  });

  it('reassign has no priority field and the current technician cannot be chosen', async () => {
    setup({
      ticket: ticketDetail({
        status: 'ASSIGNED',
        assignedToId: 7,
        assignedTo: { id: 7, name: 'Ravi Tech' },
      }),
    });
    await heading();
    openAction('Reassign');
    expect(within(dialog()).queryByRole('combobox', { name: /^Priority/ })).not.toBeInTheDocument();
    const current = within(await openTechnicians()).getByRole('option', {
      name: 'Ravi Tech · HVAC (current)',
    });
    expect(current).toHaveAttribute('aria-disabled', 'true');
  });

  it('asks for a technician before sending', async () => {
    const { post } = setup();
    await heading();
    openAction('Assign');
    submitDialog('Assign');
    expect(await within(dialog()).findByText('Choose a technician.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the server's field error under Technician", async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        details: [{ field: 'technicianId', message: 'Choose an active technician.' }],
      }),
    );
    await heading();
    openAction('Assign');
    await chooseTechnician('Tara Tech · HVAC');
    submitDialog('Assign');
    expect(await within(dialog()).findByText('Choose an active technician.')).toBeInTheDocument();
  });
});

describe('ticket detail: reject dialog', () => {
  it('labels the reason "visible to the reporter" and sends it', async () => {
    const { post } = setup({ after: ticketDetail({ status: 'REJECTED' }) });
    await heading();
    openAction('Reject');
    const reason = within(dialog()).getByRole('textbox', {
      name: /Reason \(visible to the reporter\)/,
    });
    fireEvent.change(reason, { target: { value: '  Not a campus asset  ' } });
    submitDialog('Reject ticket');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/reject', { reason: 'Not a campus asset' }),
    );
    expect(await screen.findByText('Ticket rejected.')).toBeInTheDocument();
  });

  it('checks the minimum length in the browser', async () => {
    const { post } = setup();
    await heading();
    openAction('Reject');
    fireEvent.change(within(dialog()).getByRole('textbox', { name: /Reason/ }), {
      target: { value: 'no' },
    });
    submitDialog('Reject ticket');
    expect(await within(dialog()).findByText('Use at least 5 characters.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the server's field error under Reason", async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(400, { details: [{ field: 'reason', message: 'Use at most 500 characters.' }] }),
    );
    await heading();
    openAction('Reject');
    fireEvent.change(within(dialog()).getByRole('textbox', { name: /Reason/ }), {
      target: { value: 'Valid reason' },
    });
    submitDialog('Reject ticket');
    expect(await within(dialog()).findByText('Use at most 500 characters.')).toBeInTheDocument();
  });
});

describe('ticket detail: merge dialog', () => {
  const sameAssetClosed = {
    ...TICKET_ROWS[1],
    id: 38,
    reference: 'SC-2026-0038',
    status: 'CLOSED',
  };
  const listRoutes = { '/tickets': listPage([...TICKET_ROWS, sameAssetClosed]) };

  it('offers only open tickets on the same asset, searched by asset code', async () => {
    const { get } = setup({ routes: listRoutes });
    await heading();
    openAction('Merge');
    const radios = await within(dialog()).findAllByRole('radio');
    expect(radios).toHaveLength(1);
    expect(within(dialog()).getByText('SC-2026-0040')).toBeInTheDocument();
    expect(within(dialog()).queryByText('SC-2026-0039')).not.toBeInTheDocument();
    expect(within(dialog()).queryByText('SC-2026-0038')).not.toBeInTheDocument();
    const listCall = get.mock.calls.find(([url]) => url === '/tickets');
    expect(listCall[1].params).toMatchObject({ q: 'AC-32-204-01', pageSize: 100 });
  });

  it('sends the chosen target', async () => {
    const { post } = setup({ routes: listRoutes, after: ticketDetail({ status: 'REJECTED' }) });
    await heading();
    openAction('Merge');
    fireEvent.click(await within(dialog()).findByRole('radio', { name: /SC-2026-0040/ }));
    submitDialog('Merge');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/merge', { targetTicketId: 40 }),
    );
    expect(await screen.findByText('Ticket merged.')).toBeInTheDocument();
  });

  it('preselects the possible duplicate, from the banner', async () => {
    const { post } = setup({
      routes: listRoutes,
      ticket: ticketDetail({
        possibleDuplicateOf: { id: 40, reference: 'SC-2026-0040', status: 'ASSIGNED' },
      }),
    });
    await heading();
    const banner = screen.getByText(/Possible duplicate of/).closest('[role="alert"]');
    fireEvent.click(within(banner).getByRole('button', { name: 'Merge' }));
    await waitFor(() =>
      expect(within(dialog()).getByRole('radio', { name: /SC-2026-0040/ })).toBeChecked(),
    );
    submitDialog('Merge');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/merge', { targetTicketId: 40 }),
    );
  });

  it('says so when there is no other open ticket on the asset', async () => {
    setup({ routes: { '/tickets': listPage([TICKET_ROWS[0], TICKET_ROWS[2]]) } });
    await heading();
    openAction('Merge');
    expect(
      await within(dialog()).findByText(/No other open ticket on AC-32-204-01/),
    ).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: 'Merge' })).toBeDisabled();
  });

  it("shows the server's field error for the target", async () => {
    const { post } = setup({ routes: listRoutes });
    post.mockRejectedValue(
      apiError(400, {
        details: [{ field: 'targetTicketId', message: 'That ticket is not open.' }],
      }),
    );
    await heading();
    openAction('Merge');
    fireEvent.click(await within(dialog()).findByRole('radio', { name: /SC-2026-0040/ }));
    submitDialog('Merge');
    expect(await within(dialog()).findByText('That ticket is not open.')).toBeInTheDocument();
  });
});

describe('ticket detail: close and reopen', () => {
  const resolved = () =>
    ticketDetail({ status: 'RESOLVED', assignedToId: 7, assignedTo: { id: 7, name: 'Ravi Tech' } });

  it('close asks first, posts, then the page shows the reloaded state', async () => {
    const { post } = setup({ ticket: resolved(), after: { ...resolved(), status: 'CLOSED' } });
    await heading();
    openAction('Close ticket');
    expect(within(dialog()).getByText(/Closing is final/)).toBeInTheDocument();
    submitDialog('Close ticket');
    await waitFor(() => expect(post).toHaveBeenCalledWith('/tickets/41/close', {}));
    expect(await screen.findByText('Ticket closed.')).toBeInTheDocument();
    expect(await screen.findByText(/This ticket is closed/)).toBeInTheDocument();
  });

  it('a 409 shows its message inside the close dialog', async () => {
    const { post } = setup({ ticket: resolved() });
    post.mockRejectedValue(
      apiError(409, {
        code: 'INVALID_TRANSITION',
        message: 'The ticket changed meanwhile. Reload it.',
      }),
    );
    await heading();
    openAction('Close ticket');
    submitDialog('Close ticket');
    expect(
      await within(dialog()).findByText('The ticket changed meanwhile. Reload it.'),
    ).toBeInTheDocument();
  });

  it('reopen needs a comment, then sends it', async () => {
    const { post } = setup({ ticket: resolved() });
    await heading();
    openAction('Reopen');
    submitDialog('Reopen ticket');
    expect(await within(dialog()).findByText('Add a comment.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    fireEvent.change(within(dialog()).getByRole('textbox', { name: /Why is it being reopened/ }), {
      target: { value: 'Still dripping' },
    });
    submitDialog('Reopen ticket');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/reopen', { comment: 'Still dripping' }),
    );
    expect(await screen.findByText('Ticket reopened.')).toBeInTheDocument();
  });
});

describe('ticket detail: start job', () => {
  it('the assigned technician starts the job', async () => {
    const { post } = setup({
      user: TECH_USER,
      ticket: technicianView(),
      after: technicianView({ status: 'IN_PROGRESS' }),
    });
    await heading();
    openAction('Start job');
    submitDialog('Start job');
    await waitFor(() => expect(post).toHaveBeenCalledWith('/tickets/41/start', {}));
    expect(await screen.findByText('Job started.')).toBeInTheDocument();
  });
});

describe('ticket detail: comments', () => {
  it('an admin can post a public comment', async () => {
    const { post } = setup();
    await heading();
    fireEvent.change(screen.getByRole('textbox', { name: 'Add a comment' }), {
      target: { value: 'Parts ordered' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Visible to the reporter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/comments', {
        message: 'Parts ordered',
        isPublic: true,
      }),
    );
    expect(await screen.findByText('Comment posted.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('');
  });

  it('a technician has no public switch and always sends staff-only', async () => {
    const { post } = setup({ user: TECH_USER, ticket: technicianView() });
    await heading();
    expect(
      screen.queryByRole('switch', { name: /Visible to the reporter/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Staff only. The reporter does not see it.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Add a comment' }), {
      target: { value: 'On my way' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/41/comments', {
        message: 'On my way',
        isPublic: false,
      }),
    );
  });

  it('an empty comment is not sent', async () => {
    const { post } = setup();
    await heading();
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText('Add a message.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('ticket detail: states', () => {
  it('shows a skeleton while loading', async () => {
    setup({ routes: { '/tickets/41': forever } });
    expect(await screen.findByRole('status', { name: 'Loading ticket' })).toBeInTheDocument();
  });

  it('404 shows "Ticket not found"', async () => {
    setup({
      routes: {
        '/tickets/41': () => {
          throw apiError(404, { message: 'Ticket not found.' });
        },
      },
    });
    expect(await screen.findByText('Ticket not found')).toBeInTheDocument();
  });

  it('a bad id shows "Ticket not found" without asking the server', async () => {
    const { get } = setup({ url: '/tickets/abc' });
    expect(await screen.findByText('Ticket not found')).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url.startsWith('/tickets/'))).toBe(false);
  });

  it("403 for a technician says it isn't assigned to them", async () => {
    setup({
      user: TECH_USER,
      routes: {
        '/tickets/41': () => {
          throw apiError(403, { message: 'This ticket is not assigned to you.' });
        },
      },
    });
    expect(await screen.findByText("This ticket isn't assigned to you")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to My jobs' })).toHaveAttribute('href', '/tech');
  });

  it('other errors show Try again, which loads again', async () => {
    let fail = true;
    setup({
      routes: {
        '/tickets/41': () => {
          if (fail) throw apiError(500, { message: 'Database is down.' });
          return { data: ticketDetail() };
        },
      },
    });
    expect(await screen.findByText("Couldn't load this ticket")).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await heading()).toHaveTextContent('Air conditioner – Not working');
  });
});
