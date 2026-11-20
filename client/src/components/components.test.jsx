import { fireEvent, screen } from '@testing-library/react';
import { MotionConfig } from 'motion/react';
import { describe, expect, it, vi } from 'vitest';
import apiClient from '../api/client.js';
import { MODE_KEY, useThemeSettings } from '../context/ThemeSettings.jsx';
import { renderWithTheme } from '../test/renderApp.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import EmptyState from './EmptyState.jsx';
import PageHeader from './PageHeader.jsx';
import PriorityChip from './PriorityChip.jsx';
import RiskGauge, { riskBand } from './RiskGauge.jsx';
import StatCard from './StatCard.jsx';
import StatusChip from './StatusChip.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import Timeline from './Timeline.jsx';

function ModeProbe() {
  const { mode } = useThemeSettings();
  return <span data-testid="mode">{mode}</span>;
}

describe('ThemeToggle', () => {
  it('switches light → dark → light and remembers the choice', () => {
    renderWithTheme(
      <>
        <ThemeToggle />
        <ModeProbe />
      </>,
    );
    expect(screen.getByTestId('mode')).toHaveTextContent('light');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
    expect(window.localStorage.getItem(MODE_KEY)).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(screen.getByTestId('mode')).toHaveTextContent('light');
    expect(window.localStorage.getItem(MODE_KEY)).toBe('light');
  });

  it('starts from the remembered choice', () => {
    window.localStorage.setItem(MODE_KEY, 'dark');
    renderWithTheme(<ModeProbe />);
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
  });

  it('follows the system setting when nothing is remembered', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query.includes('prefers-color-scheme: dark'),
      media: query,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    }));
    renderWithTheme(<ModeProbe />);
    expect(screen.getByTestId('mode')).toHaveTextContent('dark');
  });
});

