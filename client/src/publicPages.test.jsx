import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ISSUE_LABELS } from '../../server/src/lib/issueTypes.js';
import { formatDateTimeIst, timeAgo } from './lib/dates.js';
import { ISSUE_TYPES } from './lib/issueTypes.js';
import { forever } from './test/masterDataFixtures.js';
import { apiError, mockApi, renderAt } from './test/renderApp.jsx';

// Public pages (P2-T6): room, report form, find, confirmation, tracking. Only API calls are
// faked; the real routes, theme and components render.

const ASSET_TOKEN = 'abcdefghjk';
const ROOM_TOKEN = 'mnpqrstuvw';
const CODE = 'TRK-7K3P9Q';

const ASSET_PAGE = {
  asset: {
    id: 7,
    assetCode: 'AC-32-204-01',
    name: 'Split air conditioner',
    status: 'OPERATIONAL',
    assetType: { id: 1, name: 'Air conditioner' },
  },
  room: { id: 1, floor: 2, number: '204', label: 'Staff room' },
  block: { id: 1, code: '32', name: 'Block 32' },
  openTickets: [],
};

const SUGGESTED = {
  id: 41,
  reference: 'SC-2026-0041',
  issueType: 'NOT_WORKING',
  status: 'IN_PROGRESS',
  createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
};

const NO_DUPLICATE = { data: { suggestedTicket: null, otherOpenIssues: [] } };
const WITH_DUPLICATE = { data: { suggestedTicket: SUGGESTED, otherOpenIssues: [] } };

// The duplicate check answers by issue type: a match for NOT_WORKING only.
const duplicateByType = ({ issueType }) =>
  issueType === 'NOT_WORKING' ? WITH_DUPLICATE : NO_DUPLICATE;

function setupReport({ duplicate = duplicateByType, asset = { data: ASSET_PAGE } } = {}) {
  const api = mockApi({
    routes: {
      [`/public/assets/${ASSET_TOKEN}`]: asset,
      '/public/duplicate-check': duplicate,
    },
  });
  api.post.mockResolvedValue({
    data: { data: { trackingCode: CODE, reference: 'SC-2026-0050', linkType: 'NEW_TICKET' } },
  });
  renderAt(`/a/${ASSET_TOKEN}`);
  return api;
}

const tile = (name) => screen.findByRole('radio', { name: new RegExp(name, 'i') });
// Picks a tile, then waits for the duplicate check to finish (the action button is disabled
// while it runs).
const chooseIssue = async (name) => {
  fireEvent.click(await tile(name));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /submit report|next/i })).toBeEnabled(),
  );
};
const typeInto = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submitButton = () => screen.getByRole('button', { name: /submit report|sending/i });
const goodText = 'The air conditioner makes a loud rattling noise.';
const reportCalls = (api) => api.post.mock.calls.filter(([url]) => url === '/public/reports');
const duplicateCalls = (api) =>
  api.get.mock.calls.filter(([url]) => url === '/public/duplicate-check').map(([, c]) => c.params);

describe('issue type metadata', () => {
  it('has a tile for every server issue type, with the server label', () => {
    expect(ISSUE_TYPES.map((type) => type.value).sort()).toEqual(Object.keys(ISSUE_LABELS).sort());
    for (const type of ISSUE_TYPES) expect(type.label).toBe(ISSUE_LABELS[type.value]);
  });
});

describe('dates are shown in Asia/Kolkata', () => {
  it('formats a UTC time as IST', () => {
    expect(formatDateTimeIst('2026-11-16T10:15:00.000Z')).toBe('16 Nov 2026, 3:45 pm IST');
  });

  it('moves to the next day in IST when UTC is still the day before', () => {
    expect(formatDateTimeIst('2026-12-31T20:00:00.000Z')).toBe('1 Jan 2027, 1:30 am IST');
  });

  it('shows a dash for missing or bad values, and a plain age', () => {
    expect(formatDateTimeIst(null)).toBe('—');
    expect(formatDateTimeIst('not a date')).toBe('—');
    const now = Date.parse('2026-11-16T10:00:00Z');
    expect(timeAgo('2026-11-13T10:00:00Z', now)).toBe('3 days ago');
    expect(timeAgo('2026-11-16T09:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-11-16T09:00:00Z', now)).toBe('1 hour ago');
  });
});

