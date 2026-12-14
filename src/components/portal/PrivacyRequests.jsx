import React, { useCallback, useEffect, useState } from 'react';
import { Inbox } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Alert, Badge, Button, EmptyState, Field, Modal, Skeleton, useToast } from '../ui';

const TYPE = { grievance: 'Complaint', correction: 'Correct data', access: 'See data', erasure: 'Erase data' };

/** Complaints and data-rights requests, with the date each reply is due. */
export default function PrivacyRequests() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [erase, setErase] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/privacy-requests').then(setList).catch((e) => { setList([]); toast.error('Couldn’t load requests', e.message); }), [toast]);
  useEffect(() => { load(); }, [load]);

  const start = (r) => { setOpen(r); setReply(''); setErase(false); };
  const close = async () => {
    setBusy(true);
    try {
      await api(`/privacy-requests/${open.id}/resolve`, { method: 'POST', body: { response: reply, erase } });
      toast.success('Request closed', open.id);
      setOpen(null);
      await load();
    } catch (e) {
      toast.error('Couldn’t close the request', e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!list) return <Skeleton className="h-64" />;
  if (!list.length) return <EmptyState icon={Inbox} title="No requests">Complaints and data requests appear here with the date a reply is due.</EmptyState>;
  return (
    <>
      <ul className="card divide-y divide-line">
        {list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{TYPE[r.type]}</span><span className="mono text-muted">{r.id}</span></div>
              <p className="text-sm text-muted">{r.name} · {r.email}</p>
              {r.message && <p className="mt-1 text-sm break-words">{r.message}</p>}
              {r.response && <p className="mt-1 text-sm text-muted">Reply: {r.response}</p>}
            </div>
            {r.status === 'Open'
              ? <><Badge tone={r.due_at < new Date().toISOString().slice(0, 10) ? 'danger' : 'info'}>Due {formatDate(r.due_at)}</Badge><Button size="sm" variant="secondary" onClick={() => start(r)}>Reply</Button></>
              : <Badge tone="success">Closed</Badge>}
          </li>
        ))}
      </ul>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `${TYPE[open.type]} from ${open.name}` : ''} description="They can see your reply in their account, and by email if email is set up."
        footer={<><Button variant="secondary" onClick={() => setOpen(null)}>Cancel</Button><Button variant={erase ? 'danger' : 'primary'} loading={busy} disabled={reply.trim().length < 5} onClick={close}>{erase ? 'Erase and close' : 'Send and close'}</Button></>}>
        <Field label="Your reply" htmlFor="pr-reply"><textarea id="pr-reply" className="input min-h-28" value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
        {open?.type === 'erasure' && open.user_id && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-rose-600" checked={erase} onChange={(e) => setErase(e.target.checked)} /><span>Permanently erase this person’s account, documents and messages, and end their certificates.</span></label>
        )}
        {erase && <Alert tone="danger" className="mt-4">This cannot be undone.</Alert>}
      </Modal>
    </>
  );
}
