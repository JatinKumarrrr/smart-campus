import { Box, Tab, Tabs } from '@mui/material';
import { useState } from 'react';
import PageHeader from '../../../components/PageHeader.jsx';
import Toast from '../../../components/Toast.jsx';
import { useSearchState } from '../../../hooks/useSearchState.js';
import AssetTypesTab from './AssetTypesTab.jsx';
import DepartmentsTab from './DepartmentsTab.jsx';
import UsersTab from './UsersTab.jsx';

const TABS = [
  { value: 'departments', label: 'Departments', Panel: DepartmentsTab },
  { value: 'asset-types', label: 'Asset types', Panel: AssetTypesTab },
  { value: 'users', label: 'Users', Panel: UsersTab },
];

const DEFAULTS = { tab: 'departments', role: '', department: '', page: 1, pageSize: 20 };

// /admin/settings (SDLC §17 #13, FR-04 and FR-06): departments, asset types and users in tabs.
// The tab is in the URL (?tab=users), so it survives a refresh.
export default function SettingsPage() {
  const [state, setState] = useSearchState(DEFAULTS);
  const [toast, setToast] = useState(null);
  const current = TABS.find((tab) => tab.value === state.tab) ?? TABS[0];
  const { Panel } = current;

  // A new tab starts clean: no filters or page from the previous one.
  const changeTab = (event, value) =>
    setState({ tab: value, role: '', department: '', page: 1, pageSize: 20 });

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Settings"
        subtitle="Departments, asset types and staff accounts."
      />
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs
          value={current.value}
          onChange={changeTab}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label="Settings sections"
        >
          {TABS.map((tab) => (
            <Tab
              key={tab.value}
              value={tab.value}
              label={tab.label}
              id={`settings-tab-${tab.value}`}
              aria-controls={`settings-panel-${tab.value}`}
            />
          ))}
        </Tabs>
      </Box>
      <Box
        role="tabpanel"
        id={`settings-panel-${current.value}`}
        aria-labelledby={`settings-tab-${current.value}`}
      >
        <Panel state={state} setState={setState} showToast={setToast} />
      </Box>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
