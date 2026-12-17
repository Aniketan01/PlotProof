import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight, CheckCircle2, Upload, ScanSearch, UserCheck, BadgeCheck, Fingerprint, Copy,
  FileWarning, Scale, KeyRound, History, Languages, Lock, ChevronDown, QrCode, Search, Home, Store, Landmark, Sparkles
} from 'lucide-react';
import { DOCUMENTS } from '../lib/docs';
import { ScoreRing, cx } from './ui';
import StampDutyCalculator from './StampDutyCalculator';

const STEPS = [
  { icon: Upload, title: 'Upload documents', text: 'Add photos or PDFs of the 7 property documents. We tell you exactly what each one is and where to get it.' },
  { icon: ScanSearch, title: 'Automatic checks', text: 'We read every page in English, Kannada or Hindi and cross-check names, survey numbers, dates and prices.' },
  { icon: UserCheck, title: 'Expert review', text: 'A verification officer reviews flagged items, can ask for missing papers, and signs off.' },
  { icon: BadgeCheck, title: 'Get your certificate', text: 'Download a report and a QR certificate your bank, lawyer or family can verify in seconds.' }
];

const FEATURES = [
  { icon: Copy, title: 'Double-sale detection', text: 'Flags a survey number that is already sold or has another open application.' },
  { icon: FileWarning, title: 'Tamper hints', text: 'Spots edited PDFs, re-used files and suspicious document metadata.' },
  { icon: Fingerprint, title: 'Smart name matching', text: '“Ramesh K.” vs “Ramesh Kumar” — we catch real mismatches without false alarms.' },
  { icon: KeyRound, title: 'Seller consent by OTP', text: 'Nothing proceeds until the registered owner confirms the sale with a one-time code.' },
  { icon: Scale, title: 'Price sanity check', text: 'Compares the agreed price against the guidance value to surface undervaluation.' },
  { icon: History, title: 'Complete audit trail', text: 'Every upload, decision and comment is logged with time and person.' }
];

const FAQ = [
  ['Do I need to know anything legal to use PlotProof?', 'No. Each document comes with a plain-language explanation and a note on where to get it. The app always shows you the single next step to take.'],
  ['How long does a verification take?', 'Automatic checks finish in under a minute once documents are uploaded. If something needs a human look, an officer usually reviews it within one working day.'],
  ['Is my data safe?', 'Uploads are fingerprinted (SHA-256) so they can’t be swapped later, accounts are password-protected, officers use two-factor login, and every action is recorded in an audit log.'],
  ['Does PlotProof register the property for me?', 'No. PlotProof verifies documents before you pay or register. The legal registration still happens at your Sub-Registrar office — we just help you get there with confidence.'],
  ['What if a document is rejected?', 'You’ll see exactly which document had a problem and why, in simple words. Upload a corrected copy for just that document — you don’t start over.'],
  ['Can someone check my certificate?', 'Yes. Anyone can scan the QR code or enter the certificate ID on our Verify page to confirm it is genuine.']
];

