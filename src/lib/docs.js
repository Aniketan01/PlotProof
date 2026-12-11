import { IdCard, UserRound, ScrollText, ShieldCheck, Receipt, Map, Handshake } from 'lucide-react';

/** The 7 documents PlotProof checks, explained in plain language. */
export const DOCUMENTS = [
  {
    key: 'buyer_id',
    title: 'Buyer ID proof',
    short: 'Aadhaar or PAN of the buyer',
    what: 'A government photo ID of the person buying. We match the name on it with the name on the sale documents.',
    where: 'Use your Aadhaar card (download from myaadhaar.uidai.gov.in) or PAN card.',
    icon: IdCard
  },
  {
    key: 'seller_id',
    title: 'Seller ID proof',
    short: 'Aadhaar or PAN of the seller',
    what: 'Photo ID of the current owner. It must match the owner named in the land records.',
    where: 'Ask the seller for a clear copy of their Aadhaar or PAN.',
    icon: UserRound
  },
  {
    key: 'sale_deed',
    title: 'Sale / Title deed',
    short: 'Proves the seller owns the property',
    what: 'The registered deed by which the seller became the owner. We check names, survey number and area.',
    where: 'The seller has the original. Certified copies are available at the Sub-Registrar office or Kaveri Online.',
    icon: ScrollText
  },
  {
    key: 'ec',
    title: 'Encumbrance Certificate (EC)',
    short: 'Shows no loans or legal claims',
    what: 'Confirms the property is free of mortgages, court cases or other claims. It must be issued in the last 30 days.',
    where: 'Apply online on Kaveri Online Services or at the Sub-Registrar office.',
    icon: ShieldCheck
  },
  {
    key: 'tax_receipt',
    title: 'Property tax receipt',
    short: 'Latest paid tax receipt',
    what: 'Proof that property tax is paid for the current financial year.',
    where: 'Download from your city corporation (e.g. BBMP) or panchayat tax portal.',
    icon: Receipt
  },
  {
    key: 'khata_rtc',
    title: 'Khata / RTC (Pahani)',
    short: 'Official land record',
    what: 'The record of rights showing survey number, owner and land area. We cross-check it against the deed.',
    where: 'RTC from Bhoomi (landrecords.karnataka.gov.in); Khata from BBMP / local authority.',
    icon: Map
  },
  {
    key: 'sale_agreement',
    title: 'Sale agreement',
    short: 'Signed by buyer and seller',
    what: 'The agreement listing price and terms. We check the price and party names match.',
    where: 'Prepared by your lawyer and signed by both parties.',
    icon: Handshake
  }
];

export const DOC_BY_KEY = Object.fromEntries(DOCUMENTS.map((d) => [d.key, d]));

export const docTitle = (key) => DOC_BY_KEY[key]?.title || key;

/** Friendly status mapping for an application. */
export function appStatus(app) {
  if (!app) return { label: 'Unknown', tone: 'neutral' };
  const s = app.status;
  const d = app.decision;
  if (s === 'More Documents Requested') return { label: 'Action needed', tone: 'warning', hint: 'The officer asked for more documents.' };
  if (d === 'Approved') return { label: 'Approved', tone: 'success', hint: 'Verified. Your certificate is ready.' };
  if (d === 'Rejected') return { label: 'Rejected', tone: 'danger', hint: 'Issues were found. See the findings below.' };
  if (d === 'Needs Review') return { label: 'With officer', tone: 'info', hint: 'An officer is reviewing your documents.' };
  return { label: 'In progress', tone: 'neutral', hint: 'Upload documents and run the check.' };
}

export function scoreTone(score) {
  if (score >= 80) return 'success';
  if (score >= 60) return 'warning';
  return 'danger';
}

export function riskTone(level) {
  if (level === 'High') return 'danger';
  if (level === 'Medium') return 'warning';
  return 'success';
}
