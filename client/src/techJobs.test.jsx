import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sortJobs } from './pages/tech/jobs.js';
import { checkAmount, resolveRule } from './pages/tickets/logRules.js';
import { availableActions } from './pages/tickets/ticketActions.js';
import { dialog, forever } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt, TECH_USER } from './test/renderApp.jsx';
import { ASSET, HVAC, NOW, technicianView, ticketDetail } from './test/ticketFixtures.js';

// /tech (P2-T8, SDLC §17 #10) and the Add log dialog (SDLC §8.3), also used on /tickets/:id.

const HOUR = 60 * 60 * 1000;
const at = (hours) => new Date(NOW + hours * HOUR).toISOString();

function job(id, overrides = {}) {
  return {
    id,
    reference: `SC-2026-00${id}`,
    title: `Job ${id}`,
    issueType: 'NOT_WORKING',
    priority: 'HIGH',
    status: 'ASSIGNED',
    dueAt: at(5),
    createdAt: at(-20),
    reopenCount: 0,
    asset: ASSET,
    department: HVAC,
    assignedTo: { id: 2, name: 'Tara Tech' },
    possibleDuplicateOf: null,
    overdue: false,
    reportCount: 1,
    ...overrides,
  };
}

function setupJobs(rows, routes = {}) {
  const api = mockApi({ user: TECH_USER, routes: { '/tickets': listPage(rows), ...routes } });
  renderAt('/tech');
  return api;
}

const cards = () =>
  within(screen.getByRole('list', { name: 'Your jobs' })).getAllByRole('listitem');
const submit = (name) => fireEvent.click(within(dialog()).getByRole('button', { name }));
const box = (name) => within(dialog()).getByRole('textbox', { name });
const type = (name, value) => fireEvent.change(box(name), { target: { value } });
const switchEl = () => within(dialog()).getByRole('switch', { name: 'Mark as resolved' });

async function chooseOutcome(label) {
  fireEvent.mouseDown(within(dialog()).getByRole('combobox', { name: /^Outcome/ }));
  fireEvent.click(await screen.findByRole('option', { name: label }));
}

function fillLog({ outcome = 'Repaired' } = {}) {
  type(/^Diagnosis/, '  Gas was low ');
  type(/^Work performed/, 'Refilled the gas');
  return chooseOutcome(outcome);
}

describe('job ordering', () => {
  it('puts overdue first, then the earliest due time, then the lowest id', () => {
    const rows = [
      job(5, { dueAt: at(9) }),
      job(4, { dueAt: at(2) }),
      job(3, { dueAt: at(-1), overdue: true }),
      job(2, { dueAt: at(-30), overdue: true }),
      job(6, { dueAt: at(2) }),
      job(7, { dueAt: null }),
    ];
    expect(sortJobs(rows, NOW).map((row) => row.id)).toEqual([2, 3, 4, 6, 5, 7]);
  });

  it('uses the due time when the server gives no overdue flag, and leaves out finished work', () => {
    const rows = [
      { id: 1, status: 'ASSIGNED', dueAt: at(3) },
      { id: 2, status: 'IN_PROGRESS', dueAt: at(-3) },
      { id: 3, status: 'RESOLVED', dueAt: at(-9) },
      { id: 4, status: 'CLOSED', dueAt: at(-9) },
    ];
    expect(sortJobs(rows, NOW).map((row) => row.id)).toEqual([2, 1]);
  });

  it('shows the cards in that order and keeps RESOLVED jobs off the screen', async () => {
    setupJobs([
      job(5, { dueAt: at(9) }),
      job(3, { dueAt: at(-1), overdue: true }),
      job(8, { status: 'RESOLVED', dueAt: null }),
      job(4, { status: 'IN_PROGRESS', dueAt: at(2) }),
    ]);
    await screen.findByRole('list', { name: 'Your jobs' });
    expect(cards().map((card) => within(card).getByText(/^SC-2026-/).textContent)).toEqual([
      'SC-2026-003',
      'SC-2026-004',
      'SC-2026-005',
    ]);
    expect(screen.getByText(/3 jobs, 1 overdue/)).toBeInTheDocument();
  });
});

