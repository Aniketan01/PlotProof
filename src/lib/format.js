export function inr(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

/** ₹1.2 Cr / ₹45 L style for compact display */
export function inrShort(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n % 1e7 === 0 ? 0 : 2).replace(/\.?0+$/, '')} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')} L`;
  return inr(n);
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const d = new Date(String(value).includes('T') || String(value).includes('Z') ? value : String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {})
  });
}

export function timeAgo(value) {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T') + (String(value).length <= 19 && !String(value).includes('Z') ? 'Z' : ''));
  const diff = (Date.now() - d.getTime()) / 1000;
  if (Number.isNaN(diff)) return '';
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} d ago`;
  return formatDate(value);
}

export function initials(name = '') {
  return name
    .replace(/^(Sub-Registrar|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function parseCoordinates(coordStr) {
  if (!coordStr) return null;
  const nums = String(coordStr).match(/([0-9]+(?:\.[0-9]+)?)/g);
  if (!nums || nums.length < 2) return null;
  let lat = parseFloat(nums[0]);
  let lng = parseFloat(nums[1]);
  if (/S/i.test(coordStr)) lat = -lat;
  if (/W/i.test(coordStr)) lng = -lng;
  return [lat, lng];
}
