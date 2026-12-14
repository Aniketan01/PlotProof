import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, Smartphone, Trash2, UserRound } from 'lucide-react';
import { api, downloadJson } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Alert, Badge, Button, Field, Modal, OtpInput, PageHeader, Skeleton, useToast } from '../ui';

function Section({ icon: Icon, title, text, children }) {
  return (
    <section className="card p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon className="h-5 w-5 text-brand-600" /> {title}</h2>
      {text && <p className="mt-1 max-w-2xl text-sm text-muted">{text}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function PhoneSection({ user, onUser }) {
  const toast = useToast();
  const [phone, setPhone] = useState(user.phone || '');
  const [stage, setStage] = useState(null);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error('That didn’t work', e.message); } finally { setBusy(false); }
  };
  const send = () => run(async () => {
    const res = await api('/me/phone/otp', { method: 'POST', body: { phone } });
    setOtp('');
    setStage({ demoOtp: res.demoOtp });
  });
  const verify = () => run(async () => {
    const { user: fresh } = await api('/me/phone/verify', { method: 'POST', body: { otp } });
    setStage(null);
    onUser(fresh);
    toast.success('Mobile number confirmed');
  });

  return (
    <Section
      icon={Smartphone}
      title="Mobile number"
      text={user.role === 'seller' ? 'Confirm the mobile number your buyer entered for you. Your sales appear only after this step.' : 'Confirm it to log in with a one-time code sent to your phone.'}
    >
      {user.phoneVerified && !stage && phone === user.phone && <p className="mb-4"><Badge tone="success" icon={CheckCircle2}>{user.phone} confirmed</Badge></p>}
      {stage ? (
        <div className="space-y-4">
          <Field label={`Code sent to ${phone}`}><OtpInput value={otp} onChange={setOtp} autoFocus /></Field>
          {stage.demoOtp && <Alert tone="info" title="Demo mode: no SMS is sent" action={<button className="text-sm font-semibold underline" onClick={() => setOtp(stage.demoOtp)}>Use code</button>}>Code: <span className="mono">{stage.demoOtp}</span></Alert>}
          <div className="flex gap-2">
            <Button disabled={otp.length !== 6} loading={busy} onClick={verify}>Confirm</Button>
            <Button variant="ghost" onClick={() => setStage(null)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex max-w-md items-end gap-2">
          <Field label="10-digit mobile number" htmlFor="acc-phone" className="flex-1">
            <input id="acc-phone" className="input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
          </Field>
          <Button variant="secondary" loading={busy} disabled={phone.length !== 10 || (user.phoneVerified && phone === user.phone)} onClick={send}>Send code</Button>
        </div>
      )}
    </Section>
  );
}

export default function Account({ user, onUser, navigate }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null); // 'withdraw' | 'erase'

  const load = useCallback(() => api('/me/privacy').then(setData).catch((e) => toast.error('Couldn’t load your settings', e.message)), [toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
      setConfirm(null);
      await load();
    } catch (e) {
      toast.error('That didn’t work', e.message);
    } finally {
      setBusy('');
    }
  };
  const setConsent = (agree) => act('consent', async () => {
    await api('/me/consent', { method: 'POST', body: { agree } });
    toast.success(agree ? 'Thank you. You can continue.' : 'Consent withdrawn', agree ? undefined : 'We will not process any new documents.');
  });
  const askErase = () => act('erase', async () => {
    const { id } = await api('/privacy-requests', { method: 'POST', body: { type: 'erasure' } });
    toast.success('Erasure requested', `Your reference is ${id}.`);
  });
  const erasing = data?.requests.some((r) => r.type === 'erasure' && r.status === 'Open');

  return (
    <>
      <PageHeader eyebrow="Your account" title="Privacy & account" description="Your details, and full control over the data we hold about you." />
      <div className="space-y-6">
        <Section icon={UserRound} title="Your details">
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            {[['Name', user.name], ['Email', user.email], ['Account type', { buyer: 'Buyer', seller: 'Seller', officer: 'Officer' }[user.role]]].map(([k, v]) => (
              <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium break-words text-ink">{v}</dd></div>
            ))}
          </dl>
          <button onClick={() => navigate('/grievance')} className="mt-4 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Ask us to correct something</button>
        </Section>

        {user.role !== 'officer' && <PhoneSection key={user.phone} user={user} onUser={onUser} />}

        {user.role !== 'officer' && (
          <Section icon={ShieldCheck} title="Your consent" text="We check documents only while you agree to our privacy notice.">
            {!data ? <Skeleton className="h-10 w-64" /> : data.consent ? (
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone="success" icon={CheckCircle2}>Agreed on {formatDate(data.consent.given_at)}</Badge>
                <Button size="sm" variant="ghost" onClick={() => navigate('/privacy')}>Read the notice</Button>
                <Button size="sm" variant="secondary" onClick={() => setConfirm('withdraw')}>Withdraw consent</Button>
              </div>
            ) : (
              <Alert tone="warning" title="You have not agreed to the privacy notice" action={<Button size="sm" loading={busy === 'consent'} onClick={() => setConsent(true)}>I agree</Button>}>
                You can look at your existing files, but not add new ones. <button className="font-semibold underline" onClick={() => navigate('/privacy')}>Read the notice</button>
              </Alert>
            )}
          </Section>
        )}

        <Section icon={Download} title="Your data" text="Download everything we hold about you, or ask us to erase it.">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Download} loading={busy === 'export'} onClick={() => act('export', () => downloadJson('/me/export', 'plotproof-my-data.json'))}>Download my data</Button>
            {user.role !== 'officer' && <Button variant="ghost" icon={Trash2} disabled={!data || erasing} onClick={() => setConfirm('erase')}>{erasing ? 'Erasure requested' : 'Erase my account'}</Button>}
          </div>
          {data?.requests.length > 0 && (
            <ul className="mt-6 divide-y divide-line rounded-xl border border-line">
              {data.requests.map((r) => (
                <li key={r.id} className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="mono text-ink">{r.id}</span>
                    <Badge tone={r.status === 'Open' ? 'info' : 'success'}>{r.status === 'Open' ? `Reply due ${formatDate(r.due_at)}` : 'Closed'}</Badge>
                  </div>
                  {r.response && <p className="mt-1">{r.response}</p>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Modal open={confirm === 'withdraw'} onClose={() => setConfirm(null)} size="sm" title="Withdraw your consent?"
        footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Keep my consent</Button><Button variant="danger" loading={busy === 'consent'} onClick={() => setConsent(false)}>Withdraw</Button></>}>
        <p className="text-sm">We will stop processing new documents. Your existing files stay until you ask us to erase them. You can agree again at any time.</p>
      </Modal>
      <Modal open={confirm === 'erase'} onClose={() => setConfirm(null)} size="sm" title="Erase your account?"
        footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Keep my account</Button><Button variant="danger" loading={busy === 'erase'} onClick={askErase}>Request erasure</Button></>}>
        <p className="text-sm">Once an officer completes this, your account, documents and messages are deleted, and your certificates stop being valid. This cannot be undone. Download your data first if you want a copy.</p>
      </Modal>
    </>
  );
}
