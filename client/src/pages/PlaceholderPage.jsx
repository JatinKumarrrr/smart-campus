import { Card, Container, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';

// Stand-in for screens that later cards build. `contained` adds page width and padding for
// public pages; staff pages already get both from StaffShell.
export default function PlaceholderPage({ title, contained = false }) {
  const params = Object.entries(useParams());

  const body = (
    <>
      <PageHeader
        title={title}
        subtitle="This screen is a placeholder until its task card is built."
      />
      <Card>
        <EmptyState
          illustration="construction"
          title="Coming in a later card"
          description="The layout, theme and components are ready; the content arrives with this screen's task card."
        />
        {params.length > 0 && (
          <Stack spacing={0.5} sx={{ px: 3, pb: 3, alignItems: 'center' }}>
            {params.map(([name, value]) => (
              <Typography
                key={name}
                variant="body2"
                color="text.secondary"
                sx={{ fontFamily: 'monospace' }}
              >
                {name}: {value}
              </Typography>
            ))}
          </Stack>
        )}
      </Card>
    </>
  );

  return contained ? (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 5 } }}>
      {body}
    </Container>
  ) : (
    body
  );
}
