import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import FiberNewOutlined from '@mui/icons-material/FiberNewOutlined';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import {
  Box,
  Button,
  Card,
  CardContent,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ThemeProvider,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AnimatedCheck from '../components/AnimatedCheck.jsx';
import { ApiStatusChip, DemoDataLabel } from '../components/AppFooter.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import PriorityChip, { PRIORITY_META } from '../components/PriorityChip.jsx';
import RiskGauge from '../components/RiskGauge.jsx';
import {
  CardSkeleton,
  ListSkeleton,
  StatCardSkeleton,
  TableSkeleton,
} from '../components/Skeletons.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusChip, { STATUS_META } from '../components/StatusChip.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import Timeline from '../components/Timeline.jsx';
import { useThemeSettings } from '../context/ThemeSettings.jsx';
import { createAppTheme, variants } from '../theme.js';

// Living preview of the design system. Every component from docs/DESIGN.md appears here.
// Open at /styleguide (not linked from the sidebar).

// --- sample data (demo only) ---

const RISK_EXAMPLE = {
  score: 93,
  factors: [
    { key: 'F', label: 'Failure frequency', weight: 0.35, value: 100 },
    { key: 'S', label: 'Criticality', weight: 0.25, value: 100 },
    { key: 'P', label: 'Recurrence after repair', weight: 0.2, value: 100 },
    { key: 'D', label: 'Downtime', weight: 0.2, value: 64.3 },
  ],
  reasons: [
    '4 tickets in the last 90 days',
    'Criticality is HIGH',
    'Failed again within 14 days of a repair',
    '9 open days in total in the last 90 days',
  ],
};

const TIMELINE = [
  {
    id: 1,
    title: 'Report submitted',
    description: 'AC not cooling, makes a rattling noise.',
    time: '3 Nov, 09:12',
    actor: 'Public reporter',
    icon: <FiberNewOutlined />,
    tone: 'info',
  },
  {
    id: 2,
    title: 'Assigned to R. Sharma',
    time: '3 Nov, 09:40',
    actor: 'Admin',
    icon: <AssignmentIndOutlined />,
    tone: 'primary',
  },
  {
    id: 3,
    title: 'Work started',
    time: '3 Nov, 14:05',
    actor: 'R. Sharma',
    icon: <BuildOutlined />,
    tone: 'warning',
  },
  {
    id: 4,
    title: 'Resolved: compressor capacitor replaced',
    description: 'Part cost ₹850. Unit tested for 20 minutes.',
    time: '4 Nov, 11:30',
    actor: 'R. Sharma',
    icon: <TaskAltRounded />,
    tone: 'success',
  },
];

const TABLE_ROWS = [
  {
    ref: 'SC-1042',
    asset: 'AC-32-204-01',
    room: '32-204',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    due: '2 h overdue',
    overdue: true,
  },
  {
    ref: 'SC-1041',
    asset: 'PR-33-101-02',
    room: '33-101',
    status: 'ASSIGNED',
    priority: 'HIGH',
    due: 'Due in 5 h',
    overdue: false,
  },
  {
    ref: 'SC-1039',
    asset: 'TP-32-G01-01',
    room: '32-G01',
    status: 'SUBMITTED',
    priority: 'MEDIUM',
    due: 'Due tomorrow',
    overdue: false,
  },
  {
    ref: 'SC-1035',
    asset: 'FN-33-210-03',
    room: '33-210',
    status: 'RESOLVED',
    priority: 'LOW',
    due: '—',
    overdue: false,
  },
];

// --- layout helpers ---

function Section({ title, description, children }) {
  return (
    <Box component="section" sx={{ mb: 5 }}>
      <Typography variant="h5" component="h2" sx={{ mb: 0.5 }}>
        {title}
      </Typography>
      {description && (
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
          {description}
        </Typography>
      )}
      {!description && <Box sx={{ mb: 2 }} />}
      {children}
    </Box>
  );
}

function Swatch({ name, value, fg }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box
        sx={{
          height: 56,
          borderRadius: 1.5,
          bgcolor: value,
          color: fg,
          border: 1,
          borderColor: 'divider',
          display: 'grid',
          placeItems: 'center',
          fontWeight: 700,
          fontSize: '0.875rem',
        }}
      >
        {fg ? 'Aa' : null}
      </Box>
      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mt: 0.5 }}>
        {name}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
        {value}
      </Typography>
    </Box>
  );
}

