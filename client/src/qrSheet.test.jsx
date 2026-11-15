import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { isLocalUrl } from './lib/urls.js';
import { forever } from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, mockApi, renderAt, TECH_USER } from './test/renderApp.jsx';

// /admin/qr-sheet/:blockId (P1-T6): the printable QR sheet. Only the API calls are faked.

const SHEET_URL = '/blocks/1/qr-sheet';
const PNG = 'data:image/png;base64,AAAA';

// Shaped like GET /api/blocks/:id/qr-sheet (decision 0006).
function sheet(base = 'https://campus.example') {
  return {
    data: {
      block: { id: 1, code: '32', name: 'Science Block' },
      rooms: [
        {
          id: 3,
          floor: 1,
          number: '101',
          label: 'Computer lab',
          url: `${base}/r/aaaaaaaaaa`,
          pngDataUrl: PNG,
          assets: [],
        },
        {
          id: 4,
          floor: 2,
          number: '204',
          label: 'Staff room',
          url: `${base}/r/bbbbbbbbbb`,
          pngDataUrl: PNG,
          assets: [
            {
              id: 7,
              assetCode: 'AC-32-204-01',
              name: 'Split air conditioner',
              url: `${base}/a/cccccccccc`,
              pngDataUrl: PNG,
            },
            {
              id: 8,
              assetCode: 'FAN-32-204-01',
              name: 'Ceiling fan',
              url: `${base}/a/dddddddddd`,
              pngDataUrl: PNG,
            },
          ],
        },
      ],
    },
  };
}

function setup(route = sheet(), { user = ADMIN_USER } = {}) {
  const api = mockApi({ user, routes: { [SHEET_URL]: route } });
  renderAt('/admin/qr-sheet/1');
  return api;
}

const sheetCalls = (spy) => spy.mock.calls.filter(([url]) => url === SHEET_URL).length;

describe('QR sheet: content', () => {
  it('shows the block, each room with its label and floor, and every asset code and name', async () => {
    setup();
    expect(await screen.findByRole('heading', { level: 2, name: 'Science Block' })).toBeVisible();
    expect(screen.getByText('Block 32 · 2 rooms · 2 assets')).toBeInTheDocument();

    const room = screen.getByRole('region', { name: 'Room 32-204' });
    expect(within(room).getByRole('heading', { level: 3 })).toHaveTextContent(
      'Room 32-204 · Staff room',
    );
    expect(within(room).getByText('Floor 2')).toBeInTheDocument();

    const roomCard = within(room).getByRole('article', { name: 'Room 32-204' });
    expect(within(roomCard).getByText('Staff room')).toBeInTheDocument();
    expect(within(roomCard).getByText('Scan to report a problem')).toBeInTheDocument();

    const ac = within(room).getByRole('article', { name: 'Asset AC-32-204-01' });
    expect(within(ac).getByText('Split air conditioner')).toBeInTheDocument();
    expect(within(room).getByRole('article', { name: 'Asset FAN-32-204-01' })).toHaveTextContent(
      'Ceiling fan',
    );
  });

  it('shows one QR image per room and per asset, with alt text', async () => {
    setup();
    await screen.findByRole('heading', { level: 2, name: 'Science Block' });
    const images = screen.getAllByRole('img', { name: /^QR code for / });
    expect(images.map((img) => img.getAttribute('alt'))).toEqual([
      'QR code for room 32-101',
      'QR code for room 32-204',
      'QR code for asset AC-32-204-01',
      'QR code for asset FAN-32-204-01',
    ]);
    images.forEach((img) => expect(img).toHaveAttribute('src', PNG));
  });

  it('keeps rooms in the order the API sends them, each room card before its assets', async () => {
    setup();
    await screen.findByRole('heading', { level: 2, name: 'Science Block' });
    const cards = screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'));
    expect(cards).toEqual([
      'Room 32-101',
      'Room 32-204',
      'Asset AC-32-204-01',
      'Asset FAN-32-204-01',
    ]);
  });
});

