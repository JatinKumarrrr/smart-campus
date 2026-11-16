import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import FilterAltOffOutlined from '@mui/icons-material/FilterAltOffOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import {
  Box,
  Button,
  InputAdornment,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import DueCell from '../../components/DueCell.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import PriorityChip, { PRIORITY_META } from '../../components/PriorityChip.jsx';
import ResourceTable from '../../components/ResourceTable.jsx';
import SectionCard from '../../components/SectionCard.jsx';
import StatusChip, { STATUS_META } from '../../components/StatusChip.jsx';
import ToneChip from '../../components/ToneChip.jsx';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { useResourceOptions } from '../../hooks/useMasterData.js';
import { useSearchState } from '../../hooks/useSearchState.js';
import { useTicketList } from '../../hooks/useTickets.js';
import { issueLabel } from '../../lib/issueTypes.js';

// URL keys for the filters (decision 0016). Values are strings, as in the URL.
const DEFAULTS = {
  q: '',
  status: '',
  priority: '',
  dept: '',
  tech: '',
  block: '',
  overdue: '',
  page: 1,
  pageSize: 20,
};
const FILTER_KEYS = ['q', 'status', 'priority', 'dept', 'tech', 'block', 'overdue'];

// /admin/tickets (SDLC §17 #8, §8.2): every ticket, Submitted first, then by due time.
export default function TicketQueuePage() {
  const [state, setState] = useSearchState(DEFAULTS);
  const [search, setSearch] = useState(state.q);
  const debouncedSearch = useDebouncedValue(search);

  const departments = useResourceOptions('departments');
  const blocks = useResourceOptions('blocks');
  const technicians = useResourceOptions('users', { role: 'TECHNICIAN' });

  const tickets = useTicketList({
    q: state.q,
    status: state.status,
    priority: state.priority,
    departmentId: state.dept,
    assignedToId: state.tech,
    blockId: state.block,
    overdue: state.overdue,
    page: state.page,
    pageSize: state.pageSize,
  });

  // Search waits until typing stops, then goes into the URL (same pattern as /assets).
  const urlQuery = useRef(state.q);
  urlQuery.current = state.q;
  const pushedQuery = useRef(state.q);
  useEffect(() => {
    const q = debouncedSearch.trim();
    if (q !== urlQuery.current) {
      pushedQuery.current = q;
      setState({ q });
    }
  }, [debouncedSearch, setState]);
  useEffect(() => {
    if (state.q !== pushedQuery.current) {
      pushedQuery.current = state.q;
      setSearch(state.q);
    }
  }, [state.q]);

  const hasFilters = FILTER_KEYS.some((key) => state[key] !== '');
  const clearFilters = () => {
    pushedQuery.current = '';
    setSearch('');
    setState(Object.fromEntries(FILTER_KEYS.map((key) => [key, ''])));
  };

  const columns = [
    {
      key: 'reference',
      label: 'Reference',
      render: (ticket) => (
        <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
          <Link
            component={RouterLink}
            to={`/tickets/${ticket.id}`}
            underline="hover"
            sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
          >
            {ticket.reference}
          </Link>
          {ticket.possibleDuplicateOf && (
            <ToneChip
              tone="accent"
              icon={<ContentCopyRounded />}
              label={`Possible duplicate of ${ticket.possibleDuplicateOf.reference}`}
            />
          )}
        </Stack>
      ),
    },
    {
      key: 'asset',
      label: 'Asset',
      render: (ticket) => (
        <>
          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
            {ticket.asset.assetCode}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {ticket.asset.name}
          </Typography>
        </>
      ),
    },
    {
      key: 'room',
      label: 'Room',
      render: (ticket) => (
        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
          Block {ticket.asset.room.block.code} · Room {ticket.asset.room.number}
        </Typography>
      ),
    },
    {
      key: 'issue',
      label: 'Issue',
      render: (ticket) => (
        <>
          <Typography variant="body2">{issueLabel(ticket.issueType)}</Typography>
          {ticket.reportCount > 1 && (
            <Typography variant="caption" color="text.secondary">
              {ticket.reportCount} reports
            </Typography>
          )}
        </>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (ticket) => <PriorityChip priority={ticket.priority} />,
    },
    { key: 'status', label: 'Status', render: (ticket) => <StatusChip status={ticket.status} /> },
    {
      key: 'technician',
      label: 'Technician',
      sx: { whiteSpace: 'nowrap' },
      render: (ticket) =>
        ticket.assignedTo ? (
          ticket.assignedTo.name
        ) : (
          <Typography variant="body2" color="text.secondary">
            Unassigned
          </Typography>
        ),
    },
    { key: 'due', label: 'Due', render: (ticket) => <DueCell ticket={ticket} /> },
  ];

  const selectProps = {
    select: true,
    size: 'small',
    sx: { minWidth: { md: 150 } },
    slotProps: { inputLabel: { shrink: true }, select: { displayEmpty: true } },
  };

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Ticket queue"
        subtitle="New tickets first, then by due time. Overdue tickets are marked."
      />

      <SectionCard
        title="All tickets"
        subtitle={tickets.data ? `${tickets.data.meta.total} found` : undefined}
      >
        <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            sx={{ flexWrap: 'wrap', rowGap: 1.5 }}
            role="search"
            aria-label="Filter tickets"
          >
            <TextField
              label="Search tickets"
              placeholder="Reference, title or asset code"
              size="small"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ minWidth: { md: 260 }, flex: { md: 1 } }}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { maxLength: 100 },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRounded fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              label="Status"
              {...selectProps}
              value={state.status}
              onChange={(event) => setState({ status: event.target.value })}
            >
              <MenuItem value="">All statuses</MenuItem>
              {Object.entries(STATUS_META).map(([value, meta]) => (
                <MenuItem key={value} value={value}>
                  {meta.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Priority"
              {...selectProps}
              value={state.priority}
              onChange={(event) => setState({ priority: event.target.value })}
            >
              <MenuItem value="">All priorities</MenuItem>
              {Object.entries(PRIORITY_META).map(([value, meta]) => (
                <MenuItem key={value} value={value}>
                  {meta.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Department"
              {...selectProps}
              value={state.dept}
              onChange={(event) => setState({ dept: event.target.value })}
            >
              <MenuItem value="">All departments</MenuItem>
              {departments.items.map((department) => (
                <MenuItem key={department.id} value={String(department.id)}>
                  {department.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Technician"
              {...selectProps}
              value={state.tech}
              onChange={(event) => setState({ tech: event.target.value })}
            >
              <MenuItem value="">All technicians</MenuItem>
              {technicians.items.map((technician) => (
                <MenuItem key={technician.id} value={String(technician.id)}>
                  {technician.name}
                  {technician.isActive === false ? ' · inactive' : ''}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Block"
              {...selectProps}
              value={state.block}
              onChange={(event) => setState({ block: event.target.value })}
            >
              <MenuItem value="">All blocks</MenuItem>
              {blocks.items.map((block) => (
                <MenuItem key={block.id} value={String(block.id)}>
                  {block.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Overdue"
              {...selectProps}
              value={state.overdue}
              onChange={(event) => setState({ overdue: event.target.value })}
            >
              <MenuItem value="">Any due time</MenuItem>
              <MenuItem value="true">Overdue only</MenuItem>
              <MenuItem value="false">Not overdue</MenuItem>
            </TextField>
            {hasFilters && (
              <Button color="inherit" startIcon={<FilterAltOffOutlined />} onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </Stack>
        </Box>

        <ResourceTable
          label="Tickets"
          query={tickets}
          columns={columns}
          errorTitle="Couldn't load tickets"
          rowProps={(ticket) =>
            ticket.overdue
              ? {
                  'data-overdue': 'true',
                  sx: (theme) => ({
                    backgroundColor: theme.palette.tone.danger.bg,
                    boxShadow: `inset 3px 0 0 ${theme.palette.tone.danger.main}`,
                  }),
                }
              : {}
          }
          empty={
            hasFilters
              ? {
                  title: 'No tickets match these filters',
                  description: 'Try a different search or clear the filters.',
                  illustration: 'search',
                  action: (
                    <Button variant="outlined" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ),
                }
              : {
                  title: 'No tickets yet',
                  description: 'Reports from the QR codes appear here as tickets.',
                  illustration: 'inbox',
                }
          }
          onPageChange={(page) => setState({ page })}
          onPageSizeChange={(size) => setState({ pageSize: size })}
        />
      </SectionCard>
    </>
  );
}
