import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import DoNotDisturbOnOutlined from '@mui/icons-material/DoNotDisturbOnOutlined';
import ToneChip from './ToneChip.jsx';

// Active / Inactive, with an icon and text so colour is never the only signal.
export default function ActiveChip({ active, size }) {
  return active ? (
    <ToneChip tone="success" icon={<CheckCircleOutlineRounded />} label="Active" size={size} />
  ) : (
    <ToneChip tone="neutral" icon={<DoNotDisturbOnOutlined />} label="Inactive" size={size} />
  );
}