describe('/tech cards', () => {
  it('shows the asset, chips, an overdue text and the due time in IST, and links to the ticket', async () => {
    setupJobs([job(3, { dueAt: '2026-11-17T10:00:00.000Z', overdue: true })]);
    const [card] = await screen.findAllByRole('listitem');
    expect(within(card).getByText('Assigned')).toBeInTheDocument();
    expect(within(card).getByText(/AC-32-204-01 · Room 204 · Block 32/)).toBeInTheDocument();
    expect(within(card).getByText(/Overdue by/)).toBeInTheDocument();
    expect(within(card).getByText('Due 17 Nov 2026, 3:30 pm IST')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Job 3' })).toHaveAttribute('href', '/tickets/3');
    expect(within(card).getByRole('link', { name: 'View ticket SC-2026-003' })).toHaveAttribute(
      'href',
      '/tickets/3',
    );
  });

  it('asks only for its own page of tickets and never shows reporter details', async () => {
    const { get } = setupJobs([
      { ...job(3), reporterName: 'Priya Student', reporterEmail: 'priya@student.test' },
    ]);
    await screen.findByRole('list', { name: 'Your jobs' });
    const call = get.mock.calls.find(([url]) => url === '/tickets');
    expect(call[1].params).toEqual({ pageSize: 100 });
    expect(screen.queryByText(/Priya|priya@/)).not.toBeInTheDocument();
  });

  it('shows Start job on ASSIGNED jobs and Add log on IN_PROGRESS jobs', async () => {
    setupJobs([job(3), job(4, { status: 'IN_PROGRESS' })]);
    await screen.findByRole('list', { name: 'Your jobs' });
    const [first, second] = cards();
    expect(within(first).getByRole('button', { name: 'Start job' })).toBeInTheDocument();
    expect(within(first).queryByRole('button', { name: 'Add log' })).not.toBeInTheDocument();
    expect(within(second).getByRole('button', { name: 'Add log' })).toBeInTheDocument();
    expect(within(second).queryByRole('button', { name: 'Start job' })).not.toBeInTheDocument();
  });
});

describe('/tech states', () => {
  it('shows a skeleton while loading', async () => {
    setupJobs([], { '/tickets': forever });
    expect(await screen.findByRole('status', { name: 'Loading cards' })).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    setupJobs([]);
    expect(await screen.findByText('No jobs assigned to you')).toBeInTheDocument();
  });

  it('shows only finished work as empty too', async () => {
    setupJobs([job(8, { status: 'RESOLVED' }), job(9, { status: 'CLOSED' })]);
    expect(await screen.findByText('No jobs assigned to you')).toBeInTheDocument();
  });

  it('shows an error with Try again that loads the jobs again', async () => {
    let fail = true;
    setupJobs([], {
      '/tickets': () => {
        if (fail) throw apiError(500, { message: 'Server broke.' });
        return listPage([job(3)]);
      },
    });
    expect(await screen.findByText("Couldn't load your jobs")).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Job 3' })).toBeInTheDocument();
  });
});

describe('Start job', () => {
  it('asks first, posts the start request, then reloads the list', async () => {
    const { post, get } = setupJobs([job(3)]);
    const [card] = await screen.findAllByRole('listitem');
    const before = get.mock.calls.filter(([url]) => url === '/tickets').length;
    fireEvent.click(within(card).getByRole('button', { name: 'Start job' }));
    expect(post).not.toHaveBeenCalled();
    submit('Start job');
    await waitFor(() => expect(post).toHaveBeenCalledWith('/tickets/3/start', {}));
    expect(await screen.findByText('Job started.')).toBeInTheDocument();
    await waitFor(() =>
      expect(get.mock.calls.filter(([url]) => url === '/tickets').length).toBeGreaterThan(before),
    );
  });

  it('shows a conflict inside the dialog and keeps it open', async () => {
    const { post } = setupJobs([job(3)]);
    post.mockRejectedValue(apiError(409, { message: 'This ticket changed meanwhile.' }));
    const [card] = await screen.findAllByRole('listitem');
    fireEvent.click(within(card).getByRole('button', { name: 'Start job' }));
    submit('Start job');
    expect(await within(dialog()).findByText('This ticket changed meanwhile.')).toBeVisible();
  });
});

describe('Add log dialog: validation and request', () => {
  async function openLog() {
    const api = setupJobs([job(3, { status: 'IN_PROGRESS' })]);
    const [card] = await screen.findAllByRole('listitem');
    fireEvent.click(within(card).getByRole('button', { name: 'Add log' }));
    return api;
  }

  it('does not send an empty form and shows what is missing', async () => {
    const { post } = await openLog();
    submit('Save log');
    expect(await within(dialog()).findAllByText('Required.')).toHaveLength(2);
    expect(within(dialog()).getByText('Choose an outcome.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('checks costs and downtime in the browser', async () => {
    const { post } = await openLog();
    await fillLog();
    type(/^Parts cost/, '-5');
    type(/^Labour cost/, '10.999');
    type(/^Downtime/, 'abc');
    submit('Save log');
    expect(await within(dialog()).findAllByText(/at most 2 decimals/)).toHaveLength(3);
    expect(post).not.toHaveBeenCalled();
    type(/^Parts cost/, '100000000');
    submit('Save log');
    expect(await within(dialog()).findByText(/Use at most 9,99,99,999.99/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('sends trimmed text and leaves blank amounts out', async () => {
    const { post } = await openLog();
    await fillLog();
    submit('Save log');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/3/logs', {
        diagnosis: 'Gas was low',
        workPerformed: 'Refilled the gas',
        outcome: 'REPAIRED',
        resolve: false,
      }),
    );
    expect(await screen.findByText('Log added.')).toBeInTheDocument();
  });

  it('sends the costs as numbers and resolves the job', async () => {
    const { post } = await openLog();
    post.mockResolvedValue({ data: { data: job(3, { status: 'RESOLVED' }) } });
    await fillLog({ outcome: 'Part replaced' });
    type(/^Parts cost/, '1200.50');
    type(/^Labour cost/, '500');
    type(/^Downtime/, '2.5');
    fireEvent.click(switchEl());
    submit('Save and resolve');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/tickets/3/logs', {
        diagnosis: 'Gas was low',
        workPerformed: 'Refilled the gas',
        outcome: 'PART_REPLACED',
        partsCost: 1200.5,
        labourCost: 500,
        downtimeHours: 2.5,
        resolve: true,
      }),
    );
    expect(await screen.findByText('Job resolved.')).toBeInTheDocument();
  });

  it('shows server field messages next to their fields', async () => {
    const { post } = await openLog();
    post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input.',
        details: [
          { field: 'diagnosis', message: 'Use at most 1000 characters.' },
          { field: 'partsCost', message: 'Use at most 99999999.99.' },
        ],
      }),
    );
    await fillLog();
    submit('Save log');
    const diagnosis = box(/^Diagnosis/);
    await waitFor(() => expect(diagnosis).toBeInvalid());
    expect(within(dialog()).getByText('Use at most 1000 characters.')).toBeInTheDocument();
    expect(box(/^Parts cost/)).toBeInvalid();
    expect(within(dialog()).getByText('Use at most 99999999.99.')).toBeInTheDocument();
    expect(within(dialog()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error that belongs to no field at the top of the dialog', async () => {
    const { post } = await openLog();
    post.mockRejectedValue(apiError(409, { message: 'The ticket is no longer in progress.' }));
    await fillLog();
    submit('Save log');
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'The ticket is no longer in progress.',
    );
    expect(dialog()).toBeInTheDocument();
  });
});