describe('room page /r/:roomToken', () => {
  const ROOM = {
    room: { id: 1, floor: 2, number: '204', label: 'Staff room' },
    block: { id: 1, code: '32', name: 'Block 32' },
    assets: [
      {
        id: 7,
        assetCode: 'AC-32-204-01',
        name: 'Split air conditioner',
        status: 'OPERATIONAL',
        qrToken: ASSET_TOKEN,
        assetType: { id: 1, name: 'Air conditioner' },
        openIssueCount: 2,
      },
      {
        id: 8,
        assetCode: 'FAN-32-204-01',
        name: 'Ceiling fan',
        status: 'UNDER_MAINTENANCE',
        qrToken: 'zzzzzzzzzz',
        assetType: { id: 2, name: 'Ceiling fan' },
        openIssueCount: 0,
      },
    ],
  };

  const setup = (route) => {
    mockApi({ routes: { [`/public/rooms/${ROOM_TOKEN}`]: route } });
    renderAt(`/r/${ROOM_TOKEN}`);
  };

  it('shows each asset with its open-issue badge and links to /a/:assetToken', async () => {
    setup({ data: ROOM });
    expect(
      await screen.findByRole('heading', { name: 'Room 204 · Staff room' }),
    ).toBeInTheDocument();
    const ac = screen.getByRole('link', { name: /Split air conditioner/ });
    expect(ac).toHaveAttribute('href', `/a/${ASSET_TOKEN}`);
    expect(within(ac).getByText('2 open issues')).toBeInTheDocument();
    const fan = screen.getByRole('link', { name: /Ceiling fan/ });
    expect(fan).toHaveAttribute('href', '/a/zzzzzzzzzz');
    expect(within(fan).getByText('No open issues')).toBeInTheDocument();
    expect(within(fan).getByText('Under maintenance')).toBeInTheDocument();
  });

  it('shows a skeleton while loading', async () => {
    setup(forever);
    expect(await screen.findByRole('status', { name: 'Loading room' })).toBeInTheDocument();
  });

  it('shows an empty state for a room with no assets', async () => {
    setup({ data: { ...ROOM, assets: [] } });
    expect(await screen.findByText('No assets in this room')).toBeInTheDocument();
  });

  it('shows a friendly message for an unknown room (404)', async () => {
    setup(() => {
      throw apiError(404, { code: 'NOT_FOUND', message: 'Room not found.' });
    });
    expect(await screen.findByText("We can't find this room")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find an asset' })).toHaveAttribute('href', '/find');
  });

  it('shows an error with Try again for other failures', async () => {
    setup(() => {
      throw apiError(500, { code: 'INTERNAL', message: 'Something broke.' });
    });
    expect(await screen.findByText("Couldn't load this room")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('report form: duplicate panel', () => {
  it('shows the open ticket and sends linkToTicketId for "Add my report to this ticket"', async () => {
    const api = setupReport();
    await chooseIssue('Not working');
    expect(await screen.findByText('This may already be reported')).toBeInTheDocument();
    expect(screen.getByText('SC-2026-0041')).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('Reported 3 days ago')).toBeInTheDocument();
    expect(duplicateCalls(api)).toEqual([{ assetId: 7, issueType: 'NOT_WORKING' }]);

    fireEvent.click(screen.getByRole('radio', { name: 'Add my report to this ticket' }));
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());

    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
    expect(reportCalls(api)[0][1]).toEqual({
      assetId: 7,
      issueType: 'NOT_WORKING',
      description: goodText,
      website: '',
      linkToTicketId: 41,
    });
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(`/submitted/${CODE}`),
    );
  });

  it('leaves linkToTicketId out for "Report as a new problem"', async () => {
    const api = setupReport();
    await chooseIssue('Not working');
    fireEvent.click(await screen.findByRole('radio', { name: 'Report as a new problem' }));
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());

    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
    expect(reportCalls(api)[0][1]).not.toHaveProperty('linkToTicketId');
  });

  it('will not send until one of the two choices is made', async () => {
    const api = setupReport();
    await chooseIssue('Not working');
    await screen.findByText('This may already be reported');
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());

    expect(
      await screen.findByText('Choose one of the two options to continue.'),
    ).toBeInTheDocument();
    expect(reportCalls(api)).toHaveLength(0);
  });

  it('clears the choice and checks again when the issue type changes', async () => {
    const api = setupReport();
    await chooseIssue('Not working');
    fireEvent.click(await screen.findByRole('radio', { name: 'Add my report to this ticket' }));
    expect(screen.getByRole('radio', { name: 'Add my report to this ticket' })).toBeChecked();

    await chooseIssue('Water leak');
    await waitFor(() =>
      expect(screen.queryByText('This may already be reported')).not.toBeInTheDocument(),
    );
    expect(duplicateCalls(api)).toEqual([
      { assetId: 7, issueType: 'NOT_WORKING' },
      { assetId: 7, issueType: 'WATER_LEAK' },
    ]);

    await chooseIssue('Not working');
    expect(await screen.findByText('This may already be reported')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Add my report to this ticket' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Report as a new problem' })).not.toBeChecked();
  });

  it('shows no panel and needs no choice when nothing matches', async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    await chooseIssue('Other');
    await waitFor(() => expect(duplicateCalls(api)).toHaveLength(1));
    expect(screen.queryByText('This may already be reported')).not.toBeInTheDocument();
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());
    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
  });

  it('lists other open issues on the asset without suggesting them', async () => {
    setupReport({
      duplicate: {
        data: {
          suggestedTicket: null,
          otherOpenIssues: [
            { ...SUGGESTED, id: 50, reference: 'SC-2026-0050', issueType: 'WATER_LEAK' },
          ],
        },
      },
    });
    await chooseIssue('Other');
    expect(await screen.findByText(/SC-2026-0050 · Water leak/)).toBeInTheDocument();
    expect(screen.queryByText('This may already be reported')).not.toBeInTheDocument();
  });

  it('still lets the reporter send when the duplicate check fails', async () => {
    const api = setupReport({
      duplicate: () => {
        throw apiError(500, { code: 'INTERNAL', message: 'Oops.' });
      },
    });
    await chooseIssue('Not working');
    expect(await screen.findByText(/couldn't check for existing reports/i)).toBeInTheDocument();
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());
    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
  });
});

