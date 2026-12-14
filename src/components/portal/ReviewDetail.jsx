import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, ChevronDown, Download, Eye, FilePlus2, Send, ShieldX, XCircle } from 'lucide-react';
import { api, downloadFile } from '../../lib/api';
import { appStatus, docTitle, optionalFor, requiredFor, riskTone } from '../../lib/docs';
import { inr, timeAgo } from '../../lib/format';
import { Collapse } from '../motion';
import { Alert, Badge, Button, Field, Modal, Tabs, cx, useToast } from '../ui';
import { Comparison, Flags, PageViewer, TrustLevels } from './Evidence';
import { DecisionHistory, Ownership, SourceCheck } from './Records';
import OfficialChecks from './OfficialChecks';

function Papers({ app, refresh, onView }) {
  const all = [...requiredFor(app.category), ...optionalFor(app.category)];
  const listed = all.filter((d) => requiredFor(app.category).includes(d) || app.documents.some((x) => x.doc_type === d.key));
  const [key, setKey] = useState(listed.find((d) => app.documents.some((x) => x.doc_type === d.key && !x.source_status))?.key || listed[0].key);
  const [raw, setRaw] = useState(false);
  const doc = app.documents.find((d) => d.doc_type === key);
  return (
    <div className="grid gap-6 md:grid-cols-[240px_1fr]">
      <ul className="space-y-1">
        {listed.map((d) => {
          const has = app.documents.find((x) => x.doc_type === d.key);
          const state = !has ? 'Missing' : ['source', 'original'].includes(has.source_status) ? 'Genuine' : has.source_status === 'suspicious' ? 'Suspicious' : 'To confirm';
          return (
            <li key={d.key}>
              <button onClick={() => { setKey(d.key); setRaw(false); }} aria-pressed={key === d.key} className={cx('flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm transition', key === d.key ? 'bg-brand-900 text-white dark:bg-brand-700' : 'hover:bg-subtle')}>
                <span className="font-medium">{d.title}</span><span className={cx('shrink-0 text-xs', key === d.key ? 'text-brand-100' : 'text-muted')}>{state}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!doc ? <Alert tone="warning">The buyer has not added this paper.</Alert> : (
        <div key={doc.id} className="slide-step min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><h3 className="text-lg font-semibold">{docTitle(doc.doc_type)}</h3><p className="text-sm break-all text-muted">{doc.file_name}, {doc.pages} page{doc.pages > 1 ? 's' : ''}</p></div>
            {doc.has_file ? <Button size="sm" variant="secondary" icon={Eye} onClick={() => onView({ doc, page: 1 })}>View pages</Button> : <Badge>Sample record, no file</Badge>}
          </div>
          <SourceCheck app={app} doc={doc} refresh={refresh} />
          <dl className="divide-y divide-line text-sm">
            {[['Owner’s name', doc.extracted.ownerName], ['Survey number', doc.extracted.surveyNumber], ['Size', doc.extracted.area], ['Price', doc.extracted.price && inr(doc.extracted.price)], ['Document number', doc.extracted.docNumber], ['Dates', doc.extracted.dates?.join(', ')]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium break-words text-ink">{v}</dd></div>
            ))}
          </dl>
          <div>
            <button onClick={() => setRaw(!raw)} aria-expanded={raw} className="flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">All the text we read <ChevronDown className={cx('h-4 w-4 transition-transform', raw && 'rotate-180')} /></button>
            <Collapse open={raw} className="pt-2"><pre className="max-h-60 overflow-auto rounded-xl bg-subtle p-4 font-mono text-xs whitespace-pre-wrap">{doc.ocr_text || 'Nothing was read.'}</pre></Collapse>
            {doc.sha256_hash && <p className="mono mt-3 truncate text-muted" title={doc.sha256_hash}>File fingerprint {doc.sha256_hash}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Messages({ app, refresh }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api(`/applications/${app.id}/comments`, { method: 'POST', body: { comment: text } }); setText(''); await refresh(); } catch (err) { toast.error('Couldn’t send', err.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <p className="text-sm text-muted">The buyer and the seller can read these.</p>
      <ul className="mt-4 space-y-2">
        {app.comments.map((c) => (
          <li key={c.id} className="rounded-xl bg-subtle px-4 py-3 text-sm"><div className="flex justify-between gap-4 text-muted"><span className="font-semibold text-ink">{c.author_name}</span>{timeAgo(c.created_at)}</div><p className="mt-0.5 break-words">{c.comment}</p></li>
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={send}>
        <input className="input" aria-label="Message" placeholder="Write a message" value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" icon={Send} disabled={!text.trim()} loading={busy}>Send</Button>
      </form>
    </div>
  );
}

export default function ReviewDetail({ app, user, refresh, onBack }) {
  const toast = useToast();
  const [tab, setTab] = useState('compare');
  const [view, setView] = useState(null);
  const [modal, setModal] = useState(null);
  const [reason, setReason] = useState('');
  const [wanted, setWanted] = useState([]);
  const [busy, setBusy] = useState('');
  const st = appStatus(app);
  const approved = app.decision === 'Approved';
  const open = app.flags.filter((f) => !f.review).length;

  const run = async (key, fn, ok) => {
    setBusy(key);
    try { await fn(); if (ok) toast.success(...ok); setModal(null); await refresh(); } catch (e) { toast.error('That didn’t work', e.message); } finally { setBusy(''); }
  };
  const post = (path, body) => api(`/applications/${app.id}/${path}`, { method: 'POST', body });
  const ask = (m) => {
    setReason('');
    setWanted(requiredFor(app.category).filter((d) => !app.documents.some((x) => x.doc_type === d.key) || app.flags.some((f) => !f.review && f.doc_type === d.key)).map((d) => d.key));
    setModal(m);
  };
  const cancel = <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>;
  const why = <Field label="Reason" htmlFor="rd-why"><textarea id="rd-why" className="input min-h-28" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>;

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink lg:hidden"><ArrowLeft className="h-4 w-4" /> Queue</button>
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={st.tone} dot>{st.label}</Badge>
          {app.auto_result && <Badge tone={riskTone(app.risk_level)}>{app.risk_level} risk</Badge>}
          {!app.seller_consent && <Badge tone="warning">Seller has not confirmed</Badge>}
        </div>
        <h2 className="mt-3 font-display text-2xl font-semibold">Survey number {app.survey_number}</h2>
        <p className="mt-1 text-sm text-muted">{app.seller_name} is selling to {app.buyer_name} for {inr(app.agreed_price_inr)}. <span className="mono">{app.id}</span></p>
        <div className="mt-5 flex flex-wrap gap-2">
          {approved ? <Button variant="danger" icon={ShieldX} onClick={() => ask('revoke')}>Revoke certificate</Button> : (
            <>
              <Button icon={CheckCircle2} onClick={() => ask('approve')} disabled={app.blockers.length > 0}>Approve</Button>
              <Button variant="danger" icon={XCircle} onClick={() => ask('reject')} disabled={app.decision === 'Rejected'}>Reject</Button>
              <Button variant="secondary" icon={FilePlus2} onClick={() => ask('request')}>Ask for papers</Button>
            </>
          )}
          <Button variant="ghost" icon={Download} loading={busy === 'report'} onClick={() => run('report', () => downloadFile(`/applications/${app.id}/report.pdf`, `${app.id}-report.pdf`))}>Report</Button>
        </div>
        {app.blockers.length > 0 && (
          <details className="mt-5 rounded-xl bg-subtle px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium text-ink">{app.blockers.length} thing{app.blockers.length > 1 ? 's' : ''} to finish before you can approve</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">{app.blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          </details>
        )}
      </div>

      <TrustLevels app={app} />

      <div className="scrollbar-none overflow-x-auto">
        <Tabs value={tab} onChange={setTab} tabs={[
          { value: 'compare', label: 'Compare', count: open || undefined },
          { value: 'papers', label: 'Papers' },
          { value: 'owners', label: 'Past owners' },
          { value: 'official', label: 'Official records' },
          { value: 'history', label: 'Decisions' },
          { value: 'messages', label: 'Messages', count: app.comments.length || undefined }
        ]} />
      </div>
      <div key={tab} className="slide-step">
        {tab === 'compare' && (
          <div className="space-y-5">
            <section className="card p-5 sm:p-6"><h3 className="mb-4 text-lg font-semibold">Warnings</h3><Flags app={app} officer refresh={refresh} onView={setView} /></section>
            <section className="card p-5 sm:p-6"><h3 className="mb-2 text-lg font-semibold">What each paper says</h3><Comparison app={app} onView={setView} /></section>
          </div>
        )}
        {tab === 'papers' && <section className="card p-5 sm:p-6"><Papers app={app} refresh={refresh} onView={setView} /></section>}
        {tab === 'owners' && <section className="card p-5 sm:p-6"><Ownership app={app} user={user} refresh={refresh} /></section>}
        {tab === 'official' && <OfficialChecks app={app} refresh={refresh} />}
        {tab === 'history' && <section className="card p-5 sm:p-6"><DecisionHistory app={app} /></section>}
        {tab === 'messages' && <section className="card p-5 sm:p-6"><Messages app={app} refresh={refresh} /></section>}
      </div>

      {view && <PageViewer view={view} onClose={() => setView(null)} />}
      <Modal open={modal === 'approve'} onClose={() => setModal(null)} size="sm" title="Approve this application?" footer={<>{cancel}<Button icon={CheckCircle2} loading={busy === 'approve'} onClick={() => run('approve', () => post('decision', { decision: 'Approved' }), ['Approved', 'The buyer can now download the certificate.'])}>Approve</Button></>}>
        <p className="text-sm">You confirm that you made these checks yourself. A signed certificate is issued in your name, and everything you know now is saved with your decision.</p>
      </Modal>
      <Modal open={modal === 'reject'} onClose={() => setModal(null)} size="sm" title="Reject this application?" description="The buyer sees your reason." footer={<>{cancel}<Button variant="danger" disabled={reason.trim().length < 5} loading={busy === 'reject'} onClick={() => run('reject', () => post('decision', { decision: 'Rejected', reason }), ['Rejected'])}>Reject</Button></>}>{why}</Modal>
      <Modal open={modal === 'revoke'} onClose={() => setModal(null)} size="sm" title="Revoke this certificate?" description="The public page will show it as cancelled. The buyer sees your reason." footer={<>{cancel}<Button variant="danger" disabled={reason.trim().length < 5} loading={busy === 'revoke'} onClick={() => run('revoke', () => post('revoke', { reason }), ['Certificate revoked'])}>Revoke</Button></>}>{why}</Modal>
      <Modal open={modal === 'request'} onClose={() => setModal(null)} title="Ask the buyer for papers" footer={<>{cancel}<Button disabled={!wanted.length} loading={busy === 'request'} onClick={() => run('request', () => post('request-documents', { requestedDocs: wanted, note: reason }), ['Request sent'])}>Send request</Button></>}>
        <div className="grid gap-2 sm:grid-cols-2">
          {[...requiredFor(app.category), ...optionalFor(app.category)].map((d) => (
            <label key={d.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm font-medium hover:border-line-strong"><input type="checkbox" className="h-4 w-4 accent-brand-700" checked={wanted.includes(d.key)} onChange={(e) => setWanted(e.target.checked ? [...wanted, d.key] : wanted.filter((x) => x !== d.key))} />{d.title}</label>
          ))}
        </div>
        <Field className="mt-4" label="Note for the buyer" optional htmlFor="rd-note"><textarea id="rd-note" className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}
