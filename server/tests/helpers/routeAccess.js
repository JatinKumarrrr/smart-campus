// Who may call each route (SDLC §7 permission matrix, §15, decisions 0008 and 0019).
// Written by hand on purpose: the security sweeps compare it with the routes read from the
// app, so a new route fails the tests until someone decides its access here.
//
//   public: no login needed
//   auth:   any logged-in staff member
//   staff:  Admin or Technician (technician scoping, if any, is checked in the services)
//   admin:  Admin only
export const ROUTE_ACCESS = {
  'GET /api/health': 'public',

  'POST /api/auth/login': 'public',
  'POST /api/auth/logout': 'public',
  'GET /api/auth/me': 'auth',

  'GET /api/public/rooms/:qrToken': 'public',
  'GET /api/public/assets/:qrToken': 'public',
  'GET /api/public/search': 'public',
  'GET /api/public/duplicate-check': 'public',
  'GET /api/public/track/:trackingCode': 'public',
  'POST /api/public/track/:trackingCode/feedback': 'public',
  'POST /api/public/reports': 'public',

  'GET /api/tickets': 'staff',
  'GET /api/tickets/:id': 'staff',
  'POST /api/tickets/:id/assign': 'admin',
  'POST /api/tickets/:id/reject': 'admin',
  'POST /api/tickets/:id/merge': 'admin',
  'POST /api/tickets/:id/start': 'staff',
  'POST /api/tickets/:id/logs': 'staff',
  'POST /api/tickets/:id/close': 'admin',
  'POST /api/tickets/:id/reopen': 'admin',
  'POST /api/tickets/:id/comments': 'staff',

  'GET /api/analytics/assets/:id/risk': 'staff',
  'GET /api/analytics/at-risk': 'admin',
  'GET /api/analytics/repeat-failures': 'admin',
  'GET /api/analytics/overview': 'admin',
  'GET /api/analytics/trend': 'admin',
  'GET /api/analytics/heatmap': 'admin',

  'GET /api/departments': 'admin',
  'POST /api/departments': 'admin',
  'PATCH /api/departments/:id': 'admin',
  'GET /api/asset-types': 'admin',
  'POST /api/asset-types': 'admin',
  'PATCH /api/asset-types/:id': 'admin',
  'GET /api/blocks': 'admin',
  'POST /api/blocks': 'admin',
  'PATCH /api/blocks/:id': 'admin',
  'GET /api/rooms': 'admin',
  'POST /api/rooms': 'admin',
  'PATCH /api/rooms/:id': 'admin',
  'GET /api/assets': 'staff',
  'POST /api/assets': 'admin',
  'PATCH /api/assets/:id': 'admin',
  'GET /api/assets/:id': 'staff',
  'GET /api/users': 'admin',
  'POST /api/users': 'admin',
  'PATCH /api/users/:id': 'admin',

  'GET /api/rooms/:id/qr': 'admin',
  'GET /api/assets/:id/qr': 'admin',
  'GET /api/blocks/:id/qr-sheet': 'admin',
};

// A path with every URL param filled with a value of the right format that matches no row,
// so the permission sweep sees the access check alone (404 or 400 after it, never 401/403).
const PLACEHOLDERS = { id: '999999', qrToken: '2222222222', trackingCode: 'TRK-222222' };

export function samplePath(path, values = PLACEHOLDERS) {
  return path.replace(/:(\w+)/g, (match, name) => {
    if (!(name in values)) throw new Error(`samplePath: no value for :${name} in ${path}`);
    return String(values[name]);
  });
}
