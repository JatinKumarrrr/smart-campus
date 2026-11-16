import { Container } from '@mui/material';

// Width and spacing shared by the public pages, so they line up and stay inside 360 px.
export default function PublicPage({ children, width = 'sm' }) {
  return (
    <Container maxWidth={width} sx={{ py: { xs: 3, md: 5 }, px: { xs: 2, sm: 3 } }}>
      {children}
    </Container>
  );
}
