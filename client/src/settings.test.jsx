import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  ASSET_TYPES,
  DEPARTMENTS,
  dialog,
  forever,
  pick,
  USERS,
} from './test/masterDataFixtures.js';
import { ADMIN_USER, apiError, listPage, mockApi, renderAt } from './test/renderApp.jsx';

// /admin/settings (P1-T5): departments, asset types and users in tabs.

function setup({ tab, routes = {} } = {}) {
  const api = mockApi({
    user: ADMIN_USER,
    routes: {
      '/departments': listPage(DEPARTMENTS),
      '/asset-types': listPage(ASSET_TYPES),
      '/users': listPage(USERS),
      ...routes,
    },
  });
  renderAt(tab ? `/admin/settings?tab=${tab}` : '/admin/settings');
  return api;
}

const calls = (spy, url) => spy.mock.calls.filter(([u]) => u === url).map(([, c]) => c?.params);
const field = (label) => screen.getByLabelText(new RegExp(`^${label}`));

describe('settings: tabs', () => {
  it('opens on Departments and switches to the other tabs', async () => {
    setup();
    expect(await screen.findByRole('table', { name: 'Departments' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Departments' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Asset types' }));
    const types = await screen.findByRole('table', { name: 'Asset types' });
    expect(within(types).getByText('Air conditioner')).toBeInTheDocument();
    expect(within(types).getByText('HVAC')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Users' }));
    const users = await screen.findByRole('table', { name: 'Users' });
    expect(within(users).getByText('ravi@campus.test')).toBeInTheDocument();
  });

  it('opens the tab named in the URL', async () => {
    setup({ tab: 'users' });
    expect(await screen.findByRole('table', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Users' })).toHaveAttribute('aria-selected', 'true');
  });
});

// Every list: skeleton while loading, empty state, error state with Try again.
describe.each([
  {
    tab: 'departments',
    url: '/departments',
    empty: 'No departments yet',
    error: "Couldn't load departments",
  },
  {
    tab: 'asset-types',
    url: '/asset-types',
    empty: 'No asset types yet',
    error: "Couldn't load asset types",
  },
  { tab: 'users', url: '/users', empty: 'No users yet', error: "Couldn't load users" },
])('settings: $tab list states', ({ tab, url, empty, error }) => {
  it('shows a skeleton while loading', async () => {
    setup({ tab, routes: { [url]: forever } });
    expect(await screen.findByRole('status', { name: 'Loading table' })).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    setup({ tab, routes: { [url]: listPage([]) } });
    expect(await screen.findByText(empty)).toBeInTheDocument();
  });

  it('shows an error with Try again', async () => {
    let fail = true;
    const rows = { '/departments': DEPARTMENTS, '/asset-types': ASSET_TYPES, '/users': USERS }[url];
    setup({
      tab,
      routes: {
        [url]: () => {
          if (fail) throw apiError(500, { message: 'Something went wrong.' });
          return listPage(rows);
        },
      },
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(error);
    fail = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('pages through the list', async () => {
    const rows = { '/departments': DEPARTMENTS, '/asset-types': ASSET_TYPES, '/users': USERS }[url];
    const { get } = setup({
      tab,
      routes: { [url]: (params) => listPage(rows, { page: Number(params.page), total: 60 }) },
    });
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    await waitFor(() => expect(calls(get, url).at(-1)).toEqual({ page: '2', pageSize: '20' }));
  });
});

describe('settings: departments', () => {
  it('adds a department; 409 shows "Already exists." on Code', async () => {
    const { post } = setup();
    post.mockRejectedValueOnce(
      apiError(409, {
        code: 'CONFLICT',
        details: [{ field: 'code', message: 'Already in use.' }],
      }),
    );
    await screen.findByRole('table', { name: 'Departments' });
    fireEvent.click(screen.getByRole('button', { name: 'Add department' }));
    fireEvent.change(field('Code'), { target: { value: 'hvac' } });
    fireEvent.change(field('Name'), { target: { value: 'Cooling' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add department' }));
    await waitFor(() => expect(field('Code')).toHaveAccessibleDescription('Already exists.'));
    expect(post).toHaveBeenCalledWith('/departments', { code: 'hvac', name: 'Cooling' });
  });

  it('shows a 400 from the API on Code', async () => {
    const { post } = setup();
    post.mockRejectedValueOnce(
      apiError(400, {
        details: [{ field: 'code', message: 'Use 2–10 letters, digits or underscores.' }],
      }),
    );
    await screen.findByRole('table', { name: 'Departments' });
    fireEvent.click(screen.getByRole('button', { name: 'Add department' }));
    fireEvent.change(field('Code'), { target: { value: 'H' } });
    fireEvent.change(field('Name'), { target: { value: 'Cooling' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add department' }));
    await waitFor(() =>
      expect(field('Code')).toHaveAccessibleDescription('Use 2–10 letters, digits or underscores.'),
    );
  });

  it('edits a department, sending only the changed field', async () => {
    const { patch } = setup();
    patch.mockResolvedValue({ data: { data: { ...DEPARTMENTS[0], name: 'Cooling' } } });
    await screen.findByRole('table', { name: 'Departments' });
    fireEvent.click(screen.getByRole('button', { name: 'Edit HVAC' }));
    fireEvent.change(field('Name'), { target: { value: 'Cooling' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/departments/3', { name: 'Cooling' }));
  });

  it('deactivates after confirming, and reactivates at once', async () => {
    const { patch } = setup();
    await screen.findByRole('table', { name: 'Departments' });
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate HVAC' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/departments/3', { isActive: false }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Reactivate Electrical' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/departments/4', { isActive: true }));
  });
});

describe('settings: asset types', () => {
  it('adds an asset type; 409 shows "Already exists." on Code prefix', async () => {
    const { post } = setup({ tab: 'asset-types' });
    post.mockRejectedValueOnce(
      apiError(409, { details: [{ field: 'codePrefix', message: 'Already in use.' }] }),
    );
    await screen.findByRole('table', { name: 'Asset types' });
    fireEvent.click(screen.getByRole('button', { name: 'Add asset type' }));
    fireEvent.change(field('Name'), { target: { value: 'Window AC' } });
    fireEvent.change(field('Code prefix'), { target: { value: 'AC' } });
    await pick('Department', 'HVAC');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add asset type' }));
    await waitFor(() =>
      expect(field('Code prefix')).toHaveAccessibleDescription('Already exists.'),
    );
    expect(post).toHaveBeenCalledWith('/asset-types', {
      name: 'Window AC',
      codePrefix: 'AC',
      departmentId: 3,
    });
  });

  it('shows a 400 from the API on Department', async () => {
    const { patch } = setup({ tab: 'asset-types' });
    patch.mockRejectedValueOnce(
      apiError(400, {
        details: [{ field: 'departmentId', message: 'Department does not exist.' }],
      }),
    );
    await screen.findByRole('table', { name: 'Asset types' });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Air conditioner' }));
    await pick('Department', 'Electrical · inactive');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/asset-types/5', { departmentId: 4 }));
    expect(screen.getByRole('combobox', { name: /^Department/ })).toHaveAccessibleDescription(
      'Department does not exist.',
    );
  });

  it('has no deactivate (asset types have no isActive)', async () => {
    setup({ tab: 'asset-types' });
    await screen.findByRole('table', { name: 'Asset types' });
    expect(screen.queryByRole('button', { name: /^Deactivate/ })).not.toBeInTheDocument();
  });
});

describe('settings: users', () => {
  async function openUsers(routes) {
    const api = setup({ tab: 'users', routes });
    await screen.findByRole('table', { name: 'Users' });
    return api;
  }

  it('filters by role and department', async () => {
    const { get } = await openUsers();
    await pick('Role', 'Technician');
    await pick('Department', 'HVAC');
    await waitFor(() =>
      expect(calls(get, '/users').at(-1)).toEqual({
        role: 'TECHNICIAN',
        departmentId: '3',
        page: '1',
        pageSize: '20',
      }),
    );
  });

  it('shows the server message on Department when a technician has none (400)', async () => {
    const { post } = await openUsers();
    post.mockRejectedValueOnce(
      apiError(400, {
        details: [{ field: 'departmentId', message: 'A technician must have a department.' }],
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add user' }));
    fireEvent.change(field('Name'), { target: { value: 'New Tech' } });
    fireEvent.change(field('Email'), { target: { value: 'new@campus.test' } });
    fireEvent.change(field('Password'), { target: { value: 'long-enough' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add user' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/users', {
        name: 'New Tech',
        email: 'new@campus.test',
        role: 'TECHNICIAN',
        departmentId: null,
        password: 'long-enough',
      }),
    );
    expect(screen.getByRole('combobox', { name: /^Department/ })).toHaveAccessibleDescription(
      'A technician must have a department.',
    );
  });

  it('shows "Already exists." on Email for a 409', async () => {
    const { post } = await openUsers();
    post.mockRejectedValueOnce(
      apiError(409, { details: [{ field: 'email', message: 'Already in use.' }] }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add user' }));
    fireEvent.change(field('Name'), { target: { value: 'Ravi Again' } });
    fireEvent.change(field('Email'), { target: { value: 'ravi@campus.test' } });
    fireEvent.change(field('Password'), { target: { value: 'long-enough' } });
    await pick('Department', 'HVAC');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add user' }));
    await waitFor(() => expect(field('Email')).toHaveAccessibleDescription('Already exists.'));
  });

  it('checks a short password before calling the server', async () => {
    const { post } = await openUsers();
    fireEvent.click(screen.getByRole('button', { name: 'Add user' }));
    fireEvent.change(field('Name'), { target: { value: 'A' } });
    fireEvent.change(field('Email'), { target: { value: 'a@campus.test' } });
    fireEvent.change(field('Password'), { target: { value: 'short' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Add user' }));
    expect(field('Password')).toHaveAccessibleDescription('Use at least 8 characters.');
    expect(post).not.toHaveBeenCalled();
  });

  it('edits a user without sending an empty password', async () => {
    const { patch } = await openUsers();
    patch.mockResolvedValue({ data: { data: USERS[1] } });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Ravi Tech' }));
    expect(field('New password')).toHaveValue('');
    fireEvent.change(field('Name'), { target: { value: 'Ravi K' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/7', { name: 'Ravi K' }));
  });

  it('refreshes the signed-in user after a user is saved (an admin may rename themself)', async () => {
    const { get, patch } = await openUsers();
    patch.mockResolvedValue({ data: { data: { ...USERS[0], name: 'Asha K' } } });
    const meCalls = () => get.mock.calls.filter(([url]) => url === '/auth/me').length;
    const before = meCalls();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Asha Admin' }));
    fireEvent.change(field('Name'), { target: { value: 'Asha K' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/1', { name: 'Asha K' }));
    await waitFor(() => expect(meCalls()).toBeGreaterThan(before));
  });

  it('deactivates a user after confirming', async () => {
    const { patch } = await openUsers();
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate Ravi Tech' }));
    expect(within(dialog()).getByText('Deactivate Ravi Tech?')).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/7', { isActive: false }));
    expect(await screen.findByText('Ravi Tech deactivated.')).toBeInTheDocument();
  });

  it('reactivates an inactive user at once', async () => {
    const { patch } = await openUsers();
    fireEvent.click(screen.getByRole('button', { name: 'Reactivate Old Tech' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/8', { isActive: true }));
  });

  describe('self-lockout', () => {
    it('does not let the admin deactivate their own account or change their own role', async () => {
      await openUsers();
      expect(screen.getByText('(you)')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Deactivate Asha Admin' })).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: 'Edit Asha Admin' }));
      const role = screen.getByRole('combobox', { name: /^Role/ });
      expect(role).toHaveAttribute('aria-disabled', 'true');
      expect(role).toHaveAccessibleDescription("You can't change your own role.");
    });

    it('shows the server 409 message in the confirm dialog', async () => {
      const { patch } = await openUsers();
      patch.mockRejectedValueOnce(
        apiError(409, { code: 'CONFLICT', message: 'You cannot deactivate your own account.' }),
      );
      // e.g. the same person signed in as another admin in a second tab.
      fireEvent.click(screen.getByRole('button', { name: 'Deactivate Ravi Tech' }));
      fireEvent.click(within(dialog()).getByRole('button', { name: 'Deactivate' }));
      expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
        'You cannot deactivate your own account.',
      );
      expect(within(dialog()).getByRole('button', { name: 'Deactivate' })).toBeEnabled();
    });

    it('shows a 409 with no field at the top of the edit dialog', async () => {
      const { patch } = await openUsers();
      patch.mockRejectedValueOnce(
        apiError(409, { code: 'CONFLICT', message: 'You cannot change your own role.' }),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Edit Ravi Tech' }));
      await pick('Role', 'Admin');
      fireEvent.click(within(dialog()).getByRole('button', { name: 'Save changes' }));
      expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
        'You cannot change your own role.',
      );
    });
  });
});
