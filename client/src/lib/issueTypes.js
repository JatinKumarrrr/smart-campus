import BoltRounded from '@mui/icons-material/BoltRounded';
import BrokenImageOutlined from '@mui/icons-material/BrokenImageOutlined';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import PowerOffOutlined from '@mui/icons-material/PowerOffOutlined';
import SpeedRounded from '@mui/icons-material/SpeedRounded';
import VolumeUpOutlined from '@mui/icons-material/VolumeUpOutlined';
import WaterDropOutlined from '@mui/icons-material/WaterDropOutlined';

// One entry per IssueType in server/prisma/schema.prisma. Labels match
// server/src/lib/issueTypes.js (a test checks that). `tone` is a theme.palette.tone key for
// the tile's icon badge.
export const ISSUE_TYPES = [
  {
    value: 'NOT_WORKING',
    label: 'Not working',
    hint: "It won't switch on or work",
    Icon: PowerOffOutlined,
    tone: 'danger',
  },
  {
    value: 'POOR_PERFORMANCE',
    label: 'Poor performance',
    hint: 'Slow, weak or unreliable',
    Icon: SpeedRounded,
    tone: 'warning',
  },
  {
    value: 'NOISE_OR_SMELL',
    label: 'Noise or smell',
    hint: 'Strange sound or odour',
    Icon: VolumeUpOutlined,
    tone: 'info',
  },
  {
    value: 'PHYSICAL_DAMAGE',
    label: 'Physical damage',
    hint: 'Broken, cracked or loose',
    Icon: BrokenImageOutlined,
    tone: 'warning',
  },
  {
    value: 'ELECTRICAL_HAZARD',
    label: 'Electrical hazard',
    hint: 'Sparks, burning, exposed wires',
    Icon: BoltRounded,
    tone: 'danger',
  },
  {
    value: 'WATER_LEAK',
    label: 'Water leak',
    hint: 'Dripping or flooding',
    Icon: WaterDropOutlined,
    tone: 'info',
  },
  {
    value: 'OTHER',
    label: 'Other',
    hint: 'Something else',
    Icon: MoreHorizRounded,
    tone: 'neutral',
  },
];

export const ISSUE_BY_VALUE = Object.fromEntries(ISSUE_TYPES.map((type) => [type.value, type]));

export function issueLabel(value) {
  return ISSUE_BY_VALUE[value]?.label ?? value;
}

// Same numbers as TEXT_LIMITS in server/src/config/rules.js and the name and email limits in
// decision 0012.
export const REPORT_LIMITS = {
  descriptionMin: 10,
  descriptionMax: 500,
  nameMax: 100,
  emailMax: 254,
};

// Same alphabet as the server's TRACKING_CODE_PATTERN (no 0, 1, I, L, O).
export const TRACKING_CODE_PATTERN = /^TRK-[2-9A-HJKMNP-Z]{6}$/;
