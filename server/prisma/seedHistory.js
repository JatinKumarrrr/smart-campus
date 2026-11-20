// Seed v2 (P3-T3): about 150 tickets of realistic history over the last 120 days, with reports,
// maintenance logs, costs and events, plus the planted cases of SDLC §19.3. See decision 0020.
//
// How it stays consistent with the real app:
// - Every step of every ticket goes through the real assertTransition (ticketStateMachine.js)
//   with the real actor, so an illegal step throws and nothing is written.
// - Events use the same types, messages, isPublic flags and actor types as the services.
// - Priority and dueAt come from priorityService and slaService; the technician is always the
//   one in the asset type's routed department.
// - Before writing, the real risk, recurrence and cost services are run on every asset, and the
//   seed throws unless the planted outcomes hold exactly (checkOutcomes).
//
// Deterministic: a fixed-seed PRNG drives every choice, and every timestamp is `now − offset`.
// The same `now` gives identical rows; a later `now` gives the same history shifted in time.
import { customRandom } from 'nanoid';
import { OPEN_STATUSES } from '../src/config/rules.js';
import { ISSUE_LABELS } from '../src/lib/issueTypes.js';
import { TRACKING_CODE_ALPHABET, TRACKING_CODE_LENGTH } from '../src/lib/trackingCode.js';
import { repairVsReplace } from '../src/services/costService.js';
import { computePriority } from '../src/services/priorityService.js';
import { evaluate } from '../src/services/recurrenceService.js';
import { score } from '../src/services/riskService.js';
import { dueAt as slaDueAt } from '../src/services/slaService.js';
import { assertTransition } from '../src/services/ticketStateMachine.js';
import { buildLocations, hash32, mulberry32, USERS } from './seed.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const SEED_KEY = 'smart-campus-seed-v2';
export const HISTORY_DAYS = 120;

// Planted cases (SDLC §19.3).
export const PLANTED = Object.freeze({
  highRiskAc: 'AC-32-204-01',
  moderateProjector: 'PRJ-32-102-01',
  replaceFan: 'FAN-32-203-01',
  overdue: ['LGT-33-202-01', 'WC-33-104-01', 'PC-33-301-01'],
  duplicates: ['SB-32-303-01', 'FUR-33-203-01'],
});
const PLANTED_CODES = new Set([
  PLANTED.highRiskAc,
  PLANTED.moderateProjector,
  PLANTED.replaceFan,
  ...PLANTED.overdue,
  ...PLANTED.duplicates,
]);

// Background ticket mix by final status. With the planted tickets the total is 150:
// CLOSED 103, RESOLVED 12, REJECTED 10 (3 merged), IN_PROGRESS 8, ASSIGNED 9, SUBMITTED 8.
const BACKGROUND_MIX = {
  CLOSED: 95,
  RESOLVED: 11,
  REJECTED: 7,
  IN_PROGRESS: 6,
  ASSIGNED: 7,
  SUBMITTED: 5,
};
const MERGED_COUNT = 3;
const REOPENED_CLOSED = 8;
const PRIORITY_OVERRIDES = 4;
const LINKED_REPORTS = 15;
// Background limits that keep the planted cases the only notable ones (checked by checkOutcomes).
const MAX_COUNTABLE_IN_WINDOW = 2;
const WINDOW_DAYS = 90;

// Issue types that make sense for each asset type.
const ISSUES_BY_PREFIX = {
  AC: ['NOT_WORKING', 'POOR_PERFORMANCE', 'NOISE_OR_SMELL', 'WATER_LEAK'],
  FAN: ['NOT_WORKING', 'NOISE_OR_SMELL', 'POOR_PERFORMANCE', 'ELECTRICAL_HAZARD'],
  LGT: ['NOT_WORKING', 'ELECTRICAL_HAZARD', 'PHYSICAL_DAMAGE'],
  PRJ: ['NOT_WORKING', 'POOR_PERFORMANCE', 'OTHER'],
  PC: ['NOT_WORKING', 'POOR_PERFORMANCE', 'OTHER'],
  SB: ['NOT_WORKING', 'POOR_PERFORMANCE', 'PHYSICAL_DAMAGE'],
  WC: ['NOT_WORKING', 'WATER_LEAK', 'POOR_PERFORMANCE'],
  PLB: ['WATER_LEAK', 'PHYSICAL_DAMAGE', 'NOT_WORKING'],
  FUR: ['PHYSICAL_DAMAGE', 'OTHER'],
};

const DESCRIPTIONS = {
  NOT_WORKING: [
    'The {thing} does not switch on at all.',
    'The {thing} stopped working during the morning class.',
    'The {thing} is completely dead, nothing happens when we switch it on.',
  ],
  POOR_PERFORMANCE: [
    'The {thing} works but very poorly, please check it.',
    'The {thing} is much weaker than it used to be.',
    'The {thing} keeps cutting out every few minutes.',
  ],
  NOISE_OR_SMELL: [
    'The {thing} makes a loud rattling noise.',
    'There is a burning smell near the {thing}.',
    'The {thing} hums and clicks the whole time it runs.',
  ],
  PHYSICAL_DAMAGE: [
    'The {thing} is broken and has sharp edges.',
    'The {thing} is cracked and partly hanging loose.',
  ],
  ELECTRICAL_HAZARD: [
    'Sparks come from the {thing} switch, please send someone quickly.',
    'The wiring near the {thing} is exposed and hot.',
  ],
  WATER_LEAK: [
    'Water is leaking from the {thing} onto the floor.',
    'The {thing} drips water all day, the floor is slippery.',
  ],
  OTHER: [
    'The {thing} needs attention, it is not right.',
    'Something is wrong with the {thing}, please have a look.',
  ],
};

