/** Fetch helper for pages: sends JSON, returns {ok,data}, and bounces to /login when the session ended. */
export async function api<T = any>(url: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; status: number; data: T }> {
  const r = await fetch(url, {
    method: init?.method ?? (init?.body !== undefined ? 'POST' : 'GET'),
    headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store'
  });
  if (r.status === 401 && !url.startsWith('/api/auth/') && !url.startsWith('/api/cashier/') && url !== '/api/redeem') {
    window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname);
  }
  const data = (await r.json().catch(() => ({}))) as T;
  return { ok: r.ok, status: r.status, data };
}
