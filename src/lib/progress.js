import { DOCUMENTS, docTitle } from './docs';

/** Works out where an application is and the single next thing the user should do. */
export function progressOf(app) {
  const uploaded = new Set((app?.documents || []).map((d) => d.doc_type));
  const docsDone = DOCUMENTS.filter((d) => uploaded.has(d.key)).length;
  const consent = !!app?.seller_consent;
  const checked = ['Approved', 'Rejected', 'Needs Review'].includes(app?.decision);
  const decided = app?.decision === 'Approved' || app?.decision === 'Rejected';
  const requested = app?.status === 'More Documents Requested' ? app.requested_docs || [] : [];

  const steps = [
    { key: 'docs', label: 'Upload documents', detail: `${docsDone} of ${DOCUMENTS.length}`, done: docsDone === DOCUMENTS.length && requested.length === 0 },
    { key: 'consent', label: 'Seller confirms', detail: consent ? 'Confirmed' : 'Waiting', done: consent },
    { key: 'check', label: 'Automatic check', detail: checked && requested.length === 0 ? `${Math.round(app.confidence_score || 0)}% score` : 'Not run yet', done: checked && requested.length === 0 },
    { key: 'review', label: 'Officer decision', detail: decided ? app.decision : 'Pending', done: decided && requested.length === 0 }
  ];

  let next;
  if (requested.length) {
    next = { step: 'docs', tone: 'warning', title: 'Upload the requested documents', text: `The officer asked for: ${requested.map(docTitle).join(', ')}. Upload them, then run the check again.` };
  } else if (docsDone < DOCUMENTS.length && !checked) {
    next = { step: 'docs', tone: 'info', title: docsDone === 0 ? 'Upload your first document' : `Upload ${DOCUMENTS.length - docsDone} more document${DOCUMENTS.length - docsDone === 1 ? '' : 's'}`, text: 'A clear photo or PDF works. Tap any document to see what it is and where to get it.' };
  } else if (!consent) {
    next = { step: 'consent', tone: 'info', title: 'Get the seller’s confirmation', text: 'We send a one-time code to the seller. Entering it proves the owner agrees to this sale.' };
  } else if (!checked) {
    next = { step: 'check', tone: 'info', title: 'Run the automatic check', text: 'Takes under a minute. We cross-check every document and give you a confidence score.' };
  } else if (app.decision === 'Needs Review') {
    next = { step: 'review', tone: 'info', title: 'An officer is reviewing your file', text: 'Nothing to do right now. We’ll update this page — usually within one working day.' };
  } else if (app.decision === 'Approved') {
    next = { step: 'done', tone: 'success', title: 'Verified — your certificate is ready', text: 'Download the certificate and share the QR code with your bank, lawyer or family.' };
  } else {
    next = { step: 'done', tone: 'danger', title: 'Issues were found', text: 'Read the findings below. You can upload corrected documents and run the check again.' };
  }

  const pct = Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
  return { steps, next, docsDone, consent, checked, decided, requested, pct };
}
