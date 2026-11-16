// Display labels for the IssueType enum, used in ticket titles ("<asset type> – <issue label>").
// Labels only, not rules, so they live here and not in config/rules.js.
export const ISSUE_LABELS = Object.freeze({
  NOT_WORKING: 'Not working',
  POOR_PERFORMANCE: 'Poor performance',
  NOISE_OR_SMELL: 'Noise or smell',
  PHYSICAL_DAMAGE: 'Physical damage',
  ELECTRICAL_HAZARD: 'Electrical hazard',
  WATER_LEAK: 'Water leak',
  OTHER: 'Other',
});
