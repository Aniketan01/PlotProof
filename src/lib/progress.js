import { docTitle, requiredFor } from './docs';

/** Works out where an application is and the single next thing the user should do. */
export function progressOf(app) {
  const DOCUMENTS = requiredFor(app?.category);
  const uploaded = new Set((app?.documents || []).map((d) => d.doc_type));
  const docsDone = DOCUMENTS.filter((d) => uploaded.has(d.key)).length;
  const consent = !!app?.seller_consent;
  const checked = !!app?.auto_result;
  const decided = app?.decision === 'Approved' || app?.decision === 'Rejected';
  const requested = app?.status === 'More Documents Requested' ? app.requested_docs || [] : [];

  const steps = [
    { key: 'docs', label: 'Upload documents', detail: `${docsDone} of ${DOCUMENTS.length}`, done: docsDone === DOCUMENTS.length && requested.length === 0 },
    { key: 'consent', label: 'Seller confirms', detail: consent ? 'Confirmed' : 'Waiting', done: consent },
    { key: 'check', label: 'Automatic check', detail: checked && requested.length === 0 ? app.auto_result === 'Issues' ? 'Warnings found' : 'Details agree' : 'Not run yet', done: checked && requested.length === 0 },
    { key: 'review', label: 'Officer decision', detail: decided ? app.decision : 'Pending', done: decided && requested.length === 0 }
  ];

  let next;
  if (requested.length) {
    next = { step: 'docs', tone: 'warning', title: 'Upload the requested documents', text: `The officer asked for: ${requested.map(docTitle).join(', ')}. Upload them, then run the check again.` };
  } else if (docsDone < DOCUMENTS.length && !checked) {
    next = { step: 'docs', tone: 'info', title: docsDone === 0 ? 'Upload your first document' : `Upload ${DOCUMENTS.length - docsDone} more document${DOCUMENTS.length - docsDone === 1 ? '' : 's'}`, text: 'A clear photo or PDF works. Tap any document to see what it is and where to get it.' };
  } else if (!consent) {
    next = { step: 'consent', tone: 'info', title: 'Get the seller’s confirmation', text: 'We send a one-time code to the seller’s mobile. It shows the person holding that number agrees to this sale.' };
  } else if (!checked) {
    next = { step: 'check', tone: 'info', title: 'Run the automatic check', text: 'We compare the documents with each other and list anything that does not match.' };
  } else if (app.decision === 'Needs Review' && app.auto_result === 'Issues') {
    next = { step: 'docs', tone: 'warning', title: 'There are warnings to look into', text: 'See step 3. Replace any wrong paper and run the check again. If a paper is right, tell the officer why in a message.' };
  } else if (app.decision === 'Needs Review') {
    next = { step: 'review', tone: 'info', title: 'An officer is reviewing your file', text: 'Nothing to do right now. They will compare your papers with official records. The result appears on this page.' };
  } else if (app.decision === 'Approved') {
    next = { step: 'done', tone: 'success', title: 'Your certificate is ready', text: 'Take the report and certificate to your advocate before you pay. The sale must still be registered at the Sub-Registrar office.' };
  } else {
    next = { step: 'done', tone: 'danger', title: 'Issues were found', text: 'Read the findings below. You can upload corrected documents and run the check again.' };
  }

  const pct = Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
  return { steps, next, docsDone, docsTotal: DOCUMENTS.length, consent, checked, decided, requested, pct };
}
