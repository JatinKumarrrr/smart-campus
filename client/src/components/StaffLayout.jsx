import { AppBar, Container, Toolbar, Typography } from '@mui/material';
import { Outlet } from 'react-router-dom';

// Plain layout for the skeleton. P0-T5 replaces it with StaffShell.
export default function StaffLayout() {
  return (
    <>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div">
            Smart Campus Staff
          </Typography>
        </Toolbar>
      </AppBar>
      <Container component="main">
        <Outlet />
      </Container>
    </>
  );
}
