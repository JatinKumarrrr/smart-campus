import { DUPLICATE_CANDIDATE_STATUSES } from '../config/rules.js';
import { AppError } from '../lib/errors.js';
import { ISSUE_LABELS } from '../lib/issueTypes.js';
import { prisma } from '../lib/prisma.js';
import { uniqueTrackingCode } from '../lib/trackingCode.js';
import { findDuplicates } from './duplicateService.js';
import * as eventService from './eventService.js';
import { computePriority } from './priorityService.js';
import { VISIBLE_ASSET } from './publicService.js';
import { dueAt } from './slaService.js';

const PUBLIC_ACTOR = { type: 'PUBLIC' };

// SC-<year>-<id padded to 4> (SDLC §13). The year is the UTC year of createdAt (decision 0012).
export function ticketReference(id, createdAt) {
  return `SC-${createdAt.getUTCFullYear()}-${String(id).padStart(4, '0')}`;
}

// linkToTicketId must be a current duplicate candidate: same asset, same issue type, status in
// DUPLICATE_CANDIDATE_STATUSES. Not only the newest one (decision 0012). Anything else is a 400:
// the client is never trusted.
async function findLinkTarget(tx, { ticketId, assetId, issueType }) {
  const target = await tx.ticket.findFirst({
    where: { id: ticketId, assetId, issueType, status: { in: DUPLICATE_CANDIDATE_STATUSES } },
    select: { id: true, reference: true },
  });
  if (!target) {
    throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [
      {
        field: 'linkToTicketId',
        message: 'This ticket is not an open report of the same problem on this asset.',
      },
    ]);
  }
  return target;
}

async function createTicket(tx, { asset, issueType, possibleDuplicateOfId }) {
  const now = new Date();
  const priority = computePriority(issueType, asset.criticality);
  const ticket = await tx.ticket.create({
    data: {
      assetId: asset.id,
      departmentId: asset.assetType.departmentId,
      issueType,
      title: `${asset.assetType.name} – ${ISSUE_LABELS[issueType]}`,
      priority,
      dueAt: dueAt(priority, now),
      possibleDuplicateOfId,
      createdAt: now,
    },
    select: { id: true, createdAt: true },
  });
  return tx.ticket.update({
    where: { id: ticket.id },
    data: { reference: ticketReference(ticket.id, ticket.createdAt) },
    select: { id: true, reference: true },
  });
}

// POST /api/public/reports (SDLC §8.1 step 5, §14.3, Playbook P2-T3). Everything runs in one
// transaction: if any write fails, no ticket, report or event is left behind.
// Returns { trackingCode, reference, linkType }; reporter name and email are never returned.
export async function submitReport(input) {
  const { assetId, issueType, description, reporterName, reporterEmail, linkToTicketId } = input;

  return prisma.$transaction(async (tx) => {
    // 1. The asset must be visible to the public (decision 0011): retired or hidden → 404.
    const asset = await tx.asset.findFirst({
      where: { id: assetId, ...VISIBLE_ASSET },
      select: {
        id: true,
        criticality: true,
        assetType: { select: { name: true, departmentId: true } },
      },
    });
    if (!asset) {
      throw new AppError(404, 'NOT_FOUND', 'Asset not found.');
    }

    // 2. The same duplicate check the form showed, run again now (§14.3).
    const { suggestedTicket } = await findDuplicates(tx, { assetId, issueType });
    const suggestedTicketId = suggestedTicket?.id ?? null;

    // 3. Link to an existing ticket, or 4. create a new one.
    let ticket;
    let linkType;
    if (linkToTicketId !== undefined) {
      ticket = await findLinkTarget(tx, { ticketId: linkToTicketId, assetId, issueType });
      linkType = 'LINKED_BY_REPORTER';
    } else {
      ticket = await createTicket(tx, {
        asset,
        issueType,
        possibleDuplicateOfId: suggestedTicketId,
      });
      linkType = 'NEW_TICKET';
    }

    // 5. The report always records what the duplicate check suggested.
    const trackingCode = await uniqueTrackingCode(tx);
    await tx.report.create({
      data: {
        trackingCode,
        ticketId: ticket.id,
        assetId,
        issueType,
        description,
        reporterName: reporterName ?? null,
        reporterEmail: reporterEmail ?? null,
        linkType,
        suggestedTicketId,
      },
    });

    // Public timeline event. No reporter data in the message.
    if (linkType === 'NEW_TICKET') {
      await eventService.record(tx, {
        ticketId: ticket.id,
        actor: PUBLIC_ACTOR,
        type: 'CREATED',
        toStatus: 'SUBMITTED',
        message: 'Report received.',
        isPublic: true,
      });
    } else {
      await eventService.record(tx, {
        ticketId: ticket.id,
        actor: PUBLIC_ACTOR,
        type: 'REPORT_LINKED',
        message: 'Another report of this problem was added.',
        isPublic: true,
      });
    }

    return { trackingCode, reference: ticket.reference, linkType };
  });
}
