import { useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

// Filters, page and tab live in the URL (?status=RETIRED&page=2), so a refresh or a shared
// link keeps them. Changes replace the history entry, so Back leaves the page.
// `defaults` (a constant outside the component) lists the keys and their default values;
// values come back as strings. Changing anything other than the page goes back to page 1.
// Numbers (page, pageSize) from a hand-edited or old link are checked, so a bad value falls
// back to the default instead of making every request fail with 400.
const PAGE_SIZE_MAX = 100;

function readValue(params, key, fallback) {
  const raw = params.get(key);
  if (raw === null) return String(fallback);
  if (typeof fallback !== 'number') return raw;
  const number = Number(raw);
  const limit = /pagesize$/i.test(key) ? PAGE_SIZE_MAX : Number.MAX_SAFE_INTEGER;
  return Number.isInteger(number) && number >= 1 && number <= limit ? raw : String(fallback);
}

export function useSearchState(defaults) {
  const [params, setParams] = useSearchParams();

  const values = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(defaults).map(([key, value]) => [key, readValue(params, key, value)]),
      ),
    [params, defaults],
  );

  // React Router's setter changes on every URL change; keep `update` the same function so
  // effects that depend on it do not re-run.
  const setParamsRef = useRef(setParams);
  setParamsRef.current = setParams;

  const update = useCallback(
    (patch, { keepPage = false } = {}) => {
      setParamsRef.current(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(patch)) {
            const isDefault =
              defaults[key] !== undefined && String(value) === String(defaults[key]);
            if (value === '' || value === null || value === undefined || isDefault)
              next.delete(key);
            else next.set(key, String(value));
          }
          if (!('page' in patch) && !keepPage) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [defaults],
  );

  return [values, update];
}