describe('report form: validation messages', () => {
  it('shows messages next to the empty fields and sends nothing', async () => {
    const api = setupReport();
    await screen.findByRole('radio', { name: /Not working/ });
    fireEvent.click(submitButton());

    expect(await screen.findByText('Choose what kind of problem it is.')).toBeInTheDocument();
    expect(screen.getByLabelText(/What is the problem/)).toBeInvalid();
    expect(screen.getByText(/Please write at least 10 characters/)).toBeInTheDocument();
    expect(reportCalls(api)).toHaveLength(0);
  });

  it('checks the description length and the email format', async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    await chooseIssue('Other');
    typeInto(/What is the problem/, 'x'.repeat(501));
    typeInto(/Your email/, 'not-an-email');
    fireEvent.click(submitButton());

    expect(await screen.findByText('Please keep it under 500 characters.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address, or leave it empty.')).toBeInTheDocument();
    expect(reportCalls(api)).toHaveLength(0);

    typeInto(/What is the problem/, 'too short');
    fireEvent.click(submitButton());
    expect(await screen.findByText(/Please write at least 10 characters/)).toBeInTheDocument();
  });

  it('clears a message when the person fixes the field', async () => {
    setupReport({ duplicate: NO_DUPLICATE });
    await screen.findByRole('radio', { name: /Other/ });
    fireEvent.click(submitButton());
    expect(await screen.findByText(/Please write at least 10 characters/)).toBeInTheDocument();
    typeInto(/What is the problem/, goodText);
    expect(screen.queryByText(/Please write at least 10 characters/)).not.toBeInTheDocument();
  });

  it("shows the server's 400 messages next to the right fields", async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    api.post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        message: 'Please check the form.',
        details: [
          { field: 'description', message: 'Description looks like spam.' },
          { field: 'reporterEmail', message: 'That email domain is not allowed.' },
        ],
      }),
    );
    await chooseIssue('Other');
    typeInto(/What is the problem/, goodText);
    typeInto(/Your email/, 'person@example.com');
    fireEvent.click(submitButton());

    expect(await screen.findByText('Description looks like spam.')).toBeInTheDocument();
    expect(screen.getByLabelText(/What is the problem/)).toBeInvalid();
    expect(screen.getByText('That email domain is not allowed.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Your email/)).toBeInvalid();
    expect(screen.queryByText('Please check the form.')).not.toBeInTheDocument();
  });

  it('shows a friendly message for 429 and for a missing asset (404)', async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    await chooseIssue('Other');
    typeInto(/What is the problem/, goodText);

    api.post.mockRejectedValueOnce(apiError(429, { code: 'RATE_LIMITED', message: 'Too many.' }));
    fireEvent.click(submitButton());
    expect(await screen.findByText(/sent several reports in a short time/)).toBeInTheDocument();

    api.post.mockRejectedValueOnce(
      apiError(404, { code: 'NOT_FOUND', message: 'Asset not found.' }),
    );
    fireEvent.click(submitButton());
    expect(await screen.findByText(/no longer available for reports/)).toBeInTheDocument();
  });

  it('asks the reporter to choose again when the server says the ticket is no longer a match', async () => {
    const api = setupReport();
    api.post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        message: 'Invalid.',
        details: [{ field: 'linkToTicketId', message: 'Not an open ticket for this problem.' }],
      }),
    );
    await chooseIssue('Not working');
    fireEvent.click(await screen.findByRole('radio', { name: 'Add my report to this ticket' }));
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());

    expect(
      await screen.findByText('That ticket changed. Please check the option again.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(duplicateCalls(api).length).toBeGreaterThanOrEqual(2));
  });
});

