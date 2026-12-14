import React, { useState } from 'react';
import { Ban, CheckCircle2, Circle, ExternalLink, XCircle } from 'lucide-react';
import { officialChecks } from '../../../shared/propertyRules.js';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Alert, Badge, Button, Field, Tabs, cx, useToast } from '../ui';

const RESULT = {
  pass: { label: 'Cleared', tone: 'success', icon: CheckCircle2 },
  fail: { label: 'Problem', tone: 'danger', icon: XCircle },
  na: { label: 'Not applicable', tone: 'neutral', icon: Ban }
};

function CheckForm({ app, check, saved, onSaved, onCancel }) {
  const toast = useToast();
  const [status, setStatus] = useState(saved?.status || 'pass');
  const [reference, setReference] = useState(saved?.reference || '');
  const [note, setNote] = useState(saved?.note || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(`/applications/${app.id}/official-checks`, { method: 'PUT', body: { key: check.key, status, reference, note } });
      toast.success('Check saved', check.label);
      await onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-4 space-y-4 rounded-xl bg-subtle p-4">
      <Tabs value={status} onChange={setStatus} tabs={Object.entries(RESULT).map(([value, r]) => ({ value, label: r.label }))} />
      {check.needsRef && status === 'pass' && (
        <Field label="Certificate or record number" hint="Exactly as shown on the official site" htmlFor={`ref-${check.key}`}>
          <input id={`ref-${check.key}`} className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
      )}
      <Field label={status === 'pass' ? 'Note' : 'What did you find?'} optional={status === 'pass'} htmlFor={`note-${check.key}`}>
        <textarea id={`note-${check.key}`} className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex gap-2">
        <Button size="sm" type="submit" loading={busy}>Save check</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

/** The human checks on official records that must be cleared before approval. */
export default function OfficialChecks({ app, refresh }) {
  const [open, setOpen] = useState(null);
  const checks = officialChecks(app.category);
  const cleared = checks.filter((c) => ['pass', 'na'].includes(app.official_checks?.[c.key]?.status)).length;
  const locked = app.decision === 'Approved';

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Checks on official records</h3>
        <Badge tone={cleared === checks.length ? 'success' : 'warning'}>{cleared} of {checks.length} cleared</Badge>
      </div>
      <p className="mt-1 text-sm text-muted">PlotProof is not connected to government systems. Open each official site yourself and record what you see.</p>
      <ul className="mt-4 divide-y divide-line">
        {checks.map((c) => {
          const saved = app.official_checks?.[c.key];
          const r = saved && RESULT[saved.status];
          const Icon = r?.icon || Circle;
          return (
            <li key={c.key} className="py-4">
              <div className="flex items-start gap-3">
                <Icon key={saved?.status || 'todo'} className={cx('mt-0.5 h-5 w-5 shrink-0', saved && 'pop', saved?.status === 'pass' ? 'text-brand-600' : saved?.status === 'fail' ? 'text-rose-600' : 'text-muted')} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-ink">{c.label}</div>
                  <p className="mt-0.5 text-sm text-muted">{c.why}</p>
                  {saved && (
                    <p className="mt-1.5 text-sm break-words">
                      <span className="font-medium text-ink">{r.label}</span>
                      {saved.reference && <> · <span className="mono">{saved.reference}</span></>}
                      {saved.note && <> · {saved.note}</>}
                      <span className="text-muted"> · {saved.by}, {formatDate(saved.at)}</span>
                    </p>
                  )}
                  {!locked && open !== c.key && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {c.url && <a className="btn btn-sm btn-ghost" href={c.url} target="_blank" rel="noopener noreferrer">Open official site <ExternalLink className="h-3.5 w-3.5" /></a>}
                      <Button size="sm" variant="secondary" onClick={() => setOpen(c.key)}>{saved ? 'Change' : 'Record result'}</Button>
                    </div>
                  )}
                  {open === c.key && <CheckForm app={app} check={c} saved={saved} onCancel={() => setOpen(null)} onSaved={async () => { setOpen(null); await refresh(); }} />}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
