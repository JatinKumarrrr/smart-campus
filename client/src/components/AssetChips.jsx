import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import BuildCircleOutlined from '@mui/icons-material/BuildCircleOutlined';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import HelpOutlineRounded from '@mui/icons-material/HelpOutlineRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';
import PowerOffOutlined from '@mui/icons-material/PowerOffOutlined';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import ToneChip from './ToneChip.jsx';

// One entry per AssetStatus in server/prisma/schema.prisma.
export const ASSET_STATUS_META = {
  OPERATIONAL: { label: 'Operational', tone: 'success', Icon: CheckCircleOutlineRounded },
  UNDER_MAINTENANCE: { label: 'Under maintenance', tone: 'warning', Icon: BuildCircleOutlined },
  OUT_OF_SERVICE: { label: 'Out of service', tone: 'danger', Icon: PowerOffOutlined },
  RETIRED: { label: 'Retired', tone: 'neutral', Icon: ArchiveOutlined },
};

// One entry per Criticality.
export const CRITICALITY_META = {
  LOW: { label: 'Low', tone: 'neutral', Icon: KeyboardArrowDownRounded },
  MEDIUM: { label: 'Medium', tone: 'info', Icon: RemoveRounded },
  HIGH: { label: 'High', tone: 'warning', Icon: KeyboardArrowUpRounded },
};

function MetaChip({ meta, value, size }) {
  const { label, tone, Icon } = meta[value] ?? {
    label: value,
    tone: 'neutral',
    Icon: HelpOutlineRounded,
  };
  return <ToneChip tone={tone} icon={<Icon />} label={label} size={size} />;
}

export function AssetStatusChip({ status, size }) {
  return <MetaChip meta={ASSET_STATUS_META} value={status} size={size} />;
}

export function CriticalityChip({ criticality, size }) {
  return <MetaChip meta={CRITICALITY_META} value={criticality} size={size} />;
}