describe('report form: sending', () => {
  it('disables submit while sending, so it cannot be sent twice', async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    api.post.mockImplementation(forever);
    await chooseIssue('Other');
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());

    const sending = await screen.findByRole('button', { name: 'Sending…' });
    expect(sending).toBeDisabled();
    fireEvent.click(sending);
    fireEvent.submit(screen.getByRole('form', { name: 'Report a problem' }));
    expect(reportCalls(api)).toHaveLength(1);
    expect(screen.getByLabelText(/What is the problem/)).toBeDisabled();
  });

  it('leaves out an empty name and email, and trims the ones given', async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    await chooseIssue('Other');
    typeInto(/What is the problem/, `  ${goodText}  `);
    typeInto(/Your name/, '  Priya  ');
    typeInto(/Your email/, ' priya@example.com ');
    fireEvent.click(submitButton());
    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
    expect(reportCalls(api)[0][1]).toEqual({
      assetId: 7,
      issueType: 'OTHER',
      description: goodText,
      reporterName: 'Priya',
      reporterEmail: 'priya@example.com',
      website: '',
    });
  });
});

describe('report form: safety notice', () => {
  it('shows the notice for an electrical hazard, and only then', async () => {
    setupReport({ duplicate: NO_DUPLICATE });
    await chooseIssue('Other');
    expect(screen.queryByText(/Keep away from it/)).not.toBeInTheDocument();

    await chooseIssue('Electrical hazard');
    const notices = await screen.findAllByRole('alert');
    expect(notices.some((n) => /Keep away from it and do not touch it/.test(n.textContent))).toBe(
      true,
    );
    expect(screen.getAllByText(/tell a member of staff in person/).length).toBeGreaterThan(0);

    await chooseIssue('Water leak');
    expect(screen.queryByText(/Keep away from it/)).not.toBeInTheDocument();
  });
});