function HeroVisual() {
  const items = [
    ['Sale deed', 'Names & survey match'],
    ['Encumbrance (EC)', 'No loans · 12 days old'],
    ['Khata / RTC', 'Area 2,400 sq.ft ✓'],
    ['Tax receipt', 'FY 2026–27 paid']
  ];
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand-200/50 via-transparent to-gold-300/30 blur-2xl dark:from-brand-800/30 dark:to-gold-500/10" />
      <div className="card overflow-hidden p-0 shadow-[var(--shadow-lift)] animate-fade-up">
        <div className="flex items-center justify-between border-b border-line bg-subtle/60 px-5 py-3.5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Verification</div>
            <div className="mono text-ink">APP-2026-001 · SY-452/3A</div>
          </div>
          <span className="badge badge-success"><CheckCircle2 className="h-3.5 w-3.5" /> Approved</span>
        </div>
        <div className="flex items-center gap-5 px-5 py-5">
          <ScoreRing score={94} size={92} label="confidence" />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-ink">Green Valley Sector 4, Bengaluru</div>
            <div className="mt-0.5 text-sm text-muted">Arun Kumar Sharma → Anand Verma</div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="badge badge-success">Low fraud risk</span>
              <span className="badge badge-neutral">7 / 7 documents</span>
            </div>
          </div>
        </div>
        <div className="space-y-2 px-5 pb-5">
          {items.map(([a, b], i) => (
            <div key={a} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 animate-fade-up" style={{ animationDelay: `${150 + i * 90}ms` }}>
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-brand-600" />
              <span className="text-sm font-medium text-ink">{a}</span>
              <span className="ml-auto text-xs text-muted">{b}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute -bottom-6 -left-4 hidden items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-[var(--shadow-lift)] sm:flex animate-fade-up" style={{ animationDelay: '600ms' }}>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-900 text-white"><QrCode className="h-5 w-5" /></div>
        <div>
          <div className="text-sm font-semibold text-ink">Certificate issued</div>
          <div className="mono text-muted">CERT-2026-001</div>
        </div>
      </div>
    </div>
  );
}

function SectionHead({ eyebrow, title, text, center = false }) {
  return (
    <div className={cx('max-w-2xl', center && 'mx-auto text-center')}>
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-[16px] leading-relaxed text-muted">{text}</p>}
    </div>
  );
}

export default function LandingPage({ navigate, user }) {
  const { t } = useTranslation();
  const [openFaq, setOpenFaq] = useState(0);
  const [openDoc, setOpenDoc] = useState(null);
  const [certId, setCertId] = useState('');

  const start = () => navigate(user ? '/app/verifications' : '/signup');

  return (
    <div className="overflow-x-clip">
      {/* HERO */}
      <section className="relative">
        <div className="grid-bg absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="container-pp grid items-center gap-14 pt-12 pb-20 sm:pt-16 lg:grid-cols-12 lg:pt-20 lg:pb-28">
          <div className="lg:col-span-6 animate-fade-up">
            <span className="badge badge-neutral bg-surface py-1.5 pr-3 shadow-sm">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300"><Sparkles className="h-3 w-3" /></span>
              {t('hero_badge')}
            </span>
            <h1 className="mt-6 font-display text-[42px] leading-[1.05] font-semibold tracking-tight sm:text-6xl">
              {t('hero_title_1')}{' '}
              <span className="relative whitespace-nowrap text-brand-700 dark:text-brand-400">
                {t('hero_title_2')}
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-muted">{t('hero_desc')}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <button onClick={start} className="btn btn-lg btn-primary group">
                {user ? 'Go to my verifications' : t('hero_cta')}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </button>
              <button onClick={() => navigate('/#how')} className="btn btn-lg btn-secondary">{t('hero_cta_2')}</button>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted">
              <span className="flex items-center gap-2"><Lock className="h-4 w-4 text-brand-600" /> {t('hero_chip_1')}</span>
              <span className="flex items-center gap-2"><Languages className="h-4 w-4 text-brand-600" /> {t('hero_chip_2')}</span>
              <span className="flex items-center gap-2"><UserCheck className="h-4 w-4 text-brand-600" /> {t('hero_chip_3')}</span>
            </div>
          </div>
          <div className="lg:col-span-6 lg:pl-6">
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* STATS STRIP */}
      <section className="border-y border-line bg-surface">
        <div className="container-pp grid grid-cols-2 divide-line py-8 md:grid-cols-4 md:divide-x">
          {[
            ['7', t('stat_1')],
            ['12+', t('stat_2')],
            ['< 1 min', t('stat_3')],
            ['QR', t('stat_4')]
          ].map(([n, l]) => (
            <div key={l} className="px-4 py-3 text-center">
              <div className="font-display text-3xl font-semibold text-ink">{n}</div>
              <div className="mt-1 text-sm text-muted">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="scroll-mt-20 py-24">
        <div className="container-pp">
          <SectionHead center eyebrow={t('how_eyebrow')} title={t('how_title')} text={t('how_text')} />
          <div className="relative mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="absolute top-7 right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-transparent via-line-strong to-transparent lg:block" />
            {[
              { icon: Upload, title: t('step_1_title'), text: t('step_1_text') },
              { icon: ScanSearch, title: t('step_2_title'), text: t('step_2_text') },
              { icon: UserCheck, title: t('step_3_title'), text: t('step_3_text') },
              { icon: BadgeCheck, title: t('step_4_title'), text: t('step_4_text') }
            ].map((s, i) => (
              <div key={s.title} className="relative text-center">
                <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-brand-700 shadow-[var(--shadow-soft)] dark:text-brand-300">
                  <s.icon className="h-6 w-6" />
                  <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-900 text-[11px] font-bold text-white ring-4 ring-canvas">{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DOCUMENTS */}
      <section id="documents" className="scroll-mt-20 border-y border-line bg-surface py-24">
        <div className="container-pp grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <SectionHead eyebrow={t('docs_eyebrow')} title={t('docs_title')} text={t('docs_text')} />
              <button onClick={start} className="btn btn-md btn-primary mt-8">
                {t('docs_cta')} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="space-y-3 lg:col-span-8">
            {DOCUMENTS.map((d, i) => {
              const open = openDoc === d.key;
              return (
                <div key={d.key} className={cx('rounded-2xl border transition', open ? 'border-brand-300 bg-brand-50/40 dark:border-brand-800 dark:bg-brand-950/30' : 'border-line bg-canvas/40 hover:border-line-strong')}>
                  <button onClick={() => setOpenDoc(open ? null : d.key)} className="flex w-full items-center gap-4 px-5 py-4 text-left" aria-expanded={open}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-700 shadow-sm ring-1 ring-line dark:text-brand-300">
                      <d.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="mono text-muted">0{i + 1}</span>
                        <span className="font-semibold text-ink">{d.title}</span>
                      </span>
                      <span className="block text-sm text-muted">{d.short}</span>
                    </span>
                    <ChevronDown className={cx('h-5 w-5 shrink-0 text-muted transition', open && 'rotate-180')} />
                  </button>
                  {open && (
                    <div className="grid gap-4 px-5 pb-5 pl-[84px] text-sm sm:grid-cols-2 animate-fade-in">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-ink">{t('docs_what')}</div>
                        <p className="mt-1 leading-relaxed text-muted">{d.what}</p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-ink">{t('docs_where')}</div>
                        <p className="mt-1 leading-relaxed text-muted">{d.where}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECURITY */}
      <section id="security" className="scroll-mt-20 py-24">
        <div className="container-pp">
          <SectionHead eyebrow={t('sec_eyebrow')} title={t('sec_title')} text={t('sec_text')} />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Copy, title: t('feat_1_title'), text: t('feat_1_text') },
              { icon: FileWarning, title: t('feat_2_title'), text: t('feat_2_text') },
              { icon: Fingerprint, title: t('feat_3_title'), text: t('feat_3_text') },
              { icon: KeyRound, title: t('feat_4_title'), text: t('feat_4_text') },
              { icon: Scale, title: t('feat_5_title'), text: t('feat_5_text') },
              { icon: History, title: t('feat_6_title'), text: t('feat_6_text') }
            ].map((f) => (
              <div key={f.title} className="card card-hover p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-[17px] font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHO IT'S FOR */}
      <section className="pb-24">
        <div className="container-pp">
          <div className="grid gap-5 lg:grid-cols-3">
            {[
              { icon: Home, title: t('role_1_title'), text: t('role_1_text'), cta: t('role_1_cta'), to: '/signup' },
              { icon: Store, title: t('role_2_title'), text: t('role_2_text'), cta: t('role_2_cta'), to: '/signup' },
              { icon: Landmark, title: t('role_3_title'), text: t('role_3_text'), cta: t('role_3_cta'), to: '/login' }
            ].map((r, i) => (
              <div key={r.title} className={cx('flex flex-col rounded-3xl p-8', i === 2 ? 'bg-brand-900 text-white dark:bg-brand-950 dark:ring-1 dark:ring-brand-800' : 'card')}>
                <r.icon className={cx('h-7 w-7', i === 2 ? 'text-brand-300' : 'text-brand-600')} />
                <h3 className={cx('mt-5 font-display text-2xl font-semibold', i === 2 && 'text-white')}>{r.title}</h3>
                <p className={cx('mt-2 flex-1 text-sm leading-relaxed', i === 2 ? 'text-brand-100/80' : 'text-muted')}>{r.text}</p>
                <button onClick={() => navigate(user ? '/app' : r.to)} className={cx('mt-7 inline-flex items-center gap-1.5 text-sm font-semibold', i === 2 ? 'text-white' : 'text-brand-700 dark:text-brand-300')}>
                  {user ? t('dashboard') : r.cta} <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TOOLS: CERT VERIFY + CALCULATOR */}
      <section id="calculator" className="scroll-mt-20 border-y border-line bg-surface py-24">
        <div className="container-pp">
          <SectionHead eyebrow={t('calc_eyebrow')} title={t('calc_title')} text={t('calc_text')} />
          <div className="mt-12">
            <StampDutyCalculator />
          </div>

          <div className="mt-16 flex flex-col items-start gap-6 rounded-3xl border border-line bg-canvas p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-md">
              <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300"><QrCode className="h-5 w-5" /><span className="eyebrow">{t('verify_eyebrow')}</span></div>
              <h3 className="mt-3 font-display text-2xl font-semibold">{t('verify_title')}</h3>
              <p className="mt-2 text-sm text-muted">{t('verify_text')} <button className="mono text-brand-700 underline decoration-dotted underline-offset-2 dark:text-brand-300" onClick={() => setCertId('CERT-2026-001')}>CERT-2026-001</button></p>
            </div>
            <form
              className="flex w-full max-w-md gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (certId.trim()) navigate(`/verify/${encodeURIComponent(certId.trim().toUpperCase())}`);
              }}
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
                <input id="cert-verify-id" name="cert-verify-id" className="input pl-10 font-mono uppercase" placeholder="CERT-2026-001" value={certId} onChange={(e) => setCertId(e.target.value)} aria-label="Certificate ID" />
              </div>
              <button className="btn btn-md btn-dark" type="submit">{t('verify_btn')}</button>
            </form>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 py-24">
        <div className="container-pp grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead eyebrow={t('faq_eyebrow')} title={t('faq_title')} />
          </div>
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface lg:col-span-8">
            {[1, 2, 3, 4, 5, 6].map((n, i) => {
              const q = t(`faq_${n}_q`);
              const a = t(`faq_${n}_a`);
              return (
                <div key={n}>
                  <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left" aria-expanded={openFaq === i}>
                    <span className="text-[15px] font-semibold text-ink">{q}</span>
                    <ChevronDown className={cx('h-5 w-5 shrink-0 text-muted transition', openFaq === i && 'rotate-180')} />
                  </button>
                  {openFaq === i && <p className="-mt-1 px-6 pb-6 text-sm leading-relaxed text-muted animate-fade-in">{a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-24">
        <div className="container-pp">
          <div className="relative overflow-hidden rounded-[2rem] bg-brand-900 px-8 py-16 text-center sm:px-16 dark:bg-brand-950 dark:ring-1 dark:ring-brand-800">
            <div className="grid-bg absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold text-white sm:text-5xl">Your biggest purchase deserves proof.</h2>
              <p className="mx-auto mt-4 max-w-lg text-brand-100/80">Create a free account and start your first verification in under two minutes.</p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <button onClick={start} className="btn btn-lg bg-white text-brand-950 hover:bg-brand-50">{user ? 'Open dashboard' : 'Create free account'} <ArrowRight className="h-4 w-4" /></button>
                <button onClick={() => navigate('/verify')} className="btn btn-lg border border-white/20 text-white hover:bg-white/10">Verify a certificate</button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
