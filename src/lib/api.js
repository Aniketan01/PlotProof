const TOKEN_KEY = 'plotproof_jwt';
const USER_KEY = 'plotproof_user';

export const session = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  save(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/**
 * Small fetch wrapper: attaches the session token, parses JSON and turns
 * failures into friendly, human-readable messages.
 */
export async function api(path, { method = 'GET', body, form, signal } = {}) {
  const headers = {};
  const token = session.token;
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError("We couldn't reach PlotProof. Please check your connection and try again.", 0);
  }

  let data = null;
  if ((res.headers.get('content-type') || '').includes('application/json')) {
    data = await res.json().catch(() => null);
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      window.dispatchEvent(new CustomEvent('plotproof:session-expired'));
    }
    const fallback = res.status >= 500
      ? 'Something went wrong on our side. Please try again in a moment.'
      : `Request failed (error ${res.status}).`;
    throw new ApiError(data?.error || fallback, res.status);
  }
  return data;
}

export async function downloadJson(path, filename) {
  const data = await api(path);
  saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename);
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Download a protected/unprotected file via fetch so we can show progress & errors. */
export async function downloadFile(path, filename) {
  const headers = {};
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(`/api${path}`, { headers }).catch(() => null);
  if (!res || !res.ok) {
    let message = 'Download failed. Please try again.';
    try {
      message = (await res.json()).error || message;
    } catch { /* ignore */ }
    throw new ApiError(message, res?.status || 0);
  }
  saveBlob(await res.blob(), filename);
}