const DIAGNOSES = {
  NOT_WORKING: ['Supply fuse blown', 'Faulty power board', 'Loose connection at the terminal'],
  POOR_PERFORMANCE: ['Clogged filter and dust build-up', 'Worn component, low output'],
  NOISE_OR_SMELL: ['Worn bearing', 'Loose mounting screws', 'Overheating motor winding'],
  PHYSICAL_DAMAGE: ['Broken housing', 'Cracked frame from impact'],
  ELECTRICAL_HAZARD: ['Damaged switch and scorched wiring', 'Exposed live wire at the junction'],
  WATER_LEAK: ['Blocked drain line', 'Worn washer at the joint'],
  OTHER: ['General wear', 'Misaligned fitting'],
};
const WORK = {
  REPAIRED: ['Cleaned, tightened and tested', 'Repaired the fault and tested for 30 minutes'],
  PART_REPLACED: ['Replaced the faulty part and tested', 'Fitted a new part from stock'],
  NOT_FIXED: ['Checked the unit, part needs to be ordered', 'Tried a temporary fix, did not hold'],
  NO_FAULT_FOUND: ['Tested for an hour, worked normally throughout'],
};

const REJECT_REASONS = [
  'Not a fault: the unit was switched off at the wall.',
  'Reported in the wrong room; no fault found here.',
  'Test report, not a real problem.',
  'Handled by the vendor under warranty.',
  'Asset works as designed; usage advice given.',
];
const REPORTER_NAMES = ['Aarav', 'Diya', 'Kabir', 'Ananya', 'Rohan', 'Isha', 'Vivaan', 'Meera'];
const ADMIN_REOPEN_COMMENTS = [
  'Still faulty on inspection, please look again.',
  'Problem came back the next day.',
];
const REPORTER_REOPEN_COMMENT = 'Reporter says it is still broken.';

// ---------------------------------------------------------------------------------------------
// Small helpers.