describe('report form: honeypot', () => {
  it('is out of sight, out of the tab order and hidden from screen readers', async () => {
    setupReport({ duplicate: NO_DUPLICATE });
    await screen.findByRole('radio', { name: /Other/ });
    const trap = document.querySelector('input[name="website"]');
    expect(trap).not.toBeNull();
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap).toHaveAttribute('autocomplete', 'off');
    expect(trap.closest('[aria-hidden="true"]')).toBe(screen.getByTestId('honeypot'));
    // Moved far off-screen, 1 px in size, and not display:none (some bots skip those).
    const style = getComputedStyle(screen.getByTestId('honeypot'));
    expect(style.position).toBe('absolute');
    expect(style.left).toBe('-10000px');
    expect(style.display).not.toBe('none');
    // Not reachable by name for a screen reader, and not a visible form field.
    expect(screen.queryByRole('textbox', { name: /website/i })).not.toBeInTheDocument();
  });

  it('is sent empty by a normal visitor', async () => {
    const api = setupReport({ duplicate: NO_DUPLICATE });
    await chooseIssue('Other');
    typeInto(/What is the problem/, goodText);
    fireEvent.click(submitButton());
    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
    expect(reportCalls(api)[0][1].website).toBe('');
  });
});

describe('report page: asset states', () => {
  it('shows the asset header and a skeleton while loading', async () => {
    mockApi({ routes: { [`/public/assets/${ASSET_TOKEN}`]: forever } });
    renderAt(`/a/${ASSET_TOKEN}`);
    expect(await screen.findByRole('status', { name: 'Loading asset' })).toBeInTheDocument();
  });

  it('shows the asset name, code and place', async () => {
    setupReport({ duplicate: NO_DUPLICATE });
    expect(
      await screen.findByRole('heading', { name: 'Split air conditioner' }),
    ).toBeInTheDocument();
    expect(screen.getByText('AC-32-204-01 · Block 32 · Room 204')).toBeInTheDocument();
  });

  it('says it cannot find the asset (404)', async () => {
    setupReport({
      asset: () => {
        throw apiError(404, { code: 'NOT_FOUND', message: 'Asset not found.' });
      },
    });
    expect(await screen.findByText("We can't find this asset")).toBeInTheDocument();
  });

  it('/report/:assetId explains that it needs to know which asset', async () => {
    mockApi();
    renderAt('/report/7');
    expect(await screen.findByText('We need to know which asset this is')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find an asset' })).toHaveAttribute('href', '/find');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});

describe('report form on a phone: one section at a time', () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });
  // Pretends the screen is narrow, so MUI's `down('sm')` matches.
  const narrow = () => {
    window.matchMedia = (query) => ({
      matches: /max-width/.test(query),
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    });
  };

  it('walks through the sections with Next and Back, and checks each before moving on', async () => {
    narrow();
    const api = setupReport({ duplicate: NO_DUPLICATE });
    expect(await screen.findByText('Step 1 of 3')).toBeInTheDocument();
    expect(screen.queryByLabelText(/What is the problem/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Choose what kind of problem it is.')).toBeInTheDocument();

    await chooseIssue('Other');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText(/Please write at least 10 characters/)).toBeInTheDocument();
    typeInto(/What is the problem/, goodText);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Step 3 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText(/What is the problem/)).toHaveValue(goodText);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(reportCalls(api)).toHaveLength(1));
  });

  it('asks for the duplicate choice before leaving the first section', async () => {
    narrow();
    setupReport();
    await chooseIssue('Not working');
    await screen.findByText('This may already be reported');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('Choose one of the two options to continue.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();
  });

  it('jumps back to the section that holds a server error', async () => {
    narrow();
    const api = setupReport({ duplicate: NO_DUPLICATE });
    api.post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        message: 'Invalid.',
        details: [{ field: 'description', message: 'Description looks like spam.' }],
      }),
    );
    await chooseIssue('Other');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    typeInto(/What is the problem/, goodText);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Submit report' }));

    expect(await screen.findByText('Description looks like spam.')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
  });
});

