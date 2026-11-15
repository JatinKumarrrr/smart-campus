// SDLC §13: asset codes look like <prefix>-<block>-<room>-<nn>, for example AC-32-204-01.
// Pure functions, no database, so they are unit-tested directly.

export function assetCodeBase(codePrefix, blockCode, roomNumber) {
  return `${codePrefix}-${blockCode}-${roomNumber}`.toUpperCase();
}

// Next free number for this base: one more than the highest numeric suffix in use, padded to 2.
// Codes that do not follow the pattern are ignored.
export function suggestAssetCode(base, existingCodes) {
  const prefix = `${base}-`;
  let highest = 0;
  for (const code of existingCodes) {
    if (!code.startsWith(prefix)) continue;
    const suffix = code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      highest = Math.max(highest, Number(suffix));
    }
  }
  return `${prefix}${String(highest + 1).padStart(2, '0')}`;
}