function makeRandom(key) {
  const next = mulberry32(hash32(key));
  return {
    between: (min, max) => min + (max - min) * next(),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}

const roundTo = (value, step) => Math.round(value / step) * step;
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const reference = (id, createdAt) =>
  `SC-${new Date(createdAt).getUTCFullYear()}-${String(id).padStart(4, '0')}`;

function trackingCodes() {
  const random = mulberry32(hash32(`${SEED_KEY}:tracking`));
  const bytes = (size) => Uint8Array.from({ length: size }, () => Math.floor(random() * 256));
  const next = customRandom(TRACKING_CODE_ALPHABET, TRACKING_CODE_LENGTH, bytes);
  const used = new Set();
  return () => {
    let code;
    do code = `TRK-${next()}`;
    while (used.has(code));
    used.add(code);
    return code;
  };
}

// ---------------------------------------------------------------------------------------------
// Planning: what happens to each ticket, and when. Steps hold absolute times in ms.

function reporter(r) {
  if (r.chance(0.45)) return { reporterName: null, reporterEmail: null };
  const name = r.pick(REPORTER_NAMES);
  const email = r.chance(0.5)
    ? `${name.toLowerCase()}.${r.int(10, 99)}@students.campus.test`
    : null;
  return { reporterName: name, reporterEmail: email };
}

function description(r, asset, issueType) {
  return r.pick(DESCRIPTIONS[issueType]).replace('{thing}', asset.typeName.toLowerCase());
}

// Costs in whole rupees, small next to the replacement cost (background only).
function backgroundCosts(r, asset, outcome) {
  if (r.chance(0.08)) return { partsCost: null, labourCost: null };
  const rep = asset.replacementCost;
  const labourCost = roundTo(clamp(rep * r.between(0.01, 0.04), 50, 900), 10);
  let partsCost = 0;
  if (outcome === 'PART_REPLACED')
    partsCost = Math.max(roundTo(rep * r.between(0.02, 0.07), 10), 50);
  else if (outcome === 'REPAIRED' && r.chance(0.5))
    partsCost = roundTo(rep * r.between(0, 0.02), 10);
  else if (outcome === 'NOT_FIXED' || outcome === 'NO_FAULT_FOUND') partsCost = null;
  return { partsCost, labourCost };
}

function backgroundLog(r, asset, issueType, outcome) {
  return {
    outcome,
    diagnosis: r.pick(DIAGNOSES[issueType]),
    workPerformed: r.pick(WORK[outcome]),
    ...backgroundCosts(r, asset, outcome),
  };
}

function newPlan(ctx, asset, issueType, createdAt, extra = {}) {
  const r = ctx.r;
  const plan = {
    key: ctx.plans.length,
    asset,
    issueType,
    createdAt,
    priority: computePriority(issueType, asset.criticality),
    description: description(r, asset, issueType),
    reporter: reporter(r),
    steps: [],
    duplicateOf: null,
    links: [],
    ...extra,
  };
  ctx.plans.push(plan);
  return plan;
}

// Planted tickets: offsets in hours from createdAt, so every gap is exact.
function planted(ctx, assetCode, issueType, daysAgo, steps, extra) {
  const asset = ctx.assetByCode[assetCode];
  const createdAt = ctx.now - daysAgo * DAY;
  const plan = newPlan(ctx, asset, issueType, createdAt, extra);
  plan.steps = steps.map(({ h, ...step }) => ({ ...step, at: createdAt + h * HOUR }));
  return plan;
}

const log = (outcome, diagnosis, workPerformed, partsCost, labourCost) => ({
  outcome,
  diagnosis,
  workPerformed,
  partsCost,
  labourCost,
});

function planPlantedCases(ctx) {
  // AC-32-204-01, HIGH: 4 resolved tickets in the last 40 days, one NOT_WORKING return 16 days
  // after its repair, 2 + 3 + 1.5 + 2.5 = 9.0 open days. F 100, S 100, P 100, D 64.3 → 93 High.
  // The oldest ticket is 40 days old, so the score holds for about 50 days after seeding.
  const ac = PLANTED.highRiskAc;
  planted(ctx, ac, 'NOT_WORKING', 40, [
    { h: 2, type: 'assign' },
    { h: 6, type: 'start' },
    {
      h: 48,
      type: 'resolve',
      log: log(
        'PART_REPLACED',
        'Refrigerant leak at the flare joint',
        'Brazed the joint and recharged the gas',
        2500,
        800,
      ),
    },
    { h: 60, type: 'close', by: 'reporter' },
  ]);
  planted(ctx, ac, 'NOT_WORKING', 22, [
    { h: 1, type: 'assign' },
    { h: 4, type: 'start' },
    {
      h: 20,
      type: 'log',
      log: log(
        'NOT_FIXED',
        'Compressor not starting',
        'Checked capacitor, relay needs to be ordered',
        null,
        300,
      ),
    },
    {
      h: 72,
      type: 'resolve',
      log: log(
        'PART_REPLACED',
        'Faulty compressor relay',
        'Fitted a new relay and tested',
        1800,
        600,
      ),
    },
    { h: 96, type: 'close', by: 'admin' },
  ]);
  planted(ctx, ac, 'POOR_PERFORMANCE', 14, [
    { h: 1.5, type: 'assign' },
    { h: 5, type: 'start' },
    {
      h: 36,
      type: 'resolve',
      log: log('REPAIRED', 'Clogged filters', 'Cleaned filters and coils', null, 400),
    },
    { h: 50, type: 'close', by: 'reporter' },
  ]);
  planted(ctx, ac, 'NOISE_OR_SMELL', 6, [
    { h: 2, type: 'assign' },
    { h: 8, type: 'start' },
    {
      h: 60,
      type: 'resolve',
      log: log(
        'REPAIRED',
        'Loose fan motor mount',
        'Replaced the mount rubber and tightened',
        350,
        300,
      ),
    },
  ]);

  // Projector, MEDIUM: 2 tickets, 5 open days. F 50, S 60, P 0, D 35.7 → 40 Moderate.
  const prj = PLANTED.moderateProjector;
  planted(ctx, prj, 'POOR_PERFORMANCE', 60, [
    { h: 3, type: 'assign' },
    { h: 20, type: 'start' },
    {
      h: 48,
      type: 'resolve',
      log: log('PART_REPLACED', 'Lamp near end of life, image dim', 'Replaced the lamp', 6500, 300),
    },
    { h: 70, type: 'close', by: 'reporter' },
  ]);
  planted(ctx, prj, 'NOT_WORKING', 25, [
    { h: 2, type: 'assign' },
    { h: 6, type: 'start' },
    {
      h: 72,
      type: 'resolve',
      log: log(
        'PART_REPLACED',
        'No signal from the HDMI board',
        'Replaced the HDMI input board',
        1200,
        300,
      ),
    },
    { h: 90, type: 'close', by: 'admin' },
  ]);

  // Fan, LOW, ₹3,000: 3 tickets in 90 days (repeat failure), lifetime cost ₹1,850 (62%) →
  // Review for replacement. One log has no cost data. The two NOT_WORKING tickets are 62 days
  // apart, so there is no quick return.
  const fan = PLANTED.replaceFan;
  planted(ctx, fan, 'NOT_WORKING', 75, [
    { h: 2, type: 'assign' },
    { h: 5, type: 'start' },
    {
      h: 24,
      type: 'resolve',
      log: log('PART_REPLACED', 'Failed start capacitor', 'Replaced the capacitor', 450, 200),
    },
    { h: 40, type: 'close', by: 'reporter' },
  ]);
  planted(ctx, fan, 'NOISE_OR_SMELL', 48, [
    { h: 4, type: 'assign' },
    { h: 10, type: 'start' },
    {
      h: 14,
      type: 'log',
      log: log(
        'NOT_FIXED',
        'Grinding noise from the motor',
        'Lubricated, noise came back',
        null,
        null,
      ),
    },
    {
      h: 36,
      type: 'resolve',
      log: log('REPAIRED', 'Worn bearing', 'Replaced the bearing', 380, 250),
    },
    { h: 50, type: 'close', by: 'reporter' },
  ]);
  planted(ctx, fan, 'NOT_WORKING', 12, [
    { h: 1, type: 'assign' },
    { h: 3, type: 'start' },
    {
      h: 24,
      type: 'resolve',
      log: log('PART_REPLACED', 'Burnt regulator', 'Replaced the regulator', 420, 150),
    },
    { h: 48, type: 'close', by: 'admin' },
  ]);

  // 3 overdue open tickets, one per open status.
  const [lgt, wc, pc] = PLANTED.overdue;
  planted(ctx, lgt, 'ELECTRICAL_HAZARD', 7 / 24, []); // URGENT, 4 h SLA, 7 h old
  planted(ctx, wc, 'WATER_LEAK', 2, [{ h: 3, type: 'assign' }]); // HIGH, 24 h SLA
  planted(ctx, pc, 'NOT_WORKING', 3, [
    { h: 2, type: 'assign' },
    { h: 6, type: 'start' },
    {
      h: 30,
      type: 'log',
      log: log(
        'NOT_FIXED',
        'Motherboard fault suspected',
        'Ran diagnostics, part ordered',
        null,
        200,
      ),
    },
  ]);

  // 2 possible duplicates: a new SUBMITTED ticket while the same problem was already open.
  const [sb, fur] = PLANTED.duplicates;
  const sbOriginal = planted(ctx, sb, 'POOR_PERFORMANCE', 30 / 24, [{ h: 4, type: 'assign' }]);
  planted(ctx, sb, 'POOR_PERFORMANCE', 6 / 24, [], { duplicateOf: sbOriginal });
  const furOriginal = planted(ctx, fur, 'PHYSICAL_DAMAGE', 3, [
    { h: 5, type: 'assign' },
    { h: 20, type: 'start' },
  ]);
  planted(ctx, fur, 'PHYSICAL_DAMAGE', 1, [], { duplicateOf: furOriginal });
}

// Offsets (hours from creation) for a ticket that is worked on and resolved.
function workOffsets(r, { reopen, notFixedLog }) {
  const steps = [];
  let t = r.between(0.3, 10);
  steps.push({ type: 'assign', h: t });
  t += r.between(0.5, 20);
  steps.push({ type: 'start', h: t });
  const resolveAt = t + r.between(2, 60);
  if (notFixedLog) steps.push({ type: 'log', h: t + (resolveAt - t) * r.between(0.2, 0.7) });
  t = resolveAt;
  steps.push({ type: 'resolve', h: t });
  if (reopen) {
    t += r.between(6, 48);
    steps.push({ type: 'reopen', h: t, by: r.chance(0.5) ? 'reporter' : 'admin' });
    t += r.between(1, 12);
    steps.push({ type: 'start', h: t });
    t += r.between(2, 36);
    steps.push({ type: 'resolve', h: t });
  }
  return { steps, span: t };
}

// Fills in who does each step and the log details.
function finishSteps(r, plan, steps) {
  const { asset, issueType } = plan;
  return steps.map((step) => {
    const done = { ...step, at: plan.createdAt + step.h * HOUR };
    delete done.h;
    if (step.type === 'start') done.by = r.chance(0.1) ? 'admin' : 'tech';
    if (step.type === 'log') done.log = backgroundLog(r, asset, issueType, 'NOT_FIXED');
    if (step.type === 'resolve') {
      const outcome = r.chance(0.1)
        ? 'NO_FAULT_FOUND'
        : r.pick(['REPAIRED', 'REPAIRED', 'PART_REPLACED']);
      done.log = backgroundLog(r, asset, issueType, outcome);
      done.by = outcome === 'NO_FAULT_FOUND' ? 'admin' : 'tech';
    }
    if (step.type === 'reopen' && step.by === 'admin') done.comment = r.pick(ADMIN_REOPEN_COMMENTS);
    if (step.type === 'reopen' && step.by === 'reporter' && r.chance(0.5)) {
      done.reporterComment = 'Same problem again after one day.';
    }
    return done;
  });
}

// Chooses an asset and an issue type the asset has not had yet, within the window limit.
function pickAsset(ctx, createdAt, countable) {
  const { r } = ctx;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const asset = r.pick(ctx.backgroundAssets);
    const free = ISSUES_BY_PREFIX[asset.prefix].filter((t) => !ctx.usedTypes[asset.id].has(t));
    if (!free.length) continue;
    const inWindow = createdAt >= ctx.now - WINDOW_DAYS * DAY;
    if (countable && inWindow && ctx.windowCount[asset.id] >= MAX_COUNTABLE_IN_WINDOW) continue;
    const issueType = r.pick(free);
    ctx.usedTypes[asset.id].add(issueType);
    if (countable && inWindow) ctx.windowCount[asset.id] += 1;
    return { asset, issueType };
  }
  throw new Error('Seed v2: no free asset left for a background ticket. Lower BACKGROUND_MIX.');
}

