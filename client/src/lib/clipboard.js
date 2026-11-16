// Copies text and says whether it worked. navigator.clipboard needs a secure page (https or
// localhost); on plain http (a phone on the campus network) the old textarea trick is used.
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea fallback
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand?.('copy') ?? false;
    document.body.removeChild(area);
    return Boolean(ok);
  } catch {
    return false;
  }
}
