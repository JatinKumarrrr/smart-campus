import DragHandleRounded from '@mui/icons-material/DragHandleRounded';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import ToneChip from './ToneChip.jsx';

// One entry per Priority in server/prisma/schema.prisma.
export const PRIORITY_META = {
  LOW: { label: 'Low', tone: 'neutral', Icon: KeyboardArrowDownRounded },
  MEDIUM: { label: 'Medium', tone: 'info', Icon: DragHandleRounded },
  HIGH: { label: 'High', tone: 'warning', Icon: KeyboardArrowUpRounded },
  URGENT: { label: 'Urgent', tone: 'danger', Icon: PriorityHighRounded },
};

export default function PriorityChip({ priority, size }) {
  const meta = PRIORITY_META[priority] ?? {
    label: priority,
    tone: 'neutral',
    Icon: HelpOutlineRounded,
  };
  const { Icon } = meta;
  return <ToneChip tone={meta.tone} icon={<Icon />} label={meta.label} size={size} />;
}