function planBackground(ctx) {
  const { r, now } = ctx;
  const start = now - HISTORY_DAYS * DAY;
  const closedPlans = [];

  const kinds = Object.entries(BACKGROUND_MIX).flatMap(([kind, n]) => Array(n).fill(kind));
  let reopenLeft = REOPENED_CLOSED;
  let resolvedReopenLeft = 1;
  let overridesLeft = PRIORITY_OVERRIDES;

  for (const kind of kinds) {
    if (kind === 'CLOSED' || kind === 'RESOLVED') {
      let reopen = false;
      if (kind === 'CLOSED' && reopenLeft > 0 && r.chance(0.12)) reopen = true;
      if (kind === 'RESOLVED' && resolvedReopenLeft > 0 && r.chance(0.2)) reopen = true;
      const { steps, span } = workOffsets(r, { reopen, notFixedLog: r.chance(0.25) });
      let createdAt;
      if (kind === 'CLOSED') {
        const closeAfter = r.between(3, 70);
        steps.push({
          type: 'close',
          h: span + closeAfter,
          by: r.chance(0.6) ? 'reporter' : 'admin',
        });
        const total = (span + closeAfter + 2) * HOUR;
        createdAt = start + r.between(0, 1) * (now - start - total);
      } else {
        createdAt = now - r.between(2, 70) * HOUR - span * HOUR;
      }
      const { asset, issueType } = pickAsset(ctx, createdAt, true);
      const plan = newPlan(ctx, asset, issueType, createdAt);
      plan.steps = finishSteps(r, plan, steps);
      if (reopen && kind === 'CLOSED') reopenLeft -= 1;
      if (reopen && kind === 'RESOLVED') resolvedReopenLeft -= 1;
      if (kind === 'CLOSED') {
        closedPlans.push(plan);
        if (overridesLeft > 0 && r.chance(0.1)) {
          const options = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].filter((p) => p !== plan.priority);
          plan.steps[0].priority = r.pick(options);
          overridesLeft -= 1;
        }
      }
    } else if (kind === 'REJECTED') {
      const createdAt = start + r.between(0, 1) * (now - start - DAY);
      const { asset, issueType } = pickAsset(ctx, createdAt, false);
      const plan = newPlan(ctx, asset, issueType, createdAt);
      plan.steps = [
        {
          type: 'reject',
          at: createdAt + r.between(0.5, 20) * HOUR,
          reason: r.pick(REJECT_REASONS),
        },
      ];
    } else {
      // Open and within its SLA: created less than 75% of the SLA ago, so never overdue.
      const ageFraction = r.between(0.1, 0.7);
      // Priority depends on the asset, so pick it first with a provisional time of "now".
      const { asset, issueType } = pickAsset(ctx, now, true);
      const priority = computePriority(issueType, asset.criticality);
      const slaMs = slaDueAt(priority, new Date(0)).getTime();
      const age = slaMs * ageFraction;
      const createdAt = now - age;
      const plan = newPlan(ctx, asset, issueType, createdAt);
      const steps = [];
      if (kind === 'ASSIGNED')
        steps.push({ type: 'assign', at: createdAt + age * r.between(0.1, 0.5) });
      if (kind === 'IN_PROGRESS') {
        const assignAt = createdAt + age * r.between(0.05, 0.3);
        const startAt = assignAt + (now - assignAt) * r.between(0.1, 0.6);
        steps.push({ type: 'assign', at: assignAt });
        steps.push({ type: 'start', at: startAt, by: 'tech' });
        if (r.chance(0.4)) {
          steps.push({
            type: 'log',
            at: startAt + (now - startAt) * r.between(0.3, 0.9),
            log: backgroundLog(r, asset, issueType, 'NOT_FIXED'),
          });
        }
      }
      plan.steps = steps;
    }
  }

  // Merged reports: a second problem on the same asset, reported while a ticket was open and
  // merged into it by the admin. The issue type differs, so it was never a duplicate candidate.
  let merged = 0;
  for (const target of closedPlans) {
    if (merged === MERGED_COUNT) break;
    const free = ISSUES_BY_PREFIX[target.asset.prefix].filter(
      (t) => !ctx.usedTypes[target.asset.id].has(t),
    );
    if (!free.length || !r.chance(0.3)) continue;
    const firstResolve = target.steps.find((s) => s.type === 'resolve').at;
    const createdAt = target.createdAt + (firstResolve - target.createdAt) * r.between(0.15, 0.5);
    const mergeAt = createdAt + Math.min(r.between(0.5, 4) * HOUR, (firstResolve - createdAt) / 2);
    const issueType = r.pick(free);
    ctx.usedTypes[target.asset.id].add(issueType);
    const plan = newPlan(ctx, target.asset, issueType, createdAt);
    plan.steps = [{ type: 'merge', at: mergeAt, target }];
    merged += 1;
  }
  if (merged !== MERGED_COUNT) throw new Error('Seed v2: could not plan every merged ticket.');

  // Extra reports linked by reporters while a ticket was open.
  const linkable = ctx.plans.filter(
    (p) =>
      !PLANTED_CODES.has(p.asset.assetCode) &&
      p.steps.every((s) => s.type !== 'reject' && s.type !== 'merge'),
  );
  let linked = 0;
  for (const plan of linkable) {
    if (linked === LINKED_REPORTS) break;
    if (!r.chance(0.15)) continue;
    const firstResolve = plan.steps.find((s) => s.type === 'resolve');
    const openUntil = firstResolve ? firstResolve.at : now;
    plan.links.push({
      at: plan.createdAt + (openUntil - plan.createdAt) * r.between(0.1, 0.7),
      description: description(r, plan.asset, plan.issueType),
      reporter: reporter(r),
    });
    linked += 1;
  }
}

