import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import { PROPERTY_CATEGORIES } from '../../shared/propertyRules.js';
import { optionalFor, requiredFor } from '../lib/docs';
import { cx } from './ui';
import { Collapse, Reveal, SurveyMap } from './motion';
import HeroScene from './landing/HeroScene';
import HowItWorks from './landing/HowItWorks';
import NameCheck from './landing/NameCheck';
import StampDutyCalculator from './StampDutyCalculator';

const CHECKS = [
  ['Same property, two buyers', 'We warn you if someone else is already checking this property on PlotProof.'],
  ['Signs of editing', 'Odd fonts, hidden text, photo editors and PDFs changed after they were made.'],
  ['Missing owners', 'We lay out who owned the property before, and show where the chain breaks.'],
  ['Seller agrees', 'Nothing moves until the seller confirms with a code sent to their mobile.'],
  ['A price that looks wrong', 'We compare the sale price with the government guidance value.'],
  ['Old certificates', 'We flag an Encumbrance Certificate older than 30 days, and last year’s tax receipt.']
];

const FAQ = [
  ['Do I need to know anything legal to use PlotProof?', 'No. Each document comes with a plain explanation and where to get it. The app always shows you the next step.'],
  ['How long does it take?', 'The automatic check usually takes a few seconds. An officer then compares your papers with official records, which takes longer and depends on the property.'],
  ['Is my data safe?', 'Files are encrypted, officers log in with two steps, and each time an officer opens a document it is logged. We refuse ID copies when we can read a full Aadhaar number on them. You can download or erase your data.'],
  ['If the papers agree, is the property safe?', 'Not yet. A forged deed can agree with everything else. That is why an officer must confirm each paper is genuine, by seeing the original or asking the office that issued it, before any certificate. Even then, nobody can promise there will never be a dispute.'],
  ['Is PlotProof a government website?', 'No. It is a private, independent service and is not connected to any government system. Our officers look up official records by hand. The sale is registered only at the Sub-Registrar office.'],
  ['Do I still need a lawyer?', 'Yes. PlotProof helps you find problems early and gives your advocate an organised file. It is not legal advice and does not guarantee the title.'],
  ['What if a document has a problem?', 'You see which document it is and why, in simple words. Upload a corrected copy of just that one. You don’t start over.'],
  ['Can someone check my certificate?', 'Yes. Anyone can scan the QR code or enter the certificate ID to see whether it is genuine and still valid. Names are hidden there.']
];

const Heading = ({ children, className = '' }) => <h2 className={cx('font-display text-4xl leading-[1.1] font-semibold text-balance sm:text-5xl', className)}>{children}</h2>;

