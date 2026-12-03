import React from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Building2, 
  ShieldCheck, 
  ArrowRight, 
  UserCheck, 
  CheckCircle2
} from 'lucide-react';

export default function LandingPage({ setCurrentView, currentUser, onOpenTab }) {
  const { t } = useTranslation();

  return (
    <div className="bg-slate-50 text-slate-800 font-sans">
      
      {/* OFFICIAL CIVIC HERO SECTION */}
      <section className="bg-white border-b border-slate-200 py-16 lg:py-24 px-6">
        <div className="max-w-6xl mx-auto">
          
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-6">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>{t('heroBadge')}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {t('heroTitle')}
            </h1>

            <p className="mt-5 text-lg text-slate-600 leading-relaxed">
              {t('heroDesc')}
            </p>

            {/* Action Buttons: hide Login/Signup when already logged in */}
            {currentUser ? (
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onOpenTab('verification')}
                  className="px-6 py-3.5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold rounded-xl text-sm shadow-sm transition flex items-center gap-2.5 cursor-pointer"
                >
                  <span>{t('openVerification')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {currentUser.role === 'officer' && (
                  <button
                    onClick={() => onOpenTab('officer')}
                    className="px-6 py-3.5 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl text-sm shadow-sm transition flex items-center gap-2 cursor-pointer"
                  >
                    <span>{t('openOfficerDesk')}</span>
                  </button>
                )}
                <button
                  onClick={() => setCurrentView('portal')}
                  className="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl text-sm border border-slate-300 transition flex items-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-slate-600" />
                  <span>{t('signedInAs')}: {currentUser.name} ({currentUser.role})</span>
                </button>
              </div>
            ) : (
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => setCurrentView('signup')}
                  className="px-6 py-3.5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold rounded-xl text-sm shadow-sm transition flex items-center gap-2.5 cursor-pointer"
                >
                  <span>{t('applyBuyer')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setCurrentView('login')}
                  className="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl text-sm border border-slate-300 transition flex items-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-slate-600" />
                  <span>{t('existingSignIn')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Key Metrics / Highlights Grid */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-4 pt-10 border-t border-slate-200">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <div className="text-2xl font-bold text-slate-900">100%</div>
              <div className="text-xs font-semibold text-emerald-800 mt-1 uppercase tracking-wider">{t('metric1Title')}</div>
              <p className="text-xs text-slate-500 mt-1">{t('metric1Desc')}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <div className="text-2xl font-bold text-slate-900">7-Point</div>
              <div className="text-xs font-semibold text-emerald-800 mt-1 uppercase tracking-wider">{t('metric2Title')}</div>
              <p className="text-xs text-slate-500 mt-1">{t('metric2Desc')}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <div className="text-2xl font-bold text-slate-900">&lt; 24 Hours</div>
              <div className="text-xs font-semibold text-emerald-800 mt-1 uppercase tracking-wider">{t('metric3Title')}</div>
              <p className="text-xs text-slate-500 mt-1">{t('metric3Desc')}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <div className="text-2xl font-bold text-slate-900">Tamper-Proof</div>
              <div className="text-xs font-semibold text-emerald-800 mt-1 uppercase tracking-wider">{t('metric4Title')}</div>
              <p className="text-xs text-slate-500 mt-1">{t('metric4Desc')}</p>
            </div>
          </div>

        </div>
      </section>

      {/* THREE STAKEHOLDER ROLES */}
      <section className="py-20 px-6 max-w-6xl mx-auto">
        <div className="mb-12">
          <span className="text-xs font-bold text-emerald-800 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200">
            {t('roleSectionBadge')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-3">
            {t('roleSectionTitle')}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {t('roleSectionDesc')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Buyer */}
          <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 bg-emerald-100 text-emerald-800 rounded-xl flex items-center justify-center font-bold text-sm mb-5">
                01
              </div>
              <h3 className="text-lg font-bold text-slate-900">{t('buyerTitle')}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t('buyerDesc')}
              </p>
              <div className="mt-5 space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Aadhaar / PAN identity match</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Automatic stamp duty computation</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Real-time milestone tracking</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => currentUser ? onOpenTab('verification') : setCurrentView('signup')}
              className="mt-7 w-full py-2.5 bg-slate-100 hover:bg-emerald-800 hover:text-white text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {currentUser ? t('goToWorkspace') : t('buyerCta')}
            </button>
          </div>

          {/* Seller */}
          <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 bg-teal-100 text-teal-800 rounded-xl flex items-center justify-center font-bold text-sm mb-5">
                02
              </div>
              <h3 className="text-lg font-bold text-slate-900">{t('sellerTitle')}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t('sellerDesc')}
              </p>
              <div className="mt-5 space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2 text-teal-800">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  <span>Chain of title legal verification</span>
                </div>
                <div className="flex items-center gap-2 text-teal-800">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  <span>Property tax clearance proof</span>
                </div>
                <div className="flex items-center gap-2 text-teal-800">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  <span>Sale agreement endorsement</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => currentUser ? onOpenTab('verification') : setCurrentView('signup')}
              className="mt-7 w-full py-2.5 bg-slate-100 hover:bg-teal-800 hover:text-white text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {currentUser ? t('goToWorkspace') : t('sellerCta')}
            </button>
          </div>

          {/* Officer */}
          <div className="bg-white border border-emerald-300 rounded-2xl p-7 shadow-xs flex flex-col justify-between bg-emerald-50/20">
            <div>
              <div className="w-10 h-10 bg-emerald-800 text-white rounded-xl flex items-center justify-center font-bold text-sm mb-5">
                03
              </div>
              <h3 className="text-lg font-bold text-slate-900">{t('officerTitle')}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {t('officerDesc')}
              </p>
              <div className="mt-5 space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Officer decision desk (Approve / Reject)</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Audit log of all officer actions</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>Issue digital transfer certificate</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => currentUser ? onOpenTab(currentUser.role === 'officer' ? 'officer' : 'verification') : setCurrentView('login')}
              className="mt-7 w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {currentUser ? t('goToWorkspace') : t('officerCta')}
            </button>
          </div>
        </div>
      </section>

      {/* 7 DOCUMENTS STATUTORY VERIFICATION */}
      <section id="statutory-docs" className="py-16 px-6 bg-slate-100 border-y border-slate-200">
        <div className="max-w-6xl mx-auto">
          
          <div className="mb-10">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t('docsBadge')}
            </span>
            <h2 className="text-2xl font-bold text-slate-900 mt-2">
              {t('docsTitle')}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {t('docsDesc')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: "Buyer ID Proof (Aadhaar / PAN)", desc: "Format validation, name spelling match, and photo identity verification." },
              { title: "Seller ID Proof", desc: "Format match and statutory owner verification with the registered cadastral record." },
              { title: "Sale Deed / Title Deed", desc: "Verifies lawful ownership chain and absence of disputed co-heir claims." },
              { title: "Encumbrance Certificate (EC)", desc: "Confirms nil bank mortgage liens, court attachments, or secondary debt charges." },
              { title: "Property Tax Receipt", desc: "Verifies municipal / panchayat real estate property taxes are paid up to date." },
              { title: "Khata / RTC / Survey Records", desc: "Ensures survey number, demarcation boundaries, and recorded land area match." },
            ].map((d, i) => (
              <div key={i} className="bg-white p-5 rounded-xl border border-slate-200 flex items-start gap-3.5">
                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-mono font-bold px-2 py-1 rounded">
                  0{i + 1}
                </span>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{d.title}</h4>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{d.desc}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-8 px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-emerald-800" />
            <span className="font-semibold text-slate-800">
              {t('footerAuthority')}
            </span>
          </div>
          <div>
            {t('footerRights')}
          </div>
        </div>
      </footer>

    </div>
  );
}
