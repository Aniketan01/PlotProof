/** Aadhaar numbers are never stored in full: only the last four digits are kept. */
const D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];

/** Verhoeff checksum used by Aadhaar; keeps us from masking unrelated 12-digit numbers. */
export function isAadhaar(value) {
  const digits = String(value || '').replace(/[\s-]/g, '');
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  let c = 0;
  [...digits].reverse().forEach((n, i) => { c = D[c][P[i % 8][Number(n)]]; });
  return c === 0;
}

const AADHAAR_LIKE = /(?<!\d)([2-9]\d{3})[ -]?(\d{4})[ -]?(\d{4})(?!\d)/g;

export const containsAadhaar = (text) => [...String(text || '').matchAll(AADHAAR_LIKE)].some((m) => isAadhaar(m[0]));
export const maskAadhaarInText = (text) => String(text || '').replace(AADHAAR_LIKE, (m, _a, _b, last) => (isAadhaar(m) ? `XXXX XXXX ${last}` : m));

export function maskNationalId(value) {
  const v = String(value || '').trim().toUpperCase();
  const digits = v.replace(/[\s-]/g, '');
  return /^\d{12}$/.test(digits) ? `XXXX XXXX ${digits.slice(-4)}` : v;
}

/** "Anand Kumar Verma" -> "A**** K**** V****" for pages anyone can open. */
export const maskName = (name) => String(name || '').split(/\s+/).filter(Boolean).map((p) => `${[...p][0]}****`).join(' ');
