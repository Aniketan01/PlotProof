import { useEffect, useState, useCallback } from 'react';

function currentPath() {
  const params = new URLSearchParams(window.location.search);
  const cert = params.get('cert');
  if (cert) return `/verify/${encodeURIComponent(cert)}`;
  return window.location.pathname || '/';
}

/** Tiny history-based router — keeps the back button working everywhere. */
export function useRouter() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    // Normalise legacy ?cert= links into /verify/:id
    if (new URLSearchParams(window.location.search).get('cert')) {
      window.history.replaceState({}, '', currentPath());
    }
    const onPop = () => setPath(currentPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to, { replace = false } = {}) => {
    const [url, hash] = to.split('#');
    const pathname = url.split('?')[0];
    if (url && url !== window.location.pathname + window.location.search) {
      window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
      setPath(pathname);
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    }
    if (hash) {
      setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, []);

  return { path, navigate };
}

export function matchPath(pattern, path) {
  const p = pattern.split('/').filter(Boolean);
  const a = path.split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}
