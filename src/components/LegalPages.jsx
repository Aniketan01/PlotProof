import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { api } from '../lib/api';
import { COMPANY, missingCompanyDetails } from '../lib/company';
import { formatDate } from '../lib/format';
import { Alert, Button, Field } from './ui';

const tbd = (v) => v || '[to be added before launch]';

const PRIVACY = [
  ['What we collect, and why', [
    'Name, email and password: to create your account and contact you. Passwords are stored only as a one-way hash.',
    'Mobile number: to confirm it is yours and, for sellers, to send the code that confirms a sale.',
    'Property details and the documents you upload: to check them for you.',
    'Text read from those documents: to compare names, numbers and dates. Aadhaar numbers are masked to the last four digits.',
    'A log of actions and IP addresses: for security and to show who did what.'
  ]],
  ['Please do not upload a full Aadhaar number', [
    'Use “Masked Aadhaar” or a PAN card. If we can read a full Aadhaar number on an ID, we refuse the file and do not save it.',
    'Aadhaar is never compulsory on PlotProof.'
  ]],
  ['Who can see your documents', [
    'You, the seller whose mobile number was confirmed for that sale, and PlotProof verification officers.',
    'The public certificate page shows only a survey number, the date and masked names.',
    'We do not sell your data or use it for advertising.'
  ]],
  ['How we protect it', [
    'Uploaded files are encrypted before they are stored.',
    'Officers log in with a password and an authenticator code, and every document they open is logged.'
  ]],
  ['How long we keep it', [
    'We keep your data while your account is open, or until you ask us to erase it and no law requires us to keep it.',
    'Security logs are kept for at least one year.'
  ]],
  ['Your rights', [
    'See and download your data, correct it, withdraw your consent, or ask for erasure under “Privacy & account” after you log in.',
    'Withdrawing consent is as easy as giving it: one button. We then stop processing new documents.',
    'Write to our grievance contact below. We reply within 90 days. If you are not satisfied, you may complain to the Data Protection Board of India.'
  ]],
  ['If something goes wrong', ['If your data is affected by a security breach, we will tell you and the Data Protection Board what happened and what to do.']],
  ['Children', ['PlotProof is only for people aged 18 or over.']]
];

const TERMS = [
  ['What PlotProof does', [
    'We compare property documents with each other, and a verification officer records checks made on official records.',
    'We are a private, independent service. We are not part of, approved by or acting for any government department.'
  ]],
  ['What PlotProof does not do', [
    'We do not register property, transfer ownership, or guarantee that a title is clear.',
    'A PlotProof certificate is not a title document or legal advice. Ask an advocate to review the title before you pay.',
    'Ownership changes only when the sale deed is registered at the Sub-Registrar office.'
  ]],
  ['Your responsibilities', [
    'Upload only genuine documents that you have the right to share, and enter the seller’s own mobile number.',
    'Do not upload forged documents or pretend to be someone else. We may close the account and report it to the authorities.'
  ]],
  ['Results', [
    'The automatic check is an aid. It can misread a document. A person makes every approval or rejection.',
    'We may revoke a certificate if new facts come to light. Always check its current status on our Verify page.'
  ]],
  ['Law', ['These terms are governed by the laws of India, with courts in Karnataka having jurisdiction.']]
];

const ACCESSIBILITY = [
  ['Our aim', ['Everyone should be able to use PlotProof, including people who use a keyboard, screen reader or magnifier. We are working towards WCAG 2.1, the standard behind India’s government website guidelines (GIGW 3.0).']],
  ['What is in place', ['Keyboard access with a visible focus marker, a skip-to-content link, labelled forms, light and dark modes, and reduced motion when your device asks for it.']],
  ['What is not finished', [
    'The menus and main headline are available in Kannada and Hindi. The rest is still in English.',
    'The site has not yet been tested by an independent accessibility auditor.'
  ]],
  ['Found a problem?', ['Tell us through the grievance page and we will look into it.']]
];

