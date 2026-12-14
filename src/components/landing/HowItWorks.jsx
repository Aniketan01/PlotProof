import React, { useEffect, useRef, useState } from 'react';
import { Check, FileText, QrCode } from 'lucide-react';
import { cx } from '../ui';

const Paper = ({ children, className = '', style }) => (
  <div className={cx('rounded-lg bg-[#fffefa] p-4 text-[#20302a] shadow-xl', className)} style={style}>{children}</div>
);

function AddPapers() {
  const papers = ['Sale deed', 'Khata', 'Encumbrance Certificate', 'Tax receipt'];
  return (
    <div className="relative h-[300px] w-[270px]">
      {papers.map((p, i) => (
        <Paper key={p} className="part absolute inset-x-0 flex items-center gap-3" style={{ '--i': i, '--y': '-70px', '--r': `${[-5, 3, -2, 4][i]}deg`, top: `${i * 62}px` }}>
          <FileText className="h-5 w-5 shrink-0 text-brand-700" /><span className="font-semibold">{p}</span>
        </Paper>
      ))}
    </div>
  );
}

function Compare() {
  const rows = [['Lakshmi Gowda', 'L. Gowda', true], ['45/2', '45/2', true], ['1,200 sq.ft', '1,020 sq.ft', false]];
  return (
    <div className="w-full max-w-[400px]">
      <div className="mb-3 grid grid-cols-[1fr_44px_1fr] text-sm text-brand-100"><span>Sale deed</span><span /><span className="text-right">Khata</span></div>
      {rows.map(([a, b, ok], i) => (
        <div key={a} className="part mb-3 grid grid-cols-[1fr_44px_1fr] items-center" style={{ '--i': i, '--y': '18px' }}>
          <Paper className="!p-3 text-sm font-semibold">{a}</Paper>
          <span className={cx('compare-link', ok ? 'bg-brand-400' : 'bg-amber-400')} style={{ '--i': i }} />
          <Paper className="!p-3 text-right text-sm font-semibold">{b}</Paper>
        </div>
      ))}
      <p className="part rounded-lg bg-amber-300 px-4 py-3 text-sm font-semibold text-amber-950" style={{ '--i': 4, '--y': '12px' }}>The size is different. We tell you, in words like these.</p>
    </div>
  );
}

function OfficerChecks() {
  const checks = ['Encumbrance Certificate, on Kaveri', 'Khata or RTC, on its official site', 'Court cases', 'Permission to sell'];
  return (
    <Paper className="w-full max-w-[350px] !p-6">
      <div className="font-display text-lg font-semibold">Officer’s checklist</div>
      <ul className="mt-4 space-y-3.5">
        {checks.map((c, i) => (
          <li key={c} className="flex items-center gap-3 text-sm font-medium">
            <span className="tick flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-700 text-white" style={{ '--i': i }}><Check className="h-4 w-4" strokeWidth={3} /></span>{c}
          </li>
        ))}
      </ul>
      <div className="part mt-6 border-t border-[#20302a]/15 pt-4 text-sm" style={{ '--i': 6, '--y': '8px' }}>A person makes the decision and signs it with their name.</div>
    </Paper>
  );
}

function Certificate() {
  return (
    <Paper className="part relative w-full max-w-[340px] border-4 border-double border-brand-800 !p-7 text-center" style={{ '--i': 0, '--y': '40px' }}>
      <div className="font-display text-2xl font-semibold">Certificate of Verification</div>
      <p className="mt-2 text-sm text-[#5d6b65]">Survey number 45/2</p>
      <div className="part mx-auto mt-5 w-fit rounded-lg bg-brand-900 p-3 text-white" style={{ '--i': 3, '--y': '0px', '--s': 0.5 }}><QrCode className="h-20 w-20" strokeWidth={1.4} /></div>
      <p className="part mt-4 text-sm font-semibold text-brand-800" style={{ '--i': 5, '--y': '8px' }}>Scan to see if it is still valid</p>
    </Paper>
  );
}

const STEPS = [
  { title: 'Add the papers', text: 'Tell us what kind of property it is. We list the papers it needs, and where to get each one. Photos and PDFs both work.', Scene: AddPapers },
  { title: 'We compare them', text: 'PlotProof reads names, survey numbers, sizes, dates and prices in English, Kannada and Hindi, then shows you anything that does not match.', Scene: Compare },
  { title: 'An officer checks the records', text: 'Papers that agree can still be fake. So a person confirms each one is genuine, looks up records such as Kaveri and Bhoomi, and decides. The computer never approves anything.', Scene: OfficerChecks },
  { title: 'You get a clear answer', text: 'Download the full report for your advocate, and a certificate that anyone can check by scanning its QR code.', Scene: Certificate }
];

/** On a computer the picture stays in place and changes as you scroll past each step. */
export default function HowItWorks() {
  const [active, setActive] = useState(0);
  const refs = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.isIntersecting && setActive(Number(e.target.dataset.step)));
    }, { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="how" className="scroll-mt-16">
      <div className="container-pp pt-24 pb-10 lg:pt-32">
        <h2 className="max-w-3xl font-display text-4xl leading-[1.1] font-semibold text-balance sm:text-5xl">From a pile of papers to a clear answer</h2>
      </div>
      <div className="container-pp grid gap-x-16 pb-24 lg:grid-cols-2">
        <ol>
          {STEPS.map(({ title, text, Scene }, i) => (
            <li key={title} ref={(el) => { refs.current[i] = el; }} data-step={i} className={cx('step-text flex flex-col justify-center py-10 lg:min-h-[78vh] lg:py-0', active === i && 'is-active')}>
              <div className={cx('scene-panel mb-7 flex h-[400px] items-center justify-center rounded-3xl bg-brand-900 p-6 lg:hidden', active >= i && 'is-on')}><Scene /></div>
              <div className="flex items-baseline gap-4">
                <span className="font-display text-2xl font-semibold text-brand-600 dark:text-brand-400">{i + 1}</span>
                <h3 className="font-display text-3xl font-semibold sm:text-4xl">{title}</h3>
              </div>
              <p className="mt-4 max-w-[46ch] pl-0 text-[17px] leading-relaxed sm:pl-9">{text}</p>
            </li>
          ))}
        </ol>
        <div className="hidden lg:block">
          <div className="sticky top-24 flex h-[calc(100vh-8rem)] max-h-[680px] items-center">
            <div className="relative h-full w-full overflow-hidden rounded-3xl bg-brand-900 dark:ring-1 dark:ring-brand-800">
              {STEPS.map(({ title, Scene }, i) => (
                <div key={title} aria-hidden={active !== i} className={cx('scene-panel scene-layer absolute inset-0 flex items-center justify-center p-10', active === i && 'is-on')}><Scene /></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
