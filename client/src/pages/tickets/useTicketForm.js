import { useState } from 'react';
import { formErrors } from '../../api/masterData.js';
import { useTicketAction } from '../../hooks/useTickets.js';

// State and submit logic for the ticket action dialogs (assign, reject, merge, reopen) and the
// comment box. Like useEntityForm, but it posts a ticket action.
// - `check(values)`: quick browser checks, { field: message }. The server checks again and
//   its 400 messages are shown on the same fields.
// - `fields`: field names this form can show an error on. Anything else (a 409 "changed
//   meanwhile", a 500) shows as `message` at the top.
export function useTicketForm({ ticketId, action, initialValues, toBody, check, fields, onDone }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const mutation = useTicketAction(ticketId);

  const setValue = (name, value) => {
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (mutation.isPending) return;
    setMessage(null);
    const problems = check ? check(values) : {};
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }
    try {
      const ticket = await mutation.mutateAsync({ action, body: toBody(values) });
      setValues(initialValues);
      setErrors({});
      onDone?.(ticket);
    } catch (error) {
      const result = formErrors(error, { fields });
      setErrors(result.fields);
      setMessage(result.message);
    }
  };

  const fieldProps = (name, helperText) => ({
    name,
    value: values[name],
    onChange: (event) => setValue(name, event.target.value),
    error: Boolean(errors[name]),
    helperText: errors[name] ?? helperText,
    disabled: mutation.isPending,
  });

  return { values, setValue, errors, message, submit, saving: mutation.isPending, fieldProps };
}
