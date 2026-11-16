// Writes one ticket_events row (SDLC §9 "Ticket event"). Always called with the transaction
// client of the change it records, so the event and the change commit or roll back together.
// `actor` is { type: 'PUBLIC' } for a reporter or { id, role } for staff (Playbook §3).
// Messages must never contain reporter name or email: public events appear on the tracking page.
export async function record(
  tx,
  { ticketId, actor, type, fromStatus = null, toStatus = null, message = null, isPublic = false },
) {
  const isPublicActor = actor?.type === 'PUBLIC';
  return tx.ticketEvent.create({
    data: {
      ticketId,
      actorType: isPublicActor ? 'PUBLIC' : 'STAFF',
      actorUserId: isPublicActor ? null : actor.id,
      type,
      fromStatus,
      toStatus,
      message,
      isPublic,
    },
  });
}
