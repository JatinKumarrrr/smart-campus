import { describe, expect, test } from '@jest/globals';
import { DUPLICATE_CANDIDATE_STATUSES, OPEN_STATUSES } from '../../src/config/rules.js';
import { findDuplicates, PUBLIC_TICKET_SELECT } from '../../src/services/duplicateService.js';

// A fake Prisma client that records the queries and returns canned rows.
function fakeDb({ first = null, many = [] } = {}) {
  const calls = {};
  return {
    calls,
    ticket: {
      findFirst: async (args) => {
        calls.findFirst = args;
        return first;
      },
      findMany: async (args) => {
        calls.findMany = args;
        return many;
      },
    },
  };
}

describe('duplicateService.findDuplicates (SDLC §14.3)', () => {
  test('candidates: same asset, same type, DUPLICATE_CANDIDATE_STATUSES, newest first', async () => {
    const db = fakeDb();
    await findDuplicates(db, { assetId: 7, issueType: 'NOT_WORKING' });
    expect(db.calls.findFirst).toEqual({
      where: {
        assetId: 7,
        issueType: 'NOT_WORKING',
        status: { in: DUPLICATE_CANDIDATE_STATUSES },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: PUBLIC_TICKET_SELECT,
    });
  });

  test('other open issues: same asset, other types, OPEN_STATUSES', async () => {
    const db = fakeDb();
    await findDuplicates(db, { assetId: 7, issueType: 'NOT_WORKING' });
    expect(db.calls.findMany.where).toEqual({
      assetId: 7,
      issueType: { not: 'NOT_WORKING' },
      status: { in: OPEN_STATUSES },
    });
  });

  test('candidate statuses come from rules.js and are the three open statuses', () => {
    expect(DUPLICATE_CANDIDATE_STATUSES).toEqual(['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS']);
  });

  test('selects public ticket fields only', () => {
    expect(Object.keys(PUBLIC_TICKET_SELECT).sort()).toEqual(
      ['createdAt', 'id', 'issueType', 'reference', 'status'].sort(),
    );
  });

  test('returns the suggestion and the other issues as given by the db', async () => {
    const first = { id: 2 };
    const many = [{ id: 3 }];
    await expect(
      findDuplicates(fakeDb({ first, many }), { assetId: 1, issueType: 'OTHER' }),
    ).resolves.toEqual({ suggestedTicket: first, otherOpenIssues: many });
  });

  test('no candidate → suggestedTicket null', async () => {
    await expect(findDuplicates(fakeDb(), { assetId: 1, issueType: 'OTHER' })).resolves.toEqual({
      suggestedTicket: null,
      otherOpenIssues: [],
    });
  });
});
