// Hosts that only work on the computer running the app. A phone that scans a QR code with one
// of these addresses cannot open it (P1-T6: the PUBLIC_APP_URL warning on the QR sheet).
const LOCAL_HOSTS = new Set(['localhost', '0.0.0.0', '[::1]']);

// True when `url` points at this computer only: localhost (and *.localhost), 0.0.0.0, ::1 or
// any 127.x.x.x address. A value that is not a URL is not local.
export function isLocalUrl(url) {
  let hostname;
  try {
    ({ hostname } = new URL(url));
  } catch {
    return false;
  }
  const host = hostname.toLowerCase();
  return LOCAL_HOSTS.has(host) || host.endsWith('.localhost') || /^127(\.\d{1,3}){3}$/.test(host);
}
