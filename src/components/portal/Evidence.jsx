import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, CircleDashed, HelpCircle, ScanSearch, X } from 'lucide-react';
import { api, session } from '../../lib/api';
import { docTitle } from '../../lib/docs';
import { formatDate } from '../../lib/format';
import { requiredDocs, officialChecks } from '../../../shared/propertyRules.js';
import { Alert, Badge, Button, Field, Modal, Skeleton, cx, useToast } from '../ui';

/* ---------------- Page viewer with the exact text marked ---------------- */
export function PageViewer({ view, onClose }) {
  const [page, setPage] = useState(view.page || 1);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const { doc } = view;

  useEffect(() => {
    let made;
    const ctrl = new AbortController();
    fetch(`/api/documents/${doc.id}/pages/${page}`, { headers: { Authorization: `Bearer ${session.token}` }, signal: ctrl.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('We could not show this page.'))))
      .then((b) => { made = URL.createObjectURL(b); setUrl(made); })
      .catch((e) => e.name !== 'AbortError' && setError(e.message));
    return () => { ctrl.abort(); if (made) URL.revokeObjectURL(made); };
  }, [doc.id, page]);

  const turn = (to) => { setUrl(''); setError(''); setPage(to); };
  const marks = page === view.page ? view.boxes || [] : [];
  return (
    <Modal open onClose={onClose} size="xl" title={docTitle(doc.doc_type)} description={view.value ? `${view.label}: ${view.value}` : doc.file_name}>
      {error ? <Alert tone="danger">{error}</Alert> : !url ? <Skeleton className="h-[60vh]" /> : (
        <div className="relative mx-auto w-fit max-w-full bg-white">
          <img src={url} alt={`Page ${page} of the ${docTitle(doc.doc_type)}`} className="block max-w-full" />
          {marks.map(([x, y, w, h], i) => (
            <span key={i} className="evidence-mark" ref={(el) => i === 0 && el?.scrollIntoView({ block: 'center', behavior: 'smooth' })} style={{ left: `${x * 100 - 0.6}%`, top: `${y * 100 - 0.4}%`, width: `${w * 100 + 1.2}%`, height: `${h * 100 + 0.8}%` }} />
          ))}
        </div>
      )}
      {doc.pages > 1 && (
        <div className="sticky bottom-0 mt-4 flex items-center justify-center gap-3 bg-surface py-2 text-sm">
          <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => turn(page - 1)}>Back</Button>
          Page {page} of {doc.pages}
          <Button size="sm" variant="secondary" iconRight={ChevronRight} disabled={page >= doc.pages} onClick={() => turn(page + 1)}>Next</Button>
        </div>
      )}
    </Modal>
  );
}

