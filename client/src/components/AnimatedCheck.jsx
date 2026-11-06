import { Box, useTheme } from '@mui/material';
import { motion } from 'motion/react';

// Animated success checkmark for confirmation screens. Draws a ring, then the tick.
// Pass a new `key` to replay it.
export default function AnimatedCheck({ size = 72, label = 'Success' }) {
  const theme = useTheme();
  const tone = theme.palette.tone.success;
  return (
    <Box role="img" aria-label={label} sx={{ width: size, height: size, display: 'inline-block' }}>
      <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden>
        <motion.circle
          cx="26"
          cy="26"
          r="24"
          fill={tone.bg}
          stroke={tone.main}
          strokeWidth="2.5"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />
        <motion.path
          d="M15 27 l7 7 l15 -15"
          fill="none"
          stroke={tone.fg}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: 0.35, ease: 'easeOut' }}
        />
      </svg>
    </Box>
  );
}