function Papers({ onStart }) {
  const [kind, setKind] = useState('city');
  const [open, setOpen] = useState('ec');
  const optional = optionalFor(kind);
  const row = (d, i) => {
    const isOpen = open === d.key;
    return (
      <li key={d.key} className="rise border-b border-line" style={{ '--i': i }}>
        <button onClick={() => setOpen(isOpen ? null : d.key)} aria-expanded={isOpen} className="group flex w-full items-center gap-4 py-4 text-left">
          <d.icon className="h-5 w-5 shrink-0 text-brand-600 dark:text-brand-400" />
          <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold text-ink">{d.title}</span><span className="block text-sm text-muted">{d.short}</span></span>
          <ChevronDown className={cx('h-5 w-5 shrink-0 text-muted transition-transform duration-300 group-hover:text-ink', isOpen && 'rotate-180')} />
        </button>
        <Collapse open={isOpen} className="grid gap-5 pb-6 pl-9 text-[15px] leading-relaxed sm:grid-cols-2">
          <p><strong className="block text-ink">What it is</strong>{d.what}</p>
          <p><strong className="block text-ink">Where to get it</strong>{d.where}</p>
        </Collapse>
      </li>
    );
  };

  return (
    <section id="documents" className="scroll-mt-16 border-y border-line bg-surface py-24 lg:py-32">
      <div className="container-pp grid gap-12 lg:grid-cols-12 lg:gap-16">
        <Reveal className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <Heading>What are you buying?</Heading>
            <p className="mt-4 text-[17px] leading-relaxed">Different property needs different papers. Choose yours to see the list.</p>
            <div className="mt-8 space-y-2" role="radiogroup" aria-label="Kind of property">
              {PROPERTY_CATEGORIES.map((c) => (
                <button key={c.key} role="radio" aria-checked={kind === c.key} onClick={() => setKind(c.key)} className={cx('flex w-full items-center justify-between rounded-xl px-5 py-3.5 text-left font-semibold transition duration-300', kind === c.key ? 'bg-brand-900 lg:translate-x-2 text-white dark:bg-brand-700' : 'text-body hover:bg-subtle hover:text-ink')}>
                  {c.label}<ArrowRight className={cx('h-4 w-4 transition duration-300', kind === c.key ? 'opacity-100' : '-translate-x-2 opacity-0')} />
                </button>
              ))}
            </div>
            <button onClick={onStart} className="btn btn-lg btn-primary mt-8">Start my check</button>
          </div>
        </Reveal>
        <div className="lg:col-span-7" key={kind}>
          <h3 className="text-lg font-semibold">{requiredFor(kind).length} papers you need</h3>
          <ul className="mt-2">{requiredFor(kind).map(row)}</ul>
          <h3 className="mt-10 text-lg font-semibold">Only if they apply</h3>
          <ul className="mt-2">{optional.map((d, i) => row(d, i + 4))}</ul>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage({ navigate, user }) {
  const { t, i18n } = useTranslation();
  const [openFaq, setOpenFaq] = useState(0);
  const [certId, setCertId] = useState('');
  const start = () => navigate(user ? '/app' : '/signup');

  return (
    <div className="overflow-x-clip">
      {/* HERO */}
      <section className="relative bg-brand-900 text-brand-100">
        <div className="container-pp grid items-center gap-x-12 gap-y-14 pt-14 pb-12 lg:grid-cols-12 lg:pt-12 lg:pb-16">
          <div className="min-w-0 lg:col-span-6">
            <h1 lang={i18n.language} className={cx('hero-title font-display font-semibold text-balance break-words text-white', i18n.language === 'en' ? 'text-[44px] leading-[1.04] sm:text-6xl' : 'text-[34px] leading-[1.35] sm:text-5xl sm:leading-[1.3]')}>
              <span className="block">{t('hero_title_1')}</span>
              <span className="block text-gold-300">{t('hero_title_2')}</span>
            </h1>
            <p className="hero-in mt-7 max-w-[52ch] text-lg leading-relaxed" style={{ '--i': 3 }}>{t('hero_desc')}</p>
            <div className="hero-in mt-9 flex flex-col gap-3 sm:flex-row" style={{ '--i': 4 }}>
              <button onClick={start} className="btn btn-lg group bg-gold-300 text-brand-950 hover:bg-[#f1dca0]">
                {user ? 'Open my dashboard' : t('hero_cta')}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
              <button onClick={() => navigate('/#how')} className="btn btn-lg text-white ring-1 ring-white/30 ring-inset hover:bg-white/10">{t('hero_cta_2')}</button>
            </div>
            <p className="hero-in mt-8 text-sm" style={{ '--i': 5 }}>A private service for Karnataka. Not a government website.</p>
          </div>
          <div className="min-w-0 lg:col-span-6"><HeroScene /></div>
        </div>
      </section>

      <HowItWorks />
      <Papers onStart={start} />

      {/* PROBLEMS WE LOOK FOR */}
      <section id="security" className="scroll-mt-16 py-24 lg:py-32">
        <div className="container-pp">
          <Reveal><Heading className="max-w-3xl">Small details hide big problems</Heading></Reveal>
          <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:gap-16">
            <Reveal><NameCheck /></Reveal>
            <ul>
              {CHECKS.map(([title, text], i) => (
                <Reveal as="li" key={title} delay={i * 70} className="border-b border-line py-5 first:pt-0 last:border-0">
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 leading-relaxed">{text}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* CALCULATOR */}
      <section id="calculator" className="scroll-mt-16 border-y border-line bg-surface py-24 lg:py-32">
        <div className="container-pp">
          <Reveal>
            <Heading>What will registration cost?</Heading>
            <p className="mt-4 text-[17px]">An instant estimate for Karnataka. No account needed.</p>
          </Reveal>
          <Reveal className="mt-12" delay={80}><StampDutyCalculator /></Reveal>
        </div>
      </section>

      {/* CERTIFICATE CHECK */}
      <section className="py-24">
        <Reveal className="container-pp grid items-end gap-8 lg:grid-cols-2">
          <div>
            <Heading>Were you shown a PlotProof certificate?</Heading>
            <p className="mt-4 text-[17px]">Check that it is genuine and still valid. Try the sample: <button className="mono font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300" onClick={() => setCertId('CERT-2026-001')}>CERT-2026-001</button></p>
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (certId.trim()) navigate(`/verify/${encodeURIComponent(certId.trim().toUpperCase())}`); }}>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
              <input className="input h-13 pl-11 font-mono uppercase" placeholder="Certificate ID" value={certId} onChange={(e) => setCertId(e.target.value)} aria-label="Certificate ID" />
            </div>
            <button className="btn btn-lg btn-dark" type="submit">Check</button>
          </form>
        </Reveal>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-16 border-t border-line py-24 lg:py-32">
        <div className="container-pp grid gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-4"><Heading>Questions buyers ask</Heading></Reveal>
          <div className="lg:col-span-8">
            {FAQ.map(([q, a], i) => (
              <Reveal key={q} delay={Math.min(i, 4) * 50} className="border-b border-line">
                <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} className="group flex w-full items-center justify-between gap-6 py-5 text-left" aria-expanded={openFaq === i}>
                  <span className="text-lg font-semibold text-ink">{q}</span>
                  <ChevronDown className={cx('h-5 w-5 shrink-0 text-muted transition-transform duration-300 group-hover:text-ink', openFaq === i && 'rotate-180')} />
                </button>
                <Collapse open={openFaq === i} className="max-w-[65ch] pb-6 leading-relaxed">{a}</Collapse>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* LAST WORD */}
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <SurveyMap className="closing-map absolute inset-0 h-full w-full text-brand-400" labels={false} highlight={false} />
        <Reveal className="container-pp relative py-28 lg:py-36">
          <h2 className="max-w-3xl font-display text-4xl leading-[1.08] font-semibold text-balance text-white sm:text-6xl">Check the papers before you pay.</h2>
          <button onClick={start} className="btn btn-lg group mt-10 bg-gold-300 text-brand-950 hover:bg-[#f1dca0]">
            {user ? 'Open my dashboard' : 'Create a free account'} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </Reveal>
      </section>
    </div>
  );
}