describe('QR sheet: actions', () => {
  it('Print calls window.print', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    setup();
    await screen.findByRole('heading', { level: 2, name: 'Science Block' });
    fireEvent.click(screen.getByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('has a back link to /admin/locations', async () => {
    setup();
    expect(await screen.findByRole('link', { name: 'Back to locations' })).toHaveAttribute(
      'href',
      '/admin/locations',
    );
  });

  it('disables Print while the sheet loads', async () => {
    setup(forever);
    expect(await screen.findByRole('status', { name: 'Loading QR sheet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });
});

describe('QR sheet: PUBLIC_APP_URL warning', () => {
  it('warns when the codes point to localhost', async () => {
    setup(sheet('http://localhost:5173'));
    const alert = await screen.findByText("Phones can't open these QR codes");
    expect(alert.closest('.MuiAlert-root')).toHaveTextContent('http://localhost:5173');
    expect(alert.closest('.MuiAlert-root')).toHaveTextContent('PUBLIC_APP_URL');
  });

  it('does not warn for an address a phone can reach', async () => {
    setup(sheet('http://192.168.1.20:5173'));
    await screen.findByRole('heading', { level: 2, name: 'Science Block' });
    expect(screen.queryByText("Phones can't open these QR codes")).not.toBeInTheDocument();
  });
});

describe('QR sheet: states', () => {
  it('shows an empty state when the block has no active rooms, and Print is disabled', async () => {
    setup({ data: { block: { id: 1, code: '32', name: 'Science Block' }, rooms: [] } });
    expect(await screen.findByText('No QR codes to print')).toBeInTheDocument();
    expect(
      screen.getByText('Science Block has no active rooms. Add rooms on the Locations page first.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();
  });

  it('shows "Block not found" for an unknown block', async () => {
    setup(() => {
      throw apiError(404, { code: 'NOT_FOUND', message: 'Block not found.' });
    });
    expect(await screen.findByRole('heading', { name: 'Block not found' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Back to locations' }).length).toBeGreaterThan(0);
  });

  it('shows "Block not found" for an id that is not a number (400)', async () => {
    setup(() => {
      throw apiError(400, { code: 'VALIDATION_ERROR', message: 'Invalid input.' });
    });
    expect(await screen.findByRole('heading', { name: 'Block not found' })).toBeInTheDocument();
  });

  it('shows an error with Try again, which loads the sheet again', async () => {
    let fail = true;
    const { get } = setup(() => {
      if (fail) throw apiError(500, { code: 'INTERNAL', message: 'Something went wrong.' });
      return sheet();
    });
    expect(await screen.findByText("Couldn't load the QR sheet")).toBeInTheDocument();
    expect(screen.getByText('Something went wrong.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled();

    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Science Block' })).toBeVisible();
    await waitFor(() => expect(sheetCalls(get)).toBe(2));
  });

  it('sends a technician to /tech without loading the sheet', async () => {
    const { get } = setup(sheet(), { user: TECH_USER });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/tech'));
    expect(sheetCalls(get)).toBe(0);
  });
});

describe('isLocalUrl', () => {
  it.each([
    'http://localhost:5173/r/abc',
    'http://LOCALHOST/r/abc',
    'http://app.localhost:5173/r/abc',
    'http://127.0.0.1:5173/r/abc',
    'http://127.1.2.3/r/abc',
    'http://0.0.0.0:5173/r/abc',
    'http://[::1]:5173/r/abc',
  ])('%s is local', (url) => {
    expect(isLocalUrl(url)).toBe(true);
  });

  it.each([
    'http://192.168.1.20:5173/r/abc',
    'https://smart-campus.onrender.com/r/abc',
    'https://localhost-tools.example/r/abc',
    'not a url',
    '',
    undefined,
  ])('%s is not local', (url) => {
    expect(isLocalUrl(url)).toBe(false);
  });
});
