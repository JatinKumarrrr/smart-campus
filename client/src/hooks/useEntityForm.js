import { useState } from 'react';
import { formErrors } from '../api/masterData.js';
import { useSaveResource } from './useMasterData.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Only the fields whose value changed, for a PATCH (the API rejects an empty PATCH).
export function changedFields(before, after) {
  return Object.fromEntries(
    Object.entries(after).filter(([key, value]) => !same(before[key], value)),
  );
}

// State and submit logic shared by every create/edit dialog.
// - `item`: the row being edited, or null to create one.
// - `initialValues`: form values as strings (what the inputs hold).
// - `toBody(values, { isEdit })`: turns form values into the request body.
// - `check(values, { isEdit })`: quick browser checks, { field: message } (empty fields only;
//   the server checks everything else and its messages are shown on the fields).
// - `fields`: field names the form can show an error on; `conflictAliases`: see formErrors.
export function useEntityForm({
  resource,
  item,
  initialValues,
  toBody,
  check = () => ({}),
  fields,
  conflictAliases,
  onSaved,
}) {
  const isEdit = Boolean(item);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const save = useSaveResource(resource);

  const body = toBody(values, { isEdit });
  const changes = isEdit ? changedFields(toBody(initialValues, { isEdit }), body) : body;
  const dirty = !isEdit || Object.keys(changes).length > 0;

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
    if (!dirty || save.isPending) return;
    setMessage(null);
    const problems = check(values, { isEdit });
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }
    try {
      const saved = await save.mutateAsync({ id: item?.id, body: changes });
      onSaved(saved);
    } catch (error) {
      const result = formErrors(error, { fields, conflictAliases });
      setErrors(result.fields);
      setMessage(result.message);
    }
  };

  // Props for a TextField: value, onChange, error flag and message. `helperText` shows when
  // there is no error.
  const fieldProps = (name, helperText) => ({
    name,
    value: values[name],
    onChange: (event) => setValue(name, event.target.value),
    error: Boolean(errors[name]),
    helperText: errors[name] ?? helperText,
    disabled: save.isPending,
  });

  return {
    values,
    setValue,
    errors,
    message,
    submit,
    saving: save.isPending,
    dirty,
    isEdit,
    fieldProps,
  };
}
