import React, { useEffect, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { api } from '../lib/api';
import { inr, inrShort } from '../lib/format';
import { Field, Spinner, cx } from './ui';
import { useTween } from './motion';

const PRESETS = [2500000, 6000000, 12000000, 25000000];

export default function StampDutyCalculator({ compact = false }) {
  const [price, setPrice] = useState('6000000');
  const [area, setArea] = useState('1200');
  const [rate, setRate] = useState('4500');
  const [newFlat, setNewFlat] = useState(false);
  const [rural, setRural] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api('/stamp-duty/calculate', {
          method: 'POST',
          body: { priceInr: Number(price) || 0, areaSqft: Number(area) || 0, guidanceRatePerSqft: Number(rate) || 0, newFlat, rural },
          signal: ctrl.signal
        });
        setResult(data);
        setError('');
      } catch (e) {
        if (e.name !== 'AbortError') setError(e.message);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [price, area, rate, newFlat, rural]);

  const total = Math.round(useTween(result?.totalPayable || 0, 600));
  const shares = result?.totalPayable ? [['bg-gold-300', result.baseStampDuty], ['bg-brand-400', result.cess + result.surchargeOnly], ['bg-white', result.registrationFee]] : [];

  const rows = result
    ? [
        ['Value used for duty', result.dutiableValue, result.estimatedGuidanceValue > result.priceInr ? 'Guidance value is higher than your price, so it is used.' : 'Your agreed price is used.'],
        [`Stamp duty (${result.stampDutyRatePct}%)`, result.baseStampDuty],
        ['Cess (10% of stamp duty)', result.cess],
        [`Surcharge (${rural ? 3 : 2}% of stamp duty)`, result.surchargeOnly],
        [`Registration fee (${result.registrationFeePct}%)`, result.registrationFee]
      ]
    : [];

  return (
    <div className={cx('grid gap-6', compact ? 'lg:grid-cols-2' : 'lg:grid-cols-5')}>
      <div className={cx('space-y-5', !compact && 'lg:col-span-3')}>
        <Field label="Agreed sale price" hint={price ? `${inrShort(price)} — type the full amount in rupees` : 'Type the full amount in rupees'}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-muted">₹</span>
            <input className="input pl-8" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setPrice(String(p))} className={cx('rounded-lg border px-2.5 py-1 text-xs font-medium transition', String(p) === price ? 'border-brand-500 bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200' : 'border-line text-muted hover:border-line-strong hover:text-ink')}>
                {inrShort(p)}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Plot area" hint="In square feet">
            <input className="input" inputMode="numeric" value={area} onChange={(e) => setArea(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Guidance rate" hint="₹ per sq.ft for the area">
            <input className="input" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/\D/g, ''))} />
          </Field>
        </div>
        <fieldset className="space-y-2.5">
          <legend className="sr-only">About the property</legend>
          {[[rural, setRural, 'It is in a village (gram panchayat) area'], [newFlat, setNewFlat, 'It is a new flat, sold for the first time by the builder']].map(([on, set, label]) => (
            <label key={label} className="flex cursor-pointer items-center gap-3 text-sm text-ink">
              <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={on} onChange={(e) => set(e.target.checked)} /> {label}
            </label>
          ))}
        </fieldset>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Estimate only. It uses 5% stamp duty (less for some new flats up to ₹45 lakh) and the 2% registration fee that started on 31 August 2025. Check the final amount on the Kaveri portal.
        </p>
      </div>

      <div className={cx('rounded-2xl bg-brand-900 p-6 text-white shadow-[var(--shadow-lift)] dark:bg-brand-950 dark:ring-1 dark:ring-brand-800', !compact && 'lg:col-span-2')}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-brand-200">
            <Calculator className="h-4 w-4" /> Estimated total to pay
          </div>
          {loading && <Spinner className="h-4 w-4 text-brand-300" />}
        </div>
        <div className="mt-2 font-display text-4xl font-semibold tracking-tight">{result ? inr(total) : '—'}</div>
        <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          {shares.map(([color, part]) => <div key={color} className={cx('transition-[width] duration-500', color)} style={{ width: `${(part / result.totalPayable) * 100}%` }} />)}
        </div>
        {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
        <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
          {rows.map(([label, value, note]) => (
            <div key={label}>
              <div className="flex items-center justify-between text-sm">
                <span className="text-brand-100/80">{label}</span>
                <span className="font-semibold tabular-nums">{inr(value)}</span>
              </div>
              {note && <div className="mt-0.5 text-[11px] text-brand-200/60">{note}</div>}
            </div>
          ))}
        </div>
        {result?.buyerTds > 0 && (
          <p className="mt-5 rounded-xl bg-white/10 p-3 text-xs leading-relaxed text-brand-100">
            At ₹50 lakh or more, the buyer must also deduct 1% income tax (TDS), about <strong>{inr(result.buyerTds)}</strong>, from the seller’s payment. It is not an extra cost.
          </p>
        )}
      </div>
    </div>
  );
}
