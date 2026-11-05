import { Box, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';

export default function PlaceholderPage({ title }) {
  const params = useParams();

  return (
    <Box sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      <Typography color="text.secondary">This screen is a placeholder.</Typography>
      {Object.entries(params).map(([name, value]) => (
        <Typography key={name}>
          {name}: {value}
        </Typography>
      ))}
    </Box>
  );
}
