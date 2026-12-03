import crypto from 'node:crypto';
import path from 'node:path';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const SUSPICIOUS_EDITORS = ['photoshop', 'canva', 'gimp', 'ilovepdf', 'smallpdf', 'foxit', 'sejda', 'paint'];

export function validateFileUpload(file, maxMb = Number(process.env.MAX_FILE_SIZE_MB || 5)) {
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
