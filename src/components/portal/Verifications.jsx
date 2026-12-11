import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus, ArrowLeft, Download, BadgeCheck, Upload, CheckCircle2, AlertTriangle, ChevronDown, FileText, RefreshCw,
  KeyRound, ScanSearch, UserCheck, Copy, ExternalLink, MessageSquare, Send, Search, FileCheck2, MapPin, Languages, ShieldAlert
} from 'lucide-react';
import { api, downloadFile } from '../../lib/api';
import { DOCUMENTS, appStatus, riskTone, scoreTone } from '../../lib/docs';
import { progressOf } from '../../lib/progress';
import { formatDate, inr, inrShort, timeAgo } from '../../lib/format';
import { Alert, Badge, Button, EmptyState, Field, Modal, OtpInput, PageHeader, ProgressBar, ScoreRing, Skeleton, Tabs, cx, useToast } from '../ui';
import { AppRow } from './Overview';

/* ------------------------------------------------------------------ */
/* New verification modal                                              */
/* ------------------------------------------------------------------ */
export function NewVerificationModal({ open, onClose, lands, user, onCreated, preselectLandId }) {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [query, setQuery] = useState('');
  const [landId, setLandId] = useState('');
  const [price, setPrice] = useState('');
  const [buyerName, setBuyerName] = useState(user.name || '');
  const [buyerId, setBuyerId] = useState(user.nationalId || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setStep(preselectLandId ? 2 : 1);
      setLandId(preselectLandId || '');
      const l = lands.find((x) => x.id === preselectLandId);
      setPrice(l ? String(l.valuation_inr) : '');
      setError('');
      setQuery('');
    }
  }, [open, preselectLandId, lands]);

  const land = lands.find((l) => l.id === landId);
  const filtered = lands.filter((l) =>
    [l.survey_number, l.location, l.current_owner, l.id].join(' ').toLowerCase().includes(query.toLowerCase())
  );

  const create = async () => {
    if (!buyerName.trim() || buyerId.trim().length < 5) {
      setError('Please enter the buyer’s name and Aadhaar / PAN.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await api('/applications', {
        method: 'POST',
        body: { landId, buyerName: buyerName.trim(), buyerNationalId: buyerId.trim(), agreedPriceInr: Number(price) || land?.valuation_inr }
      });
      toast.success('Verification started', `${created.id} is ready for documents.`);
      onCreated(created);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={step === 1 ? 'Which property are you buying?' : 'Confirm the details'}
      description={step === 1 ? 'Search by survey number, area or owner name.' : 'Check these details match your sale agreement.'}
      footer={
        step === 1 ? (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button disabled={!landId} onClick={() => { setPrice(String(land?.valuation_inr || '')); setStep(2); }}>Continue</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>Back</Button>
            <Button loading={busy} onClick={create}>Start verification</Button>
          </>
        )
      }
    >
      {step === 1 ? (
        <div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-10" placeholder="e.g. SY-452/3A or Bangalore" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="mt-4 max-h-[46vh] space-y-2 overflow-y-auto pr-1">
            {filtered.length === 0 && <p className="py-8 text-center text-sm text-muted">No property matches “{query}”.</p>}
            {filtered.map((l) => {
              const taken = l.status === 'Transferred';
              return (
                <button
                  key={l.id}
                  onClick={() => setLandId(l.id)}
                  className={cx(
                    'flex w-full items-start gap-3 rounded-xl border p-4 text-left transition',
                    landId === l.id ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10 dark:bg-brand-900/30' : 'border-line hover:border-line-strong'
                  )}
                >
                  <MapPin className={cx('mt-0.5 h-5 w-5 shrink-0', landId === l.id ? 'text-brand-600' : 'text-muted')} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{l.survey_number}</span>
                      <span className="text-sm text-muted">· {l.property_type}</span>
                      {taken && <Badge tone="warning">Already sold</Badge>}
                    </div>
                    <div className="truncate text-sm text-muted">{l.location}</div>
                    <div className="mt-1 text-xs text-muted">Owner: <span className="text-body">{l.current_owner}</span> · {l.area}</div>
                  </div>
                  <div className="text-right text-sm font-semibold text-ink">{inrShort(l.valuation_inr)}</div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {land && (
            <div className="rounded-xl border border-line bg-subtle/60 p-4 text-sm">
              <div className="font-semibold text-ink">{land.survey_number} · {land.location}</div>
              <div className="mt-1 text-muted">Registered owner (seller): <span className="font-medium text-body">{land.current_owner}</span></div>
              {land.status === 'Transferred' && (
                <Alert tone="warning" className="mt-3">Our records show this property was already sold. The check will flag this as a possible double sale.</Alert>
              )}
            </div>
          )}
          <Field label="Agreed sale price" hint={price ? `${inrShort(price)} · Guidance value ${inrShort(land?.guidance_value_inr)}` : 'As written in your sale agreement'}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-muted">₹</span>
              <input className="input pl-8" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Buyer’s full name" hint="As on Aadhaar / PAN">
              <input className="input" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
            </Field>
            <Field label="Buyer’s Aadhaar / PAN">
              <input className="input uppercase" value={buyerId} onChange={(e) => setBuyerId(e.target.value)} />
            </Field>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Document slot                                                       */
/* ------------------------------------------------------------------ */
function DocSlot({ doc, uploaded, breakdown, requested, uploading, onUpload, readOnly }) {
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState(false);
  const verified = breakdown?.status === 'Verified';
  const problem = breakdown && breakdown.status && breakdown.status !== 'Verified' && breakdown.status !== 'Missing';
  const missingAfterCheck = breakdown?.status === 'Missing';

  let badge;
  if (uploading) badge = <Badge tone="info">Reading…</Badge>;
  else if (requested) badge = <Badge tone="warning" icon={AlertTriangle}>Requested</Badge>;
  else if (verified) badge = <Badge tone="success" icon={CheckCircle2}>Verified · {breakdown.score}%</Badge>;
  else if (problem) badge = <Badge tone={scoreTone(breakdown.score)} icon={AlertTriangle}>{breakdown.status} · {breakdown.score}%</Badge>;
  else if (uploaded) badge = <Badge tone="neutral" icon={FileText}>Uploaded</Badge>;
  else badge = <Badge tone={missingAfterCheck ? 'danger' : 'neutral'}>{missingAfterCheck ? 'Missing' : 'Not uploaded'}</Badge>;

  const pick = (file) => file && onUpload(doc.key, file);

  return (
    <div
      className={cx(
        'flex flex-col rounded-2xl border bg-surface transition',
        requested ? 'border-amber-300 dark:border-amber-800' : drag ? 'border-brand-400 ring-4 ring-brand-500/10' : 'border-line'
      )}
      onDragOver={(e) => { if (readOnly) return; e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { if (readOnly) return; e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
    >
      <div className="flex items-start gap-3 p-4">
        <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', verified ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300' : 'bg-subtle text-muted')}>
          <doc.icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-ink">{doc.title}</span>
            {badge}
          </div>
          <div className="text-sm text-muted">{doc.short}</div>
        </div>
      </div>

      {(breakdown?.reason || uploaded?.duplicate_hash_flag || uploaded?.tamper_hints?.length > 0 || uploaded?.quality?.warnings?.length > 0) && (
        <div className="mx-4 mb-3 space-y-1 rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {breakdown?.reason && <div>• {breakdown.reason}</div>}
          {uploaded?.duplicate_hash_flag ? <div>• This exact file was already used in another application.</div> : null}
          {uploaded?.tamper_hints?.map((h) => <div key={h}>• {h}</div>)}
          {uploaded?.quality?.warnings?.map((w) => <div key={w}>• Photo quality: {w}. A clearer photo improves accuracy.</div>)}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-3">
        <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink" aria-expanded={open}>
          What is this? <ChevronDown className={cx('h-3.5 w-3.5 transition', open && 'rotate-180')} />
        </button>
        {uploaded && <span className="min-w-0 flex-1 truncate text-right text-xs text-muted" title={uploaded.file_name}>{uploaded.file_name}</span>}
        {!readOnly && (
          <label className={cx('btn btn-sm shrink-0', uploaded ? 'btn-secondary' : 'btn-primary', uploading && 'pointer-events-none opacity-60')}>
            {uploading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {uploading ? 'Reading' : uploaded ? 'Replace' : 'Upload'}
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf"
              disabled={uploading}
              onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }}
            />
          </label>
        )}
      </div>
      {open && (
        <div className="space-y-2 border-t border-line bg-subtle/50 px-4 py-3 text-[13px] leading-relaxed animate-fade-in">
          <p><span className="font-semibold text-ink">What it is: </span><span className="text-muted">{doc.what}</span></p>
          <p><span className="font-semibold text-ink">Where to get it: </span><span className="text-muted">{doc.where}</span></p>
          <p className="text-muted">Accepted: PDF, JPG or PNG up to 10 MB. You can also drag a file onto this card.</p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step wrapper                                                        */
/* ------------------------------------------------------------------ */
function StepCard({ n, title, subtitle, done, active, icon: Icon, right, children }) {
  return (
    <section className={cx('card overflow-hidden transition', active && 'ring-2 ring-brand-500/30')}>
      <header className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4 sm:px-6">
        <span className={cx(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold',
          done ? 'bg-brand-600 text-white' : active ? 'bg-brand-900 text-white dark:bg-brand-500' : 'bg-subtle text-muted'
        )}>
          {done ? <CheckCircle2 className="h-5 w-5" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">{Icon && <Icon className="h-4.5 w-4.5 text-muted" />}{title}</h2>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
        {right}
      </header>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Detail view                                                         */
/* ------------------------------------------------------------------ */
function VerificationDetail({ app, land, refresh, navigate }) {
  const toast = useToast();
  const pr = progressOf(app);
  const st = appStatus(app);
  const [uploading, setUploading] = useState({});
  const [lang, setLang] = useState('auto');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState('');
  const [cert, setCert] = useState(null);
  const [comment, setComment] = useState('');

  useEffect(() => {
    setCert(null);
    if (app.decision === 'Approved') api(`/applications/${app.id}/certificate`).then(setCert).catch(() => {});
  }, [app.id, app.decision]);

  const docByType = useMemo(() => Object.fromEntries((app.documents || []).map((d) => [d.doc_type, d])), [app.documents]);

  const upload = async (docType, file) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File is too large', 'Please upload a file smaller than 10 MB.');
      return;
    }
    setUploading((u) => ({ ...u, [docType]: true }));
    const form = new FormData();
    form.append('file', file);
    form.append('docType', docType);
    form.append('lang', lang);
    try {
      const res = await api(`/applications/${app.id}/documents`, { method: 'POST', form });
      const title = DOCUMENTS.find((d) => d.key === docType)?.title;
      if (res.quality?.ok === false) toast.warning(`${title} uploaded`, 'The photo looks a little unclear — consider re-uploading a sharper copy.');
      else toast.success(`${title} uploaded`, res.extracted?.ownerName ? `We read the name “${res.extracted.ownerName}”.` : 'Document read successfully.');
      await refresh();
    } catch (e) {
      toast.error('Upload failed', e.message);
    } finally {
      setUploading((u) => ({ ...u, [docType]: false }));
    }
  };

  const action = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error('Something went wrong', e.message);
    } finally {
      setBusy('');
    }
  };

  const sendOtp = () => action('otp', async () => {
    const data = await api(`/applications/${app.id}/seller-otp`, { method: 'POST' });
    setOtpSent(true);
    setDemoOtp(data.demoOtp || '');
    setOtp('');
    toast.info('Code sent to the seller', `Ask ${app.seller_name} for the 6-digit code.`);
  });

  const confirmOtp = () => action('consent', async () => {
    await api(`/applications/${app.id}/seller-consent`, { method: 'POST', body: { otp } });
    toast.success('Seller confirmed', 'The owner has agreed to this sale.');
    setOtpSent(false);
    await refresh();
  });

  const runCheck = () => action('check', async () => {
    const res = await api(`/applications/${app.id}/verify`, { method: 'POST' });
    await refresh();
    if (res.decision === 'Approved') toast.success('All checks passed', `Confidence score ${res.overallScore}%.`);
    else if (res.decision === 'Rejected') toast.error('Issues found', 'See the findings in step 3.');
    else toast.info('Sent for officer review', 'A few items need a human look.');
  });

  const download = (kind) => action(kind, async () => {
    if (kind === 'report') await downloadFile(`/applications/${app.id}/report.pdf`, `${app.id}-report.pdf`);
    else await downloadFile(`/applications/${app.id}/certificate.pdf`, `${cert?.cert_id || app.id}-certificate.pdf`);
  });

  const postComment = (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    action('comment', async () => {
      await api(`/applications/${app.id}/comments`, { method: 'POST', body: { comment } });
      setComment('');
      await refresh();
    });
  };

  const verifyUrl = cert ? `${window.location.origin}/verify/${cert.cert_id}` : '';
  const active = pr.next.step;
  const missingCount = DOCUMENTS.length - pr.docsDone;

  return (
    <div className="space-y-6">
      <button onClick={() => navigate('/app/verifications')} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All verifications
      </button>

      {/* Header */}
      <div className="card p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
          <ScoreRing score={pr.checked ? app.confidence_score : pr.pct} size={104} label={pr.checked ? 'confidence' : 'complete'} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={st.tone} dot>{st.label}</Badge>
              {pr.checked && <Badge tone={riskTone(app.risk_level)}>{app.risk_level} fraud risk</Badge>}
              <span className="mono text-muted">{app.id}</span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-semibold sm:text-[28px]">{app.survey_number}{land ? ` · ${land.location}` : ''}</h1>
            <p className="mt-1 text-sm text-muted">
              Seller <span className="font-medium text-body">{app.seller_name}</span> → Buyer <span className="font-medium text-body">{app.buyer_name}</span> · {inr(app.agreed_price_inr)} · Started {formatDate(app.created_at)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:flex-col">
            {app.decision === 'Approved' && (
              <Button icon={BadgeCheck} loading={busy === 'cert'} onClick={() => download('cert')}>Certificate</Button>
            )}
            <Button variant="secondary" icon={Download} loading={busy === 'report'} onClick={() => download('report')}>Report (PDF)</Button>
          </div>
        </div>
      </div>

      <Alert tone={pr.next.tone} title={pr.next.title}>{pr.next.text}</Alert>

      {/* STEP 1: DOCUMENTS */}
      <StepCard
        n={1}
        icon={FileText}
        title="Upload documents"
        subtitle={missingCount === 0 ? 'All 7 documents uploaded.' : `${pr.docsDone} of 7 uploaded — ${missingCount} to go.`}
        done={pr.steps[0].done}
        active={active === 'docs'}
        right={
          <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-[13px]">
            <Languages className="h-4 w-4 text-muted" />
            <span className="sr-only">Document language</span>
            <select value={lang} onChange={(e) => setLang(e.target.value)} className="bg-transparent font-medium text-ink outline-none">
              <option value="auto">Auto-detect language</option>
              <option value="eng">English</option>
              <option value="kan">ಕನ್ನಡ Kannada</option>
              <option value="hin">हिन्दी Hindi</option>
            </select>
          </label>
        }
      >
        <ProgressBar value={(pr.docsDone / 7) * 100} className="mb-5" />
        <div className="grid gap-4 md:grid-cols-2">
          {DOCUMENTS.map((d) => (
            <DocSlot
              key={d.key}
              doc={d}
              uploaded={docByType[d.key]}
              breakdown={app.doc_breakdown?.[d.key]}
              requested={pr.requested.includes(d.key)}
              uploading={uploading[d.key]}
              onUpload={upload}
            />
          ))}
        </div>
      </StepCard>

      {/* STEP 2: SELLER CONSENT */}
      <StepCard
        n={2}
        icon={KeyRound}
        title="Seller confirms the sale"
        subtitle={app.seller_consent ? `${app.seller_name} confirmed${app.seller_consented_at ? ` on ${formatDate(app.seller_consented_at)}` : ''}.` : `We send a one-time code to ${app.seller_name}.`}
        done={pr.consent}
        active={active === 'consent'}
      >
        {app.seller_consent ? (
          <div className="flex items-center gap-3 text-sm text-body"><CheckCircle2 className="h-5 w-5 text-brand-600" /> The registered owner has agreed to this sale. Nothing more to do here.</div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="text-sm leading-relaxed text-muted">
              <p>Why this matters: it proves the real owner knows about and agrees to this sale — a key protection against fraud.</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5">
                <li>Tap <span className="font-medium text-ink">Send code to seller</span>.</li>
                <li>The seller reads the 6-digit code to you (or logs in and enters it).</li>
                <li>Enter the code here to confirm.</li>
              </ol>
            </div>
            <div className="space-y-4">
              {!otpSent ? (
                <Button icon={Send} loading={busy === 'otp'} onClick={sendOtp}>Send code to seller</Button>
              ) : (
                <>
                  <Field label="Code from the seller">
                    <OtpInput value={otp} onChange={setOtp} autoFocus />
                  </Field>
                  {demoOtp && (
                    <Alert tone="info" title="Demo mode — SMS is not connected" action={<button className="text-sm font-semibold underline" onClick={() => setOtp(demoOtp)}>Use code</button>}>
                      Seller’s code: <span className="mono">{demoOtp}</span>
                    </Alert>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={otp.length !== 6} loading={busy === 'consent'} onClick={confirmOtp}>Confirm</Button>
                    <Button variant="ghost" loading={busy === 'otp'} onClick={sendOtp}>Resend code</Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </StepCard>

      {/* STEP 3: AUTOMATIC CHECK */}
      <StepCard
        n={3}
        icon={ScanSearch}
        title="Automatic check"
        subtitle={pr.checked ? `Last run ${timeAgo(app.updated_at)} · score ${Math.round(app.confidence_score)}%` : 'We cross-check names, survey numbers, dates, prices and tampering.'}
        done={pr.steps[2].done}
        active={active === 'check'}
        right={
          <Button
            variant={pr.checked ? 'secondary' : 'primary'}
            icon={pr.checked ? RefreshCw : ScanSearch}
            loading={busy === 'check'}
            disabled={!app.seller_consent}
            onClick={runCheck}
            title={!app.seller_consent ? 'The seller must confirm first (step 2)' : undefined}
          >
            {pr.checked ? 'Run again' : 'Run check'}
          </Button>
        }
      >
        {!app.seller_consent && <p className="text-sm text-muted">Available once the seller confirms in step 2.</p>}
        {app.seller_consent && !pr.checked && (
          <p className="text-sm text-muted">
            {missingCount > 0 ? `You can run the check now, but ${missingCount} missing document${missingCount > 1 ? 's' : ''} will lower your score.` : 'Everything is ready. Run the check to get your score.'}
          </p>
        )}
        {pr.checked && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">Per-document scores</div>
              <div className="mt-3 space-y-3">
                {DOCUMENTS.map((d) => {
                  const b = app.doc_breakdown?.[d.key] || { score: 0, status: 'Missing' };
                  return (
                    <div key={d.key}>
                      <div className="mb-1 flex justify-between text-sm"><span className="text-ink">{d.title}</span><span className="tabular-nums text-muted">{b.score}%</span></div>
                      <ProgressBar value={b.score} tone={scoreTone(b.score)} />
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="space-y-4">
              {app.rejection_reasons?.length > 0 ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900 dark:bg-rose-950/30">
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-200"><AlertTriangle className="h-4 w-4" /> Findings to fix</div>
                  <ul className="mt-2 space-y-1.5 text-sm text-rose-900/90 dark:text-rose-200/90">
                    {app.rejection_reasons.map((r) => <li key={r}>• {r}</li>)}
                  </ul>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <CheckCircle2 className="h-5 w-5" /> No problems found in your documents.
                </div>
              )}
              {app.risk_signals?.length > 0 && (
                <div className="rounded-2xl border border-line p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldAlert className="h-4 w-4 text-amber-600" /> Fraud signals ({app.risk_score || 0}/100)</div>
                  <ul className="mt-2 space-y-1.5 text-sm text-muted">
                    {app.risk_signals.map((r) => <li key={r}>• {r.replace(/\s*\(\+\d+\)$/, '')}</li>)}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </StepCard>

      {/* STEP 4: DECISION & CERTIFICATE */}
      <StepCard
        n={4}
        icon={UserCheck}
        title="Decision & certificate"
        subtitle={app.decision === 'Approved' ? 'Approved — your certificate is ready.' : app.decision === 'Rejected' ? 'Not approved yet.' : 'An officer signs off once the check is done.'}
        done={app.decision === 'Approved'}
        active={active === 'review' || active === 'done'}
      >
        {app.decision === 'Approved' && cert ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">Certificate ID</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink">{cert.cert_id}</div>
              <p className="mt-2 text-sm text-muted">Anyone can confirm this certificate is genuine using the link below or by scanning the QR code on the PDF.</p>
              <div className="mt-4 flex max-w-xl items-center gap-2 rounded-xl border border-line bg-subtle/60 p-1.5 pl-3">
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-body">{verifyUrl}</span>
                <Button size="sm" variant="secondary" icon={Copy} onClick={() => { navigator.clipboard?.writeText(verifyUrl); toast.success('Link copied'); }}>Copy</Button>
                <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => navigate(`/verify/${cert.cert_id}`)}>Open</Button>
              </div>
            </div>
            <Button size="lg" icon={BadgeCheck} loading={busy === 'cert'} onClick={() => download('cert')}>Download certificate</Button>
          </div>
        ) : app.decision === 'Rejected' ? (
          <p className="text-sm text-muted">Fix the findings in step 3 by uploading corrected documents, then run the check again. You can also message the officer below.</p>
        ) : app.decision === 'Needs Review' ? (
          <p className="text-sm text-muted">An officer is looking at the flagged items. You’ll see their decision and any comments here.</p>
        ) : (
          <p className="text-sm text-muted">Complete steps 1–3 first.</p>
        )}
      </StepCard>

      {/* COMMENTS */}
      <section className="card p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold"><MessageSquare className="h-4.5 w-4.5 text-muted" /> Messages with the officer</h2>
        <div className="mt-4 space-y-3">
          {(app.comments || []).length === 0 && <p className="text-sm text-muted">No messages yet. Ask a question any time.</p>}
          {(app.comments || []).map((c) => (
            <div key={c.id} className={cx('max-w-2xl rounded-2xl px-4 py-3 text-sm', c.author_role === 'officer' ? 'bg-subtle' : 'ml-auto bg-brand-50 dark:bg-brand-900/30')}>
              <div className="flex items-center justify-between gap-4 text-xs text-muted">
                <span className="font-semibold text-ink">{c.author_name}{c.author_role === 'officer' && ' · Officer'}</span>
                <span>{timeAgo(c.created_at)}</span>
              </div>
              <p className="mt-1 text-body">{c.comment}</p>
            </div>
          ))}
        </div>
        <form onSubmit={postComment} className="mt-4 flex gap-2">
          <input className="input" placeholder="Write a message…" value={comment} onChange={(e) => setComment(e.target.value)} />
          <Button type="submit" icon={Send} loading={busy === 'comment'} disabled={!comment.trim()}>Send</Button>
        </form>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* List + routing                                                      */
/* ------------------------------------------------------------------ */
export default function Verifications({ user, apps, lands, refresh, navigate, selectedId, loadError }) {
  const [filter, setFilter] = useState('all');
  const [newOpen, setNewOpen] = useState(() => new URLSearchParams(window.location.search).has('new'));
  const [preselect, setPreselect] = useState(() => new URLSearchParams(window.location.search).get('land') || '');
  const canCreate = user.role !== 'seller';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('new')) {
      setNewOpen(true);
      setPreselect(params.get('land') || '');
    }
  }, [selectedId]);

  const closeNew = () => {
    setNewOpen(false);
    if (window.location.search) window.history.replaceState({}, '', window.location.pathname);
  };

  if (!apps) {
    return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  }

  const modal = (
    <NewVerificationModal
      open={newOpen && canCreate}
      onClose={closeNew}
      lands={lands}
      user={user}
      preselectLandId={preselect}
      onCreated={async (created) => {
        closeNew();
        await refresh();
        navigate(`/app/verifications/${created.id}`);
      }}
    />
  );

  if (selectedId) {
    const app = apps.find((a) => a.id === selectedId);
    if (!app) {
      return (
        <EmptyState icon={FileCheck2} title="Verification not found" action={<Button onClick={() => navigate('/app/verifications')}>Back to list</Button>}>
          It may have been removed, or it belongs to a different account.
        </EmptyState>
      );
    }
    return (
      <>
        <VerificationDetail app={app} land={lands.find((l) => l.id === app.land_id)} refresh={refresh} navigate={navigate} />
        {modal}
      </>
    );
  }

  const groups = {
    all: apps,
    progress: apps.filter((a) => a.decision === 'Pending' || a.decision === 'Needs Review' || a.status === 'More Documents Requested'),
    approved: apps.filter((a) => a.decision === 'Approved'),
    rejected: apps.filter((a) => a.decision === 'Rejected')
  };

  return (
    <>
      <PageHeader
        eyebrow={user.role === 'seller' ? 'Your sales' : 'Your purchases'}
        title="Verifications"
        description={user.role === 'seller' ? 'Properties you are selling where a buyer has started a verification.' : 'Each verification checks one property. Open one to continue where you left off.'}
        actions={canCreate && <Button icon={Plus} onClick={() => { setPreselect(''); setNewOpen(true); }}>New verification</Button>}
      />
      {loadError && <Alert tone="danger" className="mb-6">{loadError}</Alert>}
      {apps.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title={canCreate ? 'No verifications yet' : 'Nothing to confirm yet'}
          action={canCreate && <Button icon={Plus} onClick={() => setNewOpen(true)}>Start your first verification</Button>}
        >
          {canCreate ? 'Pick the property you are buying and we’ll guide you through every document.' : 'When a buyer starts a verification for your property, it will show up here.'}
        </EmptyState>
      ) : (
        <>
          <Tabs
            className="mb-4"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'all', label: 'All', count: groups.all.length },
              { value: 'progress', label: 'In progress', count: groups.progress.length },
              { value: 'approved', label: 'Approved', count: groups.approved.length },
              { value: 'rejected', label: 'Rejected', count: groups.rejected.length }
            ]}
          />
          <div className="card divide-y divide-line overflow-hidden">
            {groups[filter].length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">Nothing here.</p>}
            {groups[filter].map((a) => <AppRow key={a.id} app={a} onClick={() => navigate(`/app/verifications/${a.id}`)} />)}
          </div>
        </>
      )}
      {modal}
    </>
  );
}