describe('Resolve toggle rules', () => {
  it.each([
    ['REPAIRED', 'TECHNICIAN', false],
    ['PART_REPLACED', 'TECHNICIAN', false],
    ['ASSET_REPLACED', 'TECHNICIAN', false],
    ['NOT_FIXED', 'TECHNICIAN', true],
    ['NO_FAULT_FOUND', 'TECHNICIAN', true],
    ['REPAIRED', 'ADMIN', false],
    ['NOT_FIXED', 'ADMIN', true],
    ['NO_FAULT_FOUND', 'ADMIN', false],
    ['', 'ADMIN', true],
  ])('outcome %s for %s: disabled = %s', (outcome, role, disabled) => {
    expect(resolveRule(outcome, role).disabled).toBe(disabled);
  });

  it('accepts blank, whole and 2-decimal amounts only', () => {
    expect(checkAmount('', 10)).toBeNull();
    expect(checkAmount('0', 10)).toBeNull();
    expect(checkAmount('9.99', 10)).toBeNull();
    expect(checkAmount('9.999', 10)).not.toBeNull();
    expect(checkAmount('-1', 10)).not.toBeNull();
    expect(checkAmount('1e3', 10)).not.toBeNull();
    expect(checkAmount('11', 10)).not.toBeNull();
  });

  async function openAs(user) {
    const ticket =
      user === ADMIN_USER
        ? ticketDetail({
            status: 'IN_PROGRESS',
            assignedToId: 2,
            assignedTo: { id: 2, name: 'Tara Tech' },
          })
        : technicianView({ status: 'IN_PROGRESS' });
    mockApi({ user, routes: { '/tickets/41': { data: ticket } } });
    renderAt('/tickets/41');
    fireEvent.click(await screen.findByRole('button', { name: 'Add log' }));
  }

  it('is off and disabled until an outcome is chosen', async () => {
    await openAs(TECH_USER);
    expect(switchEl()).toBeDisabled();
    expect(within(dialog()).getByText('Choose an outcome first.')).toBeInTheDocument();
  });

  it('a technician can resolve with Repaired but not with Not fixed or No fault found', async () => {
    await openAs(TECH_USER);
    await chooseOutcome('Repaired');
    expect(switchEl()).toBeEnabled();
    fireEvent.click(switchEl());
    expect(switchEl()).toBeChecked();
    expect(within(dialog()).getByRole('button', { name: 'Save and resolve' })).toBeInTheDocument();

    await chooseOutcome('Not fixed');
    expect(switchEl()).toBeDisabled();
    expect(switchEl()).not.toBeChecked();
    expect(within(dialog()).getByText(/keeps the job In progress/)).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: 'Save log' })).toBeInTheDocument();

    await chooseOutcome('No fault found');
    expect(switchEl()).toBeDisabled();
    expect(within(dialog()).getByText(/Only an admin can resolve/)).toBeInTheDocument();
  });

  it('a technician can still log No fault found without resolving', async () => {
    await openAs(TECH_USER);
    await fillLog({ outcome: 'No fault found' });
    expect(within(dialog()).getByRole('button', { name: 'Save log' })).toBeEnabled();
  });

  it('an admin can resolve with No fault found', async () => {
    await openAs(ADMIN_USER);
    await chooseOutcome('No fault found');
    expect(switchEl()).toBeEnabled();
  });
});

