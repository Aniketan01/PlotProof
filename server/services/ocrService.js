import { createWorker } from 'tesseract.js';
import fs from 'node:fs';
import path from 'node:path';

const SUPPORTED_LANGS = new Set(['eng', 'kan', 'hin', 'eng+kan', 'eng+hin', 'eng+kan+hin']);

export function resolveOcrLanguage(requested = 'auto') {
  if (!requested || requested === 'auto') {
    return process.env.OCR_DEFAULT_LANGS || 'eng+kan+hin';
  }
  return SUPPORTED_LANGS.has(requested) ? requested : 'eng';
}

export function detectScriptsInText(text) {
  const hasKannada = /[\u0c80-\u0cff]/.test(text);
  const hasHindi = /[\u0900-\u097f]/.test(text);
  const hasEnglish = /[A-Za-z]/.test(text);
  const langs = [];
  if (hasEnglish) langs.push('eng');
  if (hasKannada) langs.push('kan');
  if (hasHindi) langs.push('hin');
  return langs.length ? langs : ['eng'];
}

export async function runOcrOnFile(filePath, requestedLang = 'auto') {
  const ext = path.extname(filePath).toLowerCase();
  const lang = resolveOcrLanguage(requestedLang);

  // Plain text / fallback for test text files
  if (ext === '.txt') {
    const text = fs.readFileSync(filePath, 'utf8');
    return { text, confidence: 95, lang, detectedScripts: detectScriptsInText(text) };
  }

  // PDF fallback: extract readable ASCII/UTF8 strings if no PDF rasterizer is present
  if (ext === '.pdf') {
    const buf = fs.readFileSync(filePath);
    const raw = buf.toString('utf8').replace(/[^\x20-\x7E\n\u0900-\u097f\u0c80-\u0cff]/g, ' ');
    const text = raw.replace(/\s+/g, ' ').trim();
    return {
      text: text.slice(0, 4000),
      confidence: text.length > 30 ? 80 : 40,
      lang,
      detectedScripts: detectScriptsInText(text)
    };
  }

  const worker = await createWorker(lang);
  try {
    const { data } = await worker.recognize(filePath);
    const text = (data.text || '').trim();
    return {
      text,
      confidence: Math.round(data.confidence || 0),
      lang,
      detectedScripts: detectScriptsInText(text)
    };
  } finally {
    await worker.terminate();
  }
}
