import React, { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, Plus } from 'lucide-react';
import { DISTRICTS, PROPERTY_CATEGORIES } from '../../../shared/propertyRules.js';
import { api } from '../../lib/api';
import { inrShort } from '../../lib/format';
import { Alert, Badge, Button, Field, Modal, cx, useToast } from '../ui';

const EMPTY = { category: '', surveyNumber: '', district: '', taluk: '', village: '', area: '', ownerName: '', guidanceValueInr: '' };
const option = (on) => cx('w-full rounded-xl border p-4 text-left transition', on ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10 dark:bg-brand-900/30' : 'border-line hover:border-line-strong');

/** Steps: choose a saved property, or describe a new one, then confirm the sale details. */
export default function NewVerificationModal({ open, onClose, lands, user, onCreated, refreshLands, preselectLandId }) {
  const toast = useToast();
  const [step, setStep] = useState('kind'); // pick | kind | property | sale
  const [landId, setLandId] = useState('');
  const [prop, setProp] = useState(EMPTY);
  const [sale, setSale] = useState({ price: '', buyerName: user.name || '', sellerPhone: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hasSaved = lands.length > 0;

  useEffect(() => {
    if (!open) return;
    setStep(preselectLandId ? 'sale' : hasSaved ? 'pick' : 'kind');
    setLandId(preselectLandId || '');
    setProp(EMPTY);
    setSale({ price: '', buyerName: user.name || '', sellerPhone: '' });
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preselectLandId]);

  const land = lands.find((l) => l.id === landId);
  const setP = (k) => (e) => setProp({ ...prop, [k]: e.target.value });
  const go = (to) => { setError(''); setStep(to); };
  const isVillage = ['village', 'agricultural'].includes(prop.category);

  const saveProperty = async () => {
    setBusy(true);
    setError('');
    try {
      const { id } = await api('/lands', { method: 'POST', body: { ...prop, guidanceValueInr: Number(prop.guidanceValueInr) || 0 } });
      await refreshLands();
      setLandId(id);
      setStep('sale');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const created = await api('/applications', { method: 'POST', body: { landId, buyerName: sale.buyerName, sellerPhone: sale.sellerPhone, agreedPriceInr: Number(sale.price) } });
      toast.success('Verification started', 'Next, add your documents.');
      onCreated(created);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const view = {
    pick: { title: 'Which property are you buying?', description: 'Choose one, or add a new property.' },
    kind: { title: 'What kind of property is it?', description: 'This decides which papers we ask for.' },
    property: { title: 'Tell us about the property', description: 'Copy these from the sale deed, Khata or RTC.' },
    sale: { title: 'Details of the sale', description: 'Check these against your sale agreement.' }
  }[step];

  const footer = {
    pick: <Button disabled={!landId} onClick={() => go('sale')}>Continue</Button>,
    kind: <>{hasSaved && <Button variant="secondary" icon={ArrowLeft} onClick={() => go('pick')}>Back</Button>}<Button disabled={!prop.category} onClick={() => go('property')}>Continue</Button></>,
    property: <><Button variant="secondary" icon={ArrowLeft} onClick={() => go('kind')}>Back</Button><Button loading={busy} onClick={saveProperty}>Save property</Button></>,
    sale: <>{hasSaved && <Button variant="secondary" icon={ArrowLeft} onClick={() => go('pick')}>Back</Button>}<Button loading={busy} onClick={create}>Start verification</Button></>
  }[step];

  return (
    <Modal open={open} onClose={onClose} size="lg" {...view} footer={footer}>
      {step === 'pick' && (
        <div className="slide-step space-y-2">
          {lands.map((l) => (
            <button key={l.id} onClick={() => setLandId(l.id)} aria-pressed={landId === l.id} className={cx(option(landId === l.id), 'flex items-start gap-3')}>
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{l.survey_number}</span>{l.sample && <Badge>Sample</Badge>}</span>
                <span className="block text-sm text-muted">{l.location}</span>
                <span className="block text-sm text-muted">Owner: {l.current_owner}</span>
              </span>
            </button>
          ))}
          <button onClick={() => go('kind')} className={cx(option(false), 'flex items-center gap-3 border-dashed font-semibold text-brand-700 dark:text-brand-300')}><Plus className="h-5 w-5" /> Add a new property</button>
        </div>
      )}

      {step === 'kind' && (
        <div className="slide-step space-y-2">
          {PROPERTY_CATEGORIES.map((c) => (
            <button key={c.key} onClick={() => setProp({ ...prop, category: c.key })} aria-pressed={prop.category === c.key} className={option(prop.category === c.key)}>
              <span className="block font-semibold text-ink">{c.label}</span>
              <span className="block text-sm text-muted">{c.hint}. Main record: {c.record}.</span>
            </button>
          ))}
        </div>
      )}

      {step === 'property' && (
        <div className="slide-step space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={prop.category === 'agricultural' ? 'Survey number' : 'Survey or property number'} hint={prop.category === 'agricultural' ? 'With the hissa, e.g. 45/2' : 'As printed on the Khata'} htmlFor="p-no"><input id="p-no" className="input" value={prop.surveyNumber} onChange={setP('surveyNumber')} /></Field>
            <Field label="Size" hint={isVillage ? 'e.g. 2 acres 10 guntas' : 'e.g. 1,200 sq.ft'} htmlFor="p-area"><input id="p-area" className="input" value={prop.area} onChange={setP('area')} /></Field>
            <Field label="District" htmlFor="p-dist">
              <select id="p-dist" className="input" value={prop.district} onChange={setP('district')}><option value="">Choose</option>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select>
            </Field>
            <Field label="Taluk" htmlFor="p-taluk"><input id="p-taluk" className="input" value={prop.taluk} onChange={setP('taluk')} /></Field>
            <Field label={isVillage ? 'Village' : 'Area or ward'} htmlFor="p-vill"><input id="p-vill" className="input" value={prop.village} onChange={setP('village')} /></Field>
            <Field label="Owner’s name on the record" htmlFor="p-own"><input id="p-own" className="input" value={prop.ownerName} onChange={setP('ownerName')} /></Field>
          </div>
          <Field label="Government guidance value" optional hint="Total in rupees. Find it on the Kaveri portal; it helps us spot an unusual price." htmlFor="p-gv">
            <input id="p-gv" className="input" inputMode="numeric" value={prop.guidanceValueInr} onChange={(e) => setProp({ ...prop, guidanceValueInr: e.target.value.replace(/\D/g, '') })} />
          </Field>
        </div>
      )}

      {step === 'sale' && (
        <div className="slide-step space-y-5">
          {land && <div className="rounded-xl bg-subtle p-4 text-sm"><div className="font-semibold text-ink">{land.survey_number} · {land.location}</div><div className="mt-1 text-muted">Owner: {land.current_owner}</div></div>}
          <Field label="Agreed sale price" hint={sale.price ? inrShort(sale.price) : 'In rupees, as in your sale agreement'} htmlFor="s-price">
            <input id="s-price" className="input" inputMode="numeric" value={sale.price} onChange={(e) => setSale({ ...sale, price: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Buyer’s full name" hint="As on the ID" htmlFor="s-buyer"><input id="s-buyer" className="input" value={sale.buyerName} onChange={(e) => setSale({ ...sale, buyerName: e.target.value })} /></Field>
            <Field label="Seller’s mobile number" hint="We send them a code to confirm the sale" htmlFor="s-phone"><input id="s-phone" className="input" inputMode="numeric" value={sale.sellerPhone} onChange={(e) => setSale({ ...sale, sellerPhone: e.target.value.replace(/\D/g, '').slice(0, 10) })} /></Field>
          </div>
        </div>
      )}
      {error && <Alert tone="danger" className="mt-5">{error}</Alert>}
    </Modal>
  );
}
