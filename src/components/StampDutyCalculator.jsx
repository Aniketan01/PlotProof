import React, { useEffect, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { api } from '../lib/api';
import { inr, inrShort } from '../lib/format';
import { Field, Spinner, cx } from './ui';

const PRESETS = [2500000, 6000000, 12000000, 25000000];

export default function StampDutyCalculator({ compact = false }) {
  const [price, setPrice] = useState('6000000');
  const [area, setArea] = useState('1200');
  const [rate, setRate] = useState('4500');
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
          body: { priceInr: Number(price) || 0, areaSqft: Number(area) || 0, guidanceRatePerSqft: Number(rate) || 0 },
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
  }, [price, area, rate]);

  const rows = result
    ? [
        ['Value used for duty', result.dutiableValue, result.estimatedGuidanceValue > result.priceInr ? 'Guidance value is higher than your price, so it is used.' : 'Your agreed price is used.'],
        [`Stamp duty (${result.stampDutyRatePct}%)`, result.baseStampDuty],
        ['Cess & surcharge', result.surcharge],
        ['Registration fee (1%)', result.registrationFee]
      ]
    : [];

  return (
    <div className={cx('grid gap-6', compact ? 'lg:grid-cols-2' : 'lg:grid-cols-5')}>
      <div className={cx('space-y-5', !compact && 'lg:col-span-3')}>
        <Field label="Agreed sale price" hint={price ? `${inrShort(price)} — type the full amount in rupees` : 'Type the full amount in rupees'}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-muted">₹</span>
            <input id="duty-price" name="duty-price" aria-label="Agreed sale price" className="input pl-8" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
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
            <input id="duty-area" name="duty-area" aria-label="Plot area in square feet" className="input" inputMode="numeric" value={area} onChange={(e) => setArea(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Guidance rate" hint="₹ per sq.ft for the area">
            <input id="duty-rate" name="duty-rate" aria-label="Guidance rate per sq ft" className="input" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/\D/g, ''))} />
          </Field>
        </div>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Estimate based on standard Karnataka slabs (2% up to ₹20 L, 3% up to ₹45 L, 5% above, plus cess and 1% registration). Confirm the final amount at your Sub-Registrar office.
        </p>
      </div>

      <div className={cx('rounded-2xl bg-brand-900 p-6 text-white shadow-[var(--shadow-lift)] dark:bg-brand-950 dark:ring-1 dark:ring-brand-800', !compact && 'lg:col-span-2')}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-medium text-brand-200">
            <Calculator className="h-4 w-4" /> Estimated total to pay
          </div>
          {loading && <Spinner className="h-4 w-4 text-brand-300" />}
        </div>
        <div className="mt-2 font-display text-4xl font-semibold tracking-tight">{result ? inr(result.totalPayable) : '—'}</div>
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
      </div>
    </div>
  );
}