// ---------------------------------------------------------------------------------------------
// Simulation: runs each plan through the real state machine and produces the rows.

const PUBLIC_ACTOR = Object.freeze({ type: 'PUBLIC' });

function simulate(plan, ctx, out) {
  const { asset } = plan;
  const tech = ctx.techByDepartment[asset.departmentId];
  if (!tech) throw new Error(`Seed v2: no technician for department of ${asset.assetCode}.`);
  const admin = ctx.admin;
  const actorFor = (by) => (by === 'admin' ? admin : by === 'reporter' ? PUBLIC_ACTOR : tech);

  const t = {
    id: plan.id,
    status: 'SUBMITTED',
    assignedToId: null,
    priority: plan.priority,
    dueAt: slaDueAt(plan.priority, new Date(plan.createdAt)),
    assignedAt: null,
    startedAt: null,
    resolvedAt: null,
    closedAt: null,
    reopenCount: 0,
    rejectionReason: null,
  };
  plan.timeline = [[plan.createdAt, 'SUBMITTED']];
  let lastAt = plan.createdAt;

  const event = (at, actor, fields) => {
    out.events.push({
      seq: out.events.length,
      ticketId: plan.id,
      actorType: actor.type === 'PUBLIC' ? 'PUBLIC' : 'STAFF',
      actorUserId: actor.type === 'PUBLIC' ? null : actor.id,
      fromStatus: null,
      toStatus: null,
      message: null,
      isPublic: false,
      createdAt: new Date(at),
      ...fields,
    });
  };
  const move = (at, action, to, actor, input) => {
    if (at <= lastAt) throw new Error(`Seed v2: steps out of order on ${plan.reference}.`);
    if (at >= ctx.now) throw new Error(`Seed v2: step after "now" on ${plan.reference}.`);
    assertTransition({ ticket: t, action, to, actor, input });
    const from = t.status;
    t.status = to;
    plan.timeline.push([at, to]);
    lastAt = at;
    return from;
  };
  const addLog = (at, actor, details, resolves) => {
    const downtime = t.startedAt ? roundTo((at - t.startedAt.getTime()) / HOUR, 0.5) : null;
    out.logs.push({
      ticketId: plan.id,
      technicianId: actor.id,
      diagnosis: details.diagnosis,
      workPerformed: details.workPerformed,
      outcome: details.outcome,
      partsCost: details.partsCost,
      labourCost: details.labourCost,
      downtimeHours: downtime === null ? null : Math.min(downtime, 9999),
      resolvesTicket: resolves,
      createdAt: new Date(at),
    });
    event(at, actor, {
      type: 'LOG_ADDED',
      message: `Maintenance log added (${details.outcome}).`,
    });
  };

  // Creation: the report, then the CREATED event (reportService).
  out.reports.push({
    ticketId: plan.id,
    assetId: asset.id,
    issueType: plan.issueType,
    description: plan.description,
    ...plan.reporter,
    linkType: 'NEW_TICKET',
    suggestedTicketId: plan.duplicateOf ? plan.duplicateOf.id : null,
    createdAt: new Date(plan.createdAt),
    planKey: plan.key,
  });
  event(plan.createdAt, PUBLIC_ACTOR, {
    type: 'CREATED',
    toStatus: 'SUBMITTED',
    message: 'Report received.',
    isPublic: true,
  });

  const items = [
    ...plan.steps.map((s) => ({ ...s, kind: 'step' })),
    ...plan.links.map((l) => ({ ...l, kind: 'link' })),
  ].sort((a, b) => a.at - b.at);

  for (const step of items) {
    const at = step.at;
    if (step.kind === 'link') {
      if (!OPEN_STATUSES.includes(t.status)) {
        throw new Error(`Seed v2: report linked to a closed ticket ${plan.reference}.`);
      }
      out.reports.push({
        ticketId: plan.id,
        assetId: asset.id,
        issueType: plan.issueType,
        description: step.description,
        ...step.reporter,
        linkType: 'LINKED_BY_REPORTER',
        suggestedTicketId: plan.id,
        createdAt: new Date(at),
        planKey: plan.key,
      });
      event(at, PUBLIC_ACTOR, {
        type: 'REPORT_LINKED',
        message: 'Another report of this problem was added.',
        isPublic: true,
      });
      continue;
    }

    switch (step.type) {
      case 'assign': {
        const input = { technicianId: tech.id };
        if (step.priority) input.priority = step.priority;
        move(at, 'assign', 'ASSIGNED', admin, input);
        t.assignedToId = tech.id;
        t.assignedAt = new Date(at);
        event(at, admin, {
          type: 'ASSIGNED',
          fromStatus: 'SUBMITTED',
          toStatus: 'ASSIGNED',
          message: 'Assigned to a technician.',
          isPublic: true,
        });
        if (step.priority && step.priority !== t.priority) {
          event(at, admin, {
            type: 'PRIORITY_CHANGED',
            message: `Priority ${t.priority} → ${step.priority}.`,
          });
          t.priority = step.priority;
          t.dueAt = slaDueAt(step.priority, new Date(plan.createdAt)); // §14.2, decision 0014
        }
        break;
      }
      case 'start': {
        const actor = actorFor(step.by ?? 'tech');
        move(at, 'start', 'IN_PROGRESS', actor, {});
        t.startedAt = new Date(at);
        event(at, actor, {
          type: 'STATUS_CHANGED',
          fromStatus: 'ASSIGNED',
          toStatus: 'IN_PROGRESS',
          message: 'Work started.',
          isPublic: true,
        });
        break;
      }
      case 'log': {
        if (t.status !== 'IN_PROGRESS') {
          throw new Error(`Seed v2: log on a ticket that is not in progress (${plan.reference}).`);
        }
        if (at <= lastAt || at >= ctx.now) throw new Error(`Seed v2: log out of order.`);
        lastAt = at;
        addLog(at, tech, step.log, false);
        break;
      }
      case 'resolve': {
        const actor = actorFor(step.by ?? 'tech');
        move(at, 'resolve', 'RESOLVED', actor, {
          log: { resolve: true, outcome: step.log.outcome },
        });
        addLog(at, actor, step.log, true);
        t.resolvedAt = new Date(at);
        event(at, actor, {
          type: 'STATUS_CHANGED',
          fromStatus: 'IN_PROGRESS',
          toStatus: 'RESOLVED',
          message: 'Resolved.',
          isPublic: true,
        });
        break;
      }
      case 'close': {
        const actor = actorFor(step.by);
        move(at, 'close', 'CLOSED', actor, {});
        t.closedAt = new Date(at);
        event(at, actor, {
          type: 'STATUS_CHANGED',
          fromStatus: 'RESOLVED',
          toStatus: 'CLOSED',
          message: 'Ticket closed.',
          isPublic: true,
        });
        if (actor === PUBLIC_ACTOR) {
          event(at, actor, {
            type: 'FEEDBACK',
            message: 'Reporter confirmed it is fixed',
            isPublic: true,
          });
        }
        break;
      }
      case 'reopen': {
        const actor = actorFor(step.by);
        const comment =
          actor === PUBLIC_ACTOR ? (step.reporterComment ?? REPORTER_REOPEN_COMMENT) : step.comment;
        move(at, 'reopen', 'ASSIGNED', actor, { comment });
        t.reopenCount += 1;
        t.resolvedAt = null;
        t.dueAt = slaDueAt(t.priority, new Date(at));
        event(at, actor, {
          type: 'REOPENED',
          fromStatus: 'RESOLVED',
          toStatus: 'ASSIGNED',
          message: 'Ticket reopened.',
          isPublic: true,
        });
        if (actor === PUBLIC_ACTOR) {
          event(at, actor, {
            type: 'FEEDBACK',
            message: 'Reporter says it is still broken',
            isPublic: true,
          });
          // The reporter's own words are a staff-only comment; the default is not stored.
          if (step.reporterComment)
            event(at, actor, { type: 'COMMENT', message: step.reporterComment });
        } else {
          event(at, actor, { type: 'COMMENT', message: comment });
        }
        break;
      }
      case 'reject': {
        move(at, 'reject', 'REJECTED', admin, { reason: step.reason });
        t.rejectionReason = step.reason;
        event(at, admin, {
          type: 'STATUS_CHANGED',
          fromStatus: 'SUBMITTED',
          toStatus: 'REJECTED',
          message: `Rejected: ${step.reason}`,
          isPublic: true,
        });
        break;
      }
      case 'merge': {
        const target = step.target;
        move(at, 'merge', 'REJECTED', admin, { targetTicketId: target.id });
        t.rejectionReason = `Duplicate of ${target.reference}`;
        let moved = 0;
        for (const report of out.reports) {
          if (report.ticketId === plan.id) {
            report.ticketId = target.id;
            report.linkType = 'MERGED_BY_ADMIN';
            moved += 1;
          }
        }
        event(at, admin, {
          type: 'MERGED',
          fromStatus: 'SUBMITTED',
          toStatus: 'REJECTED',
          message: `Merged into ${target.reference}.`,
          isPublic: true,
        });
        out.events.push({
          ...out.events[out.events.length - 1],
          seq: out.events.length,
          ticketId: target.id,
          type: 'REPORT_LINKED',
          fromStatus: null,
          toStatus: null,
          message: `${moved} report${moved === 1 ? '' : 's'} merged from ${plan.reference}.`,
        });
        plan.mergedInto = { target, at };
        break;
      }
      default:
        throw new Error(`Seed v2: unknown step ${step.type}.`);
    }
  }

  out.tickets.push({
    id: plan.id,
    reference: plan.reference,
    assetId: asset.id,
    departmentId: asset.departmentId,
    issueType: plan.issueType,
    title: `${asset.typeName} – ${ISSUE_LABELS[plan.issueType]}`,
    priority: t.priority,
    status: t.status,
    assignedToId: t.assignedToId,
    possibleDuplicateOfId: plan.duplicateOf ? plan.duplicateOf.id : null,
    rejectionReason: t.rejectionReason,
    dueAt: t.dueAt,
    assignedAt: t.assignedAt,
    startedAt: t.startedAt,
    resolvedAt: t.resolvedAt,
    closedAt: t.closedAt,
    reopenCount: t.reopenCount,
    createdAt: new Date(plan.createdAt),
    updatedAt: new Date(Math.max(lastAt, ...plan.links.map((l) => l.at))),
  });
}

