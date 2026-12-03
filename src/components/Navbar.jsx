import React, { useState, useEffect } from 'react';
import { Building2, Home, FileText, LogIn, UserPlus, Moon, Sun, Menu, X, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Navbar({ currentView, setCurrentView, currentUser, onLogout }) {
  const { t, i18n } = useTranslation();
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('plotproof_dark') === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('plotproof_dark', String(darkMode));
  }, [darkMode]);

  const handleLangChange = (lang) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('plotproof_lang', lang);
  };

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
        {/* Brand */}
        <div
          onClick={() => setCurrentView('home')}
          className="flex items-center gap-3 cursor-pointer select-none"
        >
          <div className="bg-emerald-800 text-white p-2.5 rounded-xl shadow-xs flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold text-slate-900 tracking-tight">PlotProof</span>
              <span className="hidden sm:inline text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded uppercase">
                Gov Portal
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500">{t('brandSubtitle')}</p>
          </div>
        </div>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            onClick={() => setCurrentView('home')}
            className={`flex items-center gap-1.5 transition cursor-pointer hover:text-emerald-800 ${
              currentView === 'home' ? 'text-emerald-800 font-bold' : ''
            }`}
          >
            <Home className="w-4 h-4" />
            {t('home')}
          </button>

          <button
            onClick={() => setCurrentView('portal')}
            className={`flex items-center gap-1.5 transition cursor-pointer hover:text-emerald-800 ${
              currentView === 'portal' ? 'text-emerald-800 font-bold' : ''
            }`}
          >
            <FileText className="w-4 h-4" />
            {t('landParcels')}
          </button>

          <button
            onClick={() => {
              setCurrentView('home');
              setTimeout(() => {
                const el = document.getElementById('statutory-docs');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }, 100);
            }}
            className="hover:text-emerald-800 transition cursor-pointer text-slate-600"
          >
            {t('requiredDocs')}
          </button>
        </nav>

        {/* Right Controls: Language, Dark Mode, Auth */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 border border-slate-200 rounded-lg px-2 py-1.5 text-xs">
            <Globe className="w-3.5 h-3.5 text-emerald-700" />
            <select
              aria-label="Language"
              value={i18n.language}
              onChange={(e) => handleLangChange(e.target.value)}
              className="bg-transparent outline-none cursor-pointer font-semibold"
            >
              <option value="en">EN</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>

          <button
            type="button"
            aria-label="Toggle dark mode"
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="hidden md:flex items-center gap-2">
            {currentUser ? (
              <div className="flex items-center gap-2">
                <div onClick={() => setCurrentView('portal')} className="cursor-pointer text-right">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 justify-end">
                    <span>{currentUser.name}</span>
                    <span className="text-[10px] uppercase px-1.5 py-0.2 rounded font-bold bg-emerald-100 text-emerald-800">
                      {currentUser.role}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">{currentUser.nationalId}</div>
                </div>
                <button
                  onClick={() => setCurrentView('portal')}
                  className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  {t('dashboard')}
                </button>
                <button
                  onClick={onLogout}
                  className="px-3 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 rounded-lg text-xs font-medium border border-slate-200 transition cursor-pointer"
                >
                  {t('signOut')}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentView('login')}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {t('login')}
                </button>
                <button
                  onClick={() => setCurrentView('signup')}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-800 hover:bg-emerald-900 text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {t('signUp')}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 cursor-pointer"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-xs font-semibold">
          <button onClick={() => { setCurrentView('home'); setMobileOpen(false); }} className="block w-full text-left py-2">{t('home')}</button>
          <button onClick={() => { setCurrentView('portal'); setMobileOpen(false); }} className="block w-full text-left py-2">{t('landParcels')}</button>
          <div className="flex items-center gap-2 py-1">
            <span>Language:</span>
            <select value={i18n.language} onChange={(e) => handleLangChange(e.target.value)} className="border rounded px-2 py-1">
              <option value="en">EN</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
          {!currentUser ? (
            <div className="flex gap-2 pt-1">
              <button onClick={() => { setCurrentView('login'); setMobileOpen(false); }} className="flex-1 py-2 border rounded-lg">{t('login')}</button>
              <button onClick={() => { setCurrentView('signup'); setMobileOpen(false); }} className="flex-1 py-2 bg-emerald-800 text-white rounded-lg">{t('signUp')}</button>
            </div>
          ) : (
            <button onClick={() => { onLogout(); setMobileOpen(false); }} className="w-full py-2 bg-rose-50 text-rose-700 rounded-lg">{t('signOut')}</button>
          )}
        </div>
      )}
    </header>
  );
}
