import { createWorker } from 'tesseract.js';
import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';

const SUPPORTED_LANGS = new Set(['eng', 'kan', 'hin', 'eng+kan', 'eng+hin', 'eng+kan+hin']);
const MAX_TEXT_PAGES = 30;
const MAX_OCR_PAGES = 5;
const MAX_TEXT_CHARS = 60000;

export function resolveOcrLanguage(requested = 'auto') {
  if (!requested || requested === 'auto') {
    return process.env.OCR_DEFAULT_LANGS || 'eng+kan+hin';
  }
  return SUPPORTED_LANGS.has(requested) ? requested : 'eng';
}

export function detectScriptsInText(text) {
  const hasKannada = /[ಀ-೿]/.test(text);
  const hasHindi = /[ऀ-ॿ]/.test(text);
  const hasEnglish = /[A-Za-z]/.test(text);
  const langs = [];
  if (hasEnglish) langs.push('eng');
  if (hasKannada) langs.push('kan');
  if (hasHindi) langs.push('hin');
  return langs.length ? langs : ['eng'];
}

async function recognise(images, lang) {
  const worker = await createWorker(lang);
  try {
    const parts = [];
    let confidence = 0;
    for (const img of images) {
      const { data } = await worker.recognize(img);
      parts.push((data.text || '').trim());
      confidence += data.confidence || 0;
    }
    return { text: parts.join('\n\n').trim(), confidence: images.length ? Math.round(confidence / images.length) : 0 };
  } finally {
    await worker.terminate();
  }
}

/** Reads the text inside a PDF; if the PDF is only a scan, its pages are drawn and read by OCR. */
async function readPdf(buffer, lang) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, verbosity: 0 });
  const pdf = await task.promise;
  try {
    const pages = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_TEXT_PAGES); i++) {
      const { items } = await (await pdf.getPage(i)).getTextContent();
      pages.push(items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join(''));
    }
    const text = pages.join('\n').replace(/[ \t]+/g, ' ').trim();
    if (text.replace(/\s/g, '').length >= 40) return { text, confidence: 95, pages: pdf.numPages, method: 'pdf-text' };

    const images = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_OCR_PAGES); i++) {
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2.5, 2400 / Math.max(base.width, base.height)) });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
      images.push(canvas.toBuffer('image/png'));
    }
    return { ...(await recognise(images, lang)), pages: pdf.numPages, method: 'pdf-ocr' };
  } finally {
    await task.destroy();
  }
}

export async function runOcrOnBuffer(buffer, fileName, requestedLang = 'auto') {
  const ext = path.extname(fileName).toLowerCase();
  const lang = resolveOcrLanguage(requestedLang);
  let result;
  if (ext === '.txt') result = { text: buffer.toString('utf8'), confidence: 95, method: 'text' };
  else if (ext === '.pdf') {
    try {
      result = await readPdf(buffer, lang);
    } catch (err) {
      const locked = err?.name === 'PasswordException';
      throw Object.assign(new Error(locked
        ? 'This PDF is password-protected. Please remove the password and upload it again.'
        : 'We could not open this PDF. Please upload a fresh copy or a clear photo.'), { status: 422 });
    }
  } else result = { ...(await recognise([buffer], lang)), method: 'image-ocr' };

  const text = result.text.slice(0, MAX_TEXT_CHARS);
  return { ...result, text, lang, detectedScripts: detectScriptsInText(text) };
}

export const runOcrOnFile = (filePath, requestedLang = 'auto') => runOcrOnBuffer(fs.readFileSync(filePath), filePath, requestedLang);