function statusAt(plan, at) {
  let status = null;
  for (const [time, s] of plan.timeline) if (time <= at) status = s;
  return status;
}

// Cross-ticket rules the per-ticket simulation cannot see.
function checkCrossTicketRules(plans) {
  const problems = [];
  for (const plan of plans) {
    const openSame = plans.filter(
      (o) =>
        o !== plan &&
        o.asset.id === plan.asset.id &&
        o.issueType === plan.issueType &&
        o.createdAt < plan.createdAt &&
        OPEN_STATUSES.includes(statusAt(o, plan.createdAt)),
    );
    if (plan.duplicateOf) {
      if (!openSame.includes(plan.duplicateOf)) {
        problems.push(`${plan.reference}: its possible-duplicate target was not open`);
      }
    } else if (openSame.length) {
      problems.push(
        `${plan.reference}: created while ${openSame[0].reference} was open (missed duplicate)`,
      );
    }
    if (plan.mergedInto) {
      const { target, at } = plan.mergedInto;
      if (!OPEN_STATUSES.includes(statusAt(target, at)) || target.asset.id !== plan.asset.id) {
        problems.push(
          `${plan.reference}: merged into a ticket that was not open on the same asset`,
        );
      }
    }
  }
  if (problems.length) throw new Error(`Seed v2 consistency problems:\n  ${problems.join('\n  ')}`);
}

