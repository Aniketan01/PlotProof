import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2, XCircle, FilePlus2, Search, ShieldAlert, AlertTriangle, MessageSquare, Send, FileText, Download, Eye, ChevronDown, ArrowLeft, Inbox, ShieldX
} from 'lucide-react';
import { api, downloadFile } from '../../lib/api';
import { appStatus, docTitle, optionalFor, requiredFor, riskTone, scoreTone } from '../../lib/docs';
import { session } from '../../lib/api';
import { outstandingChecks } from '../../../shared/propertyRules.js';
import OfficialChecks from './OfficialChecks';
import { formatDate, inr, timeAgo } from '../../lib/format';
import { Alert, Badge, Button, EmptyState, Field, Modal, PageHeader, ProgressBar, ScoreRing, Skeleton, Tabs, cx, useToast } from '../ui';

const FIELD_LABELS = {
  ownerName: 'Owner name',
  surveyNumber: 'Survey number',
  area: 'Area',
  price: 'Price',
  date: 'Date',
  ecDate: 'EC date',
  taxYear: 'Tax year',
  idNumber: 'ID number'
};

/** Loads a protected file via fetch so the auth header is sent, then shows it. */
function DocPreview({ doc }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const isImage = doc.mime_type?.startsWith('image/');

  useEffect(() => {
    let revoke;
    setUrl('');
    setErr('');
    if (!doc.has_file) return undefined;
    fetch(`/api/documents/${doc.id}/file`, { headers: { Authorization: `Bearer ${session.token}` } })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('Could not load file'))))
      .then((b) => {
        revoke = URL.createObjectURL(b);
        setUrl(revoke);
      })
      .catch((e) => setErr(e.message));
    return () => revoke && URL.revokeObjectURL(revoke);
  }, [doc.id, doc.has_file]);

  if (!doc.has_file) {
    return <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 text-center text-sm text-muted"><FileText className="h-8 w-8" />Sample record — no original file stored.<span className="mono">{doc.file_name}</span></div>;
  }
  if (err) return <div className="flex min-h-[220px] items-center justify-center text-sm text-muted">{err}</div>;
  if (!url) return <Skeleton className="min-h-[220px]" />;
  if (isImage) return <img src={url} alt={doc.file_name} className="max-h-[420px] w-full rounded-lg object-contain" />;
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-sm text-muted">
      <FileText className="h-8 w-8" />
      <span className="mono">{doc.file_name}</span>
      <a href={url} target="_blank" rel="noreferrer" className="btn btn-sm btn-secondary"><Eye className="h-3.5 w-3.5" /> Open PDF</a>
    </div>
  );
}

