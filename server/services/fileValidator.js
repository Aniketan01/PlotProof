import crypto from 'node:crypto';
import path from 'node:path';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const SUSPICIOUS_EDITORS = ['photoshop', 'canva', 'gimp', 'ilovepdf', 'smallpdf', 'foxit', 'sejda', 'paint'];

export function validateFileUpload(file, maxMb = Number(process.env.MAX_FILE_SIZE_MB || 10)) {
  const errors = [];
  if (!file) {
    return { valid: false, errors: ['No file provided'] };
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || (file.mimetype && !ALLOWED_MIMES.has(file.mimetype))) {
    errors.push(`Invalid file type (${ext || file.mimetype}). Only PDF, JPG, and PNG are allowed.`);
  }

  const maxBytes = maxMb * 1024 * 1024;
  if (file.size > maxBytes) {
    errors.push(`File exceeds maximum allowed size of ${maxMb} MB.`);
  }

  // The first bytes must match the claimed type, so a renamed program is refused.
  if (file.buffer) {
    const head = file.buffer.subarray(0, 8);
    const isPdf = file.buffer.subarray(0, 1024).includes('%PDF-');
    const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isJpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    const ok = ext === '.pdf' ? isPdf : ext === '.png' ? isPng : isJpg;
    if (!ok) errors.push('This file is damaged or is not really a PDF, JPG or PNG.');
  }

  return { valid: errors.length === 0, errors };
}

export function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function extractPdfMetadataHints(buffer) {
  const text = buffer.toString('latin1');
  const getTag = (tag) => {
    const m = text.match(new RegExp(`/${tag}\\s*\\(([^)]*)\\)`, 'i'));
    return m ? m[1].trim() : null;
  };

  const metadata = {
    producer: getTag('Producer'),
    creator: getTag('Creator'),
    creationDate: getTag('CreationDate'),
    modDate: getTag('ModDate')
  };

  const hints = [];
  const editorStr = `${metadata.producer || ''} ${metadata.creator || ''}`.toLowerCase();
  for (const tool of SUSPICIOUS_EDITORS) {
    if (editorStr.includes(tool)) {
      hints.push(`PDF created/edited with ${metadata.producer || metadata.creator} (possible manual edit)`);
      break;
    }
  }

  if (metadata.creationDate && metadata.modDate && metadata.creationDate !== metadata.modDate) {
    hints.push(`PDF modification date (${metadata.modDate}) differs from creation date (${metadata.creationDate})`);
  }

  return { metadata, hints };
}
