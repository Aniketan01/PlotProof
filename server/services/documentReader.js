import { createCanvas } from '@napi-rs/canvas';
import { Jimp } from 'jimp';
import path from 'node:path';
import { detectScriptsInText, resolveOcrLanguage, withReader } from './ocrService.js';
import { extractFieldsFromText, extractSpans, locate } from './dataExtractor.js';

const MAX_PAGES = 200;
const MAX_TEXT_PAGES = 30;
const MAX_OCR_PAGES = 5;
const MAX_TEXT_CHARS = 60000;
const refuse = (message) => Object.assign(new Error(message), { status: 422 });

/** Joins words into text while remembering where each one starts. */
function assemble(words) {
  let text = '';
  const tokens = [];
  for (const w of words) {
    if (w.t) {
      tokens.push({ t: w.t, p: w.p, b: w.b, c: w.c, f: w.f, s: text.length });
      text += w.t;
    }
    text += w.eol ? '\n' : ' ';
    if (text.length > MAX_TEXT_CHARS) break;
  }
  return { text: text.trimEnd(), tokens };
}

async function openPdf(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, verbosity: 0 });
  try {
    return { pdf: await task.promise, OPS: pdfjs.OPS, close: () => task.destroy() };
  } catch (err) {
    await task.destroy();
    throw refuse(err?.name === 'PasswordException'
      ? 'This PDF is password-protected. Please remove the password and upload it again.'
      : 'We could not open this PDF. Please upload a fresh copy or a clear photo.');
  }
}

async function drawPage(pdf, number, longest = 2000) {
  const page = await pdf.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, longest / Math.max(base.width, base.height)) });
  const canvas = createCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
  return { png: canvas.toBuffer('image/png'), width: canvas.width, height: canvas.height };
}

/** Looks for a picture covering most of the page, and for text set to be invisible. */
async function inspectPage(page, OPS) {
  const { fnArray, argsArray } = await page.getOperatorList();
  const [, , pw, ph] = page.view;
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];
  let cover = 0;
  let invisible = false;
  fnArray.forEach((fn, i) => {
    const a = argsArray[i];
    if (fn === OPS.save) stack.push(m);
    else if (fn === OPS.restore) m = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === OPS.transform) {
      m = [m[0] * a[0] + m[2] * a[1], m[1] * a[0] + m[3] * a[1], m[0] * a[2] + m[2] * a[3], m[1] * a[2] + m[3] * a[3], 0, 0];
    } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      cover = Math.max(cover, Math.abs(m[0] * m[3] - m[1] * m[2]) / (pw * ph));
    } else if (fn === OPS.setTextRenderingMode && a[0] === 3) invisible = true;
  });
  return { scanned: cover > 0.5, invisible };
}

async function ocrPages(images, lang) {
  return withReader(lang, async (worker) => {
    const words = [];
    let confidence = 0;
    for (const img of images) {
      const { data } = await worker.recognize(img.png, {}, { text: true, blocks: true });
      confidence += data.confidence || 0;
      for (const line of (data.blocks || []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines)) {
        line.words.forEach((w, i) => words.push({
          t: w.text, p: img.page, c: w.confidence, eol: i === line.words.length - 1,
          b: [w.bbox.x0 / img.width, w.bbox.y0 / img.height, (w.bbox.x1 - w.bbox.x0) / img.width, (w.bbox.y1 - w.bbox.y0) / img.height]
        }));
      }
    }
    return { words, confidence: images.length ? Math.round(confidence / images.length) : 0 };
  });
}

async function readPdf(buffer, lang) {
  const { pdf, OPS, close } = await openPdf(buffer);
  try {
    if (pdf.numPages > MAX_PAGES) throw refuse(`This PDF has more than ${MAX_PAGES} pages. Please upload only the pages for this property.`);
    // A property paper never needs to run a program or carry other files inside it
    if ((await pdf.hasJSActions()) || (await pdf.getAttachments()) || buffer.includes('/Launch')) {
      throw refuse('This PDF contains a program or hidden files, so we did not save it. Please print it to a new PDF, or upload a clear photo.');
    }
    const words = [];
    let needsOcr = false;
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_TEXT_PAGES); i++) {
      const page = await pdf.getPage(i);
      const view = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      for (const it of items) {
        const [x, y] = view.convertToViewportPoint(it.transform[4], it.transform[5]);
        const h = it.height || Math.hypot(it.transform[2], it.transform[3]);
        words.push({ t: it.str.trim() ? it.str : '', p: i, c: 100, f: it.fontName, eol: it.hasEOL, b: [x / view.width, (y - h * 0.95) / view.height, it.width / view.width, (h * 1.25) / view.height] });
      }
      if (i <= MAX_OCR_PAGES) {
        const look = await inspectPage(page, OPS);
        if (look.scanned || look.invisible) needsOcr = true;
      }
    }
    const layer = assemble(words);
    const enough = layer.text.replace(/\s/g, '').length >= 40;
    if (enough && !needsOcr) return { ...layer, confidence: 100, pages: pdf.numPages, method: 'pdf-text' };

    // Read what a person would see. A hidden text layer may say something different.
    const images = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_OCR_PAGES); i++) images.push({ ...(await drawPage(pdf, i, 2400)), page: i });
    const seen = await ocrPages(images, lang);
    return { ...assemble(seen.words), confidence: seen.confidence, pages: pdf.numPages, method: 'pdf-ocr', layerText: layer.text };
  } finally {
    await close();
  }
}

async function readImage(buffer, lang) {
  // Jimp turns phone photos the right way up, so positions match what the browser shows
  let img;
  try {
    img = await Jimp.read(buffer);
  } catch {
    throw refuse('We could not open this photo. Please take it again or save it as a JPG or PNG.');
  }
  const page = { png: await img.getBuffer('image/png'), width: img.bitmap.width, height: img.bitmap.height, page: 1 };
  const { words, confidence } = await ocrPages([page], lang);
  return { ...assemble(words), confidence, pages: 1, method: 'image-ocr' };
}

/** Reads a document and returns its facts, each with its place on the page and how sure we are. */
export async function readDocument(buffer, fileName, requestedLang = 'auto') {
  const lang = resolveOcrLanguage(requestedLang);
  const r = path.extname(fileName).toLowerCase() === '.pdf' ? await readPdf(buffer, lang) : await readImage(buffer, lang);
  const spans = extractSpans(r.text);
  const evidence = {};
  for (const [field, s] of Object.entries(spans)) {
    const place = locate(r.tokens, s.start, s.end);
    if (place) evidence[field] = place;
  }
  return { ...r, lang, spans, evidence, extracted: extractFieldsFromText(r.text), detectedScripts: detectScriptsInText(r.text) };
}

/** A picture of one page, so papers can be viewed without opening the original file. */
export async function renderDocumentPage(buffer, mimeType, number) {
  if (mimeType !== 'application/pdf') return number === 1 ? { body: buffer, type: mimeType } : null;
  const { pdf, close } = await openPdf(buffer);
  try {
    if (number < 1 || number > pdf.numPages) return null;
    return { body: (await drawPage(pdf, number, 1700)).png, type: 'image/png' };
  } finally {
    await close();
  }
}
