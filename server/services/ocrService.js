import { createWorker } from 'tesseract.js';

const SUPPORTED_LANGS = new Set(['eng', 'kan', 'hin', 'eng+kan', 'eng+hin', 'eng+kan+hin']);

export function resolveOcrLanguage(requested = 'auto') {
  if (!requested || requested === 'auto') {
    return process.env.OCR_DEFAULT_LANGS || 'eng+kan+hin';
  }
  return SUPPORTED_LANGS.has(requested) ? requested : 'eng';
}

export function detectScriptsInText(text) {
  const langs = [];
  if (/[A-Za-z]/.test(text)) langs.push('eng');
  if (/[ಀ-೿]/.test(text)) langs.push('kan');
  if (/[ऀ-ॿ]/.test(text)) langs.push('hin');
  return langs.length ? langs : ['eng'];
}

/** Opens a text reader for the given languages and always closes it again. */
export async function withReader(lang, fn) {
  const worker = await createWorker(lang);
  try {
    return await fn(worker);
  } finally {
    await worker.terminate();
  }
}
