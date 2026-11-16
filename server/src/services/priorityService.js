// Priority rule (SDLC §14.1). Pure function: no database, all values from rules.js.
import { BASE_PRIORITY, NEVER_LOWERED, PRIORITY_ORDER } from '../config/rules.js';

const CRITICALITY_STEP = { LOW: -1, MEDIUM: 0, HIGH: 1 };

// Base priority from the issue type, then one level up for HIGH criticality (max URGENT)
// or one level down for LOW criticality (min LOW). Types in NEVER_LOWERED are never lowered.
export function computePriority(issueType, criticality) {
  const base = BASE_PRIORITY[issueType];
  if (!base) {
    throw new Error(`computePriority: unknown issue type "${issueType}".`);
  }
  if (!Object.hasOwn(CRITICALITY_STEP, criticality)) {
    throw new Error(`computePriority: unknown criticality "${criticality}".`);
  }

  let step = CRITICALITY_STEP[criticality];
  if (step < 0 && NEVER_LOWERED.includes(issueType)) {
    step = 0;
  }

  const index = PRIORITY_ORDER.indexOf(base) + step;
  const clamped = Math.min(Math.max(index, 0), PRIORITY_ORDER.length - 1);
  return PRIORITY_ORDER[clamped];
}
