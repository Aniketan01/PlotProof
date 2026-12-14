import crypto from 'node:crypto';
import { DOC_LABELS } from '../../shared/propertyRules.js';
import { areaInSqft } from './dataExtractor.js';
import { fuzzyMatchName } from './fuzzyMatch.js';
import { checkDocumentExpiry, checkDuplicateSale, checkPriceSanity } from './fraudRules.js';
import { normaliseSurvey } from './verificationEngine.js';

const LOW_CONFIDENCE = 70;
const SHORT = {
  buyer_id: 'Buyer’s ID', seller_id: 'Seller’s ID', sale_deed: 'Sale deed', ec: 'EC', tax_receipt: 'Tax receipt', khata_rtc: 'Khata / RTC',
  sale_agreement: 'Sale agreement', mutation_extract: 'Mutation extract', survey_sketch: 'Survey sketch'
};
export const shortName = (type) => SHORT[type] || DOC_LABELS[type] || type;
const rupees = (v) => `₹${Number(v).toLocaleString('en-IN')}`;
const near = (a, b, pct) => Math.abs(a - b) <= Math.max(a, b) * pct;
const sameSize = (a, b) => {
  const [x, y] = [areaInSqft(a), areaInSqft(b)];
  return x && y ? near(x, y, 0.02) : null; // null: cannot tell
};

const FIELDS = [
  { key: 'ownerName', label: 'Owner’s name', docs: ['seller_id', 'sale_deed', 'ec', 'tax_receipt', 'khata_rtc', 'sale_agreement', 'mutation_extract'], entered: (a) => a.seller_name, same: (a, b) => fuzzyMatchName(a, b).matched },
  { key: 'surveyNumber', label: 'Survey number', docs: ['sale_deed', 'ec', 'tax_receipt', 'khata_rtc', 'sale_agreement', 'mutation_extract', 'survey_sketch'], entered: (a) => a.survey_number, same: (a, b) => normaliseSurvey(a) === normaliseSurvey(b) },
  { key: 'area', label: 'Size', docs: ['sale_deed', 'ec', 'khata_rtc', 'sale_agreement', 'mutation_extract', 'survey_sketch'], entered: (_a, land) => land?.area, same: sameSize },
  { key: 'price', label: 'Sale price', docs: ['sale_agreement'], entered: (a) => a.agreed_price_inr, same: (a, b) => near(Number(a), Number(b), 0.005), show: rupees },
  { key: 'ownerName', id: 'buyerName', label: 'Buyer’s name', docs: ['buyer_id'], entered: (a) => a.buyer_name, same: (a, b) => fuzzyMatchName(a, b).matched }
];

/** One row per fact, one cell per paper, each cell pointing to its place on the page. */
export function compareDocuments(application, land, docs) {
  return FIELDS.map((f) => {
    const entered = f.entered(application, land);
    const show = f.show || String;
    const cells = f.docs.map((type) => docs.find((d) => d.doc_type === type)).filter(Boolean).map((d) => {
      const value = d.extracted?.[f.key] ?? null;
      const ev = d.evidence?.[f.key] || null;
      const same = value && entered ? f.same(value, entered) : null;
      const status = value === null ? 'unread' : same === null ? 'unsure' : same ? 'match' : 'mismatch';
      return {
        doc_id: d.id, doc_type: d.doc_type, doc: shortName(d.doc_type), value: value === null ? null : show(value), status,
        confidence: ev?.confidence ?? null, low_confidence: !!ev && ev.confidence < LOW_CONFIDENCE, page: ev?.page ?? null, boxes: ev?.boxes ?? []
      };
    });
    const status = cells.some((c) => c.status === 'mismatch') ? 'mismatch' : cells.length && cells.every((c) => c.status === 'match') ? 'match' : 'partial';
    return { key: f.id || f.key, field: f.key, label: f.label, entered: entered ? show(entered) : null, status, cells };
  }).filter((r) => r.cells.length);
}

