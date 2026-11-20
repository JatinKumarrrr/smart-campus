import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { Box, Button, Card, Stack } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/auth.js';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { CardSkeleton, ListSkeleton } from '../../components/Skeletons.jsx';
import Toast from '../../components/Toast.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { assetRiskKey, useAsset, useAssetQr, useAssetRisk } from '../../hooks/useAssetDetail.js';
import { useResourceOptions } from '../../hooks/useMasterData.js';
import { ADMIN } from '../../lib/roles.js';
import AssetDialog from './AssetDialog.jsx';
import AssetInfoCard from './detail/AssetInfoCard.jsx';
import CostCard from './detail/CostCard.jsx';
import RepeatFailureBanner from './detail/RepeatFailureBanner.jsx';
import RiskCard from './detail/RiskCard.jsx';
import TicketHistory from './detail/TicketHistory.jsx';

const MAX_ID = 2147483647;

function StateCard({ children }) {
  return <Card sx={{ mt: 2 }}>{children}</Card>;
}

function BackLink() {
  return (
    <Button
      component={RouterLink}
      to="/assets"
      startIcon={<ArrowBackRounded />}
      size="small"
      sx={{ mb: 1 }}
    >
      Back to assets
    </Button>
  );
}

function NotFound() {
  return (
    <StateCard>
      <EmptyState
        title="Asset not found"
        description="It may have a wrong number in the link."
        illustration="lost"
        action={
          <Button component={RouterLink} to="/assets" variant="outlined">
            Go to assets
          </Button>
        }
      />
    </StateCard>
  );
}

function DetailSkeleton() {
  return (
    <Box role="status" aria-label="Loading asset">
      <CardSkeleton count={2} />
      <Box sx={{ mt: 3 }}>
        <ListSkeleton rows={4} />
      </Box>
    </Box>
  );
}

// /assets/:id (SDLC §17 #11) for Admin; read-only for Technician. Every score, flag and cost
// comes from GET /api/analytics/assets/:id/risk; the page only shows it and lists the tickets
// behind each number (decision 0021).
export default function AssetDetailPage() {
  const { id } = useParams();
  const validId = /^\d+$/.test(id ?? '') && Number(id) > 0 && Number(id) <= MAX_ID;
  const assetId = validId ? Number(id) : null;
  const { user } = useAuth();
  const isAdmin = user?.role === ADMIN;
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState(null);

  const assetQuery = useAsset(assetId, { enabled: validId });
  const riskQuery = useAssetRisk(assetId, { enabled: validId });
  const qrQuery = useAssetQr(assetId, { enabled: validId && isAdmin });
  const blocks = useResourceOptions('blocks', {}, { enabled: isAdmin && editing });
  const assetTypes = useResourceOptions('asset-types', {}, { enabled: isAdmin && editing });

  const tickets = riskQuery.data?.tickets;
  const ticketsById = useMemo(() => new Map((tickets ?? []).map((t) => [t.id, t])), [tickets]);
  const canOpen = (ticket) =>
    isAdmin || (ticket.assignedToId != null && ticket.assignedToId === user?.id);

  if (!validId) return <NotFound />;

  const failed = [assetQuery, riskQuery].find((query) => query.isError);
  if (failed) {
    const status = failed.error?.response?.status;
    if (status === 404 || status === 400) return <NotFound />;
    return (
      <>
        <BackLink />
        <StateCard>
          <ErrorState
            title="Couldn't load this asset"
            message={errorMessage(failed.error)}
            onRetry={() => {
              if (assetQuery.isError) assetQuery.refetch();
              if (riskQuery.isError) riskQuery.refetch();
            }}
          />
        </StateCard>
      </>
    );
  }
  if (assetQuery.isPending || riskQuery.isPending) return <DetailSkeleton />;

  const asset = assetQuery.data;
  const { risk, recurrence, repairVsReplace } = riskQuery.data;
  const shared = { ticketsById, canOpen };

  return (
    <>
      <BackLink />
      <PageHeader
        eyebrow={asset.assetCode}
        title={asset.name}
        subtitle={`Block ${asset.room.block.code} · Room ${asset.room.number}${isAdmin ? '' : ' · Read-only'}`}
      />
      <Stack spacing={3}>
        <RepeatFailureBanner recurrence={recurrence} {...shared} />
        <AssetInfoCard
          asset={asset}
          isAdmin={isAdmin}
          qrQuery={qrQuery}
          onEdit={() => setEditing(true)}
        />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
            gap: 3,
          }}
        >
          <RiskCard risk={risk} criticality={asset.criticality} {...shared} />
          <CostCard costs={repairVsReplace} {...shared} />
        </Box>
        <TicketHistory tickets={tickets} canOpen={canOpen} />
      </Stack>

      {isAdmin && editing && (
        <AssetDialog
          item={asset}
          blocks={blocks.items}
          assetTypes={assetTypes.items}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            // Criticality and replacement cost change the score and the cost prompt.
            queryClient.invalidateQueries({ queryKey: assetRiskKey(assetId) });
            setToast({ message: `${saved.assetCode} saved.` });
          }}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
