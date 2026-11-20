// Repair-vs-replace review (SDLC §14.6). Pure function: no database, ratios from rules.js.
// A prompt for human review, never a decision.
import { REPAIR_VS_REPLACE } from '../config/rules.js';

export const CAVEAT =
  'Energy use, downtime, warranty and remaining life also matter. ' +
  'This is a prompt for human review, not a decision.';

export const MESSAGES = Object.freeze({
  REVIEW: 'Review for replacement',
  WATCH: 'Watch',
  NONE: 'No repair-vs-replace flag',
  NO_ESTIMATE: 'Add a replacement estimate to enable this check',
});

const RUPEES = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rupees = (paise) => `₹${RUPEES.format(paise / 100)}`;

// Money as whole paise, so sums are exact. Accepts numbers, strings and Prisma Decimals.
// NULL / undefined → null (skipped).
function toPaise(value) {
  if (value === null || value === undefined) return null;
  const number = Number(value.toString());
  if (!Number.isFinite(number)) {
    throw new Error(`costService: "${value}" is not a valid amount.`);
  }
  return Math.round(number * 100);
}

// lifetimeCost = sum of partsCost + labourCost over all logs, NULLs skipped. A log "lacks cost
// data" only when both costs are NULL. ratio = lifetimeCost / replacementCost; a missing or zero
// replacementCost means the check cannot run.
export function repairVsReplace({ logs = [], replacementCost }) {
  let lifetimePaise = 0;
  let logsMissingCost = 0;
  for (const log of logs) {
    const parts = toPaise(log.partsCost);
    const labour = toPaise(log.labourCost);
    if (parts === null && labour === null) logsMissingCost += 1;
    lifetimePaise += (parts ?? 0) + (labour ?? 0);
  }

  const replacementPaise = toPaise(replacementCost);
  const hasEstimate = replacementPaise !== null && replacementPaise > 0;
  const ratio = hasEstimate ? lifetimePaise / replacementPaise : null;

  let flag = 'NO_ESTIMATE';
  if (hasEstimate) {
    if (ratio >= REPAIR_VS_REPLACE.reviewRatio) flag = 'REVIEW';
    else if (ratio >= REPAIR_VS_REPLACE.watchRatio) flag = 'WATCH';
    else flag = 'NONE';
  }

  const reasons = [];
  if (hasEstimate) {
    reasons.push(
      `Lifetime repair cost ${rupees(lifetimePaise)} is ${Math.round(ratio * 100)}% of the ` +
        `replacement estimate ${rupees(replacementPaise)}`,
    );
  } else {
    reasons.push(`Lifetime repair cost ${rupees(lifetimePaise)}`);
  }
  if (logsMissingCost > 0) {
    const unit = logs.length === 1 ? 'log has' : 'logs have';
    reasons.push(`${logsMissingCost} of ${logs.length} ${unit} no cost data`);
  }

  return {
    lifetimeCost: lifetimePaise / 100,
    replacementCost: replacementPaise === null ? null : replacementPaise / 100,
    ratio,
    flag,
    message: MESSAGES[flag],
    logCount: logs.length,
    logsMissingCost,
    reasons,
    caveat: CAVEAT,
  };
}
