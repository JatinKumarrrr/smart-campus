import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  ASSET_TYPES,
  ASSETS,
  BLOCKS,
  dialog,
  forever,
  pick,
  ROOMS,
} from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt, TECH_USER } from './test/renderApp.jsx';

// /assets (P1-T5): admin create/edit/retire; technicians read-only (decision 0008).

function setup({ user = ADMIN_USER, routes = {} } = {}) {
  const api = mockApi({
    user,
    routes: {
      '/assets': listPage(ASSETS),
      '/blocks': listPage(BLOCKS),
      '/rooms': listPage(ROOMS),
      '/asset-types': listPage(ASSET_TYPES),
      ...routes,
    },
  });
  renderAt('/assets');
  return api;
}

const table = () => screen.findByRole('table', { name: 'Assets' });
const calls = (spy, url) => spy.mock.calls.filter(([u]) => u === url).map(([, c]) => c?.params);
const lastAssetsCall = (get) => calls(get, '/assets').at(-1);

describe('assets: list states', () => {
  it('lists assets with code, type, location, status and criticality', async () => {
    setup();
    const assets = await table();
    const row = within(assets).getByRole('link', { name: 'AC-32-204-01' }).closest('tr');
    expect(within(row).getByText('Split air conditioner')).toBeInTheDocument();
    expect(within(row).getByText('Air conditioner')).toBeInTheDocument();
    expect(within(row).getByText('Block 32 · Room 204')).toBeInTheDocument();
    expect(within(row).getByText('Operational')).toBeInTheDocument();
    expect(within(row).getByText('High')).toBeInTheDocument();
    expect(within(row).getByText('30 Oct 2026')).toBeInTheDocument();
    expect(within(assets).getByRole('link', { name: 'AC-32-204-01' })).toHaveAttribute(
      'href',
      '/assets/21',
    );
    expect(screen.getByText('2 found')).toBeInTheDocument();
  });

  it('shows a skeleton while loading', async () => {
    setup({ routes: { '/assets': forever } });
    expect(await screen.findByRole('status', { name: 'Loading table' })).toBeInTheDocument();
  });

  it('shows an empty state when there are no assets', async () => {
    setup({ routes: { '/assets': listPage([]) } });
    expect(await screen.findByText('No assets yet')).toBeInTheDocument();
  });

  it('shows a different empty state when filters match nothing, with Clear filters', async () => {
    const { get } = setup({
      routes: { '/assets': (params) => listPage(params.status ? [] : ASSETS) },
    });
    await table();
    await pick('Status', 'Out of service');
    expect(await screen.findByText('No assets match these filters')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
    expect(await table()).toBeInTheDocument();
    expect(lastAssetsCall(get)).toEqual({ page: '1', pageSize: '20' });
  });

  it('shows an error with Try again', async () => {
    let fail = true;
    setup({
      routes: {
        '/assets': () => {
          if (fail) throw apiError(500, { message: 'Something went wrong.' });
          return listPage(ASSETS);
        },
      },
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load assets");
    fail = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await table()).toBeInTheDocument();
  });

  it('pages through assets and changes the page size', async () => {
    const { get } = setup({
      routes: {
        '/assets': (params) =>
          listPage(ASSETS, {
            page: Number(params.page),
            pageSize: Number(params.pageSize),
            total: 120,
          }),
      },
    });
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    await waitFor(() => expect(lastAssetsCall(get)).toEqual({ page: '2', pageSize: '20' }));

    await pick('Rows per page', '50');
    await waitFor(() => expect(lastAssetsCall(get)).toEqual({ page: '1', pageSize: '50' }));
  });
});

describe('assets: filters', () => {
  it('sends block, room, type and status filters', async () => {
    const { get } = setup();
    await table();
    await pick('Block', 'Block 32');
    await waitFor(() => expect(lastAssetsCall(get)).toMatchObject({ blockId: '1' }));
    await waitFor(() =>
      expect(calls(get, '/rooms')).toContainEqual(expect.objectContaining({ blockId: '1' })),
    );

    await pick('Room', '204 · Staff room');
    await waitFor(() => expect(lastAssetsCall(get)).toMatchObject({ blockId: '1', roomId: '11' }));

    await pick('Type', 'Air conditioner');
    await pick('Status', 'Retired');
    await waitFor(() =>
      expect(lastAssetsCall(get)).toEqual({
        blockId: '1',
        roomId: '11',
        assetTypeId: '5',
        status: 'RETIRED',
        page: '1',
        pageSize: '20',
      }),
    );
  });

  it('searches by code or name once typing stops', async () => {
    const { get } = setup();
    await table();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search assets' }), {
      target: { value: 'ac-32' },
    });
    await waitFor(() => expect(lastAssetsCall(get)).toMatchObject({ q: 'ac-32' }));
    expect(calls(get, '/assets').filter((p) => p.q === 'a')).toHaveLength(0);
  });
});

