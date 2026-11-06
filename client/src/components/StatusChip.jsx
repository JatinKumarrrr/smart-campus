import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import AutorenewRounded from '@mui/icons-material/AutorenewRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import FiberNewOutlined from '@mui/icons-material/FiberNewOutlined';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ToneChip from './ToneChip.jsx';

// One entry per TicketStatus in server/prisma/schema.prisma.
export const STATUS_META = {
  SUBMITTED: { label: 'Submitted', tone: 'info', Icon: FiberNewOutlined },
  ASSIGNED: { label: 'Assigned', tone: 'primary', Icon: AssignmentIndOutlined },
  IN_PROGRESS: { label: 'In progress', tone: 'warning', Icon: AutorenewRounded },
  RESOLVED: { label: 'Resolved', tone: 'success', Icon: CheckCircleOutlineRounded },
  CLOSED: { label: 'Closed', tone: 'neutral', Icon: LockOutlined },
  REJECTED: { label: 'Rejected', tone: 'danger', Icon: BlockRounded },
};

export default function StatusChip({ status, size }) {
  const meta = STATUS_META[status] ?? { label: status, tone: 'neutral', Icon: HelpOutlineRounded };
  const { Icon } = meta;
  return <ToneChip tone={meta.tone} icon={<Icon />} label={meta.label} size={size} />;
}
