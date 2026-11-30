const TOKEN_KEY = 'vaani_flow_token';
const OFFLINE_CACHE_PREFIX = 'vf_offline_cache:';
const OFFLINE_QUEUE_KEY = 'vf_offline_queue';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

interface QueuedRequest {
  path: string;
  method: string;
  body?: string;
}

export async function flushOfflineQueue(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
  if (!raw) return;
  let queue: QueuedRequest[] = [];
  try {
    queue = JSON.parse(raw) as QueuedRequest[];
  } catch {
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
    return;
  }
  if (queue.length === 0) return;

  const remaining: QueuedRequest[] = [];
  const token = getToken();
  for (const item of queue) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(item.path, { method: item.method, body: item.body, headers });
      if (!res.ok && res.status >= 500) remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  if (remaining.length > 0) localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  else localStorage.removeItem(OFFLINE_QUEUE_KEY);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushOfflineQueue();
  });
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
    }
    if (method === 'GET') {
      try {
        localStorage.setItem(`${OFFLINE_CACHE_PREFIX}${path}`, JSON.stringify(data));
      } catch {
        // Ignore quota exceeded
      }
    }
    return data as T;
  } catch (err) {
    const isNetworkErr =
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      (err instanceof TypeError && /fetch|network/i.test(err.message));

    if (isNetworkErr && method === 'GET') {
      const cached = localStorage.getItem(`${OFFLINE_CACHE_PREFIX}${path}`);
      if (cached) {
        return JSON.parse(cached) as T;
      }
    }

    if (isNetworkErr && ['POST', 'PUT', 'PATCH'].includes(method) && !path.startsWith('/api/auth/')) {
      try {
        const existing = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]') as QueuedRequest[];
        existing.push({
          path,
          method,
          body: typeof options.body === 'string' ? options.body : undefined,
        });
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
        return { offlineQueued: true } as unknown as T;
      } catch {
        // fall through
      }
    }
    throw err;
  }
}
