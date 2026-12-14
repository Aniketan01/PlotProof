import { IdCard, UserRound, ScrollText, ShieldCheck, Receipt, Map, Handshake, History, Ruler, Repeat2, Building2, KeySquare, BadgeCheck, PenLine } from 'lucide-react';
import { optionalDocs, requiredDocs } from '../../shared/propertyRules.js';

/** The 7 documents PlotProof checks, explained in plain language. */
export const DOCUMENTS = [
  {
    key: 'buyer_id',
    title: 'Buyer ID proof',
    short: 'PAN, or masked Aadhaar, of the buyer',
    what: 'A government photo ID of the person buying. We match the name on it with the name on the sale documents.',
    where: 'PAN card, or “Masked Aadhaar” from myaadhaar.uidai.gov.in. We refuse copies that show the full Aadhaar number.',
    icon: IdCard
  },
  {
    key: 'seller_id',
    title: 'Seller ID proof',
    short: 'PAN, or masked Aadhaar, of the seller',
    what: 'Photo ID of the current owner. It must match the owner named in the land records.',
    where: 'Ask the seller for their PAN card or “Masked Aadhaar”.',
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
    short: 'Shows registered loans and claims',
    what: 'Lists the registered sales, mortgages and other claims on the property for the period searched. We ask for one issued in the last 30 days. It does not show unregistered claims or every court case, so we check those separately.',
    where: 'Apply on kaveri.karnataka.gov.in or at the Sub-Registrar office. Ask for a long period; lawyers often want 30 years.',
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
    title: 'Khata or RTC (Pahani)',
    short: 'Official land record',
    what: 'The record of rights showing survey number, owner and land area. We cross-check it against the deed.',
    where: 'City property: e-Khata from e-Aasthi. Village property: Form 9 and Form 11 from e-Swathu. Farm land: RTC from landrecords.karnataka.gov.in.',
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

const EXTRA_DOCUMENTS = [
  { key: 'mutation_extract', title: 'Mutation extract', short: 'How the land passed to the seller', what: 'The Mutation Register (MR) entry shows how ownership changed. It should lead to the seller’s name on the RTC.', where: 'landrecords.karnataka.gov.in, or the taluk office.', icon: History },
  { key: 'survey_sketch', title: 'Survey sketch (11E)', short: 'Map of the part being sold', what: 'Needed when only part of a survey number is sold. Sub-Registrars have refused deeds without it.', where: 'Apply through Mojini at the Survey Department or a Nada Kacheri.', icon: Ruler },
  { key: 'conversion_order', title: 'Conversion order', short: 'If the land was once farm land', what: 'The Deputy Commissioner’s order allowing farm land to be used for a house or business.', where: 'Ask the seller, or the Deputy Commissioner’s office.', icon: Repeat2 },
  { key: 'approved_plan', title: 'Approved building plan', short: 'If there is a building', what: 'The plan approved by the city or planning authority. Compare it with what was actually built.', where: 'Ask the seller or builder.', icon: Building2 },
  { key: 'occupancy_certificate', title: 'Occupancy certificate', short: 'For a finished flat or building', what: 'Shows the authority has cleared the building for people to live in.', where: 'Ask the builder or owners’ association.', icon: KeySquare },
  { key: 'rera_certificate', title: 'RERA registration', short: 'For a new project', what: 'Shows the builder’s project is registered with the regulator.', where: 'Search the project on rera.karnataka.gov.in.', icon: BadgeCheck },
  { key: 'power_of_attorney', title: 'Power of attorney', short: 'Only if someone signs for the owner', what: 'It must be registered, and the owner must be proved to be alive.', where: 'Ask the person signing on the owner’s behalf.', icon: PenLine }
];

export const DOC_BY_KEY = Object.fromEntries([...DOCUMENTS, ...EXTRA_DOCUMENTS].map((d) => [d.key, d]));
export const requiredFor = (category) => requiredDocs(category).map((d) => DOC_BY_KEY[d.key]);
export const optionalFor = (category) => optionalDocs(category).map((d) => DOC_BY_KEY[d.key]);

export const docTitle = (key) => DOC_BY_KEY[key]?.title || key;

/** Friendly status mapping for an application. */
export function appStatus(app) {
  if (!app) return { label: 'Unknown', tone: 'neutral' };
  const s = app.status;
  const d = app.decision;
  if (s === 'More Documents Requested') return { label: 'Action needed', tone: 'warning', hint: 'The officer asked for more documents.' };
  if (d === 'Approved') return { label: 'Approved', tone: 'success', hint: 'Verified. Your certificate is ready.' };
  if (d === 'Rejected') return { label: 'Rejected', tone: 'danger', hint: 'Issues were found. See the findings below.' };
  if (app.auto_result === 'Issues') return { label: 'Problems found', tone: 'warning', hint: 'Some documents need fixing.' };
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
