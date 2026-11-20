import EditOutlined from '@mui/icons-material/EditOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import PrintOutlined from '@mui/icons-material/PrintOutlined';
import QrCode2Rounded from '@mui/icons-material/QrCode2Rounded';
import { Box, Button, CardContent, Skeleton, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { AssetStatusChip, CriticalityChip } from '../../../components/AssetChips.jsx';
import SectionCard from '../../../components/SectionCard.jsx';
import ToneChip from '../../../components/ToneChip.jsx';
import { formatDate } from '../../../lib/dates.js';
import { formatRupees } from './format.js';

function Field({ label, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      <Box sx={{ typography: 'body2', overflowWrap: 'anywhere' }}>{children}</Box>
    </Box>
  );
}

const QR_BOX = {
  width: 132,
  height: 132,
  flexShrink: 0,
  borderRadius: 1.5,
  border: 1,
  borderColor: 'divider',
  display: 'grid',
  placeItems: 'center',
  textAlign: 'center',
  p: 1,
};

// Admins see the asset's QR (decision 0006). Technicians see a note instead (decision 0021).
function QrBlock({ asset, isAdmin, qrQuery }) {
  if (!isAdmin) {
    return (
      <Box sx={QR_BOX}>
        <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
          <QrCode2Rounded aria-hidden sx={{ color: 'text.secondary' }} />
          <Typography variant="caption" color="text.secondary">
            QR code: admin only
          </Typography>
        </Stack>
      </Box>
    );
  }
  if (qrQuery.isPending) {
    return <Skeleton variant="rounded" width={132} height={132} aria-label="Loading QR code" />;
  }
  if (qrQuery.isError) {
    return (
      <Box sx={QR_BOX}>
        <Typography variant="caption" color="text.secondary">
          QR code unavailable
        </Typography>
      </Box>
    );
  }
  return (
    <Box sx={(theme) => ({ ...QR_BOX, p: 0.5, bgcolor: theme.app.print.paper })}>
      <Box
        component="img"
        src={qrQuery.data.pngDataUrl}
        alt={`QR code for ${asset.assetCode}`}
        sx={{ width: '100%', height: '100%' }}
      />
    </Box>
  );
}

// Asset info (SDLC §17 #11): QR, status, criticality, location, service dates.
export default function AssetInfoCard({ asset, isAdmin, qrQuery, onEdit }) {
  const overdue = asset.nextServiceDue && new Date(asset.nextServiceDue).getTime() < Date.now();
  return (
    <SectionCard
      title="Asset info"
      actions={
        isAdmin && (
          <>
            <Button
              component={RouterLink}
              to={`/admin/qr-sheet/${asset.room.block.id}`}
              variant="outlined"
              size="small"
              startIcon={<PrintOutlined />}
            >
              Print QR sheet
            </Button>
            <Button variant="contained" size="small" startIcon={<EditOutlined />} onClick={onEdit}>
              Edit
            </Button>
          </>
        )
      }
    >
      <CardContent sx={{ pt: 0 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5}>
          <Box sx={{ alignSelf: { xs: 'center', sm: 'flex-start' } }}>
            <QrBlock asset={asset} isAdmin={isAdmin} qrQuery={qrQuery} />
          </Box>
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, minmax(0, 1fr))' },
              gap: 2,
            }}
          >
            <Field label="Status">
              <AssetStatusChip status={asset.status} />
            </Field>
            <Field label="Criticality">
              <CriticalityChip criticality={asset.criticality} />
            </Field>
            <Field label="Type">{asset.assetType?.name ?? '—'}</Field>
            <Field label="Location">
              Block {asset.room.block.code} · Room {asset.room.number}
              {asset.room.label ? ` · ${asset.room.label}` : ''}
            </Field>
            <Field label="Last serviced">{formatDate(asset.lastServicedAt)}</Field>
            <Field label="Next service due">
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <span>{formatDate(asset.nextServiceDue)}</span>
                {overdue && (
                  <ToneChip tone="warning" icon={<EventBusyOutlined />} label="Service overdue" />
                )}
              </Stack>
              {!asset.nextServiceDue && (
                <Typography variant="caption" color="text.secondary">
                  Needs a last service date and a service interval
                </Typography>
              )}
            </Field>
            <Field label="Installed on">{formatDate(asset.installedOn)}</Field>
            <Field label="Warranty until">{formatDate(asset.warrantyUntil)}</Field>
            <Field label="Replacement cost">{formatRupees(asset.replacementCost)}</Field>
          </Box>
        </Stack>
      </CardContent>
    </SectionCard>
  );
}
