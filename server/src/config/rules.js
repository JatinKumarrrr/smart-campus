// server/src/config/rules.js - illustrative defaults, not official LPU policy
export const PRIORITY_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const BASE_PRIORITY = {
  ELECTRICAL_HAZARD: 'URGENT',
  NOT_WORKING: 'HIGH',
  WATER_LEAK: 'HIGH',
  POOR_PERFORMANCE: 'MEDIUM',
  PHYSICAL_DAMAGE: 'MEDIUM',
  NOISE_OR_SMELL: 'LOW',
  OTHER: 'LOW',
};
export const NEVER_LOWERED = ['ELECTRICAL_HAZARD'];

export const SLA_HOURS = { URGENT: 4, HIGH: 24, MEDIUM: 72, LOW: 168 };

export const OPEN_STATUSES = ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS'];
export const DUPLICATE_CANDIDATE_STATUSES = OPEN_STATUSES;

export const RECURRENCE = {
  windowDays: 90,
  minTicketsInWindow: 3,
  quickReturnDays: 30,
};

export const RISK = {
  windowDays: 90,
  weights: { F: 0.35, S: 0.25, P: 0.2, D: 0.2 },
  ticketsForMaxF: 4,
  openDaysForMaxD: 14,
  criticalityScore: { LOW: 30, MEDIUM: 60, HIGH: 100 },
  bands: [
    { min: 60, label: 'High' },
    { min: 30, label: 'Moderate' },
    { min: 0, label: 'Low' },
  ],
};

export const REPAIR_VS_REPLACE = { reviewRatio: 0.5, watchRatio: 0.3 };

export const AUTO_CLOSE_DAYS = 3; // stretch

export const RATE_LIMITS = {
  reports: { windowMs: 15 * 60 * 1000, max: 5 },
  login: { windowMs: 15 * 60 * 1000, max: 10 },
};

export const TEXT_LIMITS = { descriptionMin: 10, descriptionMax: 500, rejectReasonMin: 5 };
