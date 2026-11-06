import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import FiberNewOutlined from '@mui/icons-material/FiberNewOutlined';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import ManageSearchRounded from '@mui/icons-material/ManageSearchRounded';
import QrCodeScannerRounded from '@mui/icons-material/QrCodeScannerRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { Box, Button, Card, CardContent, Container, Link, Stack, Typography } from '@mui/material';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import StatusChip from '../components/StatusChip.jsx';
import Timeline from '../components/Timeline.jsx';

const STEPS = [
  {
    title: 'Scan',
    text: 'Scan the QR code on the room door or on the equipment itself.',
    Icon: QrCodeScannerRounded,
    tone: 'primary',
  },
  {
    title: 'Report',
    text: 'Pick what is wrong and add a short note. It takes under a minute, no login needed.',
    Icon: EditNoteRounded,
    tone: 'accent',
  },
  {
    title: 'Track',
    text: 'Use your tracking code to follow the repair until it is fixed.',
    Icon: TaskAltRounded,
    tone: 'success',
  },
];

// Decorative preview of a tracked report, shown beside the hero on wide screens only.
function HeroPreview() {
  return (
    <Box
      component={motion.div}
      aria-hidden
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.25 }}
      sx={{ display: { xs: 'none', md: 'block' } }}
    >
      <Card sx={(theme) => ({ boxShadow: theme.app.shadow.popover })}>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}
          >
            <Typography variant="overline" color="text.secondary">
              Tracking SC-1042
            </Typography>
            <StatusChip status="IN_PROGRESS" />
          </Stack>
          <Typography variant="h6" component="p">
            AC not cooling
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Block 32 · Room 204
          </Typography>
          <Timeline
            items={[
              {
                id: 1,
                title: 'Reported',
                time: 'Today, 09:12',
                icon: <FiberNewOutlined />,
                tone: 'info',
              },
              {
                id: 2,
                title: 'Technician assigned',
                time: 'Today, 09:40',
                icon: <AssignmentIndOutlined />,
                tone: 'primary',
              },
              {
                id: 3,
                title: 'Repair in progress',
                time: 'Today, 14:05',
                icon: <BuildOutlined />,
                tone: 'warning',
              },
            ]}
          />
        </CardContent>
      </Card>
    </Box>
  );
}

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } };
const rise = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

export default function HomePage() {
  return (
    <>
      <Box
        component="section"
        aria-labelledby="hero-title"
        sx={(theme) => ({
          position: 'relative',
          overflow: 'hidden',
          backgroundImage: theme.app.mesh,
          borderBottom: 1,
          borderColor: 'divider',
        })}
      >
        <Container
          maxWidth="lg"
          sx={{
            py: { xs: 7, md: 12 },
            display: 'grid',
            gap: 6,
            alignItems: 'center',
            gridTemplateColumns: { xs: '1fr', md: '7fr 5fr' },
          }}
        >
          <Stack
            component={motion.div}
            variants={stagger}
            initial="hidden"
            animate="show"
            spacing={2.5}
            sx={{ maxWidth: 720 }}
          >
            <Typography component={motion.p} variants={rise} variant="overline" color="primary">
              Campus maintenance, made simple
            </Typography>
            <Typography
              component={motion.h1}
              variants={rise}
              id="hero-title"
              variant="h1"
              sx={{ fontSize: { xs: '2.5rem', sm: '3.25rem', md: '4rem' } }}
            >
              Smart Campus
            </Typography>
            <Typography
              component={motion.p}
              variants={rise}
              sx={{
                fontSize: { xs: '1.5rem', md: '2rem' },
                fontWeight: 800,
                letterSpacing: '-0.02em',
                color: 'primary.main',
                lineHeight: 1.2,
              }}
            >
              Scan. Report. Fixed.
            </Typography>
            <Typography
              component={motion.p}
              variants={rise}
              color="text.secondary"
              sx={{ fontSize: { xs: '1rem', md: '1.125rem' }, maxWidth: 560 }}
            >
              Spotted a broken projector, a noisy AC or a leaking tap? Scan the QR code in the room,
              tell us what is wrong, and follow the repair from report to fix.
            </Typography>
            <Stack
              component={motion.div}
              variants={rise}
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ pt: 1 }}
            >
              <Button
                component={RouterLink}
                to="/find"
                variant="contained"
                size="large"
                startIcon={<SearchRounded />}
              >
                Find an asset
              </Button>
              <Button
                component={RouterLink}
                to="/track"
                variant="outlined"
                size="large"
                color="inherit"
                startIcon={<ManageSearchRounded />}
                sx={{ bgcolor: 'background.paper' }}
              >
                Track a report
              </Button>
            </Stack>
            <Box component={motion.div} variants={rise}>
              <Link
                component={RouterLink}
                to="/login"
                variant="body2"
                color="text.secondary"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
              >
                Staff login <ArrowForwardRounded sx={{ fontSize: 16 }} aria-hidden />
              </Link>
            </Box>
          </Stack>
          <HeroPreview />
        </Container>
      </Box>

      <Container
        component="section"
        aria-labelledby="how-title"
        maxWidth="lg"
        sx={{ py: { xs: 6, md: 9 } }}
      >
        <Typography id="how-title" variant="h3" component="h2" sx={{ mb: 1 }}>
          How it works
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 4 }}>
          Three steps from &ldquo;this is broken&rdquo; to &ldquo;this is fixed&rdquo;.
        </Typography>
        <Box
          component={motion.ol}
          variants={stagger}
          initial="hidden"
          animate="show"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          }}
        >
          {STEPS.map(({ title, text, Icon, tone }, index) => (
            <Box component={motion.li} variants={rise} key={title}>
              <Card variant="lift" sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
                    <Box
                      aria-hidden
                      sx={(theme) => ({
                        width: 48,
                        height: 48,
                        borderRadius: `${theme.app.radius.control}px`,
                        display: 'grid',
                        placeItems: 'center',
                        color: theme.palette.tone[tone].fg,
                        backgroundColor: theme.palette.tone[tone].bg,
                      })}
                    >
                      <Icon />
                    </Box>
                    <Typography variant="overline" color="text.secondary">
                      Step {index + 1}
                    </Typography>
                  </Stack>
                  <Typography variant="h5" component="h3" sx={{ mb: 1 }}>
                    {title}
                  </Typography>
                  <Typography color="text.secondary">{text}</Typography>
                </CardContent>
              </Card>
            </Box>
          ))}
        </Box>
      </Container>
    </>
  );
}
