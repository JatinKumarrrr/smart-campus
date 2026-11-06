import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Box, LinearProgress, Stack, Typography, useTheme } from '@mui/material';
import { motion } from 'motion/react';
import ToneChip from './ToneChip.jsx';

// Bands from SDLC report 14.5: 0–29 Low, 30–59 Moderate, 60–100 High.
export function riskBand(score) {
  if (score >= 60) return { label: 'High', tone: 'danger', Icon: ReportProblemOutlined };
  if (score >= 30) return { label: 'Moderate', tone: 'warning', Icon: WarningAmberRounded };
  return { label: 'Low', tone: 'success', Icon: ShieldOutlined };
}

const SIZE = 148;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const ARC = CIRC * 0.75; // a 270° gauge with the gap at the bottom

// Radial risk gauge with factor bars and the reason for each non-zero factor.
// `factors`: [{ key, label, weight, value }] with value 0–100. `reasons`: strings.
export default function RiskGauge({ score, factors = [], reasons = [] }) {
  const theme = useTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const band = riskBand(clamped);
  const color = theme.palette.tone[band.tone];
  const filled = (ARC * clamped) / 100;
  const BandIcon = band.Icon;

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={3}
      sx={{ alignItems: { xs: 'stretch', sm: 'flex-start' } }}
    >
      <Box
        role="img"
        aria-label={`Risk score ${clamped} out of 100, ${band.label}`}
        sx={{
          position: 'relative',
          width: SIZE,
          height: SIZE,
          flexShrink: 0,
          alignSelf: { xs: 'center', sm: 'flex-start' },
        }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
          <g transform={`rotate(135 ${SIZE / 2} ${SIZE / 2})`}>
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={theme.palette.surfaceAlt}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${ARC} ${CIRC}`}
            />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={color.main}
              strokeWidth={STROKE}
              strokeLinecap="round"
              initial={{ strokeDasharray: `0 ${CIRC}` }}
              animate={{ strokeDasharray: `${filled} ${CIRC}` }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </g>
        </svg>
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center',
          }}
        >
          <Box>
            <Typography
              component="p"
              sx={{
                fontSize: '2.25rem',
                fontWeight: 800,
                lineHeight: 1,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {clamped}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              of 100
            </Typography>
          </Box>
        </Box>
        <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, textAlign: 'center' }}>
          <ToneChip tone={band.tone} icon={<BandIcon />} label={band.label} />
        </Box>
      </Box>

      {(factors.length > 0 || reasons.length > 0) && (
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {factors.length > 0 && (
            <Stack spacing={1.5} component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {factors.map((factor) => (
                <Box component="li" key={factor.key}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5, gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {factor.label}
                      {factor.weight != null && (
                        <Typography component="span" variant="body2" color="text.secondary">
                          {' '}
                          · weight {Math.round(factor.weight * 100)}%
                        </Typography>
                      )}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
                    >
                      {Math.round(factor.value)}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.max(0, Math.min(100, factor.value))}
                    aria-label={`${factor.label}: ${Math.round(factor.value)} of 100`}
                    sx={{ '& .MuiLinearProgress-bar': { backgroundColor: color.main } }}
                  />
                </Box>
              ))}
            </Stack>
          )}
          {reasons.length > 0 && (
            <Box sx={{ mt: factors.length ? 2.5 : 0 }}>
              <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
                Why this score
              </Typography>
              <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }}>
                {reasons.map((reason) => (
                  <Stack component="li" key={reason} direction="row" spacing={1}>
                    <InfoOutlined
                      aria-hidden
                      sx={{ fontSize: 18, mt: '2px', color: 'text.secondary' }}
                    />
                    <Typography variant="body2">{reason}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          )}
        </Box>
      )}
    </Stack>
  );
}