function Grid({ min = 220, children }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`,
      }}
    >
      {children}
    </Box>
  );
}

// --- the showcase (rendered once, or twice for side-by-side) ---

function Showcase() {
  const theme = useTheme();
  const { palette } = theme;
  const [dialog, setDialog] = useState(null);
  const [checkKey, setCheckKey] = useState(0);
  const [issue, setIssue] = useState('NOT_WORKING');

  return (
    <Box>
      <Section title="Colour tokens" description="Every colour on screen comes from these tokens.">
        <Grid min={110}>
          <Swatch name="Primary" value={palette.primary.main} fg={palette.primary.contrastText} />
          <Swatch
            name="Accent"
            value={palette.secondary.main}
            fg={palette.secondary.contrastText}
          />
          <Swatch name="Background" value={palette.background.default} />
          <Swatch name="Surface" value={palette.background.paper} />
          <Swatch name="Text" value={palette.text.primary} />
          <Swatch name="Text secondary" value={palette.text.secondary} />
          <Swatch name="Border" value={palette.divider} />
          <Swatch name="Success" value={palette.success.main} fg={palette.success.contrastText} />
          <Swatch name="Warning" value={palette.warning.main} fg={palette.warning.contrastText} />
          <Swatch name="Danger" value={palette.error.main} fg={palette.error.contrastText} />
          <Swatch name="Info" value={palette.info.main} fg={palette.info.contrastText} />
        </Grid>
      </Section>

      <Section title="Typography" description="Plus Jakarta Sans. KPI numbers use tabular figures.">
        <Card>
          <CardContent>
            <Stack spacing={1}>
              <Typography
                variant="h1"
                component="p"
                sx={{ fontSize: { xs: '2rem', md: '2.5rem' } }}
              >
                Heading 1
              </Typography>
              <Typography variant="h3" component="p">
                Heading 3
              </Typography>
              <Typography variant="h5" component="p">
                Heading 5
              </Typography>
              <Typography variant="overline" component="p" color="primary">
                Overline label
              </Typography>
              <Typography>
                Body text: the quick brown fox reports a broken projector in room 32-204.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Secondary text for hints, captions and supporting detail.
              </Typography>
              <Typography
                sx={{ fontSize: '2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}
              >
                1,204 · 87.5% · 3.2 h
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      </Section>

      <Section title="PageHeader">
        <Card>
          <CardContent>
            <PageHeader
              component="p"
              eyebrow="Admin"
              title="Ticket queue"
              subtitle="Every open ticket, sorted by due time."
              actions={
                <>
                  <Button variant="outlined" color="inherit">
                    Export
                  </Button>
                  <Button variant="contained" startIcon={<AddRounded />}>
                    New ticket
                  </Button>
                </>
              }
            />
          </CardContent>
        </Card>
      </Section>

      <Section
        title="Buttons and inputs"
        description="Buttons have press feedback (a small scale-down)."
      >
        <Card>
          <CardContent>
            <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', rowGap: 1.5, mb: 3 }}>
              <Button variant="contained">Primary</Button>
              <Button variant="contained" color="secondary">
                Accent
              </Button>
              <Button variant="outlined" color="inherit">
                Outlined
              </Button>
              <Button>Text button</Button>
              <Button variant="contained" color="error" startIcon={<DeleteOutlineRounded />}>
                Delete
              </Button>
              <Button variant="contained" disabled>
                Disabled
              </Button>
              <Button variant="contained" size="large">
                Large (touch)
              </Button>
              <ThemeToggle />
            </Stack>
            <Grid min={200}>
              <TextField label="Asset code" placeholder="AC-32-204-01" />
              <TextField label="Email (optional)" helperText="Only used to send updates." />
              <TextField label="Description" error helperText="Please describe the problem." />
              <TextField
                select
                label="Issue type"
                value={issue}
                onChange={(e) => setIssue(e.target.value)}
              >
                <MenuItem value="NOT_WORKING">Not working</MenuItem>
                <MenuItem value="WATER_LEAK">Water leak</MenuItem>
                <MenuItem value="ELECTRICAL_HAZARD">Electrical hazard</MenuItem>
              </TextField>
            </Grid>
          </CardContent>
        </Card>
      </Section>

      <Section
        title="StatusChip and PriorityChip"
        description="Every chip has an icon and text, never colour alone."
      >
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                {Object.keys(STATUS_META).map((status) => (
                  <StatusChip key={status} status={status} />
                ))}
              </Stack>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                {Object.keys(PRIORITY_META).map((priority) => (
                  <PriorityChip key={priority} priority={priority} />
                ))}
              </Stack>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                <DemoDataLabel />
                <ApiStatusChip />
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Section>

      <Section title="StatCard" description="KPI numbers count up on load; cards lift on hover.">
        <Grid min={200}>
          <StatCard
            icon={<ConfirmationNumberOutlined />}
            label="Open tickets"
            value={128}
            trend={{ direction: 'up', value: '+12%', label: 'vs last week', goodWhen: 'down' }}
          />
          <StatCard
            icon={<TimerOutlined />}
            label="Overdue"
            value={7}
            tone="danger"
            trend={{ direction: 'down', value: '−3', label: 'vs last week', goodWhen: 'down' }}
          />
          <StatCard
            icon={<ScheduleRounded />}
            label="Avg. time to resolve"
            value={18.4}
            decimals={1}
            suffix=" h"
            tone="accent"
            trend={{ direction: 'flat', value: '0%', label: 'no change' }}
          />
          <StatCard
            icon={<TaskAltRounded />}
            label="Fixed first time"
            value={87.5}
            decimals={1}
            suffix="%"
            tone="success"
            trend={{ direction: 'up', value: '+2.1 pts', label: 'vs last month' }}
          />
        </Grid>
      </Section>

      <Section
        title="RiskGauge"
        description="SDLC 14.5 worked example: AC-32-204-01 scores 93, High."
      >
        <Card>
          <CardContent sx={{ p: 3 }}>
            <RiskGauge {...RISK_EXAMPLE} />
          </CardContent>
        </Card>
        <Grid min={180}>
          <Box sx={{ mt: 2 }}>
            <RiskGauge score={42} />
          </Box>
          <Box sx={{ mt: 2 }}>
            <RiskGauge score={12} />
          </Box>
        </Grid>
      </Section>

      <Section title="Timeline">
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Timeline items={TIMELINE} aria-label="Ticket SC-1042 history" />
          </CardContent>
        </Card>
      </Section>

      <Section
        title="Table pattern"
        description="Sticky header, row hover, chips, and overdue rows marked with an icon and text."
      >
        <Card>
          <TableContainer sx={{ maxHeight: 320 }}>
            <Table stickyHeader size="small" aria-label="Example ticket table">
              <TableHead>
                <TableRow>
                  <TableCell>Reference</TableCell>
                  <TableCell>Asset</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Priority</TableCell>
                  <TableCell>Due</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {TABLE_ROWS.map((row) => (
                  <TableRow hover key={row.ref}>
                    <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{row.ref}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {row.asset}
                      <Typography variant="caption" color="text.secondary" component="div">
                        Room {row.room}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <StatusChip status={row.status} />
                    </TableCell>
                    <TableCell>
                      <PriorityChip priority={row.priority} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {row.overdue ? (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{
                            alignItems: 'center',
                            color: palette.tone.danger.fg,
                            fontWeight: 700,
                          }}
                        >
                          <WarningAmberRounded sx={{ fontSize: 18 }} aria-hidden />
                          <span>{row.due}</span>
                        </Stack>
                      ) : (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{ alignItems: 'center', color: 'text.secondary' }}
                        >
                          <AccessTimeRounded sx={{ fontSize: 18 }} aria-hidden />
                          <span>{row.due}</span>
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Section>

      <Section title="EmptyState" description="Every list has one. Four simple illustrations.">
        <Grid min={240}>
          <Card>
            <EmptyState title="No tickets yet" description="New reports will show up here." />
          </Card>
          <Card>
            <EmptyState
              illustration="search"
              title="No matching assets"
              description="Try a room number such as 32-204."
              action={
                <Button variant="outlined" color="inherit">
                  Clear filters
                </Button>
              }
            />
          </Card>
          <Card>
            <EmptyState illustration="lost" title="Page not found" />
          </Card>
          <Card>
            <EmptyState illustration="construction" title="Coming soon" />
          </Card>
        </Grid>
      </Section>

      <Section title="Skeleton loaders" description="Loading is never a blank page.">
        <Stack spacing={2}>
          <StatCardSkeleton />
          <CardSkeleton />
          <Grid min={280}>
            <Card>
              <CardContent>
                <ListSkeleton rows={3} />
              </CardContent>
            </Card>
            <TableSkeleton rows={3} columns={4} />
          </Grid>
        </Stack>
      </Section>

      <Section title="ConfirmDialog and AnimatedCheck">
        <Card>
          <CardContent>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={3}
              sx={{ alignItems: { xs: 'flex-start', sm: 'center' } }}
            >
              <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', rowGap: 1.5 }}>
                <Button variant="outlined" color="inherit" onClick={() => setDialog('primary')}>
                  Open confirm
                </Button>
                <Button variant="outlined" color="error" onClick={() => setDialog('danger')}>
                  Open danger confirm
                </Button>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <AnimatedCheck key={checkKey} />
                <Tooltip title="Replay animation">
                  <IconButton
                    aria-label="Replay check animation"
                    onClick={() => setCheckKey((k) => k + 1)}
                  >
                    <ReplayRounded />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
        <ConfirmDialog
          open={dialog !== null}
          tone={dialog === 'danger' ? 'danger' : 'primary'}
          title={dialog === 'danger' ? 'Reject this ticket?' : 'Assign to R. Sharma?'}
          message={
            dialog === 'danger'
              ? 'The reporter will see the ticket as Rejected. This cannot be undone.'
              : 'The technician will see this job in My jobs straight away.'
          }
          confirmLabel={dialog === 'danger' ? 'Reject' : 'Assign'}
          onConfirm={() => setDialog(null)}
          onCancel={() => setDialog(null)}
        />
      </Section>

      <Section
        title="Shells"
        description="PublicShell and StaffShell wrap real pages; open one to see it."
      >
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5 }}>
          <Button
            component={RouterLink}
            to="/"
            variant="outlined"
            color="inherit"
            endIcon={<OpenInNewRounded />}
          >
            Landing page (PublicShell)
          </Button>
          <Button
            component={RouterLink}
            to="/find"
            variant="outlined"
            color="inherit"
            endIcon={<OpenInNewRounded />}
          >
            Find asset (PublicShell)
          </Button>
          <Button
            component={RouterLink}
            to="/admin"
            variant="outlined"
            color="inherit"
            endIcon={<OpenInNewRounded />}
          >
            Dashboard (StaffShell)
          </Button>
          <Button
            component={RouterLink}
            to="/no-such-page"
            variant="outlined"
            color="inherit"
            endIcon={<OpenInNewRounded />}
          >
            Page not found
          </Button>
        </Stack>
      </Section>
    </Box>
  );
}

function ThemedPanel({ mode, variant }) {
  const theme = useMemo(() => createAppTheme({ mode, variant }), [mode, variant]);
  return (
    <ThemeProvider theme={theme}>
      <Box
        sx={{
          bgcolor: 'background.default',
          color: 'text.primary',
          border: 1,
          borderColor: 'divider',
          borderRadius: `${theme.app.radius.card}px`,
          p: { xs: 2, md: 3 },
          minWidth: 0,
        }}
      >
        <Typography variant="overline" color="text.secondary" component="p" sx={{ mb: 2 }}>
          {mode === 'dark' ? 'Dark mode' : 'Light mode'}
        </Typography>
        <Showcase />
      </Box>
    </ThemeProvider>
  );
}

export default function StyleguidePage() {
  const { variant, setVariant, modePreference, setModePreference } = useThemeSettings();
  const [layout, setLayout] = useState('single');
  const narrow = useMediaQuery((theme) => theme.breakpoints.down('sm'), { noSsr: true });

  return (
    <>
      <PageHeader
        eyebrow="Design system"
        title="Styleguide"
        subtitle="Every shared component in the current theme. Switch the colour variant to compare; the choice applies to the whole app."
      />

      <Card sx={{ mb: 4 }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="subtitle2" component="h2" id="variant-label" sx={{ mb: 1 }}>
                Colour variant
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={variant}
                onChange={(_, value) => value && setVariant(value)}
                aria-labelledby="variant-label"
                orientation={narrow ? 'vertical' : 'horizontal'}
              >
                {Object.entries(variants).map(([key, v]) => (
                  <ToggleButton key={key} value={key} sx={{ gap: 1, px: 2 }}>
                    <Box
                      aria-hidden
                      sx={{
                        display: 'flex',
                        borderRadius: 999,
                        overflow: 'hidden',
                        border: 1,
                        borderColor: 'divider',
                      }}
                    >
                      <Box sx={{ width: 14, height: 14, bgcolor: v.light.primary }} />
                      <Box sx={{ width: 14, height: 14, bgcolor: v.light.accent }} />
                      <Box sx={{ width: 14, height: 14, bgcolor: v.dark.bg }} />
                    </Box>
                    {v.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {variants[variant].description}
              </Typography>
            </Box>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5}>
              <Box>
                <Typography variant="subtitle2" component="h2" id="mode-label" sx={{ mb: 1 }}>
                  Mode
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={modePreference}
                  onChange={(_, value) => value && setModePreference(value)}
                  aria-labelledby="mode-label"
                >
                  <ToggleButton value="system">System</ToggleButton>
                  <ToggleButton value="light">Light</ToggleButton>
                  <ToggleButton value="dark">Dark</ToggleButton>
                </ToggleButtonGroup>
              </Box>
              <Box>
                <Typography variant="subtitle2" component="h2" id="layout-label" sx={{ mb: 1 }}>
                  Preview
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={layout}
                  onChange={(_, value) => value && setLayout(value)}
                  aria-labelledby="layout-label"
                >
                  <ToggleButton value="single">Current mode</ToggleButton>
                  <ToggleButton value="both">Light and dark side by side</ToggleButton>
                </ToggleButtonGroup>
              </Box>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {layout === 'single' ? (
        <Showcase />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
            alignItems: 'start',
          }}
        >
          <ThemedPanel mode="light" variant={variant} />
          <ThemedPanel mode="dark" variant={variant} />
        </Box>
      )}
    </>
  );
}