function Article({ title, intro, sections, children }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
      <h1 className="font-display text-4xl font-semibold">{title}</h1>
      <p className="mt-3 text-muted">{intro}</p>
      {missingCompanyDetails() && (
        <Alert tone="warning" className="mt-6" title="Draft">The company details are not filled in yet, and a lawyer should review this page before launch.</Alert>
      )}
      {sections.map(([heading, points]) => (
        <section key={heading} className="mt-10">
          <h2 className="text-xl font-semibold">{heading}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
            {points.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </section>
      ))}
      {children}
    </div>
  );
}

function ContactDetails() {
  return (
    <dl className="mt-4 grid gap-4 rounded-2xl border border-line bg-surface p-5 text-sm sm:grid-cols-2">
      {[['Company', COMPANY.legalName], ['Registration number (CIN)', COMPANY.cin], ['Address', COMPANY.address], ['Grievance officer', COMPANY.grievanceOfficer], ['Email', COMPANY.grievanceEmail], ['Phone', COMPANY.phone]].map(([k, v]) => (
        <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium text-ink">{tbd(v)}</dd></div>
      ))}
    </dl>
  );
}

function GrievancePage({ user }) {
  const [form, setForm] = useState({ type: 'grievance', name: '', email: '', message: '' });
  const [state, setState] = useState({ busy: false, error: '', done: null });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', done: null });
    try {
      setState({ busy: false, error: '', done: await api('/privacy-requests', { method: 'POST', body: form }) });
    } catch (err) {
      setState({ busy: false, error: err.message, done: null });
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-5 py-14 sm:py-20">
      <h1 className="font-display text-4xl font-semibold">Contact and grievances</h1>
      <p className="mt-3 text-muted">Report a problem, question a decision, or ask about your data. You get a reference number straight away.</p>
      <ContactDetails />
      {state.done ? (
        <div className="card mt-8 p-6">
          <CheckCircle2 className="h-7 w-7 text-brand-600" />
          <h2 className="mt-3 text-xl font-semibold">We have received your request</h2>
          <p className="mt-2">Reference: <span className="mono font-semibold text-ink">{state.done.id}</span></p>
          <p className="mt-1 text-sm text-muted">We will reply by {formatDate(state.done.dueAt)}.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="card mt-8 space-y-5 p-6">
          <Field label="What is this about?" htmlFor="g-type">
            <select id="g-type" className="input" value={form.type} onChange={set('type')}>
              <option value="grievance">A complaint or problem</option>
              <option value="correction">Correct my data</option>
              <option value="access">See what data you hold</option>
            </select>
          </Field>
          {!user && (
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Your name" htmlFor="g-name"><input id="g-name" required autoComplete="name" className="input" value={form.name} onChange={set('name')} /></Field>
              <Field label="Email" htmlFor="g-email"><input id="g-email" required type="email" autoComplete="email" className="input" value={form.email} onChange={set('email')} /></Field>
            </div>
          )}
          <Field label="Details" hint="Please leave out Aadhaar numbers and passwords." htmlFor="g-msg">
            <textarea id="g-msg" className="input min-h-32" value={form.message} onChange={set('message')} />
          </Field>
          {state.error && <Alert tone="danger">{state.error}</Alert>}
          <Button type="submit" icon={Send} loading={state.busy}>Send request</Button>
        </form>
      )}
    </div>
  );
}

export const LEGAL_PATHS = ['/privacy', '/terms', '/accessibility', '/grievance'];

export default function LegalPage({ path, user }) {
  if (path === '/grievance') return <GrievancePage user={user} />;
  if (path === '/terms') return <Article title="Terms of use" intro="The rules for using PlotProof, in plain words." sections={TERMS} />;
  if (path === '/accessibility') return <Article title="Accessibility" intro="What works today, and what we are still improving." sections={ACCESSIBILITY} />;
  return (
    <Article title="Privacy notice" intro="What we collect, why, and the control you have over it. Version 14 December 2026." sections={PRIVACY}>
      <section className="mt-10"><h2 className="text-xl font-semibold">Who is responsible</h2><ContactDetails /></section>
    </Article>
  );
}
