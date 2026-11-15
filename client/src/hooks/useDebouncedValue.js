import { useEffect, useState } from 'react';

// The value, but only after it has stopped changing for `delay` ms. Used for search boxes so
// typing "AC-32" sends one request, not five.
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
