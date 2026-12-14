import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LandingPage from './components/LandingPage';
import AuthPage from './components/AuthPage';
import CertificateVerifyPage from './components/CertificateVerifyPage';
import LegalPage, { LEGAL_PATHS } from './components/LegalPages';
import { useRouter, matchPath } from './lib/router';
import { api, session } from './lib/api';
import { greetingName } from './lib/format';
import { Spinner, useToast } from './components/ui';

const Portal = lazy(() => import('./components/portal/Portal'));

export default function App() {
  const { path, navigate } = useRouter();
  const toast = useToast();
  const [user, setUser] = useState(() => (session.token ? session.user : null));

  const [demo, setDemo] = useState(false);
  useEffect(() => { api('/config').then((c) => setDemo(c.demo)).catch(() => {}); }, []);

  const updateUser = useCallback((fresh) => {
    session.save(null, fresh);
    setUser(fresh);
  }, []);

  // Validate a restored session quietly in the background
  useEffect(() => {
    if (!session.token) return;
    api('/auth/me')
      .then(({ user: fresh }) => {
        session.save(null, fresh);
        setUser(fresh);
      })
      .catch(() => {});
  }, []);

  const logout = useCallback((message) => {
    session.clear();
    setUser(null);
    navigate('/');
    if (message) toast.info(message);
  }, [navigate, toast]);

  useEffect(() => {
    const onExpired = () => logout('Your session expired. Please log in again.');
    window.addEventListener('plotproof:session-expired', onExpired);
    return () => window.removeEventListener('plotproof:session-expired', onExpired);
  }, [logout]);

  const onAuthenticated = (token, profile) => {
    session.save(token, profile);
    setUser(profile);
    toast.success(`Welcome, ${greetingName(profile.name)}!`, profile.role === 'officer' ? 'Your review queue is ready.' : 'Let’s get your property verified.');
    navigate(profile.role === 'officer' ? '/app/review' : '/app');
  };

  const isPortal = path === '/app' || path.startsWith('/app/');
  const isAuth = path === '/login' || path === '/signup';

  // Protect the portal
  useEffect(() => {
    if (isPortal && !user) navigate('/login', { replace: true });
    if (isAuth && user) navigate('/app', { replace: true });
  }, [isPortal, isAuth, user, navigate]);

  const certMatch = matchPath('/verify/:certId', path);

  let page;
  if (isPortal && user) {
    page = <Portal path={path} navigate={navigate} user={user} onUser={updateUser} />;
  } else if (isAuth) {
    page = <AuthPage demo={demo} mode={path === '/signup' ? 'signup' : 'login'} navigate={navigate} onAuthenticated={onAuthenticated} />;
  } else if (LEGAL_PATHS.includes(path)) {
    page = <LegalPage key={path} path={path} user={user} />;
  } else if (certMatch || path === '/verify') {
    page = <CertificateVerifyPage certId={certMatch?.certId} navigate={navigate} />;
  } else {
    page = <LandingPage navigate={navigate} user={user} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">Skip to content</a>
      {demo && <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-950">Demo version with sample data. Please do not upload real documents.</div>}
      <Navbar path={path} navigate={navigate} user={user} onLogout={() => logout('You have been signed out.')} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Suspense fallback={<div className="flex min-h-[60vh] items-center justify-center"><Spinner className="h-7 w-7" /></div>}>{page}</Suspense>
      </main>
      {!isPortal && !isAuth && <Footer navigate={navigate} />}
    </div>
  );
}
