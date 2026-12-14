import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldX, Search, ArrowLeft, Copy } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { Button, Logo, Skeleton, useToast } from './ui';

export default function CertificateVerifyPage({ certId, navigate }) {
  const toast = useToast();
  const [input, setInput] = useState(certId || '');
  const [state, setState] = useState({ loading: !!certId, result: null, error: '' });

  useEffect(() => {
    setInput(certId || '');
    if (!certId) {
      setState({ loading: false, result: null, error: '' });
      return;
    }
    setState({ loading: true, result: null, error: '' });
    api(`/verify-certificate/${encodeURIComponent(certId)}`)
      .then((data) => setState({ loading: false, result: data, error: '' }))
      .catch((e) => setState({ loading: false, result: null, error: e.status === 404 ? 'not-found' : e.message }));
  }, [certId]);

  const submit = (e) => {
    e.preventDefault();
    const id = input.trim().toUpperCase();
    if (id) navigate(`/verify/${encodeURIComponent(id)}`);
  };

  const cert = state.result?.valid ? state.result.certificate : null;
  const ended = ['revoked', 'expired'].includes(state.result?.status) ? state.result : null;

  return (
    <div className="relative">
      <div className="grid-bg absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      <div className="mx-auto max-w-2xl px-5 py-14 sm:py-20">
        <button onClick={() => navigate('/')} className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Home</button>
        <div className="eyebrow">Certificate check</div>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Check a PlotProof certificate</h1>
        <p className="mt-3 text-muted">Enter the ID printed on it, or scan its QR code.</p>

        <form onSubmit={submit} className="mt-8 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input h-12 pl-10 font-mono uppercase" placeholder="CERT-2026-001" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Certificate ID" />
          </div>
          <Button type="submit" size="lg" variant="dark" className="h-12">Check</Button>
        </form>

        <div className="mt-10">
          {state.loading && <Skeleton className="h-80" />}

          {cert && (
            <div className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-lift)] animate-scale-in">
              <div className="flex items-center gap-4 bg-brand-900 px-6 py-5 text-white dark:bg-brand-950">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/25"><ShieldCheck className="stamp-in h-7 w-7 text-brand-200" /></div>
                <div>
                  <div className="text-lg font-semibold">{cert.sample ? 'Sample certificate' : 'Genuine and still valid'}</div>
                  <div className="text-sm text-brand-100/80">{cert.sample ? 'Made for demonstration. It does not describe a real property.' : 'Issued by PlotProof. Its digital signature matches.'}</div>
                </div>
              </div>
              <div className="p-6 sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <Logo size={28} />
                  <span className="mono text-muted">{cert.cert_id}</span>
                </div>
                <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  {[
                    ['Survey number', cert.survey_number, true],
                    ['District', cert.district || 'Not given'],
                    ['Issued on', formatDate(cert.issued_at)],
                    ['Valid until', cert.expires_at ? formatDate(cert.expires_at) : 'Not set (sample)'],
                    ['Decided by', cert.officer_name || 'Not recorded (sample)'],
                    ['Seller', cert.seller_name],
                    ['Buyer', cert.buyer_name]
                  ].map(([k, v, mono]) => (
                    <div key={k}>
                      <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
                      <dd className={mono ? 'mt-1 font-mono text-[15px] text-ink' : 'mt-1 text-[15px] font-medium text-ink'}>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-6 flex items-center gap-2 rounded-xl bg-subtle px-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">Fingerprint {cert.cert_hash}</span>
                  <button onClick={() => { navigator.clipboard?.writeText(window.location.href); toast.success('Link copied'); }} className="flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300"><Copy className="h-3.5 w-3.5" /> Copy link</button>
                </div>
                <p className="mt-5 text-xs leading-relaxed text-muted">Names are hidden to protect privacy. Compare the first letters, the survey number and the date with the paper copy. PlotProof is not a government body, and this certificate is not proof of ownership. Ownership changes only when the deed is registered at the Sub-Registrar office.</p>
              </div>
            </div>
          )}

          {ended && (
            <div className="flex items-start gap-4 rounded-3xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-900 dark:bg-rose-950/30">
              <ShieldX className="h-8 w-8 shrink-0 text-rose-600" />
              <div>
                <div className="text-lg font-semibold text-rose-900 dark:text-rose-200">{ended.status === 'revoked' ? 'This certificate was cancelled' : 'This certificate has expired'}</div>
                <p className="mt-1 text-sm text-rose-900/80 dark:text-rose-200/80">{ended.status === 'revoked' ? `PlotProof cancelled ${ended.certificate.cert_id} on ${formatDate(ended.certificate.revoked_at)}. Do not rely on it.` : `It was valid until ${formatDate(ended.certificate.expires_at)}. Records may have changed since, so ask for a new check.`}</p>
              </div>
            </div>
          )}

          {!state.loading && (state.error === 'not-found' || (state.result?.valid === false && !ended)) && (
            <div className="flex items-start gap-4 rounded-3xl border border-rose-200 bg-rose-50 p-6 animate-scale-in dark:border-rose-900 dark:bg-rose-950/30">
              <ShieldX className="h-8 w-8 shrink-0 text-rose-600" />
              <div>
                <div className="text-lg font-semibold text-rose-900 dark:text-rose-200">We couldn’t find this certificate</div>
                <p className="mt-1 text-sm text-rose-900/80 dark:text-rose-200/80">
                  “{certId}” does not match any certificate we issued. Check the ID for typos. If it still fails, the document may not be genuine. Do not pay until you have checked with PlotProof.
                </p>
              </div>
            </div>
          )}

          {!state.loading && state.error && state.error !== 'not-found' && (
            <p className="text-sm text-rose-600">{state.error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
