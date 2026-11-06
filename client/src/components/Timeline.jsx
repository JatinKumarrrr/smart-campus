import FiberManualRecord from '@mui/icons-material/FiberManualRecord';
import { Box, Typography } from '@mui/material';
import { motion } from 'motion/react';

const list = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const item = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2 } },
};

// Vertical timeline. Items: [{ id, title, description?, time?, dateTime?, actor?, icon?, tone? }]
// Newest-first or oldest-first is up to the caller. Items animate in with a small stagger.
export default function Timeline({ items, 'aria-label': ariaLabel = 'Timeline' }) {
  return (
    <Box
      component={motion.ol}
      variants={list}
      initial="hidden"
      animate="show"
      aria-label={ariaLabel}
      sx={{ listStyle: 'none', p: 0, m: 0 }}
    >
      {items.map((entry, index) => {
        const last = index === items.length - 1;
        const tone = entry.tone ?? 'neutral';
        return (
          <Box
            component={motion.li}
            variants={item}
            key={entry.id}
            sx={{ display: 'grid', gridTemplateColumns: '32px 1fr', columnGap: 1.5 }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Box
                aria-hidden
                sx={(theme) => ({
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  color: theme.palette.tone[tone].fg,
                  backgroundColor: theme.palette.tone[tone].bg,
                  border: `1px solid ${theme.palette.tone[tone].border}`,
                  '& svg': { fontSize: 16 },
                })}
              >
                {entry.icon ?? <FiberManualRecord sx={{ fontSize: '10px !important' }} />}
              </Box>
              {!last && (
                <Box sx={{ width: 2, flex: 1, minHeight: 16, bgcolor: 'divider', my: 0.5 }} />
              )}
            </Box>
            <Box sx={{ pb: last ? 0 : 2.5, pt: 0.5, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {entry.title}
              </Typography>
              {(entry.time || entry.actor) && (
                <Typography variant="caption" color="text.secondary" component="p">
                  {entry.time && <time dateTime={entry.dateTime}>{entry.time}</time>}
                  {entry.time && entry.actor && ' · '}
                  {entry.actor}
                </Typography>
              )}
              {entry.description && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {entry.description}
                </Typography>
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
