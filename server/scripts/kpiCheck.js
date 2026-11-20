// npm run kpi:check [-- --from YYYY-MM-DD --to YYYY-MM-DD]
// Prints the dashboard KPIs (SDLC §18.3) and the 12-week trend for the database in DATABASE_URL,
// for the KPI reconciliation sheet (§18.5). Read-only. It calls the same service functions as
// GET /api/analytics/overview and /trend, so the numbers always match the API.
import { parseArgs } from 'node:util';
import { prisma } from '../src/lib/prisma.js';
import { getOverview, getTrend } from '../src/services/analyticsService.js';
import { istDate, IST_OFFSET_MS, TREND_WEEKS } from '../src/services/kpiService.js';
import { overviewQuerySchema } from '../src/validators/analytics.js';

const pct = (rate) => (rate === null ? '—' : `${(rate * 100).toFixed(1)}%`);
const rupees = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const istTime = (date) => new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
const line = (label, value) => console.log(`  ${label.padEnd(28, '.')} ${value}`);

async function main() {
  const { values } = parseArgs({
    options: { from: { type: 'string' }, to: { type: 'string' } },
  });
  const parsed = overviewQuerySchema.safeParse(values);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      console.error(`--${issue.path.join('.')}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  const now = new Date();
  const [{ current_database: database }] = await prisma.$queryRaw`SELECT current_database()`;
  const { period, kpis } = await getOverview(parsed.data, now);
  const { weeks } = await getTrend(TREND_WEEKS.default, now);

  console.log(`KPI check: database "${database}", run at ${istDate(now)} ${istTime(now)} IST`);
  console.log(`Period: ${period.from} to ${period.to} (IST, both days included)`);
  console.log('');
  console.log('Right now (the period does not apply)');
  line('Open tickets', kpis.openTickets);
  line('Overdue tickets', kpis.overdueTickets);
  line('Repeat-failure assets', kpis.repeatFailureAssets);
  console.log('');
  console.log('In the period');
  const { slaMetRate: sla, reopenRate: reopen, maintenanceSpend: spend } = kpis;
  line(
    'Mean time to resolve',
    kpis.meanTimeToResolveHours === null
      ? '— (no tickets resolved)'
      : `${kpis.meanTimeToResolveHours} h over ${sla.resolved} resolved tickets`,
  );
  line('SLA met rate', `${sla.met} / ${sla.resolved} = ${pct(sla.rate)}`);
  line('Reopen rate', `${reopen.reopened} / ${reopen.resolved} = ${pct(reopen.rate)}`);
  line('Duplicate reports linked', kpis.duplicateReportsLinked);
  line(
    'Maintenance spend',
    `₹${rupees.format(spend.total)} from ${spend.logCount} logs, ${spend.logsMissingCost} missing cost`,
  );
  console.log('');
  console.log(`Weekly trend, last ${weeks.length} weeks (Monday–Sunday, IST; REJECTED left out)`);
  console.log('  Week of      Created  Resolved');
  for (const week of weeks) {
    console.log(
      `  ${week.weekStart}  ${String(week.created).padStart(7)}  ${String(week.resolved).padStart(8)}`,
    );
  }
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