// ---------------------------------------------------------------------------------------------
// Outcome check: runs the real intelligence services on the planned history.

export function assetOutcomes(history, assets, now) {
  const ticketsByAsset = new Map(assets.map((a) => [a.id, []]));
  const assetOfTicket = new Map();
  for (const t of history.tickets) {
    ticketsByAsset.get(t.assetId)?.push(t);
    assetOfTicket.set(t.id, t.assetId);
  }
  const logsByAsset = new Map(assets.map((a) => [a.id, []]));
  for (const l of history.logs) logsByAsset.get(assetOfTicket.get(l.ticketId))?.push(l);

  return assets.map((asset) => {
    const tickets = ticketsByAsset.get(asset.id);
    return {
      asset,
      risk: score({ criticality: asset.criticality, tickets, now }),
      recurrence: evaluate(tickets, now),
      cost: repairVsReplace({
        logs: logsByAsset.get(asset.id),
        replacementCost: asset.replacementCost,
      }),
    };
  });
}

function sameSet(a, b) {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

export function checkOutcomes(history, assets, now) {
  const problems = [];
  const outcomes = assetOutcomes(history, assets, now);
  const byCode = Object.fromEntries(outcomes.map((o) => [o.asset.assetCode, o]));

  const ac = byCode[PLANTED.highRiskAc].risk;
  if (ac.score !== 93 || ac.band !== 'High' || ac.reasons.length !== 4) {
    problems.push(
      `${PLANTED.highRiskAc} scores ${ac.score} ${ac.band} with ${ac.reasons.length} reasons, expected 93 High with 4`,
    );
  }
  if (byCode[PLANTED.moderateProjector].risk.band !== 'Moderate') {
    problems.push(`${PLANTED.moderateProjector} is not Moderate`);
  }
  const high = outcomes.filter((o) => o.risk.band === 'High').map((o) => o.asset.assetCode);
  if (!sameSet(high, [PLANTED.highRiskAc])) problems.push(`High-risk assets: ${high.join(', ')}`);
  const flagged = outcomes.filter((o) => o.recurrence.flagged).map((o) => o.asset.assetCode);
  if (!sameSet(flagged, [PLANTED.highRiskAc, PLANTED.replaceFan])) {
    problems.push(`Repeat failures: ${flagged.join(', ')}`);
  }
  const review = outcomes.filter((o) => o.cost.flag === 'REVIEW').map((o) => o.asset.assetCode);
  if (!sameSet(review, [PLANTED.replaceFan]))
    problems.push(`Review for replacement: ${review.join(', ')}`);

  const codeOf = Object.fromEntries(assets.map((a) => [a.id, a.assetCode]));
  const overdue = history.tickets.filter(
    (t) => OPEN_STATUSES.includes(t.status) && t.dueAt.getTime() < now,
  );
  if (
    !sameSet(
      overdue.map((t) => codeOf[t.assetId]),
      PLANTED.overdue,
    )
  ) {
    problems.push(`Overdue tickets: ${overdue.map((t) => t.reference).join(', ')}`);
  }
  const badges = history.tickets.filter((t) => t.possibleDuplicateOfId !== null);
  if (badges.length !== 2) problems.push(`${badges.length} possible-duplicate badges, expected 2`);
  for (const status of ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED']) {
    if (!history.tickets.some((t) => t.status === status)) problems.push(`No ${status} ticket`);
  }

  if (problems.length)
    throw new Error(`Seed v2 planted cases do not hold:\n  ${problems.join('\n  ')}`);
  return outcomes;
}

// ---------------------------------------------------------------------------------------------
// Public API.

// Pure: the whole history for `now` and the seeded master data. Throws if anything is off.
export function buildHistory(nowInput, master) {
  const now = new Date(nowInput).getTime();
  if (Number.isNaN(now)) throw new Error('Seed v2: "now" must be a valid date.');

  const ctx = {
    now,
    r: makeRandom(SEED_KEY),
    plans: [],
    admin: master.admin,
    techByDepartment: master.techByDepartment,
    assetByCode: Object.fromEntries(master.assets.map((a) => [a.assetCode, a])),
    backgroundAssets: master.assets.filter((a) => !PLANTED_CODES.has(a.assetCode)),
    usedTypes: Object.fromEntries(master.assets.map((a) => [a.id, new Set()])),
    windowCount: Object.fromEntries(master.assets.map((a) => [a.id, 0])),
  };

  planPlantedCases(ctx);
  planBackground(ctx);

  // Ids and references in creation order, as the app would have given them.
  const plans = [...ctx.plans].sort((a, b) => a.createdAt - b.createdAt || a.key - b.key);
  plans.forEach((plan, index) => {
    plan.id = index + 1;
    plan.reference = reference(plan.id, plan.createdAt);
    if (plan.createdAt < now - HISTORY_DAYS * DAY) throw new Error('Seed v2: ticket too old.');
  });

  const out = { tickets: [], reports: [], logs: [], events: [] };
  for (const plan of plans) simulate(plan, ctx, out);
  checkCrossTicketRules(plans);

  const byTime = (a, b) => a.createdAt - b.createdAt;
  out.tickets.sort((a, b) => a.id - b.id);
  const nextCode = trackingCodes();
  const reports = out.reports
    .sort((a, b) => byTime(a, b) || a.planKey - b.planKey)
    .map((row, i) => {
      const copy = { id: i + 1, trackingCode: nextCode(), photoPath: null, ...row };
      delete copy.planKey;
      return copy;
    });
  const logs = out.logs.sort(byTime).map((row, i) => ({ id: i + 1, ...row }));
  const events = out.events
    .sort((a, b) => byTime(a, b) || a.seq - b.seq)
    .map((row, i) => {
      const copy = { id: i + 1, ...row };
      delete copy.seq;
      return copy;
    });

  // Asset side effects of the history: UNDER_MAINTENANCE while a ticket is IN_PROGRESS, and
  // lastServicedAt = the latest repair (the resolve side effect), never earlier than seed v1's.
  const assets = master.assets.map((asset) => {
    const own = out.tickets.filter((t) => t.assetId === asset.id);
    const repairs = own.filter((t) => t.resolvedAt).map((t) => t.resolvedAt.getTime());
    const base = asset.baseLastServicedAt ? asset.baseLastServicedAt.getTime() : null;
    const latest = Math.max(...repairs, base ?? -Infinity);
    return {
      id: asset.id,
      status: own.some((t) => t.status === 'IN_PROGRESS') ? 'UNDER_MAINTENANCE' : 'OPERATIONAL',
      lastServicedAt: Number.isFinite(latest) ? new Date(latest) : null,
    };
  });

  const history = { tickets: out.tickets, reports, logs, events, assets };
  checkOutcomes(history, master.assets, now);
  return history;
}

// Reads the seed v1 rows the history is built on. Only seeded assets and accounts are used, so
// rows made by hand in the app do not change the result.
export async function loadMasterData(client) {
  const { assets: planned } = buildLocations();
  const codes = planned.map((a) => a.assetCode);
  const rows = await client.asset.findMany({
    where: { assetCode: { in: codes } },
    select: {
      id: true,
      assetCode: true,
      criticality: true,
      replacementCost: true,
      assetType: { select: { name: true, codePrefix: true, departmentId: true } },
    },
  });
  if (rows.length !== codes.length) {
    throw new Error('Run seed v1 first: some seeded assets are missing.');
  }
  const baseByCode = Object.fromEntries(planned.map((a) => [a.assetCode, a.lastServicedAt]));
  const assets = rows
    .map((row) => ({
      id: row.id,
      assetCode: row.assetCode,
      criticality: row.criticality,
      replacementCost: Number(row.replacementCost),
      prefix: row.assetType.codePrefix,
      typeName: row.assetType.name,
      departmentId: row.assetType.departmentId,
      baseLastServicedAt: baseByCode[row.assetCode],
    }))
    .sort((a, b) => (a.assetCode < b.assetCode ? -1 : a.assetCode > b.assetCode ? 1 : 0));

  const users = await client.user.findMany({
    where: { email: { in: USERS.map((u) => u.email) } },
    select: { id: true, email: true, role: true, departmentId: true },
  });
  const admin = users.find((u) => u.email === 'admin@campus.test');
  if (!admin || users.length !== USERS.length) throw new Error('Run seed v1 first: users missing.');
  const techByDepartment = Object.fromEntries(
    users.filter((u) => u.role === 'TECHNICIAN').map((u) => [u.departmentId, u]),
  );
  return { assets, admin, techByDepartment };
}

const HISTORY_TABLES = ['tickets', 'reports', 'maintenance_logs', 'ticket_events'];

// Replaces all ticket history in the connected database with the seeded history.
export async function seedHistory(client, { now = new Date(), log = console.log } = {}) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is "production".');
  }
  const master = await loadMasterData(client);
  const history = buildHistory(now, master);

  const [{ current_database: database }] = await client.$queryRaw`SELECT current_database()`;
  log(
    `WARNING: seed v2 replaces ALL ticket history (tickets, reports, maintenance logs, events) in database "${database}".`,
  );

  await client.$transaction(
    async (tx) => {
      await tx.$executeRaw`TRUNCATE TABLE "ticket_events", "maintenance_logs", "reports", "tickets" RESTART IDENTITY`;
      await tx.ticket.createMany({ data: history.tickets });
      await tx.report.createMany({ data: history.reports });
      await tx.maintenanceLog.createMany({ data: history.logs });
      await tx.ticketEvent.createMany({ data: history.events });
      // Rows were written with explicit ids, so move each id sequence past them.
      for (const table of HISTORY_TABLES) {
        // Unsafe is OK here: the table names are the fixed list above.
        await tx.$queryRawUnsafe(
          `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), (SELECT MAX(id) FROM "${table}"))`,
        );
      }
      for (const { id, status, lastServicedAt } of history.assets) {
        await tx.asset.update({ where: { id }, data: { status, lastServicedAt } });
      }
    },
    { timeout: 60000, maxWait: 20000 },
  );

  const byStatus = {};
  for (const t of history.tickets) byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
  return {
    database,
    tickets: history.tickets.length,
    reports: history.reports.length,
    logs: history.logs.length,
    events: history.events.length,
    byStatus,
  };
}
