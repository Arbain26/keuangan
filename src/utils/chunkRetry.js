const CHUNK_RELOAD_KEY = 'chunk_auto_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15000;
const CHUNK_QUERY_PARAM = '_r';

export const isChunkLoadError = (error) => {
  const message = error?.message || error?.toString?.() || '';
  return (
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Importing a module script failed') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('Loading chunk')
  );
};

export const shouldAttemptChunkReload = () => {
  if (typeof window === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  try {
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    return !lastReload || Date.now() - lastReload > CHUNK_RELOAD_COOLDOWN_MS;
  } catch {
    return false;
  }
};

export const markChunkReloadAttempt = () => {
  try {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    /* ignore storage errors */
  }
};

export const clearChunkReloadMark = () => {
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    /* ignore storage errors */
  }
};

export const buildReloadUrl = () => {
  const url = new URL(window.location.href);
  url.searchParams.set(CHUNK_QUERY_PARAM, String(Date.now()));
  return url.toString();
};

export const reloadPreservingUrl = () => {
  markChunkReloadAttempt();
  window.location.replace(buildReloadUrl());
};

export const cleanReloadParam = () => {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has(CHUNK_QUERY_PARAM)) {
      url.searchParams.delete(CHUNK_QUERY_PARAM);
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    /* ignore URL/history errors */
  }
};