describe('assets: create, edit and retire (admin)', () => {
  async function openCreate() {
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Add asset' }));
  }

  async function fillRequired() {
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Wall fan' } });
    await pick('Type', 'Ceiling fan (FAN)');
    await pick('Block', 'Block 32 (32)');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /^Room/ })).not.toHaveAttribute('aria-disabled'),
    );
    await pick('Room', '204 · Staff room');
  }

  it('creates an asset without a code, so the server suggests one', async () => {
    const { post } = setup();
    post.mockResolvedValue({ data: { data: { ...ASSETS[1], assetCode: 'FAN-32-204-02' } } });
    await openCreate();
    await fillRequired();
    fireEvent.change(screen.getByLabelText(/^Service interval/), { target: { value: '180' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add asset' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/assets', {
        name: 'Wall fan',
        assetTypeId: 6,
        roomId: 11,
        criticality: 'MEDIUM',
        status: 'OPERATIONAL',
        serviceIntervalDays: 180,
      }),
    );
    expect(await screen.findByText('FAN-32-204-02 saved.')).toBeInTheDocument();
  });

  it('shows 400 field errors from the API on the asset fields', async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        message: 'The request is not valid.',
        details: [
          { field: 'replacementCost', message: 'Use at most 2 decimal places.' },
          { field: 'roomId', message: 'Room does not exist.' },
        ],
      }),
    );
    await openCreate();
    await fillRequired();
    fireEvent.change(screen.getByLabelText(/^Replacement cost/), { target: { value: '10.555' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add asset' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Replacement cost/)).toHaveAccessibleDescription(
        'Use at most 2 decimal places.',
      ),
    );
    expect(screen.getByRole('combobox', { name: /^Room/ })).toHaveAccessibleDescription(
      'Room does not exist.',
    );
  });

  it('shows "Already exists." on Asset code for a 409', async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(409, {
        code: 'CONFLICT',
        message: 'A record with this assetCode already exists.',
        details: [{ field: 'assetCode', message: 'Already in use.' }],
      }),
    );
    await openCreate();
    fireEvent.change(screen.getByLabelText(/^Asset code/), { target: { value: 'AC-32-204-01' } });
    await fillRequired();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add asset' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Asset code/)).toHaveAccessibleDescription('Already exists.'),
    );
  });

  it('edits an asset, sending only what changed (a cleared field becomes null)', async () => {
    const { patch } = setup();
    patch.mockResolvedValue({ data: { data: ASSETS[0] } });
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Edit AC-32-204-01' }));
    expect(screen.getByLabelText(/^Asset code/)).toHaveValue('AC-32-204-01');
    expect(screen.getByLabelText(/^Installed on/)).toHaveValue('2022-04-01');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Split AC' } });
    fireEvent.change(screen.getByLabelText(/^Warranty until/), { target: { value: '' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/assets/21', { name: 'Split AC', warrantyUntil: null }),
    );
  });

  it('asks before retiring; Cancel sends nothing, Retire sends status RETIRED', async () => {
    const { patch } = setup();
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Retire AC-32-204-01' }));
    expect(within(dialog()).getByText('Retire AC-32-204-01?')).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    expect(patch).not.toHaveBeenCalled();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Retire AC-32-204-01' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Retire' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/assets/21', { status: 'RETIRED' }));
    expect(await screen.findByText('AC-32-204-01 retired.')).toBeInTheDocument();
  });

  it('does not offer Retire for an asset that is already retired', async () => {
    setup();
    await table();
    expect(screen.getByRole('button', { name: 'Retire FAN-32-204-01' })).toBeDisabled();
  });
});

describe('assets: technician (read-only)', () => {
  it('shows the list with no create, edit or retire buttons', async () => {
    setup({ user: TECH_USER });
    const assets = await table();
    expect(within(assets).getByText('Split air conditioner')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add asset' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Retire / })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
  });

  it('offers search and status filters only, and never calls the Admin-only lists', async () => {
    const { get } = setup({ user: TECH_USER });
    await table();
    expect(screen.getByRole('textbox', { name: 'Search assets' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /^Status/ })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /^Block/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /^Room/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /^Type/ })).not.toBeInTheDocument();

    await pick('Status', 'Under maintenance');
    await waitFor(() =>
      expect(lastAssetsCall(get)).toEqual({
        status: 'UNDER_MAINTENANCE',
        page: '1',
        pageSize: '20',
      }),
    );
    const urls = get.mock.calls.map(([url]) => url);
    expect(urls).not.toContain('/blocks');
    expect(urls).not.toContain('/rooms');
    expect(urls).not.toContain('/asset-types');
  });
});

describe('assets: URL state', () => {
  function setupAt(url) {
    const api = mockApi({
      user: ADMIN_USER,
      routes: {
        '/assets': listPage(ASSETS),
        '/blocks': listPage(BLOCKS),
        '/rooms': listPage(ROOMS),
        '/asset-types': listPage(ASSET_TYPES),
      },
    });
    renderAt(url);
    return api;
  }

  it('ignores a bad page or page size in the link instead of failing', async () => {
    const { get } = setupAt('/assets?page=abc&pageSize=500');
    await table();
    expect(calls(get, '/assets')[0]).toEqual({ page: '1', pageSize: '20' });
  });

  it('keeps the search box in step when the URL changes from outside (sidebar link)', async () => {
    const { get } = setupAt('/assets?q=ac');
    await table();
    expect(screen.getByRole('textbox', { name: 'Search assets' })).toHaveValue('ac');
    expect(calls(get, '/assets')[0]).toMatchObject({ q: 'ac' });

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    const nav = await screen.findByRole('navigation', { name: 'Staff navigation' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Assets' }));
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Search assets' })).toHaveValue(''),
    );
    // Wait past the search delay: the old text must not come back into the URL.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(lastAssetsCall(get)).toEqual({ page: '1', pageSize: '20' });
  });
});
