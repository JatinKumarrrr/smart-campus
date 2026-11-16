import { customAlphabet } from 'nanoid';

// SDLC §13: reports get a unique trackingCode, "TRK-" + 6 characters from an unambiguous
// alphabet. Upper case, and no look-alike characters (0/O, 1/I/L), so a code is easy to read
// aloud or type from a screenshot.
export const TRACKING_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const TRACKING_CODE_LENGTH = 6;
export const TRACKING_CODE_PATTERN = /^TRK-[2-9A-HJKMNP-Z]{6}$/;
export const TRACKING_CODE_MAX_ATTEMPTS = 5;

const randomPart = customAlphabet(TRACKING_CODE_ALPHABET, TRACKING_CODE_LENGTH);

export function newTrackingCode() {
  return `TRK-${randomPart()}`;
}

// Returns a code no report uses yet. It checks before inserting (decision 0012): inside a
// Postgres transaction a unique-constraint error aborts the whole transaction, so a failed
// insert cannot be retried there. The unique index on reports.trackingCode stays as a backstop.
// `db` is the Prisma client or a transaction client; `generate` is replaceable for tests.
export async function uniqueTrackingCode(db, generate = newTrackingCode) {
  for (let attempt = 0; attempt < TRACKING_CODE_MAX_ATTEMPTS; attempt += 1) {
    const code = generate();
    const taken = await db.report.findUnique({
      where: { trackingCode: code },
      select: { id: true },
    });
    if (!taken) {
      return code;
    }
  }
  throw new Error(`uniqueTrackingCode: no free code after ${TRACKING_CODE_MAX_ATTEMPTS} attempts.`);
}
