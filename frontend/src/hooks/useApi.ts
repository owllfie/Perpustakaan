import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage, type PageMeta } from '../lib/api';

type ApiState<T> = {
  data: T | null;
  meta: PageMeta | Record<string, unknown> | null;
  loading: boolean;
  error: string;
};

export function useApiData<T>(path: string | null) {
  const [state, setState] = useState<ApiState<T>>({ data: null, meta: null, loading: Boolean(path), error: '' });
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    if (!path) {
      setState({ data: null, meta: null, loading: false, error: '' });
      return;
    }
    const controller = new AbortController();
    setState((current) => ({ ...current, loading: true, error: '' }));
    api<T>(path, { signal: controller.signal })
      .then((response) => setState({ data: response.data, meta: response.meta, loading: false, error: '' }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({ data: null, meta: null, loading: false, error: errorMessage(error) });
      });
    return () => controller.abort();
  }, [path, refreshToken]);

  const reload = useCallback(() => setRefreshToken((value) => value + 1), []);
  return { ...state, reload };
}

export function useDebouncedValue<T>(value: T, delay = 200): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