/* ---------------- What each result does and does not prove ---------------- */
export function TrustLevels({ app, wide = false }) {
  const papers = requiredDocs(app.category).map((d) => app.documents.find((x) => x.doc_type === d.key));
  const genuine = papers.filter((d) => ['source', 'original'].includes(d?.source_status)).length;
  const checks = officialChecks(app.category);
  const cleared = checks.filter((c) => ['pass', 'na'].includes(app.official_checks?.[c.key]?.status)).length;
  const open = app.flags.filter((f) => !f.review).length;
  const checked = !!app.auto_result;
  const levels = [
    { name: 'Details agree', done: checked && open === 0, issue: open > 0, text: open > 0 ? `${open} warning${open > 1 ? 's' : ''} to look into` : checked ? 'Names, numbers and sizes agree' : 'Not checked yet', note: 'The papers say the same thing. They could still all be wrong.' },
    { name: 'Papers are genuine', done: genuine === papers.length, issue: app.documents.some((d) => d.source_status === 'suspicious'), text: `${genuine} of ${papers.length} confirmed by an officer`, note: 'An officer saw the original, or asked the office that issued it.' },
    { name: 'Official records', done: cleared === checks.length, issue: checks.some((c) => app.official_checks?.[c.key]?.status === 'fail'), text: `${cleared} of ${checks.length} cleared`, note: 'An officer looked at Kaveri, Bhoomi and other official sources.' },
    { name: 'Officer’s decision', done: app.decision === 'Approved', issue: app.decision === 'Rejected', text: app.decision === 'Approved' ? `Approved by ${app.decided_by || 'an officer'}` : app.decision === 'Rejected' ? 'Not approved' : 'Waiting', note: 'Only after all of the above.' }
  ];
  return (
    <ol className={cx('stagger grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2', wide && 'xl:grid-cols-4')}>
      {levels.map((l) => {
        const [Icon, tone] = l.issue ? [AlertTriangle, 'text-amber-600 dark:text-amber-400'] : l.done ? [Check, 'text-brand-600 dark:text-brand-400'] : [CircleDashed, 'text-muted'];
        return (
          <li key={l.name} className="bg-surface p-5">
            <div className="flex items-center gap-2 font-semibold text-ink"><Icon className={cx('h-5 w-5 shrink-0', tone)} />{l.name}</div>
            <p className="mt-1.5 text-sm font-medium">{l.text}</p>
            <p className="mt-1 text-sm text-muted">{l.note}</p>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------- Side-by-side comparison ---------------- */
const CELL = {
  match: { icon: Check, tone: 'text-brand-600 dark:text-brand-400', box: 'border-line', say: 'Same' },
  mismatch: { icon: X, tone: 'text-rose-600 dark:text-rose-400', box: 'border-rose-400 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40', say: 'Different' },
  unread: { icon: HelpCircle, tone: 'text-muted', box: 'border-dashed border-line-strong', say: 'Could not read' },
  unsure: { icon: HelpCircle, tone: 'text-muted', box: 'border-line', say: 'Could not compare' }
};

export function Comparison({ app, onView }) {
  if (!app.comparison?.length) return <p className="text-sm text-muted">Add papers to see them compared here.</p>;
  return (
    <div>
      <p className="mb-5 text-sm text-muted">Select any value to see exactly where it was read.</p>
      <div className="space-y-6">
        {app.comparison.map((row) => (
          <div key={row.key}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="font-semibold">{row.label}</h3>
              <span className="text-sm text-muted">You should see: <span className="font-medium text-ink">{row.entered || 'not entered'}</span></span>
              {row.status === 'mismatch' && <Badge tone="danger">Does not match</Badge>}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {row.cells.map((c) => {
                const s = CELL[c.status];
                const doc = app.documents.find((d) => d.id === c.doc_id);
                const can = doc?.has_file;
                return (
                  <button
                    key={c.doc_id}
                    disabled={!can}
                    onClick={() => onView({ doc, page: c.page || 1, boxes: c.boxes, label: row.label, value: c.value })}
                    className={cx('flex min-w-40 items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition', s.box, can && 'hover:border-brand-500 hover:shadow-[var(--shadow-soft)]')}
                  >
                    <s.icon className={cx('mt-0.5 h-4 w-4 shrink-0', s.tone)} aria-hidden="true" />
                    <span className="text-sm">
                      <span className="block text-muted">{c.doc}</span>
                      <span className="block font-semibold text-ink">{c.value || s.say}</span>
                      <span className="sr-only">{s.say}. </span>
                      {c.confidence !== null && c.confidence < 100 && <span className={cx('block', c.low_confidence ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted')}>{c.low_confidence ? 'Hard to read' : 'Read clearly'}, {c.confidence}%</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Warnings, and the officer's written answer ---------------- */
function FlagRow({ app, flag, officer, refresh, onView }) {
  const toast = useToast();
  const [writing, setWriting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const doc = app.documents.find((d) => d.id === flag.doc_id);
  const cell = app.comparison.find((r) => r.field === flag.field && r.cells.some((c) => c.doc_id === flag.doc_id))?.cells.find((c) => c.doc_id === flag.doc_id);

  const send = async (body) => {
    setBusy(true);
    try {
      await api(`/applications/${app.id}/flags/${flag.key}`, { method: 'PUT', body });
      setWriting(false);
      setReason('');
      await refresh();
    } catch (e) {
      toast.error('Couldn’t save', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        {flag.review ? <Check className="pop mt-0.5 h-5 w-5 shrink-0 text-brand-600" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />}
        <div className="min-w-0 flex-1">
          <p className={cx('break-words', flag.review ? 'text-muted' : 'font-medium text-ink')}>{flag.text}</p>
          {flag.review && <p className="mt-1 text-sm"><span className="font-semibold text-ink">{flag.review.by}:</span> {flag.review.reason} <span className="text-muted">({formatDate(flag.review.at)})</span></p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {doc?.has_file && <Button size="sm" variant="secondary" icon={ScanSearch} onClick={() => onView({ doc, page: cell?.page || 1, boxes: cell?.boxes, label: cell ? 'Read here' : '', value: cell?.value })}>Show me</Button>}
            {officer && app.decision !== 'Approved' && !writing && (flag.review
              ? <Button size="sm" variant="ghost" loading={busy} onClick={() => send({ undo: true })}>Reopen</Button>
              : <Button size="sm" variant="ghost" onClick={() => setWriting(true)}>Explain and clear</Button>)}
          </div>
          {writing && (
            <form className="slide-step mt-3 space-y-3 rounded-xl bg-subtle p-4" onSubmit={(e) => { e.preventDefault(); send({ reason }); }}>
              <Field label="Why is this not a problem?" hint="The buyer sees this, and it stays on record with your name." htmlFor={`why-${flag.key}`}>
                <textarea id={`why-${flag.key}`} className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
              <div className="flex gap-2"><Button size="sm" type="submit" loading={busy} disabled={reason.trim().length < 10}>Clear warning</Button><Button size="sm" variant="ghost" onClick={() => setWriting(false)}>Cancel</Button></div>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

export function Flags({ app, officer = false, refresh, onView }) {
  const list = [...app.flags].sort((a, b) => !!a.review - !!b.review);
  if (!list.length) return <p className="flex items-center gap-2 text-sm"><Check className="h-5 w-5 text-brand-600" /> No warnings. This does not prove that the papers are genuine.</p>;
  return <ul className="divide-y divide-line">{list.map((f) => <FlagRow key={f.key} app={app} flag={f} officer={officer} refresh={refresh} onView={onView} />)}</ul>;
}
