/**
 * Karnataka property rules shared by the API and the website.
 * Legal references are explained, with sources, in docs/GOVERNMENT_READINESS.md.
 */
export const PROPERTY_CATEGORIES = [
  { key: 'bengaluru', label: 'House or site in Bengaluru', hint: 'Within Greater Bengaluru city limits (former BBMP area)', record: 'e-Khata (e-Aasthi)' },
  { key: 'city', label: 'House or site in another city or town', hint: 'City corporation, municipality or town panchayat', record: 'e-Khata (e-Aasthi)' },
  { key: 'apartment', label: 'Flat or apartment', hint: 'Any city in Karnataka', record: 'e-Khata (e-Aasthi)' },
  { key: 'commercial', label: 'Shop, office or other commercial property', hint: 'Any city or town in Karnataka', record: 'e-Khata (e-Aasthi)' },
  { key: 'village', label: 'House or site in a village', hint: 'Under a gram panchayat', record: 'Form 9 and Form 11 (e-Swathu)' },
  { key: 'agricultural', label: 'Farm land', hint: 'Agricultural land with an RTC (Pahani)', record: 'RTC / Pahani (Bhoomi)' }
];

const BASE = { buyer_id: 15, seller_id: 15, sale_deed: 20, ec: 15, tax_receipt: 10, khata_rtc: 15, sale_agreement: 10 };

export const DOC_LABELS = {
  buyer_id: 'Buyer ID Proof (Aadhaar / PAN)',
  seller_id: 'Seller ID Proof',
  sale_deed: 'Sale Deed / Title Deed',
  ec: 'Encumbrance Certificate (EC)',
  tax_receipt: 'Property Tax Receipt',
  khata_rtc: 'Khata / RTC / Survey Records',
  sale_agreement: 'Sale Agreement',
  mutation_extract: 'Mutation Register extract',
  survey_sketch: 'Survey sketch (11E)',
  conversion_order: 'Land conversion order',
  approved_plan: 'Approved building plan',
  occupancy_certificate: 'Occupancy certificate',
  rera_certificate: 'RERA registration',
  power_of_attorney: 'Registered power of attorney'
};

const EXTRA = {
  bengaluru: { required: {}, optional: ['approved_plan', 'conversion_order', 'power_of_attorney'] },
  city: { required: {}, optional: ['approved_plan', 'conversion_order', 'power_of_attorney'] },
  apartment: { required: {}, optional: ['approved_plan', 'occupancy_certificate', 'rera_certificate', 'power_of_attorney'] },
  commercial: { required: {}, optional: ['approved_plan', 'occupancy_certificate', 'conversion_order', 'power_of_attorney'] },
  village: { required: {}, optional: ['conversion_order', 'survey_sketch', 'power_of_attorney'] },
  agricultural: { required: { mutation_extract: 10 }, optional: ['survey_sketch', 'power_of_attorney'] }
};

export const isCategory = (key) => Object.hasOwn(EXTRA, key || '');
export const categoryLabel = (key) => PROPERTY_CATEGORIES.find((c) => c.key === key)?.label || 'Property';

export function requiredDocs(category) {
  const weights = { ...BASE, ...(EXTRA[category]?.required || {}) };
  return Object.entries(weights).map(([key, weight]) => ({ key, label: DOC_LABELS[key], weight }));
}

export const optionalDocs = (category) => (EXTRA[category]?.optional || []).map((key) => ({ key, label: DOC_LABELS[key], weight: 0 }));
export const isDocAllowed = (category, key) => [...requiredDocs(category), ...optionalDocs(category)].some((d) => d.key === key);

const KAVERI = 'https://kaveri.karnataka.gov.in';
const BHOOMI = 'https://landrecords.karnataka.gov.in';
const EAASTHI = 'https://bbmpeaasthi.karnataka.gov.in';
const ESWATHU = 'https://eswathu.karnataka.gov.in';
const MOJINI = 'https://bhoomojini.karnataka.gov.in';
const ECOURTS = 'https://services.ecourts.gov.in';

/**
 * Checks a person must make on the official source. PlotProof has no government
 * data connection, so the officer records what they saw and its reference number.
 */
export function officialChecks(category) {
  const record = category === 'agricultural'
    ? { key: 'land_record', label: 'RTC and mutation entries match on Bhoomi', why: 'Owner, survey number and extent must match the seller and the deed.', url: BHOOMI, needsRef: true }
    : category === 'village'
      ? { key: 'land_record', label: 'Form 9 / Form 11 match on e-Swathu', why: 'The gram panchayat record must show the seller as owner.', url: ESWATHU, needsRef: true }
      : { key: 'land_record', label: 'e-Khata is final and matches the seller', why: 'Registration of city property relies on the e-Khata record. Use the e-Aasthi service of the city or town.', url: category === 'bengaluru' ? EAASTHI : undefined, needsRef: true };

  return [
    { key: 'ec_source', label: 'Encumbrance Certificate confirmed on Kaveri', why: 'Compare the EC number and entries with the uploaded copy. Note the period searched.', url: KAVERI, needsRef: true },
    record,
    { key: 'title_chain', label: 'Chain of ownership has no gaps', why: 'Each earlier transfer must lead to the present seller, including inheritance and partition.' },
    ...(['agricultural', 'village'].includes(category) ? [{ key: 'survey_record', label: 'Survey sketch and boundaries checked on Mojini', why: 'Needed most when only part of a survey number is being sold. Mark “Not applicable” if it does not apply.', url: MOJINI }] : []),
    { key: 'not_prohibited', label: 'Sale is not prohibited by law', why: 'Section 22-B(2). Includes granted land that needs prior permission under the PTCL Act, and government land.' },
    { key: 'not_attached', label: 'Not attached by a court or authority', why: 'Section 22-B(3): attached property cannot be registered.' },
    { key: 'litigation', label: 'Court case search done', why: 'Search the names of the seller and earlier owners.', url: ECOURTS },
    { key: 'authority', label: 'Person signing has authority to sell', why: 'If an agent signs, the power of attorney must be registered and the owner proved to be alive. All co-owners must sign.' }
  ];
}

export const CHECK_STATUSES = ['pass', 'fail', 'na'];

/** How an officer satisfied themselves that a paper is genuine. Matching details alone are never enough. */
export const SOURCE_STATUSES = {
  source: { label: 'Confirmed with the issuing office', done: true },
  original: { label: 'Original or certified copy seen', done: true },
  suspicious: { label: 'Looks suspicious', done: false }
};

/** Returns what still blocks approval after looking at the recorded official checks. */
export function outstandingChecks(category, recorded = {}) {
  return officialChecks(category)
    .filter((c) => {
      const r = recorded[c.key];
      if (!r || !CHECK_STATUSES.includes(r.status) || r.status === 'fail') return true;
      if (r.status === 'na') return !String(r.note || '').trim();
      return !!c.needsRef && !String(r.reference || '').trim();
    })
    .map((c) => c.label);
}

export const DISTRICTS = [
  'Bagalkot', 'Ballari', 'Belagavi', 'Bengaluru Rural', 'Bengaluru Urban', 'Bidar', 'Chamarajanagar', 'Chikkaballapur',
  'Chikkamagaluru', 'Chitradurga', 'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Gadag', 'Hassan', 'Haveri', 'Kalaburagi',
  'Kodagu', 'Kolar', 'Koppal', 'Mandya', 'Mysuru', 'Raichur', 'Ramanagara (Bengaluru South)', 'Shivamogga', 'Tumakuru', 'Udupi',
  'Uttara Kannada', 'Vijayanagara', 'Vijayapura', 'Yadgir'
];