export const HOW = { sale: 'Sale', gift: 'Gift', inheritance: 'Inheritance', partition: 'Family partition', grant: 'Government grant', court: 'Court order', release: 'Release deed', other: 'Other' };

/** Joins up the chain of owners and says where it breaks. */
export function examineOwnership(links, sellerName) {
  const chain = [...links].sort((a, b) => a.transfer_date.localeCompare(b.transfer_date) || a.id - b.id);
  const problems = [];
  chain.forEach((l, i) => {
    const next = chain[i + 1];
    const gap = next ? !fuzzyMatchName(l.to_name, next.from_name).matched : !fuzzyMatchName(l.to_name, sellerName).matched;
    if (gap) {
      problems.push({
        link_id: l.id,
        text: next
          ? `Ownership history has a gap: it passed to ${l.to_name} on ${l.transfer_date}, but ${next.from_name} gave it away on ${next.transfer_date}.`
          : `The last recorded owner is ${l.to_name}, but the seller is ${sellerName}.`
      });
    }
  });
  const years = chain.length ? Math.floor((Date.now() - new Date(chain[0].transfer_date).getTime()) / (365.25 * 86400000)) : 0;
  return { chain: chain.map((l) => ({ ...l, how_label: HOW[l.how] || l.how, gap_after: problems.some((p) => p.link_id === l.id) })), problems, years };
}

/**
 * Everything a person must look at. The key changes when the paper or the facts change,
 * so an officer's earlier explanation can never cover a new problem.
 */
export function collectFlags(db, application, land, docs, ownership, comparison = compareDocuments(application, land, docs)) {
  const flags = [];
  const add = (kind, text, { doc = null, field = null } = {}) => flags.push({
    key: crypto.createHash('sha256').update([kind, doc?.doc_type, doc?.sha256_hash, text].join('|')).digest('hex').slice(0, 16),
    kind, text, field, doc_id: doc?.id ?? null, doc_type: doc?.doc_type ?? null
  });

  for (const row of comparison) {
    for (const c of row.cells.filter((x) => x.status === 'mismatch')) {
      const doc = docs.find((d) => d.id === c.doc_id);
      const same = row.cells.filter((x) => x.status === 'match').map((x) => x.doc);
      const agreeing = same.length > 1 ? `, and the ${same.slice(0, -1).join(', ')} and ${same.at(-1)} say the same` : same.length ? `, and the ${same[0]} says the same` : '';
      add('mismatch', `${row.label} does not match. The ${c.doc} says ${c.value}. The buyer entered ${row.entered}${agreeing}.${c.low_confidence ? ' The text was hard to read, so check it by eye.' : ''}`, { doc, field: row.field });
    }
  }
  for (const d of docs) {
    const name = shortName(d.doc_type);
    for (const h of d.tamper_hints || []) add('authenticity', `${name}: ${h}`, { doc: d });
    if (d.duplicate_hash_flag) add('authenticity', `${name}: this exact file was also uploaded for another application.`, { doc: d });
    const number = d.extracted?.docNumber;
    if (number) {
      const reused = db.prepare('SELECT COUNT(*) AS n FROM application_documents WHERE doc_type = ? AND doc_number = ? AND application_id != ? AND sha256_hash != ?').get(d.doc_type, number, application.id, d.sha256_hash || '').n;
      if (reused) add('authenticity', `${name}: its number ${number} also appears on a different paper in another application.`, { doc: d, field: 'docNumber' });
    }
    if (d.source_status === 'suspicious') add('authenticity', `${name}: an officer marked it as suspicious. ${d.source_note || ''}`.trim(), { doc: d });
    const expiry = checkDocumentExpiry(d.doc_type, d.extracted, d.ocr_text || '');
    if (!expiry.valid) add('expiry', `${name}: ${expiry.reason}.`, { doc: d });
  }
  for (const s of checkDuplicateSale(db, application, land).signals) add('duplicate', s);
  const price = checkPriceSanity(application.agreed_price_inr, land?.guidance_value_inr);
  if (!price.ok) add('price', price.warning);
  for (const p of ownership.problems) add('ownership', p.text);
  return flags;
}
