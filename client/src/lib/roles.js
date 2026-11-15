// Role rules for the UI (decision 0007). The server enforces permissions; this only decides
// where to send people and which links to show.

export const ADMIN = 'ADMIN';
export const TECHNICIAN = 'TECHNICIAN';

export function homePathFor(user) {
  return user?.role === ADMIN ? '/admin' : '/tech';
}

// Only same-site paths are followed after login, so a crafted link cannot send people away.
export function safeInternalPath(path) {
  return typeof path === 'string' &&
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.includes('\\')
    ? path
    : null;
}
