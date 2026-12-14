import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
// The same function the server uses, so this demo shows the real behaviour
import { fuzzyMatchName } from '../../../server/services/fuzzyMatch.js';
import { useTween } from '../motion';
import { Field, cx } from '../ui';

const PAIRS = [['Ramesh K.', 'Ramesh Kumar'], ['Lakshmi Gowda', 'Laxmi Gowda'], ['Rakesh Gowda', 'Rajesh Patil']];
const LIMIT = 75;

export default function NameCheck() {
  const [names, setNames] = useState(PAIRS[0]);
  const { score, matched } = fuzzyMatchName(names[0], names[1], LIMIT);
  const shown = Math.round(useTween(score, 600));
  const empty = !names[0].trim() || !names[1].trim();

  return (
    <div className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] sm:p-8">
      <h3 className="text-xl font-semibold">Try it: are these the same person?</h3>
      <p className="mt-1 text-sm text-muted">This is the real name check. Type any two names.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field label="Name on the sale deed" htmlFor="nc-a"><input id="nc-a" className="input" maxLength={60} value={names[0]} onChange={(e) => setNames([e.target.value, names[1]])} /></Field>
        <Field label="Name on the Khata" htmlFor="nc-b"><input id="nc-b" className="input" maxLength={60} value={names[1]} onChange={(e) => setNames([names[0], e.target.value])} /></Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {PAIRS.map((p) => (
          <button key={p.join()} onClick={() => setNames(p)} className={cx('rounded-lg border px-3 py-2 text-sm transition', p.join() === names.join() ? 'border-brand-600 text-ink' : 'border-line text-muted hover:border-line-strong hover:text-ink')}>{p[0]} / {p[1]}</button>
        ))}
      </div>
      <div className="relative mt-8 h-3 rounded-full bg-subtle" aria-hidden="true">
        <div className={cx('h-full rounded-full transition-colors duration-300', matched ? 'bg-brand-600' : 'bg-amber-500')} style={{ width: `${empty ? 0 : shown}%` }} />
        <div className="absolute -inset-y-1.5 w-0.5 bg-ink" style={{ left: `${LIMIT}%` }} />
      </div>
      <div className="mt-4 flex min-h-14 items-start gap-3" role="status">
        {empty ? <p className="text-sm text-muted">Type both names to compare them.</p> : (
          <>
            <span key={String(matched)} className={cx('pop flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white', matched ? 'bg-brand-600' : 'bg-amber-600')}>{matched ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}</span>
            <p className="text-sm leading-relaxed"><strong className="text-ink">{matched ? 'Probably the same person.' : 'Looks like a different person.'}</strong> {score}% alike. {matched ? 'An officer still confirms it.' : 'We flag this for you and the officer.'}</p>
          </>
        )}
      </div>
    </div>
  );
}