function ReviewDetail({ app, refresh, onBack }) {
  const toast = useToast();
  const [docId, setDocId] = useState(null);
  const [modal, setModal] = useState(null); // 'approve' | 'reject' | 'request'
  const [reason, setReason] = useState('');
  const [reqDocs, setReqDocs] = useState([]);
  const [busy, setBusy] = useState('');
  const [comment, setComment] = useState('');
  const [showOcr, setShowOcr] = useState(false);
  const st = appStatus(app);
  const docs = app.documents || [];
  const DOCUMENTS = requiredFor(app.category);
  const ALL_DOCS = [...DOCUMENTS, ...optionalFor(app.category)];
  const approved = app.decision === 'Approved';
  const blockers = approved ? [] : [
    ...(app.seller_consent ? [] : ['Seller has not confirmed the sale']),
    ...(app.auto_result ? [] : ['Buyer has not run the check on the latest documents']),
    ...DOCUMENTS.filter((d) => !docs.some((x) => x.doc_type === d.key)).map((d) => `Missing: ${d.title}`),
    ...outstandingChecks(app.category, app.official_checks)
  ];
  const activeDoc = docs.find((d) => d.id === docId) || docs[0];

  useEffect(() => {
    setDocId(null);
    setShowOcr(false);
  }, [app.id]);

  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      if (ok) toast.success(...ok);
      setModal(null);
      await refresh();
    } catch (e) {
      toast.error('Action failed', e.message);
    } finally {
      setBusy('');
    }
  };

  const decide = (decision) => run(decision, () => api(`/applications/${app.id}/decision`, { method: 'POST', body: { decision, reason: decision === 'Rejected' ? reason.trim() : null } }),
    decision === 'Approved' ? ['Application approved', `${app.id} — the buyer can now download their certificate.`] : ['Application rejected', 'The buyer has been notified with your reason.']);

  const requestDocs = () => run('request', () => api(`/applications/${app.id}/request-documents`, { method: 'POST', body: { requestedDocs: reqDocs, note: reason.trim() } }),
    ['Documents requested', `The buyer was asked for ${reqDocs.length} document${reqDocs.length > 1 ? 's' : ''}.`]);

  const openModal = (m) => {
    setReason('');
    setReqDocs(m === 'request' ? DOCUMENTS.filter((d) => !docs.find((x) => x.doc_type === d.key) || app.doc_breakdown?.[d.key]?.status !== 'Verified').map((d) => d.key).slice(0, 3) : []);
    setModal(m);
  };

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink lg:hidden"><ArrowLeft className="h-4 w-4" /> Queue</button>

      <div className="card p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <ScoreRing score={app.confidence_score} size={88} label="score" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={st.tone} dot>{st.label}</Badge>
              <Badge tone={riskTone(app.risk_level)} icon={ShieldAlert}>{app.risk_level} risk{app.risk_score ? ` · ${app.risk_score}/100` : ''}</Badge>
              {!app.seller_consent && <Badge tone="warning">No seller consent</Badge>}
            </div>
            <h2 className="mt-2 text-xl font-semibold">{app.survey_number} <span className="mono font-normal text-muted">· {app.id}</span></h2>
            <p className="text-sm text-muted">{app.seller_name} → {app.buyer_name} · {inr(app.agreed_price_inr)}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
          {approved ? (
            <Button variant="danger" icon={ShieldX} onClick={() => openModal('revoke')}>Revoke certificate</Button>
          ) : (
            <>
              <Button icon={CheckCircle2} onClick={() => openModal('approve')} disabled={blockers.length > 0}>Approve</Button>
              <Button variant="danger" icon={XCircle} onClick={() => openModal('reject')} disabled={app.decision === 'Rejected'}>Reject</Button>
              <Button variant="secondary" icon={FilePlus2} onClick={() => openModal('request')}>Request documents</Button>
            </>
          )}
          <Button variant="ghost" icon={Download} className="ml-auto" loading={busy === 'report'} onClick={() => run('report', () => downloadFile(`/applications/${app.id}/report.pdf`, `${app.id}-report.pdf`))}>Report</Button>
        </div>
        {blockers.length > 0 && (
          <details className="mt-4 rounded-xl bg-subtle px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium text-ink">Before you can approve: {blockers.length} open item{blockers.length > 1 ? 's' : ''}</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          </details>
        )}
      </div>

      {(app.rejection_reasons?.length > 0 || app.risk_signals?.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {app.rejection_reasons?.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink"><AlertTriangle className="h-4 w-4 text-rose-500" /> Findings</div>
              <ul className="mt-2 space-y-1.5 text-sm text-body">{app.rejection_reasons.map((r) => <li key={r}>• {r}</li>)}</ul>
            </div>
          )}
          {app.risk_signals?.length > 0 && (
            <div className="card p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldAlert className="h-4 w-4 text-amber-500" /> Fraud signals</div>
              <ul className="mt-2 space-y-1.5 text-sm text-body">{app.risk_signals.map((r) => <li key={r}>• {r}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      <OfficialChecks key={app.id} app={app} refresh={refresh} />

      {/* Documents checklist */}
      <div className="card p-5">
        <div className="text-sm font-semibold text-ink">Document checklist</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[...DOCUMENTS, ...optionalFor(app.category).filter((d) => docs.some((x) => x.doc_type === d.key))].map((d) => {
            const b = app.doc_breakdown?.[d.key];
            const has = docs.find((x) => x.doc_type === d.key);
            return (
              <button key={d.key} onClick={() => has && setDocId(has.id)} disabled={!has} className={cx('rounded-xl border p-3 text-left transition', has ? 'hover:border-line-strong' : 'opacity-70', activeDoc?.doc_type === d.key ? 'border-brand-400 bg-brand-50/50 dark:bg-brand-900/20' : 'border-line')}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-ink">{d.title}</span>
                  <span className="tabular-nums text-xs text-muted">{has ? `${b?.score ?? '—'}%` : 'Missing'}</span>
                </div>
                <ProgressBar className="mt-2 h-1.5" value={b?.score || 0} tone={has ? scoreTone(b?.score || 0) : 'danger'} />
                {b?.reason && <div className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">{b.reason}</div>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Side by side viewer */}
      {activeDoc ? (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
            <div className="text-sm font-semibold text-ink">{docTitle(activeDoc.doc_type)} <span className="font-normal text-muted">· {activeDoc.file_name}</span></div>
            <div className="flex gap-1.5">
              {activeDoc.duplicate_hash_flag ? <Badge tone="danger">Duplicate file</Badge> : null}
              {activeDoc.tamper_hints?.length > 0 && <Badge tone="warning">Tamper hint</Badge>}
              <Badge tone="neutral">OCR · {activeDoc.ocr_lang}</Badge>
            </div>
          </div>
          <div className="grid lg:grid-cols-2">
            <div className="border-b border-line bg-subtle/40 p-4 lg:border-r lg:border-b-0"><DocPreview doc={activeDoc} /></div>
            <div className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">Details read from document</div>
              <dl className="mt-3 divide-y divide-line rounded-xl border border-line">
                {Object.entries(activeDoc.extracted || {}).filter(([, v]) => v).length === 0 && <div className="px-3 py-3 text-sm text-muted">No fields could be read.</div>}
                {Object.entries(activeDoc.extracted || {}).filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-3 py-2.5 text-sm">
                    <dt className="text-muted">{FIELD_LABELS[k] || k}</dt>
                    <dd className="text-right font-medium text-ink">{String(v)}</dd>
                  </div>
                ))}
              </dl>
              {activeDoc.tamper_hints?.map((h) => <Alert key={h} tone="warning" className="mt-3">{h}</Alert>)}
              {activeDoc.sha256_hash && <div className="mt-3 truncate font-mono text-[11px] text-muted" title={activeDoc.sha256_hash}>SHA-256 {activeDoc.sha256_hash}</div>}
              <button onClick={() => setShowOcr((v) => !v)} className="mt-4 flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
                Raw text <ChevronDown className={cx('h-4 w-4 transition', showOcr && 'rotate-180')} />
              </button>
              {showOcr && <pre className="mt-2 max-h-48 overflow-auto rounded-xl bg-subtle p-3 font-mono text-[11.5px] whitespace-pre-wrap text-body">{activeDoc.ocr_text || '—'}</pre>}
            </div>
          </div>
        </div>
      ) : (
        <Alert tone="warning">No documents have been uploaded for this application yet.</Alert>
      )}

      {/* Comments */}
      <div className="card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink"><MessageSquare className="h-4 w-4 text-muted" /> Messages (visible to buyer and seller)</div>
        <div className="mt-3 space-y-2">
          {(app.comments || []).length === 0 && <p className="text-sm text-muted">No messages yet.</p>}
          {(app.comments || []).map((c) => (
            <div key={c.id} className="rounded-xl bg-subtle px-3.5 py-2.5 text-sm">
              <div className="flex justify-between text-xs text-muted"><span className="font-semibold text-ink">{c.author_name}</span><span>{timeAgo(c.created_at)}</span></div>
              <p className="mt-0.5 text-body">{c.comment}</p>
            </div>
          ))}
        </div>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (comment.trim()) run('comment', async () => { await api(`/applications/${app.id}/comments`, { method: 'POST', body: { comment } }); setComment(''); }); }}>
          <input className="input" placeholder="Write to the buyer and seller…" value={comment} onChange={(e) => setComment(e.target.value)} />
          <Button type="submit" icon={Send} disabled={!comment.trim()} loading={busy === 'comment'}>Send</Button>
        </form>
      </div>

      {/* Modals */}
      <Modal
        open={modal === 'approve'}
        onClose={() => setModal(null)}
        size="sm"
        title="Approve this application?"
        description="You confirm that you made the official checks yourself. A signed certificate is issued in your name."
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button icon={CheckCircle2} loading={busy === 'Approved'} onClick={() => decide('Approved')}>Approve</Button></>}
      >
        {(app.risk_level === 'High' || app.confidence_score < 60) ? (
          <Alert tone="warning" title="Please double-check">This application has a {app.risk_level.toLowerCase()} fraud risk and a {Math.round(app.confidence_score)}% score.</Alert>
        ) : (
          <p className="text-sm text-muted">Match {Math.round(app.confidence_score)}% · {app.risk_level} risk · {docs.length} documents.</p>
        )}
      </Modal>

      <Modal
        open={modal === 'reject'}
        onClose={() => setModal(null)}
        size="sm"
        title="Reject this application"
        description="Tell the buyer what’s wrong in plain words. They’ll see this message."
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" icon={XCircle} disabled={reason.trim().length < 5} loading={busy === 'Rejected'} onClick={() => decide('Rejected')}>Reject</Button></>}
      >
        <Field label="Reason" hint="At least 5 characters">
          <textarea className="input min-h-28" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The owner name on the sale deed does not match the RTC." />
        </Field>
      </Modal>

      <Modal
        open={modal === 'revoke'}
        onClose={() => setModal(null)}
        size="sm"
        title="Revoke this certificate?"
        description="The public page will show it as no longer valid. The buyer is told why."
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" icon={ShieldX} disabled={reason.trim().length < 5} loading={busy === 'revoke'} onClick={() => run('revoke', () => api(`/applications/${app.id}/revoke`, { method: 'POST', body: { reason: reason.trim() } }), ['Certificate revoked'])}>Revoke</Button></>}
      >
        <Field label="Reason"><textarea className="input min-h-28" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>

      <Modal
        open={modal === 'request'}
        onClose={() => setModal(null)}
        title="Request documents"
        description="The buyer sees exactly which documents to re-upload, with your note."
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button icon={FilePlus2} disabled={reqDocs.length === 0} loading={busy === 'request'} onClick={requestDocs}>Send request</Button></>}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {ALL_DOCS.map((d) => {
            const on = reqDocs.includes(d.key);
            return (
              <label key={d.key} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition', on ? 'border-brand-400 bg-brand-50/60 dark:bg-brand-900/30' : 'border-line hover:border-line-strong')}>
                <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={on} onChange={(e) => setReqDocs(e.target.checked ? [...reqDocs, d.key] : reqDocs.filter((x) => x !== d.key))} />
                <span className="font-medium text-ink">{d.title}</span>
              </label>
            );
          })}
        </div>
        <Field label="Note for the buyer" optional className="mt-4">
          <textarea className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Please upload an EC issued within the last 30 days." />
        </Field>
      </Modal>
    </div>
  );
}

export default function ReviewQueue({ apps, refresh, navigate, selectedId }) {
  const [filter, setFilter] = useState('review');
  const [q, setQ] = useState('');

  const groups = useMemo(() => {
    const list = apps || [];
    return {
      review: list.filter((a) => a.decision === 'Needs Review'),
      waiting: list.filter((a) => a.decision === 'Pending'),
      approved: list.filter((a) => a.decision === 'Approved' || a.decision === 'Rejected'),
      all: list
    };
  }, [apps]);

  if (!apps) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  const list = groups[filter].filter((a) => [a.id, a.survey_number, a.buyer_name, a.seller_name].join(' ').toLowerCase().includes(q.toLowerCase()));
  const selected = apps.find((a) => a.id === selectedId);

  return (
    <>
      <PageHeader eyebrow="Officer workspace" title="Review queue" description="Compare the documents, check the official records, then decide." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className={cx('space-y-3', selected && 'hidden lg:block')}>
          <Tabs
            className="flex w-full [&>button]:flex-1 [&>button]:justify-center [&>button]:px-2"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'review', label: 'To review', count: groups.review.length },
              { value: 'waiting', label: 'With buyer' },
              { value: 'approved', label: 'Done' },
              { value: 'all', label: 'All' }
            ]}
          />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input h-10 pl-10" placeholder="Search ID, survey, name" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="space-y-2">
            {list.length === 0 && <p className="rounded-2xl border border-dashed border-line-strong py-10 text-center text-sm text-muted">Nothing here — nice work.</p>}
            {list.map((a) => {
              const st = appStatus(a);
              return (
                <button
                  key={a.id}
                  onClick={() => navigate(`/app/review/${a.id}`)}
                  className={cx('w-full rounded-2xl border bg-surface p-4 text-left transition', a.id === selectedId ? 'border-brand-500 ring-4 ring-brand-500/10' : 'border-line hover:border-line-strong')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{a.survey_number}</span>
                    <span className={cx('text-sm font-semibold tabular-nums', a.confidence_score >= 80 ? 'text-brand-600' : a.confidence_score >= 60 ? 'text-amber-600' : 'text-rose-600')}>{Math.round(a.confidence_score)}%</span>
                  </div>
                  <div className="mt-0.5 truncate text-sm text-muted">{a.buyer_name} · {formatDate(a.created_at)}</div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {a.risk_level !== 'Low' && <Badge tone={riskTone(a.risk_level)}>{a.risk_level} risk</Badge>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className={cx(!selected && 'hidden lg:block')}>
          {selected ? (
            <ReviewDetail app={selected} refresh={refresh} onBack={() => navigate('/app/review')} />
          ) : (
            <EmptyState icon={Inbox} title="Select an application">Pick an item from the queue to start reviewing.</EmptyState>
          )}
        </div>
      </div>
    </>
  );
}
