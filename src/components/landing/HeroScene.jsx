import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { HOME_PLOT_NUMBER, SurveyMap } from '../motion';

const FIELDS = [
  ['Owner', 'Lakshmi Gowda', 'Same on Khata and EC'],
  ['Survey number', HOME_PLOT_NUMBER, 'Same on every paper'],
  ['Size', '1,200 sq.ft', 'Same on Khata'],
  ['Deed date', '12 Mar 2019', 'Found in EC']
];

/** A sample deed is scanned and matched to its plot. Plays once; it can be replayed. */
export default function HeroScene() {
  const [run, setRun] = useState(0);
  return (
    <div className="relative mx-auto h-[610px] w-full max-w-[620px] sm:h-[560px] lg:h-[620px]" key={run}>
      <SurveyMap className="hero-map absolute inset-x-0 -top-10 h-[64%] w-full text-brand-300 sm:top-0 sm:h-full" />

      <figure className="deed absolute bottom-0 left-1/2 w-[310px] max-w-[calc(100vw-3.5rem)] sm:bottom-12 sm:left-0 sm:w-[340px]" aria-label="Sample: a sale deed is read and compared with the other papers. All four details agree. An officer must still confirm the paper is genuine.">
        <div className="relative overflow-hidden rounded-md bg-[#fffefa] px-6 pt-6 pb-7 text-[#20302a] shadow-2xl">
          <div className="scan-line" aria-hidden="true" />
          <div className="flex items-baseline justify-between border-b border-[#20302a]/20 pb-3">
            <span className="font-display text-lg font-semibold">Sale deed</span>
            <span className="text-xs text-[#5d6b65]">Sample</span>
          </div>
          <dl className="mt-3">
            {FIELDS.map(([k, v, note], i) => (
              <div key={k} className="deed-field relative flex items-center gap-3 rounded px-2 py-2" style={{ '--i': i }}>
                <div className="min-w-0 flex-1">
                  <dt className="text-xs text-[#5d6b65]">{k}</dt>
                  <dd className="text-[15px] font-semibold">{v}</dd>
                </div>
                <div className="deed-note text-right text-xs font-medium text-brand-700">{note}</div>
              </div>
            ))}
          </dl>
        </div>
        <div className="deed-stamp" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="112" height="112">
            <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth="4" />
            <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <text x="60" y="56" textAnchor="middle" fontSize="17" fontWeight="800" fill="currentColor">DETAILS</text>
            <text x="60" y="76" textAnchor="middle" fontSize="17" fontWeight="800" fill="currentColor">AGREE</text>
          </svg>
        </div>
      </figure>

      <button onClick={() => setRun(run + 1)} className="replay absolute right-0 bottom-0 hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-brand-100 hover:bg-white/10 sm:inline-flex">
        <RotateCcw className="h-4 w-4" /> Replay
      </button>
    </div>
  );
}
