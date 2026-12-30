import { useCallback, useEffect, useState } from 'react';

export class ApiError extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) { super(message); }
}

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is it still running?');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new ApiError(data?.error ?? 'Cannot reach the server. Is it still running?', data?.fields);
  return data as T;
}

/** GET with loading/error state; keeps showing old data while refetching. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let live = true;
    api<T>(path).then(
      (data) => live && setState({ path, data }),
      (e: Error) => live && setState({ path, error: e.message }),
    );
    return () => { live = false; };
  }, [path, version]);
  // Never show one record's data under another record's URL.
  const sameResource = state.path.split('?')[0] === path.split('?')[0];
  return { data: sameResource ? state.data : undefined, error: sameResource ? state.error : undefined, reload };
}