describe('Add log button on /tickets/:id', () => {
  it.each([
    ['admin', ADMIN_USER, 'IN_PROGRESS', 2, ['log']],
    ['assigned technician', TECH_USER, 'IN_PROGRESS', 2, ['log']],
    ['another technician', TECH_USER, 'IN_PROGRESS', 99, []],
    ['admin', ADMIN_USER, 'ASSIGNED', 2, ['reassign', 'start']],
    ['assigned technician', TECH_USER, 'ASSIGNED', 2, ['start']],
    ['admin', ADMIN_USER, 'RESOLVED', 2, ['close', 'reopen']],
    ['assigned technician', TECH_USER, 'RESOLVED', 2, []],
    ['admin', ADMIN_USER, 'CLOSED', 2, []],
    ['assigned technician', TECH_USER, 'CLOSED', 2, []],
    ['admin', ADMIN_USER, 'REJECTED', 2, []],
    ['assigned technician', TECH_USER, 'SUBMITTED', 2, []],
  ])('%s on a %s ticket: %j', (who, user, status, assignedToId, expected) => {
    expect(availableActions({ status, assignedToId }, user)).toEqual(expected);
  });

  it('opens the same dialog from the page and posts the log', async () => {
    const ticket = technicianView({ status: 'IN_PROGRESS' });
    const { post } = mockApi({ user: TECH_USER, routes: { '/tickets/41': { data: ticket } } });
    post.mockResolvedValue({ data: { data: ticket } });
    renderAt('/tickets/41');
    expect(await screen.findByRole('button', { name: 'Add log' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add log' }));
    expect(dialog()).toHaveTextContent('Add log · SC-2026-0041');
    await fillLog();
    submit('Save log');
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/tickets/41/logs',
        expect.objectContaining({ outcome: 'REPAIRED', resolve: false }),
      ),
    );
    expect(await screen.findByText('Log added.')).toBeInTheDocument();
  });

  it('is not shown to a technician on a ticket assigned to someone else', async () => {
    const ticket = technicianView({
      status: 'IN_PROGRESS',
      assignedToId: 99,
      assignedTo: { id: 99, name: 'Someone Else' },
    });
    mockApi({ user: TECH_USER, routes: { '/tickets/41': { data: ticket } } });
    renderAt('/tickets/41');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Add log' })).not.toBeInTheDocument();
  });
});
