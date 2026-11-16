import { Box, FormHelperText, Typography } from '@mui/material';
import { ISSUE_TYPES } from '../../../lib/issueTypes.js';
import OptionTile from './OptionTile.jsx';

// Large issue-type tiles with icons (DESIGN.md "Public side"). Two columns at 360 px.
export default function IssueTypeTiles({ value, onChange, error }) {
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Box component="legend" sx={{ position: 'absolute', left: -10000 }}>
        Type of problem
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
        }}
      >
        {ISSUE_TYPES.map(({ value: type, label, hint, Icon, tone }) => (
          <OptionTile
            key={type}
            name="issueType"
            value={type}
            checked={value === type}
            onChange={onChange}
            minHeight={104}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0, pr: 3 }}>
              <Box
                aria-hidden
                sx={(theme) => ({
                  width: 36,
                  height: 36,
                  borderRadius: `${theme.app.radius.control}px`,
                  display: 'grid',
                  placeItems: 'center',
                  color: theme.palette.tone[tone].fg,
                  backgroundColor: theme.palette.tone[tone].bg,
                  border: `1px solid ${theme.palette.tone[tone].border}`,
                })}
              >
                <Icon fontSize="small" />
              </Box>
              <Typography sx={{ fontWeight: 700, lineHeight: 1.25 }}>{label}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
                {hint}
              </Typography>
            </Box>
          </OptionTile>
        ))}
      </Box>
      {error && (
        <FormHelperText error role="alert" sx={{ mt: 1, fontSize: '0.875rem' }}>
          {error}
        </FormHelperText>
      )}
    </Box>
  );
}
