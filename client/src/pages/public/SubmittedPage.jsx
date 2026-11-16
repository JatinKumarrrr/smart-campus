import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import LinkRounded from '@mui/icons-material/LinkRounded';
import TimelineRounded from '@mui/icons-material/TimelineRounded';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import AnimatedCheck from '../../components/AnimatedCheck.jsx';
import PublicPage from '../../components/PublicPage.jsx';
import Toast from '../../components/Toast.jsx';
import { copyText } from '../../lib/clipboard.js';

// Screen 4 (SDLC §17): the tracking code, large, with copy buttons and a link to the tracking
// page. The reference and whether the report was linked come from the submit (router state);
// opened cold, the page still works with just the code.
export default function SubmittedPage() {
  const { code } = useParams();
  const { state } = useLocation();
  const [toast, setToast] = useState(null);
  const trackPath = `/track/${code}`;

  const copy = async (text, what) => {
    const ok = await copyText(text);
    setToast(
      ok
        ? { message: `${what} copied.` }
        : { message: `Couldn't copy. Please write it down: ${text}`, severity: 'warning' },
    );
  };

  return (
    <PublicPage>
      <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center', pt: { xs: 1, md: 4 } }}>
        <AnimatedCheck size={88} label="Report sent" />
        <Box>
          <Typography
            variant="h4"
            component="h1"
            sx={{ fontSize: { xs: '1.5rem', md: '1.75rem' } }}
          >
            Thank you. Your report is in.
          </Typography>
          {state?.reference && (
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              {state.linkType === 'LINKED_BY_REPORTER'
                ? `It was added to the existing ticket ${state.reference}.`
                : `It is ticket ${state.reference}.`}
            </Typography>
          )}
        </Box>

        <Box
          sx={(theme) => ({
            width: '100%',
            p: { xs: 2.5, sm: 3 },
            borderRadius: `${theme.app.radius.card}px`,
            border: `1px solid ${theme.palette.tone.primary.border}`,
            backgroundColor: theme.palette.tone.primary.bg,
          })}
        >
          <Typography variant="overline" color="text.secondary" component="p">
            Your tracking code
          </Typography>
          <Typography
            component="p"
            aria-label={`Tracking code ${code}`}
            sx={{
              fontSize: { xs: '2rem', sm: '2.5rem' },
              fontWeight: 800,
              letterSpacing: '0.08em',
              fontVariantNumeric: 'tabular-nums',
              overflowWrap: 'anywhere',
              my: 0.5,
            }}
          >
            {code}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Keep it. You need it to check progress.
          </Typography>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ mt: 2.5, justifyContent: 'center' }}
          >
            <Button
              variant="contained"
              size="large"
              startIcon={<ContentCopyRounded />}
              onClick={() => copy(code, 'Tracking code')}
              sx={{ minHeight: 48 }}
            >
              Copy code
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              size="large"
              startIcon={<LinkRounded />}
              onClick={() => copy(`${window.location.origin}${trackPath}`, 'Link')}
              sx={{ minHeight: 48 }}
            >
              Save this link
            </Button>
          </Stack>
        </Box>

        <Button
          component={RouterLink}
          to={trackPath}
          variant="text"
          size="large"
          startIcon={<TimelineRounded />}
        >
          Go to the tracking page
        </Button>
      </Stack>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </PublicPage>
  );
}
