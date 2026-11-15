import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import PrintRounded from '@mui/icons-material/PrintRounded';
import { Alert, AlertTitle, Box, Button, GlobalStyles, Skeleton, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/auth.js';
import { fetchBlockQrSheet } from '../../api/masterData.js';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import SectionCard from '../../components/SectionCard.jsx';
import { isLocalUrl } from '../../lib/urls.js';

// /admin/qr-sheet/:blockId (SDLC §17 #14, P1-T6): every room and asset QR code in one block,
// from GET /api/blocks/:id/qr-sheet (decision 0006), laid out to print on A4.
// Print rules (decision 0009): StaffShell hides its sidebar, top bar and footer; this page hides
// its own buttons and warning, prints 4 codes per row, black on white, and never splits a card.

// Set only while this page is open, so other pages keep the browser's own print settings.
const printPageStyles = (theme) => ({
  '@page': { size: 'A4', margin: '10mm' },
  '@media print': {
    'html, body': {
      backgroundColor: theme.app.print.paper,
      color: theme.app.print.ink,
    },
  },
});

const screenOnly = { displayPrint: 'none' };

// Card size on paper: 4 columns fit the 190 mm between A4's 10 mm margins.
const PRINT_QR_SIZE = '36mm';

const gridSx = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: 'repeat(auto-fill, minmax(172px, 1fr))',
  '@media print': { gridTemplateColumns: 'repeat(4, 1fr)', gap: '4mm' },
};

function QrCard({ kind, title, subtitle, pngDataUrl, alt }) {
  return (
    <Box
      component="article"
      aria-label={`${kind} ${title}`}
      sx={(theme) => ({
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 0.5,
        p: 1.5,
        minWidth: 0,
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: `${theme.app.radius.card}px`,
        bgcolor: 'background.paper',
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
        '@media print': {
          p: '2.5mm',
          gap: '0.5mm',
          borderColor: theme.app.print.border,
          borderRadius: '3mm',
          backgroundColor: theme.app.print.paper,
          color: theme.app.print.ink,
        },
      })}
    >
      {/* QR codes stay black on white in both themes, so phones can scan them. */}
      <Box
        component="img"
        src={pngDataUrl}
        alt={alt}
        sx={(theme) => ({
          width: '100%',
          maxWidth: 168,
          aspectRatio: '1',
          display: 'block',
          borderRadius: 1,
          bgcolor: theme.app.print.paper,
          '@media print': { width: PRINT_QR_SIZE, maxWidth: 'none', borderRadius: 0 },
        })}
      />
      <Typography
        variant="overline"
        component="p"
        color="text.secondary"
        sx={(theme) => ({
          lineHeight: 1.6,
          '@media print': { color: theme.app.print.muted, fontSize: '7pt' },
        })}
      >
        {kind}
      </Typography>
      <Typography
        component="p"
        sx={{
          fontWeight: 800,
          fontSize: '1rem',
          lineHeight: 1.2,
          overflowWrap: 'anywhere',
          fontVariantNumeric: 'tabular-nums',
          '@media print': { fontSize: '10.5pt' },
        }}
      >
        {title}
      </Typography>
      <Typography
        variant="body2"
        component="p"
        sx={{ overflowWrap: 'anywhere', '@media print': { fontSize: '8.5pt' } }}
      >
        {subtitle}
      </Typography>
      <Typography
        variant="caption"
        component="p"
        color="text.secondary"
        sx={(theme) => ({ '@media print': { color: theme.app.print.muted, fontSize: '7pt' } })}
      >
        Scan to report a problem
      </Typography>
    </Box>
  );
}

function RoomSection({ block, room }) {
  const roomName = `${block.code}-${room.number}`;
  return (
    <Box
      component="section"
      aria-label={`Room ${roomName}`}
      sx={{ mb: 3, '@media print': { mb: '5mm' } }}
    >
      <Typography
        variant="subtitle1"
        component="h3"
        sx={{
          mb: 1.25,
          overflowWrap: 'anywhere',
          breakAfter: 'avoid',
          pageBreakAfter: 'avoid',
          '@media print': { mb: '2mm', fontSize: '11pt' },
        }}
      >
        Room {roomName} · {room.label}
        <Typography
          component="span"
          variant="body2"
          color="text.secondary"
          sx={(theme) => ({ ml: 1, '@media print': { color: theme.app.print.muted } })}
        >
          Floor {room.floor}
        </Typography>
      </Typography>
      <Box sx={gridSx}>
        <QrCard
          kind="Room"
          title={roomName}
          subtitle={room.label}
          pngDataUrl={room.pngDataUrl}
          alt={`QR code for room ${roomName}`}
        />
        {room.assets.map((asset) => (
          <QrCard
            key={asset.id}
            kind="Asset"
            title={asset.assetCode}
            subtitle={asset.name}
            pngDataUrl={asset.pngDataUrl}
            alt={`QR code for asset ${asset.assetCode}`}
          />
        ))}
      </Box>
    </Box>
  );
}

