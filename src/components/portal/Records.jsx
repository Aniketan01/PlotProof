import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { docTitle } from '../../lib/docs';
import { formatDate } from '../../lib/format';
import { SOURCE_STATUSES } from '../../../shared/propertyRules.js';
import { Collapse } from '../motion';
import { Alert, Badge, Button, Field, cx, useToast } from '../ui';

const HOW = [['sale', 'Sale'], ['gift', 'Gift'], ['inheritance', 'Inheritance'], ['partition', 'Family partition'], ['release', 'Release deed'], ['grant', 'Government grant'], ['court', 'Court order'], ['other', 'Other']];
const EMPTY = { fromName: '', toName: '', how: 'sale', date: '', reference: '' };

/** The chain of owners, oldest first, with any break marked where it happens. */
export function Ownership({ app, user, refresh }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const { chain, years } = app.ownership;
  const locked = app.decision === 'Approved';
  const last = chain[chain.length - 1];
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const act = async (key, fn) => {
    setBusy(key);
    try { await fn(); await refresh(); } catch (e) { toast.error('Couldn’t save', e.message); } finally { setBusy(''); }
  };
  const add = (e) => {
    e.preventDefault();
    act('add', async () => {
      await api(`/applications/${app.id}/ownership`, { method: 'POST', body: form });
      setForm(null);
    });
  };

  return (
    <div>
      <p className="max-w-2xl text-sm text-muted">Who owned this property before the seller? Copy the names and dates from older deeds and the EC, starting as far back as you can.</p>
      {chain.length > 0 && (
        <>
          <p className="mt-4 text-sm font-medium text-ink">{years > 0 ? `Goes back ${years} year${years > 1 ? 's' : ''}.` : 'Goes back less than a year.'} {years < 30 && 'Lawyers often ask for 30 years.'}</p>
          <ol className="mt-5">
            {chain.map((l) => (
              <li key={l.id} className="rise">
                <div className="relative flex gap-4 pb-6 pl-1">
                  <span className="absolute top-5 bottom-0 left-[9px] w-0.5 bg-line" aria-hidden="true" />
                  <span className="relative mt-1.5 h-3 w-3 shrink-0 rounded-full bg-brand-600 ring-4 ring-brand-100 dark:ring-brand-900" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{l.from_name} to {l.to_name}</p>
                    <p className="text-sm text-muted">{l.how_label} on {formatDate(l.transfer_date)}{l.reference && `, ${l.reference}`}. Added by {l.added_by}.</p>
                    {l.gap_after && <p className="pop mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-100 px-3 py-2 text-sm font-medium text-amber-950"><AlertTriangle className="h-4 w-4 shrink-0" />{l === last ? `The seller is ${app.seller_name}. A transfer to them is missing.` : 'The next owner’s name does not follow. A transfer may be missing.'}</p>}
                  </div>
                  {!locked && (user.role === 'officer' || l.added_role !== 'officer') && (
                    <button aria-label={`Remove ${l.from_name} to ${l.to_name}`} disabled={!!busy} onClick={() => act(l.id, () => api(`/applications/${app.id}/ownership/${l.id}`, { method: 'DELETE' }))} className="h-9 w-9 shrink-0 rounded-lg text-muted hover:bg-subtle hover:text-rose-600"><Trash2 className="mx-auto h-4 w-4" /></button>
                  )}
                </div>
              </li>
            ))}
            <li className="flex items-center gap-4 pl-1"><span className={cx('h-3 w-3 shrink-0 rounded-full ring-4', last.gap_after ? 'bg-amber-500 ring-amber-100' : 'bg-brand-900 ring-brand-100 dark:bg-white dark:ring-brand-900')} aria-hidden="true" /><p className="font-semibold text-ink">{app.seller_name} <span className="font-normal text-muted">is selling now</span></p></li>
          </ol>
        </>
      )}
      {!locked && !form && <Button className="mt-6" variant="secondary" icon={Plus} onClick={() => setForm({ ...EMPTY, fromName: last?.to_name || '' })}>Add a transfer</Button>}
      {form && (
        <form onSubmit={add} className="slide-step mt-6 rounded-2xl bg-subtle p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From (old owner)" htmlFor="o-from"><input id="o-from" autoFocus className="input" value={form.fromName} onChange={set('fromName')} /></Field>
            <Field label="To (new owner)" htmlFor="o-to"><input id="o-to" className="input" value={form.toName} onChange={set('toName')} /></Field>
            <Field label="How it passed on" htmlFor="o-how"><select id="o-how" className="input" value={form.how} onChange={set('how')}>{HOW.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Date" htmlFor="o-date"><input id="o-date" type="date" max={new Date().toISOString().slice(0, 10)} className="input" value={form.date} onChange={set('date')} /></Field>
          </div>
          <Field className="mt-4" label="Document number or other proof" optional htmlFor="o-ref"><input id="o-ref" className="input" value={form.reference} onChange={set('reference')} /></Field>
          <div className="mt-5 flex gap-2"><Button type="submit" loading={busy === 'add'}>Save transfer</Button><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button></div>
        </form>
      )}
    </div>
  );
}

/** The officer says how they know a paper is genuine. */
export function SourceCheck({ app, doc, refresh }) {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const saved = doc.source_status && SOURCE_STATUSES[doc.source_status];
  const save = async (body) => {
    setBusy(true);
    try {
      await api(`/documents/${doc.id}/source`, { method: 'PUT', body });
      setStatus(null);
      setNote('');
      await refresh();
    } catch (e) { toast.error('Couldn’t save', e.message); } finally { setBusy(false); }
  };

  return (
    <div className="rounded-2xl border border-line p-5">
      <h4 className="font-semibold">Is this paper genuine?</h4>
      {saved ? (
        <div className="mt-2 text-sm">
          <Badge tone={saved.done ? 'success' : 'danger'}>{saved.label}</Badge>
          <p className="mt-2">{doc.source_note}</p>
          <p className="text-muted">{doc.source_by}, {formatDate(doc.source_at)}</p>
          {app.decision !== 'Approved' && <Button size="sm" variant="ghost" className="mt-2 -ml-3" loading={busy} onClick={() => save({ status: null })}>Change</Button>}
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Matching details do not prove it. Say how you checked.</p>
          <div className="mt-3 space-y-2">
            {Object.entries(SOURCE_STATUSES).map(([k, s]) => (
              <label key={k} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition', status === k ? 'border-brand-600 text-ink' : 'border-line hover:border-line-strong')}>
                <input type="radio" name={`src-${doc.id}`} className="h-4 w-4 accent-brand-700" checked={status === k} onChange={() => setStatus(k)} />{s.label}
              </label>
            ))}
          </div>
          <Collapse open={!!status} className="pt-4">
            <Field label={status === 'suspicious' ? 'What looks wrong?' : 'Where and how?'} hint={status === 'suspicious' ? 'The buyer sees this as a warning.' : 'For example: the office, the date and a reference number.'} htmlFor={`note-${doc.id}`}>
              <textarea id={`note-${doc.id}`} className="input min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Button className="mt-3" size="sm" loading={busy} disabled={note.trim().length < 5} onClick={() => save({ status, note })}>Save</Button>
          </Collapse>
        </>
      )}
    </div>
  );
}

const ACTION = { Approved: 'success', Rejected: 'danger', Revoked: 'danger' };

/** What was known each time someone decided. These records are never edited. */
export function DecisionHistory({ app }) {
  const [open, setOpen] = useState(null);
  if (!app.history.length) return <p className="text-sm text-muted">No decisions yet. Each one will be kept here with everything the officer knew at the time.</p>;
  return (
    <ul className="divide-y divide-line">
      {app.history.map((h) => {
        const s = h.snapshot;
        return (
          <li key={h.id} className="py-4 first:pt-0">
            <button className="flex w-full items-center gap-3 text-left" aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? null : h.id)}>
              <Badge tone={ACTION[h.action]}>{h.action}</Badge>
              <span className="min-w-0 flex-1 text-sm"><span className="font-semibold text-ink">{h.officer_name}</span>, {formatDate(h.created_at, true)}{h.reason && <span className="block text-muted">{h.reason}</span>}</span>
              <ChevronDown className={cx('h-5 w-5 shrink-0 text-muted transition-transform duration-300', open === h.id && 'rotate-180')} />
            </button>
            <Collapse open={open === h.id} className="space-y-5 pt-5 text-sm">
              {!h.intact && <Alert tone="danger">This record was changed after it was made. Do not rely on it.</Alert>}
              <div>
                <h4 className="font-semibold">Papers checked</h4>
                <ul className="mt-1.5 space-y-1">{s.papers.map((p) => <li key={p.type}>{docTitle(p.type)}: {p.confirmed ? SOURCE_STATUSES[p.confirmed]?.label : 'not confirmed as genuine'} <span className="mono text-muted">{p.fingerprint?.slice(0, 12)}</span></li>)}</ul>
              </div>
              {s.warnings.length > 0 && <div><h4 className="font-semibold">Warnings</h4><ul className="mt-1.5 space-y-1.5">{s.warnings.map((w) => <li key={w.text}>{w.text} {w.explained ? <span className="text-muted">{w.by}: {w.explained}</span> : <strong>Not explained.</strong>}</li>)}</ul></div>}
              <div><h4 className="font-semibold">Official checks</h4><ul className="mt-1.5 space-y-1">{s.checks.map((c) => <li key={c.label}>{c.label}: {{ pass: 'cleared', fail: 'problem found', na: 'not applicable' }[c.status] || 'not done'}{c.reference && `, ${c.reference}`}</li>)}</ul></div>
              {s.owners.length > 0 && <div><h4 className="font-semibold">Owners</h4><ul className="mt-1.5 space-y-1">{s.owners.map((o, i) => <li key={i}>{o.from} to {o.to}, {o.how}, {formatDate(o.date)}</li>)}</ul></div>}
            </Collapse>
          </li>
        );
      })}
    </ul>
  );
}