describe('find page /find', () => {
  const RESULT = {
    id: 7,
    assetCode: 'AC-32-204-01',
    name: 'Split air conditioner',
    qrToken: ASSET_TOKEN,
    assetType: { id: 1, name: 'Air conditioner' },
    room: { floor: 2, number: '204' },
    block: { code: '32', name: 'Block 32' },
  };

  it('asks for a search first, then lists matches that open /a/:assetToken', async () => {
    const api = mockApi({ routes: { '/public/search': { data: [RESULT] } } });
    renderAt('/find');
    expect(await screen.findByText('Start typing to search')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'AC-32' } });
    const link = await screen.findByRole('link', { name: /Split air conditioner/ });
    expect(link).toHaveAttribute('href', `/a/${ASSET_TOKEN}`);
    expect(within(link).getByText('Block 32 · Room 204 · Floor 2')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/public/search', { params: { q: 'AC-32' } });
  });

  it('shows an empty state when nothing matches', async () => {
    mockApi({ routes: { '/public/search': { data: [] } } });
    renderAt('/find?q=zzz');
    expect(await screen.findByText('Nothing found')).toBeInTheDocument();
  });

  it('says when the list was cut at 20', async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      ...RESULT,
      id: i + 1,
      qrToken: `tok${i}`,
    }));
    mockApi({ routes: { '/public/search': { data: many } } });
    renderAt('/find?q=32');
    expect(await screen.findByText(/Showing the first 20 matches/)).toBeInTheDocument();
  });

  it('shows a skeleton while searching and an error with Try again', async () => {
    mockApi({ routes: { '/public/search': forever } });
    renderAt('/find?q=ac');
    expect(await screen.findByRole('status', { name: 'Loading list' })).toBeInTheDocument();
  });

  it('shows a friendly error when the search fails', async () => {
    mockApi({
      routes: {
        '/public/search': () => {
          throw apiError(429, { code: 'RATE_LIMITED', message: 'Too many.' });
        },
      },
    });
    renderAt('/find?q=ac');
    expect(await screen.findByText(/Too many tries in a short time/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('confirmation page /submitted/:code', () => {
  it('shows the code large, copies it, and links to the tracking page', async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    mockApi();
    renderAt(`/submitted/${CODE}`);

    expect(await screen.findByRole('heading', { name: /Your report is in/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Report sent' })).toBeInTheDocument();
    expect(screen.getByLabelText(`Tracking code ${CODE}`)).toHaveTextContent(CODE);
    expect(screen.getByRole('link', { name: /Go to the tracking page/ })).toHaveAttribute(
      'href',
      `/track/${CODE}`,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(CODE));
    expect(await screen.findByText('Tracking code copied.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save this link' }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/track/${CODE}`),
    );
  });
});

describe('tracking page', () => {
  const view = (overrides = {}) => ({
    reference: 'SC-2026-0041',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    dueAt: '2026-11-18T10:15:00.000Z',
    feedbackAllowed: false,
    asset: { assetCode: 'AC-32-204-01', name: 'Split air conditioner' },
    room: { floor: 2, number: '204', label: 'Staff room' },
    block: { code: '32', name: 'Block 32' },
    events: [
      {
        type: 'CREATED',
        message: 'Report received.',
        fromStatus: null,
        toStatus: 'SUBMITTED',
        createdAt: '2026-11-16T10:15:00.000Z',
      },
      {
        type: 'STATUS_CHANGED',
        message: 'Work started.',
        fromStatus: 'ASSIGNED',
        toStatus: 'IN_PROGRESS',
        createdAt: '2026-11-17T04:30:00.000Z',
      },
    ],
    ...overrides,
  });

  const setup = (route) => {
    const api = mockApi({ routes: { [`/public/track/${CODE}`]: route } });
    renderAt(`/track/${CODE}`);
    return api;
  };
  const feedbackButtons = () => ({
    fixed: screen.queryByRole('button', { name: "Yes, it's fixed" }),
    broken: screen.queryByRole('button', { name: 'Still broken' }),
  });

  it('shows the reference, asset, stepper and the history in IST', async () => {
    setup({ data: view() });
    expect(
      await screen.findByRole('heading', { name: 'Split air conditioner' }),
    ).toBeInTheDocument();
    expect(screen.getByText('SC-2026-0041')).toBeInTheDocument();
    expect(screen.getByText('AC-32-204-01 · Block 32 · Room 204')).toBeInTheDocument();

    const steps = within(screen.getByRole('list', { name: 'Progress' })).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[2]).toHaveAttribute('aria-current', 'step');
    expect(steps[1]).not.toHaveAttribute('aria-current');

    const history = screen.getByRole('list', { name: 'History of your report' });
    expect(within(history).getByText('Report received.')).toBeInTheDocument();
    expect(within(history).getByText('16 Nov 2026, 3:45 pm IST')).toBeInTheDocument();
    expect(within(history).getByText('17 Nov 2026, 10:00 am IST')).toBeInTheDocument();
    expect(screen.getByText('Target: 18 Nov 2026, 3:45 pm IST')).toBeInTheDocument();
  });

  it.each(['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'CLOSED', 'REJECTED'])(
    'shows no Fixed / Still broken buttons when the ticket is %s',
    async (status) => {
      setup({ data: view({ status, feedbackAllowed: false }) });
      await screen.findByText('SC-2026-0041');
      const { fixed, broken } = feedbackButtons();
      expect(fixed).not.toBeInTheDocument();
      expect(broken).not.toBeInTheDocument();
    },
  );

  it('shows both buttons only when feedback is allowed', async () => {
    setup({ data: view({ status: 'RESOLVED', feedbackAllowed: true }) });
    await screen.findByText('Is it fixed now?');
    const { fixed, broken } = feedbackButtons();
    expect(fixed).toBeEnabled();
    expect(broken).toBeEnabled();
  });

  it('follows the server flag, not the status text', async () => {
    setup({ data: view({ status: 'RESOLVED', feedbackAllowed: false }) });
    await screen.findByText('SC-2026-0041');
    expect(feedbackButtons().fixed).not.toBeInTheDocument();
  });

  it('sends FIXED with no comment, then updates the page from the answer', async () => {
    const api = setup({ data: view({ status: 'RESOLVED', feedbackAllowed: true }) });
    api.post.mockResolvedValue({
      data: {
        data: view({
          status: 'CLOSED',
          feedbackAllowed: false,
          events: [
            ...view().events,
            {
              type: 'STATUS_CHANGED',
              message: 'Ticket closed.',
              fromStatus: 'RESOLVED',
              toStatus: 'CLOSED',
              createdAt: '2026-11-18T05:00:00.000Z',
            },
          ],
        }),
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: "Yes, it's fixed" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(`/public/track/${CODE}/feedback`, { outcome: 'FIXED' });
    expect(await screen.findByText('Ticket closed.')).toBeInTheDocument();
    expect(feedbackButtons().fixed).not.toBeInTheDocument();
    expect(await screen.findByText('Thank you. The ticket is closed.')).toBeInTheDocument();
  });

  it('sends STILL_BROKEN with the optional comment', async () => {
    const api = setup({ data: view({ status: 'RESOLVED', feedbackAllowed: true }) });
    api.post.mockResolvedValue({ data: { data: view({ status: 'ASSIGNED' }) } });
    fireEvent.change(await screen.findByLabelText(/Add a comment/), {
      target: { value: '  It stopped again after an hour.  ' },
    });
    expect(screen.getByText('Only staff can read this.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Still broken' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(`/public/track/${CODE}/feedback`, {
      outcome: 'STILL_BROKEN',
      comment: 'It stopped again after an hour.',
    });
    expect(
      await screen.findByText('Thanks for telling us. We have reopened it.'),
    ).toBeInTheDocument();
    expect(feedbackButtons().broken).not.toBeInTheDocument();
  });

  it('disables both buttons while the answer is sent', async () => {
    const api = setup({ data: view({ status: 'RESOLVED', feedbackAllowed: true }) });
    api.post.mockImplementation(forever);
    fireEvent.click(await screen.findByRole('button', { name: "Yes, it's fixed" }));
    await waitFor(() => expect(feedbackButtons().fixed).toBeDisabled());
    expect(feedbackButtons().broken).toBeDisabled();
    fireEvent.click(feedbackButtons().fixed);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('reloads the page and explains when the ticket changed meanwhile (409)', async () => {
    const api = setup({ data: view({ status: 'RESOLVED', feedbackAllowed: true }) });
    api.post.mockRejectedValue(
      apiError(409, { code: 'INVALID_TRANSITION', message: 'Not resolved.' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: "Yes, it's fixed" }));
    expect(await screen.findByText(/just updated, so we reloaded it/)).toBeInTheDocument();
    await waitFor(() =>
      expect(api.get.mock.calls.filter(([u]) => u === `/public/track/${CODE}`).length).toBe(2),
    );
  });

  it('shows a friendly message for 429 on feedback', async () => {
    const api = setup({ data: view({ status: 'RESOLVED', feedbackAllowed: true }) });
    api.post.mockRejectedValue(apiError(429, { code: 'RATE_LIMITED', message: 'Too many.' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Still broken' }));
    expect(await screen.findByText(/Too many tries in a short time/)).toBeInTheDocument();
  });

  it('shows a rejected ticket without the stepper', async () => {
    setup({ data: view({ status: 'REJECTED' }) });
    expect(await screen.findByText(/This report was not taken forward/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Progress' })).not.toBeInTheDocument();
  });

  it('shows a skeleton while loading', async () => {
    setup(forever);
    expect(await screen.findByRole('status', { name: 'Loading your report' })).toBeInTheDocument();
  });

  it('says it cannot find an unknown code (404) and offers the form again', async () => {
    setup(() => {
      throw apiError(404, { code: 'NOT_FOUND', message: 'Not found.' });
    });
    expect(await screen.findByText("We can't find that code")).toBeInTheDocument();
    expect(screen.getByLabelText('Tracking code')).toHaveValue(CODE);
  });

  it('shows an error with Try again for other failures', async () => {
    setup(() => {
      throw apiError(500, { code: 'INTERNAL', message: 'Broke.' });
    });
    expect(await screen.findByText("Couldn't load your report")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('does not ask the server about a malformed code', async () => {
    const api = mockApi();
    renderAt('/track/TRK-0O1I2L');
    expect(await screen.findByLabelText('Tracking code')).toBeInTheDocument();
    expect(api.get.mock.calls.some(([u]) => u.startsWith('/public/track/'))).toBe(false);
  });
});

describe('/track code form', () => {
  it('checks the code in the browser and shows the message next to the field', async () => {
    mockApi();
    renderAt('/track');
    fireEvent.change(await screen.findByLabelText('Tracking code'), { target: { value: 'hello' } });
    fireEvent.click(screen.getByRole('button', { name: 'Track' }));
    expect(await screen.findByText(/Enter a code like TRK-7K3P9Q/)).toBeInTheDocument();
    expect(screen.getByLabelText('Tracking code')).toBeInvalid();
    expect(screen.getByTestId('location')).toHaveTextContent('/track');
  });

  it('opens the tracking page for a good code, trimmed and in capitals', async () => {
    mockApi({
      routes: {
        [`/public/track/${CODE}`]: {
          data: {
            reference: 'SC-2026-0041',
            status: 'SUBMITTED',
            priority: 'LOW',
            dueAt: null,
            feedbackAllowed: false,
            asset: { assetCode: 'A', name: 'Thing' },
            room: { floor: 1, number: '1', label: null },
            block: { code: '32', name: 'Block 32' },
            events: [],
          },
        },
      },
    });
    renderAt('/track');
    fireEvent.change(await screen.findByLabelText('Tracking code'), {
      target: { value: `  ${CODE.toLowerCase()} ` },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Track' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(`/track/${CODE}`));
    expect(await screen.findByText('Nothing to show yet.')).toBeInTheDocument();
  });
});