function SheetSkeleton() {
  return (
    <Box
      role="status"
      aria-busy="true"
      aria-label="Loading QR sheet"
      sx={{ p: { xs: 2, sm: 2.5 } }}
    >
      <Skeleton width={220} height={28} sx={{ mb: 1.5 }} />
      <Box sx={gridSx}>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} variant="rounded" height={236} />
        ))}
      </Box>
    </Box>
  );
}

// The phone that scans a code must be able to open its address. A localhost URL only works on
// this computer, so say how to fix it before anyone prints a sheet of useless codes.
function LocalUrlWarning({ url }) {
  return (
    <Alert severity="warning" sx={{ ...screenOnly, mb: 3 }}>
      <AlertTitle>Phones can&apos;t open these QR codes</AlertTitle>
      The codes point to{' '}
      <Box component="strong" sx={{ overflowWrap: 'anywhere' }}>
        {new URL(url).origin}
      </Box>
      , which only works on this computer. Set <code>PUBLIC_APP_URL</code> to this laptop&apos;s
      network address (for example <code>http://192.168.1.20:5173</code>) or the deployed URL,
      restart the API and reload this page before printing.
    </Alert>
  );
}

function BackButton({ variant = 'outlined' }) {
  return (
    <Button
      component={RouterLink}
      to="/admin/locations"
      variant={variant}
      startIcon={<ArrowBackRounded />}
      sx={screenOnly}
    >
      Back to locations
    </Button>
  );
}

export default function QrSheetPage() {
  const { blockId } = useParams();
  const query = useQuery({
    queryKey: ['qr-sheet', blockId],
    queryFn: () => fetchBlockQrSheet(blockId),
  });

  const sheet = query.data;
  const rooms = sheet?.rooms ?? [];
  const assetCount = rooms.reduce((total, room) => total + room.assets.length, 0);
  const status = query.error?.response?.status;
  const notFound = status === 404 || status === 400;
  const firstUrl = rooms[0]?.url;

  let content;
  if (query.isPending) {
    content = (
      <SectionCard title="QR codes">
        <SheetSkeleton />
      </SectionCard>
    );
  } else if (notFound) {
    content = (
      <EmptyState
        illustration="lost"
        title="Block not found"
        description="This block does not exist. Pick a block on the Locations page."
        action={<BackButton variant="contained" />}
      />
    );
  } else if (query.isError) {
    content = (
      <ErrorState
        title="Couldn't load the QR sheet"
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  } else if (rooms.length === 0) {
    content = (
      <EmptyState
        illustration="inbox"
        title="No QR codes to print"
        description={`${sheet.block.name} has no active rooms. Add rooms on the Locations page first.`}
        action={<BackButton variant="contained" />}
      />
    );
  } else {
    content = (
      <>
        {firstUrl && isLocalUrl(firstUrl) && <LocalUrlWarning url={firstUrl} />}
        <Box
          sx={(theme) => ({
            '@media print': { color: theme.app.print.ink, backgroundColor: theme.app.print.paper },
          })}
        >
          <Box sx={{ mb: 2.5, '@media print': { mb: '5mm' } }}>
            <Typography variant="h5" component="h2" sx={{ '@media print': { fontSize: '16pt' } }}>
              {sheet.block.name}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={(theme) => ({ '@media print': { color: theme.app.print.muted } })}
            >
              Block {sheet.block.code} · {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} ·{' '}
              {assetCount} {assetCount === 1 ? 'asset' : 'assets'}
            </Typography>
          </Box>
          {rooms.map((room) => (
            <RoomSection key={room.id} block={sheet.block} room={room} />
          ))}
        </Box>
      </>
    );
  }

  return (
    <>
      <GlobalStyles styles={printPageStyles} />
      <Box sx={screenOnly}>
        <PageHeader
          eyebrow="Locations"
          title="Print QR sheet"
          subtitle="Print on A4 and stick each code on its room door or asset. Scanning a code opens the page to report a problem."
          actions={
            <>
              <BackButton />
              <Button
                variant="contained"
                startIcon={<PrintRounded />}
                onClick={() => window.print()}
                disabled={rooms.length === 0}
              >
                Print
              </Button>
            </>
          }
        />
      </Box>
      {content}
    </>
  );
}
