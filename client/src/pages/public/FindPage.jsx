import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import {
  Box,
  Card,
  CardActionArea,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { friendlyMessage } from '../../api/public.js';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorState from '../../components/ErrorState.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import PublicPage from '../../components/PublicPage.jsx';
import { ListSkeleton } from '../../components/Skeletons.jsx';
import { useAssetSearch } from '../../hooks/usePublic.js';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { AssetTypeIcon, IconBadge } from './RoomPage.jsx';

const SEARCH_LIMIT = 20; // same as the server's SEARCH_LIMIT (decision 0011)

// Screen 3 (SDLC §17): search by asset code, room number or block, then open the asset.
export default function FindPage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const [text, setText] = useState(urlQuery);
  const q = useDebouncedValue(text.trim(), 300).slice(0, 50);

  // Keep the address bar in step with the (debounced) search, so a refresh keeps it.
  useEffect(() => {
    if (q !== urlQuery.trim()) setParams(q ? { q } : {}, { replace: true });
  }, [q, urlQuery, setParams]);

  const { data, isFetching, isError, error, refetch } = useAssetSearch(q);
  const waiting = text.trim() !== q || (q.length > 0 && isFetching && !data);

  return (
    <PublicPage>
      <PageHeader
        title="Find an asset"
        subtitle="Search by asset code (AC-32-204-01), room number or block."
      />
      <TextField
        fullWidth
        type="search"
        label="Search"
        placeholder="e.g. AC-32 or 204"
        value={text}
        onChange={(event) => setText(event.target.value)}
        slotProps={{
          htmlInput: { maxLength: 50 },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded aria-hidden />
              </InputAdornment>
            ),
          },
        }}
      />
      <Box sx={{ mt: 3 }} aria-live="polite">
        {q.length === 0 && text.trim() === '' && (
          <EmptyState
            illustration="search"
            title="Start typing to search"
            description="You can also scan the QR code on the room or the asset."
          />
        )}
        {waiting && q.length > 0 && <ListSkeleton rows={3} />}
        {!waiting && isError && (
          <ErrorState title="Couldn't search" message={friendlyMessage(error)} onRetry={refetch} />
        )}
        {!waiting && data && data.length === 0 && (
          <EmptyState
            illustration="search"
            title="Nothing found"
            description={`No asset matches "${q}". Check the code on the asset's sticker, or try just the room number.`}
          />
        )}
        {!waiting && data && data.length > 0 && (
          <>
            <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {data.map((asset) => (
                <li key={asset.id}>
                  <Card>
                    <CardActionArea
                      component={RouterLink}
                      to={`/a/${asset.qrToken}`}
                      sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}
                    >
                      <IconBadge>
                        <AssetTypeIcon name={asset.assetType?.name} />
                      </IconBadge>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                          {asset.name}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {asset.assetCode}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {asset.block.name} · Room {asset.room.number} · Floor {asset.room.floor}
                        </Typography>
                      </Box>
                      <ChevronRightRounded aria-hidden color="action" />
                    </CardActionArea>
                  </Card>
                </li>
              ))}
            </Stack>
            {data.length >= SEARCH_LIMIT && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 2, textAlign: 'center' }}
              >
                Showing the first {SEARCH_LIMIT} matches. Type more to narrow them down.
              </Typography>
            )}
          </>
        )}
      </Box>
    </PublicPage>
  );
}
