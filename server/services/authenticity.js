import { extractPdfMetadataHints } from './fileValidator.js';
import { extractFieldsFromText } from './dataExtractor.js';
import { parseFlexibleDate } from './fraudRules.js';
import { fuzzyMatchName } from './fuzzyMatch.js';
import { normaliseSurvey } from './verificationEngine.js';

/**
 * Signs that a file may have been changed. These are reasons for a person to look closer.
 * They never prove that a paper is forged, and finding none never proves it is genuine.
 */
const PHOTO_EDITORS = ['Photoshop', 'GIMP', 'Canva', 'Snapseed', 'PicsArt', 'Pixlr', 'Lightroom'];
const FIELD_WORDS = { ownerName: 'owner’s name', surveyNumber: 'survey number', area: 'size', price: 'price', docNumber: 'document number' };

function pdfStructure(buffer) {
  const raw = buffer.toString('latin1');
  const signed = raw.includes('/ByteRange');
  const saves = (raw.match(/startxref/g) || []).length - (raw.includes('/Linearized') ? 1 : 0);
  return { signed, resaved: saves > 1 };
}

/** A pasted-in value often uses a font that appears almost nowhere else on the page. */
function oddFonts({ tokens, spans }) {
  const odd = [];
  for (const [field, s] of Object.entries(spans)) {
    const hit = tokens.find((t) => t.s < s.end && t.s + t.t.length > s.start);
    if (!hit?.f) continue;
    const page = tokens.filter((t) => t.p === hit.p);
    const same = page.filter((t) => t.f === hit.f).length;
    if (page.length >= 8 && same <= 2 && same / page.length < 0.2) odd.push(field);
  }
  return odd;
}

/** A hidden text layer that disagrees with the visible page is a known way to fool software. */
function hiddenText({ extracted, layerText }) {
  if (!layerText) return [];
  const hidden = extractFieldsFromText(layerText);
  const out = [];
  if (hidden.surveyNumber && extracted.surveyNumber && normaliseSurvey(hidden.surveyNumber) !== normaliseSurvey(extracted.surveyNumber)) out.push('surveyNumber');
  if (hidden.ownerName && extracted.ownerName && !fuzzyMatchName(hidden.ownerName, extracted.ownerName).matched) out.push('ownerName');
  return out;
}

export function inspectAuthenticity({ buffer, isImage, reading, now = new Date() }) {
  const hints = [];
  let signed = false;
  if (isImage) {
    const head = buffer.subarray(0, 65536).toString('latin1');
    const editor = PHOTO_EDITORS.find((e) => head.includes(e));
    if (editor) hints.push(`The photo was saved by ${editor}, a photo editor.`);
  } else {
    hints.push(...extractPdfMetadataHints(buffer).hints);
    const s = pdfStructure(buffer);
    signed = s.signed;
    // Anyone can add a signature marker, so it never silences a warning; it asks for a look instead
    if (signed) hints.push('It says it is digitally signed. PlotProof cannot check that signature, so open the original in a PDF reader and check it there.');
    else if (s.resaved) hints.push('The PDF was changed and saved again after it was first made.');
    for (const f of oddFonts(reading)) hints.push(`The ${FIELD_WORDS[f]} is in a different font from the rest of the page.`);
    for (const f of hiddenText(reading)) hints.push(`Hidden text in the PDF gives a different ${FIELD_WORDS[f]} from the one you can see.`);
  }
  const tomorrow = now.getTime() + 86400000;
  const future = reading.extracted.dates.find((d) => parseFlexibleDate(d)?.getTime() > tomorrow);
  if (future) hints.push(`It shows a date in the future: ${future}.`);
  return { hints, signed };
}
