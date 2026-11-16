import AcUnitRounded from '@mui/icons-material/AcUnitRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import DevicesOtherOutlined from '@mui/icons-material/DevicesOtherOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { Box, Button, Card, CardActionArea, Skeleton, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { friendlyMessage } from '../../api/public.js';
import { AssetStatusChip } from '../../components/AssetChips.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import PublicPage from '../../components/PublicPage.jsx';
import ToneChip from '../../components/ToneChip.jsx';
import { useRoom } from '../../hooks/usePublic.js';

// The seed's asset types are things like "Air conditioner" and "Ceiling fan". Anything else
// gets a generic device icon.
export function AssetTypeIcon({ name = '' }) {
  return /air|ac\b|cool/i.test(name) ? <AcUnitRounded /> : <DevicesOtherOutlined />;
}

export function OpenIssueBadge({ count }) {
  return count > 0 ? (
    <ToneChip
      tone="warning"
      icon={<ReportProblemOutlined />}
      label={`${count} open ${count === 1 ? 'issue' : 'issues'}`}
    />
  ) : (
    <ToneChip tone="success" icon={<CheckCircleOutlineRounded />} label="No open issues" />
  );
}

export function IconBadge({ children }) {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        width: 44,
        height: 44,
        flexShrink: 0,
        borderRadius: `${theme.app.radius.control}px`,
        display: 'grid',
        placeItems: 'center',
        color: theme.palette.tone.primary.fg,
        backgroundColor: theme.palette.tone.primary.bg,
        border: `1px solid ${theme.palette.tone.primary.border}`,
      })}
    >
      {children}
    </Box>
  );
}

function RoomSkeleton() {
  return (
    <Box role="status" aria-busy="true" aria-label="Loading room">
      <Skeleton width="40%" height={20} />
      <Skeleton width="70%" height={40} />
      <Stack spacing={1.5} sx={{ mt: 3 }}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} variant="rounded" height={88} />
        ))}
      </Stack>
    </Box>
  );
}

// Screen 1 (SDLC §17): the room, its assets with open-issue badges, tap one to report.
export default function RoomPage() {
  const { roomToken } = useParams();
  const { data, isPending, isError, error, refetch } = useRoom(roomToken);

  return (
    <PublicPage>
      {isPending && <RoomSkeleton />}
      {isError && error?.response?.status === 404 && (
        <EmptyState
          illustration="lost"
          titleComponent="h1"
          title="We can't find this room"
          description="The QR code may be old, or the room may no longer be in use. Try finding the asset by its code instead."
          action={
            <Button
              component={RouterLink}
              to="/find"
              variant="contained"
              startIcon={<SearchRounded />}
            >
              Find an asset
            </Button>
          }
        />
      )}
      {isError && error?.response?.status !== 404 && (
        <ErrorState
          title="Couldn't load this room"
          message={friendlyMessage(error)}
          onRetry={refetch}
        />
      )}
      {data && (
        <>
          <PageHeader
            eyebrow={`${data.block.name} · Floor ${data.room.floor}`}
            title={
              data.room.label
                ? `Room ${data.room.number} · ${data.room.label}`
                : `Room ${data.room.number}`
            }
            subtitle="Which asset has the problem? Tap it to report."
          />
          {data.assets.length === 0 ? (
            <EmptyState
              illustration="inbox"
              title="No assets in this room"
              description="Nothing has been registered here yet. Please tell the maintenance office."
            />
          ) : (
            <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {data.assets.map((asset) => (
                <li key={asset.id}>
                  <Card>
                    <CardActionArea
                      component={RouterLink}
                      to={`/a/${asset.qrToken}`}
                      aria-label={`Report a problem with ${asset.name}, ${asset.assetCode}`}
                      sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, minHeight: 88 }}
                    >
                      <IconBadge>
                        <AssetTypeIcon name={asset.assetType.name} />
                      </IconBadge>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                          {asset.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {asset.assetCode} · {asset.assetType.name}
                        </Typography>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.5 }}
                        >
                          <OpenIssueBadge count={asset.openIssueCount} />
                          {asset.status !== 'OPERATIONAL' && (
                            <AssetStatusChip status={asset.status} />
                          )}
                        </Stack>
                      </Box>
                      <ChevronRightRounded aria-hidden color="action" />
                    </CardActionArea>
                  </Card>
                </li>
              ))}
            </Stack>
          )}
        </>
      )}
    </PublicPage>
  );
}
