import { DUPLICATE_CANDIDATE_STATUSES, OPEN_STATUSES } from '../config/rules.js';

// Public ticket fields only. Reporter data lives on reports and is never selected here.
export const PUBLIC_TICKET_SELECT = {
  id: true,
  reference: true,
  issueType: true,
  status: true,
  createdAt: true,
};

const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'desc' }];

// SDLC §14.3 for a new report on asset A with issue type T.
// - suggestedTicket: the most recently created ticket on A with type T and a candidate status
//   (step 2), or null.
// - otherOpenIssues: open tickets on A with a different type (step 5). Listed, never suggested.
// `db` is the Prisma client or a transaction client, so report submission (P2-T3) can run the
// same check inside its create transaction.
export async function findDuplicates(db, { assetId, issueType }) {
  const [suggestedTicket, otherOpenIssues] = await Promise.all([
    db.ticket.findFirst({
      where: { assetId, issueType, status: { in: DUPLICATE_CANDIDATE_STATUSES } },
      orderBy: NEWEST_FIRST,
      select: PUBLIC_TICKET_SELECT,
    }),
    db.ticket.findMany({
      where: { assetId, issueType: { not: issueType }, status: { in: OPEN_STATUSES } },
      orderBy: NEWEST_FIRST,
      select: PUBLIC_TICKET_SELECT,
    }),
  ]);
  return { suggestedTicket, otherOpenIssues };
}
