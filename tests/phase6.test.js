import { describe, it, expect } from 'vitest';
import { classifyDocument } from '../server/services/docClassifier.js';
import { parseCoordinates } from '../src/lib/format.js';
import i18n from '../src/i18n.js';

describe('New Features — Document Classifier, Parcel Map & Kannada i18n', () => {
  it('detects document type and warns when uploaded in wrong slot', () => {
    const ok = classifyDocument('Encumbrance Certificate Form 15 Nil Encumbrance', 'ec.pdf', 'ec');
    expect(ok.detectedType).toBe('ec');
    expect(ok.matchesRequestedSlot).toBe(true);
    expect(ok.warning).toBeNull();

    const wrong = classifyDocument('BBMP Property Tax Receipt Financial Year 2026-27', 'tax.png', 'ec');
    expect(wrong.detectedType).toBe('tax_receipt');
    expect(wrong.matchesRequestedSlot).toBe(false);
    expect(wrong.warning).toContain('Property Tax Receipt');
  });

  it('parses parcel coordinate strings for Leaflet map', () => {
    const coords = parseCoordinates('12.9716° N, 77.5946° E');
    expect(coords).toEqual([12.9716, 77.5946]);
    expect(parseCoordinates('')).toBeNull();
  });

  it('has matching EN and auto-translated KN keys', () => {
    const enKeys = Object.keys(i18n.getResourceBundle('en', 'translation'));
    const knKeys = Object.keys(i18n.getResourceBundle('kn', 'translation'));
    expect(enKeys.length).toBeGreaterThanOrEqual(80);
    expect(knKeys).toEqual(enKeys);
  });
});