describe('StatusChip and PriorityChip', () => {
  it.each([
    ['SUBMITTED', 'Submitted'],
    ['ASSIGNED', 'Assigned'],
    ['IN_PROGRESS', 'In progress'],
    ['RESOLVED', 'Resolved'],
    ['CLOSED', 'Closed'],
    ['REJECTED', 'Rejected'],
  ])('status %s shows the text "%s"', (status, label) => {
    renderWithTheme(<StatusChip status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it.each([
    ['LOW', 'Low'],
    ['MEDIUM', 'Medium'],
    ['HIGH', 'High'],
    ['URGENT', 'Urgent'],
  ])('priority %s shows the text "%s"', (priority, label) => {
    renderWithTheme(<PriorityChip priority={priority} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('shows an unknown value as plain text instead of crashing', () => {
    renderWithTheme(<StatusChip status="ON_HOLD" />);
    expect(screen.getByText('ON_HOLD')).toBeInTheDocument();
  });
});

describe('StatCard', () => {
  it('shows the final value at once when reduced motion is on', () => {
    renderWithTheme(
      <MotionConfig reducedMotion="always">
        <StatCard label="Open tickets" value={128} trend={{ direction: 'up', value: '+12%' }} />
      </MotionConfig>,
    );
    expect(screen.getByText('Open tickets')).toBeInTheDocument();
    expect(screen.getByText('128')).toBeInTheDocument();
    expect(screen.getByText('+12%')).toBeInTheDocument();
  });

  it('counts up to the final value', async () => {
    renderWithTheme(<StatCard label="Overdue" value={7} />);
    expect(await screen.findByText('7', {}, { timeout: 3000 })).toBeInTheDocument();
  });

  // P4-T2 additions.
  const still = (ui) => renderWithTheme(<MotionConfig reducedMotion="always">{ui}</MotionConfig>);

  it('shows "—" (and "No data" for screen readers) when the value is null, never 0', () => {
    still(<StatCard label="SLA met" value={null} suffix="%" caption="0 of 0 on time" />);
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.getByText('0 of 0 on time')).toBeInTheDocument();
  });

  it('formats a prefix, decimals and a badge', () => {
    still(<StatCard label="Spend" value={41110} prefix="₹" decimals={2} badge={<b>Now</b>} />);
    expect(screen.getByText('₹41,110.00')).toBeInTheDocument();
    expect(screen.getByText('Now')).toBeInTheDocument();
  });

  it('becomes a link with `to` and a button with `onClick`', () => {
    const onClick = vi.fn();
    still(
      <>
        <StatCard label="Overdue" value={3} to="/admin/tickets?overdue=true" />
        <StatCard label="Repeat" value={2} onClick={onClick} />
      </>,
    );
    expect(screen.getByRole('link', { name: /Overdue/ })).toHaveAttribute(
      'href',
      '/admin/tickets?overdue=true',
    );
    fireEvent.click(screen.getByRole('button', { name: /Repeat/ }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('RiskGauge', () => {
  it('shows the SDLC 14.5 worked example as 93, High', () => {
    renderWithTheme(
      <RiskGauge
        score={92.9}
        factors={[{ key: 'F', label: 'Failure frequency', weight: 0.35, value: 100 }]}
        reasons={['4 tickets in the last 90 days']}
      />,
    );
    expect(screen.getByRole('img', { name: 'Risk score 93 out of 100, High' })).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('4 tickets in the last 90 days')).toBeInTheDocument();
  });

  it.each([
    [0, 'Low'],
    [29, 'Low'],
    [30, 'Moderate'],
    [59, 'Moderate'],
    [60, 'High'],
    [100, 'High'],
  ])('score %i is in band %s', (score, label) => {
    expect(riskBand(score).label).toBe(label);
  });
});

describe('ConfirmDialog', () => {
  it('calls onConfirm and onCancel', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    renderWithTheme(
      <ConfirmDialog
        open
        title="Reject this ticket?"
        message="This cannot be undone."
        confirmLabel="Reject"
        tone="danger"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Reject this ticket?' })).toBeInTheDocument();
    // Destructive dialogs start with focus on Cancel.
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState, PageHeader and Timeline', () => {
  it('EmptyState shows its title, text and action', () => {
    renderWithTheme(
      <EmptyState
        title="No tickets yet"
        description="New reports appear here."
        action={<button>Refresh</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'No tickets yet' })).toBeInTheDocument();
    expect(screen.getByText('New reports appear here.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('PageHeader renders an h1 title with subtitle', () => {
    renderWithTheme(<PageHeader title="Ticket queue" subtitle="All open tickets" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Ticket queue' })).toBeInTheDocument();
    expect(screen.getByText('All open tickets')).toBeInTheDocument();
  });

  it('Timeline lists every item in order', () => {
    renderWithTheme(
      <Timeline
        aria-label="History"
        items={[
          { id: 1, title: 'Report submitted', time: '09:12' },
          { id: 2, title: 'Assigned', actor: 'Admin' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Report submitted');
    expect(items[1]).toHaveTextContent('Assigned');
  });
});

describe('Styleguide', () => {
  it('renders every component section and shows light and dark side by side', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { status: 'ok' } } });
    const { default: StyleguidePage } = await import('../pages/StyleguidePage.jsx');
    renderWithTheme(<StyleguidePage />);

    for (const name of [
      'PageHeader',
      'StatusChip and PriorityChip',
      'StatCard',
      'RiskGauge',
      'Timeline',
      'EmptyState',
      'Skeleton loaders',
      'ConfirmDialog and AnimatedCheck',
      'Shells',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }

    // The colour variant switcher was removed once Midnight was chosen.
    expect(screen.queryByText('Colour variant')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Light and dark side by side' }));
    expect(screen.getByText('Light mode')).toBeInTheDocument();
    expect(screen.getByText('Dark mode')).toBeInTheDocument();
    expect(await screen.findAllByText('API OK')).not.toHaveLength(0);
  });
});
