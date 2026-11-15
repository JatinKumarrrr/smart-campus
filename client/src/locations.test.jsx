import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BLOCKS, dialog, forever, pick, ROOMS } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt } from './test/renderApp.jsx';

// /admin/locations (P1-T5): blocks and rooms. Only the API calls are faked.

function setup(routes = {}) {
  const api = mockApi({
    user: ADMIN_USER,
    routes: {
      '/blocks': listPage(BLOCKS),
      '/rooms': listPage(ROOMS),
      ...routes,
    },
  });
  renderAt('/admin/locations');
  return api;
}

const blocksTable = () => screen.findByRole('table', { name: 'Blocks' });
const roomsTable = () => screen.findByRole('table', { name: 'Rooms in Block 32' });
const calls = (spy, url) => spy.mock.calls.filter(([u]) => u === url).map(([, c]) => c?.params);

describe('locations: lists', () => {
  it('shows blocks, then the rooms of the first block', async () => {
    const { get } = setup();
    const blocks = await blocksTable();
    expect(within(blocks).getByText('Block 32')).toBeInTheDocument();
    expect(within(blocks).getByText('Inactive')).toBeInTheDocument();

    const rooms = await roomsTable();
    expect(within(rooms).getByText('Staff room')).toBeInTheDocument();
    expect(calls(get, '/rooms')).toContainEqual({ blockId: '1', page: '1', pageSize: '20' });
  });

  it('loads the rooms of another block when it is chosen', async () => {
    const { get } = setup();
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Show rooms in Block 33' }));
    expect(await screen.findByRole('heading', { name: 'Rooms in Block 33' })).toBeInTheDocument();
    await waitFor(() =>
      expect(calls(get, '/rooms')).toContainEqual(expect.objectContaining({ blockId: '2' })),
    );
    expect(screen.getByText('This block is inactive.')).toBeInTheDocument();
  });

  it('shows a skeleton while blocks load', async () => {
    setup({ '/blocks': forever });
    expect(await screen.findByRole('status', { name: 'Loading table' })).toBeInTheDocument();
  });

  it('shows an empty state with no blocks, and asks for a block before rooms', async () => {
    setup({ '/blocks': listPage([]) });
    expect(await screen.findByText('No blocks yet')).toBeInTheDocument();
    expect(screen.getByText('Add a block first, then add its rooms.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add room' })).not.toBeInTheDocument();
  });

  it('shows an error with Try again, which loads the blocks again', async () => {
    let fail = true;
    setup({
      '/blocks': () => {
        if (fail) throw apiError(500, { message: 'Something went wrong.' });
        return listPage(BLOCKS);
      },
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Couldn't load blocks");
    expect(alert).toHaveTextContent('Something went wrong.');
    fail = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await blocksTable()).toBeInTheDocument();
  });

  it('shows the empty and error states for rooms', async () => {
    setup({ '/rooms': listPage([]) });
    expect(await screen.findByText('No rooms in this block yet')).toBeInTheDocument();
  });

  it('shows an error state for rooms', async () => {
    setup({
      '/rooms': () => {
        throw apiError(500, { message: 'Something went wrong.' });
      },
    });
    expect(await screen.findByText("Couldn't load rooms")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('pages through rooms', async () => {
    const { get } = setup({
      '/rooms': (params) => listPage(ROOMS, { page: Number(params.page), total: 45 }),
    });
    await roomsTable();
    fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' }).at(-1));
    await waitFor(() =>
      expect(calls(get, '/rooms')).toContainEqual({ blockId: '1', page: '2', pageSize: '20' }),
    );
  });
});

describe('locations: blocks paging', () => {
  it('starts the rooms list again at page 1 when the blocks page changes the shown block', async () => {
    const page2Block = { id: 9, code: '40', name: 'Block 40', isActive: true };
    const api = mockApi({
      user: ADMIN_USER,
      routes: {
        '/blocks': (params) =>
          params.page === '2'
            ? listPage([page2Block], { page: 2, total: 21 })
            : listPage(BLOCKS, { total: 21 }),
        '/rooms': (params) => listPage(ROOMS, { page: Number(params.page), total: 60 }),
      },
    });
    renderAt('/admin/locations?page=3');
    await screen.findByRole('table', { name: 'Rooms in Block 32' });
    expect(calls(api.get, '/rooms').at(-1)).toMatchObject({ blockId: '1', page: '3' });

    const blocks = await blocksTable();
    const pager = blocks.closest('.MuiCard-root');
    fireEvent.click(within(pager).getAllByRole('button', { name: 'Go to next page' })[0]);
    await waitFor(() =>
      expect(calls(api.get, '/rooms').at(-1)).toEqual({ blockId: '9', page: '1', pageSize: '20' }),
    );
  });
});

describe('locations: create and edit', () => {
  it('adds a block', async () => {
    const { post } = setup();
    post.mockResolvedValue({ data: { data: { id: 3, code: '34', name: 'Block 34' } } });
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
    fireEvent.change(screen.getByLabelText(/^Block code/), { target: { value: '34' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Block 34' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/blocks', { code: '34', name: 'Block 34' }),
    );
    expect(await screen.findByText('Block 34 saved.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows 400 field errors from the API on the block fields', async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(400, {
        code: 'VALIDATION_ERROR',
        message: 'The request is not valid.',
        details: [{ field: 'code', message: 'Use 1–10 letters or digits.' }],
      }),
    );
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
    fireEvent.change(screen.getByLabelText(/^Block code/), { target: { value: '3-4' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Block 34' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add block' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Block code/)).toHaveAccessibleDescription(
        'Use 1–10 letters or digits.',
      ),
    );
    expect(screen.getByLabelText(/^Block code/)).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog()).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows "Already exists." on Block code for a 409', async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(409, {
        code: 'CONFLICT',
        message: 'A record with this code already exists.',
        details: [{ field: 'code', message: 'Already in use.' }],
      }),
    );
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
    fireEvent.change(screen.getByLabelText(/^Block code/), { target: { value: '32' } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Again' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add block' }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Block code/)).toHaveAccessibleDescription('Already exists.'),
    );
  });

  it('checks empty fields before calling the server', async () => {
    const { post } = setup();
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Add block' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add block' }));
    expect(screen.getByLabelText(/^Block code/)).toHaveAccessibleDescription('Enter a block code.');
    expect(post).not.toHaveBeenCalled();
  });

  it('edits a block, sending only the changed field', async () => {
    const { patch } = setup();
    patch.mockResolvedValue({ data: { data: { ...BLOCKS[0], name: 'Main block' } } });
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Block 32' }));
    const save = within(dialog()).getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Main block' } });
    fireEvent.click(save);
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/blocks/1', { name: 'Main block' }));
  });

  it('adds a room in the selected block and shows a 400 on Floor', async () => {
    const { post } = setup();
    post.mockRejectedValue(
      apiError(400, {
        details: [{ field: 'floor', message: 'Too big: expected number to be <=100' }],
      }),
    );
    await roomsTable();
    fireEvent.click(screen.getByRole('button', { name: 'Add room' }));
    expect(screen.getByRole('combobox', { name: /^Block/ })).toHaveTextContent('Block 32 (32)');
    fireEvent.change(screen.getByLabelText(/^Floor/), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText(/^Number/), { target: { value: '305' } });
    fireEvent.change(screen.getByLabelText(/^Label/), { target: { value: 'Seminar room' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add room' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/rooms', {
        blockId: 1,
        floor: 500,
        number: '305',
        label: 'Seminar room',
      }),
    );
    expect(await screen.findByLabelText(/^Floor/)).toHaveAccessibleDescription(
      'Too big: expected number to be <=100',
    );
  });

  it('shows a duplicate room number (409 on block + number) on Number', async () => {
    const { patch } = setup();
    patch.mockRejectedValue(
      apiError(409, {
        code: 'CONFLICT',
        details: [
          { field: 'blockId', message: 'Already in use.' },
          { field: 'number', message: 'Already in use.' },
        ],
      }),
    );
    await roomsTable();
    fireEvent.click(screen.getByRole('button', { name: 'Edit room 32-204' }));
    fireEvent.change(screen.getByLabelText(/^Number/), { target: { value: '101' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/rooms/11', { number: '101' }));
    expect(await screen.findByLabelText(/^Number/)).toHaveAccessibleDescription('Already exists.');
    expect(screen.getByRole('combobox', { name: /^Block/ })).not.toHaveAccessibleDescription(
      'Already exists.',
    );
  });

  it('moves a room to another block', async () => {
    const { patch } = setup();
    patch.mockResolvedValue({ data: { data: { ...ROOMS[0], block: BLOCKS[1] } } });
    await roomsTable();
    fireEvent.click(screen.getByRole('button', { name: 'Edit room 32-204' }));
    await pick('Block', 'Block 33 (33) · inactive');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/rooms/11', { blockId: 2 }));
  });
});

describe('locations: deactivate, reactivate and QR', () => {
  it('asks before deactivating a block; Cancel sends nothing', async () => {
    const { patch } = setup();
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate Block 32' }));
    expect(within(dialog()).getByText('Deactivate Block 32?')).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patch).not.toHaveBeenCalled();
  });

  it('deactivates a block after confirming', async () => {
    const { patch } = setup();
    await blocksTable();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate Block 32' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/blocks/1', { isActive: false }));
    expect(await screen.findByText('Block 32 deactivated.')).toBeInTheDocument();
  });

  it('reactivates an inactive room at once', async () => {
    const { patch } = setup();
    await roomsTable();
    fireEvent.click(screen.getByRole('button', { name: 'Reactivate room 32-101' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/rooms/12', { isActive: true }));
  });

  it('deactivates a room after confirming, and keeps the dialog open with the reason on failure', async () => {
    const { patch } = setup();
    patch.mockRejectedValueOnce(apiError(404, { message: 'Room not found.' }));
    await roomsTable();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate room 32-204' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Deactivate' }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Room not found.');
    expect(patch).toHaveBeenCalledWith('/rooms/11', { isActive: false });
  });

  it("shows a room's QR code", async () => {
    setup({
      '/rooms/11/qr': {
        data: {
          url: 'http://localhost:5173/r/abcdefghjk',
          pngDataUrl: 'data:image/png;base64,AAA',
        },
      },
    });
    await roomsTable();
    fireEvent.click(screen.getByRole('button', { name: 'Show QR code for room 32-204' }));
    const image = await screen.findByRole('img', { name: 'QR code for room 32-204' });
    expect(image).toHaveAttribute('src', 'data:image/png;base64,AAA');
    expect(
      screen.getByRole('link', { name: 'http://localhost:5173/r/abcdefghjk' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download PNG' })).toHaveAttribute(
      'download',
      'room-32-204-qr.png',
    );
  });

  it('links each block to its QR print sheet', async () => {
    setup();
    await blocksTable();
    expect(screen.getByRole('link', { name: 'Print QR sheet for Block 32' })).toHaveAttribute(
      'href',
      '/admin/qr-sheet/1',
    );
  });
});
