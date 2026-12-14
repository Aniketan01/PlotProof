import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Moon, Sun, Menu, X, Globe, ChevronDown, LayoutDashboard, LogOut, Check } from 'lucide-react';
import { Logo, cx } from './ui';
import { initials } from '../lib/format';

const LANGS = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'kn', label: 'ಕನ್ನಡ', short: 'ಕ' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' }
];

const ROLE_LABEL = { buyer: 'Buyer', seller: 'Seller', officer: 'Officer' };

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const handler = (e) => ref.current && !ref.current.contains(e.target) && onOutside();
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside]);
}

export default function Navbar({ path, navigate, user, onLogout }) {
  const { t, i18n } = useTranslation();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const langRef = useRef(null);
  const userRef = useRef(null);
  useClickOutside(langRef, () => setLangOpen(false));
  useClickOutside(userRef, () => setUserOpen(false));

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('plotproof_dark', String(dark));
  }, [dark]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setMobileOpen(false), [path]);

  const setLang = (code) => {
    i18n.changeLanguage(code);
    localStorage.setItem('plotproof_lang', code);
    document.documentElement.lang = code;
    setLangOpen(false);
  };

  const isPortal = path.startsWith('/app');
  const links = [
    { label: t('nav_how'), to: '/#how' },
    { label: t('nav_documents'), to: '/#documents' },
    { label: t('nav_pricing'), to: '/#calculator' },
    { label: t('nav_verify'), to: '/verify' },
    { label: t('nav_faq'), to: '/#faq' }
  ];
  const current = LANGS.find((l) => l.code === i18n.language) || LANGS[0];

  return (
    <header
      className={cx(
        'sticky top-0 z-50 border-b transition-all duration-300',
        scrolled || isPortal ? 'border-line bg-surface/85 backdrop-blur-xl' : 'border-transparent bg-canvas/0'
      )}
    >
      <div className={cx('flex h-16 items-center justify-between gap-4', isPortal ? 'px-4 sm:px-6' : 'container-pp')}>
        <button onClick={() => navigate('/')} aria-label="PlotProof home" className="shrink-0">
          <Logo size={32} />
        </button>

        {!isPortal && (
          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <button key={l.to} onClick={() => navigate(l.to)} className="nav-link relative px-3 py-2 text-sm font-medium text-body transition-colors hover:text-ink">
                {l.label}
              </button>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-1.5">
          {/* Language */}
          <div className="relative" ref={langRef}>
            <button
              onClick={() => setLangOpen((v) => !v)}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-body hover:bg-subtle"
              aria-label="Change language"
              aria-expanded={langOpen}
            >
              <Globe className="h-4 w-4" />
              <span className="hidden sm:inline">{current.short}</span>
            </button>
            {langOpen && (
              <div className="absolute right-0 mt-2 w-40 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-lift)] animate-scale-in">
                {LANGS.map((l) => (
                  <button key={l.code} onClick={() => setLang(l.code)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-subtle">
                    <span className="text-ink">{l.label}</span>
                    {l.code === current.code && <Check className="h-4 w-4 text-brand-600" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setDark((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-body hover:bg-subtle max-[359px]:hidden"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun key="sun" className="pop h-4 w-4" /> : <Moon key="moon" className="pop h-4 w-4" />}
          </button>

          {user ? (
            <div className="relative ml-1" ref={userRef}>
              <button
                onClick={() => setUserOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl py-1 pr-2 pl-1 hover:bg-subtle"
                aria-expanded={userOpen}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-xs font-bold text-white">{initials(user.name)}</span>
                <span className="hidden text-left md:block">
                  <span className="block max-w-[160px] truncate text-[13px] font-semibold leading-tight text-ink">{user.name}</span>
                  <span className="block text-[11px] leading-tight text-muted">{ROLE_LABEL[user.role]} account</span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-muted md:block" />
              </button>
              {userOpen && (
                <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-lift)] animate-scale-in">
                  <div className="border-b border-line px-3 py-2.5">
                    <div className="truncate text-sm font-semibold text-ink">{user.name}</div>
                    <div className="truncate text-xs text-muted">{user.email}</div>
                  </div>
                  <button onClick={() => { setUserOpen(false); navigate('/app'); }} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-subtle">
                    <LayoutDashboard className="h-4 w-4" /> {t('dashboard')}
                  </button>
                  <button onClick={() => { setUserOpen(false); onLogout(); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                    <LogOut className="h-4 w-4" /> {t('signOut')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="ml-1 hidden items-center gap-1.5 sm:flex">
              <button onClick={() => navigate('/login')} className="btn btn-sm btn-ghost">{t('login')}</button>
              <button onClick={() => navigate('/signup')} className="btn btn-sm btn-dark">{t('signUp')}</button>
            </div>
          )}

          {!isPortal && (
            <button className="flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-subtle lg:hidden" onClick={() => setMobileOpen((v) => !v)} aria-label="Menu">
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {mobileOpen && !isPortal && (
        <div className="stagger border-t border-line bg-surface px-5 pt-2 pb-5 lg:hidden">
          {links.map((l) => (
            <button key={l.to} onClick={() => { setMobileOpen(false); navigate(l.to); }} className="block w-full rounded-lg px-2 py-3 text-left text-[15px] font-medium text-ink hover:bg-subtle">
              {l.label}
            </button>
          ))}
          {!user && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => navigate('/login')} className="btn btn-md btn-secondary">{t('login')}</button>
              <button onClick={() => navigate('/signup')} className="btn btn-md btn-dark">{t('signUp')}</button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
