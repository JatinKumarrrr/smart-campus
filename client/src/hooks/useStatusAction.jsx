import { useState } from 'react';
import { errorMessage } from '../api/auth.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useSaveResource } from './useMasterData.js';

// Deactivate, reactivate and retire: a PATCH with one field.
// - `confirm(action)` asks first in a ConfirmDialog (things that take something away). If the
//   server refuses (e.g. the self-lockout 409), its message shows inside the dialog.
// - `runNow(action)` sends at once (reactivate); a failure shows as an error toast.
// An action is { id, body, title, message, confirmLabel, success }.
export function useStatusAction(resource, showToast) {
  const save = useSaveResource(resource);
  const [action, setAction] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  // Rows with a request on the way. A row's button stays disabled until its own request ends,
  // even if another row is changed meanwhile, so a quick second click cannot send it twice.
  const [busy, setBusy] = useState(() => new Set());
  const mark = (id, on) =>
    setBusy((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const perform = async (next) => {
    mark(next.id, true);
    try {
      await save.mutateAsync({ id: next.id, body: next.body });
    } finally {
      mark(next.id, false);
    }
    showToast({ message: next.success });
  };

  const confirm = (next) => {
    setError('');
    setAction(next);
    setOpen(true);
  };

  const runNow = async (next) => {
    if (busy.has(next.id)) return;
    try {
      await perform(next);
    } catch (failure) {
      showToast({ message: errorMessage(failure), severity: 'error' });
    }
  };

  const handleConfirm = async () => {
    setError('');
    try {
      await perform(action);
      setOpen(false);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  const dialog = (
    <ConfirmDialog
      open={open}
      title={action?.title}
      message={action?.message}
      confirmLabel={action?.confirmLabel}
      tone="danger"
      loading={save.isPending}
      error={error}
      onConfirm={handleConfirm}
      onCancel={() => setOpen(false)}
    />
  );

  return { confirm, runNow, dialog, isBusy: (id) => busy.has(id) };
}
