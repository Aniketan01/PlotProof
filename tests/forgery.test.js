import { describe, it, expect } from 'vitest';
import net from 'node:net';
import PDFDocument from 'pdfkit';
import { createCanvas } from '@napi-rs/canvas';
import { readDocument, renderDocumentPage } from '../server/services/documentReader.js';
import { inspectAuthenticity } from '../server/services/authenticity.js';
import { areaInSqft, extractFieldsFromText } from '../server/services/dataExtractor.js';
import { collectFlags, compareDocuments, examineOwnership } from '../server/services/comparison.js';
import { scanForMalware } from '../server/services/malwareScan.js';
import { getDb } from '../server/db/database.js';

const pdf = (draw, options = {}) => new Promise((resolve) => {
  const doc = new PDFDocument(options);
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  draw(doc);
  doc.end();
});
const LINES = ['SALE DEED', 'Document No: MYS-1-04521-2019', 'Date: 12/03/2019', 'Owner Name: Lakshmi Gowda', 'Survey No: 45/2', 'Extent: 1,200 sq.ft', 'Consideration: Rs 45,00,000', 'Registered at Mysuru North', 'Witness one present', 'Witness two present'];
const genuine = () => pdf((d) => LINES.forEach((l) => d.text(l)));
const inspect = async (buffer, extra = {}) => {
  const reading = await readDocument(buffer, 'x.pdf', 'eng');
  return { reading, ...inspectAuthenticity({ buffer, isImage: false, reading, ...extra }) };
};

describe('Deliberately altered papers', () => {
  it('raises nothing on an ordinary PDF', async () => {
    expect((await inspect(await genuine())).hints).toEqual([]);
  });

  it('notices a value pasted in with another font', async () => {
    const forged = await pdf((d) => LINES.forEach((l) => {
      if (l.startsWith('Owner')) d.font('Helvetica').text('Owner Name: ', { continued: true }).font('Times-Bold').text('Rajesh Patil').font('Helvetica');
      else d.text(l);
    }));
    const { hints, reading } = await inspect(forged);
    expect(reading.extracted.ownerName).toBe('Rajesh Patil');
    expect(hints).toContain('The owner’s name is in a different font from the rest of the page.');
  });

  it('notices a PDF that was saved again, and never trusts a signature marker', async () => {
    const buffer = await genuine();
    const reading = await readDocument(buffer, 'x.pdf', 'eng');
    const again = Buffer.concat([buffer, Buffer.from('\nstartxref\n0\n%%EOF')]);
    expect(inspectAuthenticity({ buffer: again, isImage: false, reading }).hints.join()).toMatch(/saved again/);
    const signed = inspectAuthenticity({ buffer: Buffer.concat([again, Buffer.from('/ByteRange')]), isImage: false, reading });
    expect(signed.signed).toBe(true);
    expect(signed.hints.join()).toMatch(/check it there/);
  });

  it('reads what a person sees, and reports hidden text that says something else', async () => {
    const c = createCanvas(1240, 900);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1240, 900);
    g.fillStyle = '#000'; g.font = '46px Arial';
    ['Owner Name: Rajesh Patil', 'Survey No: 88/1'].forEach((l, i) => g.fillText(l, 70, 160 + i * 110));
    const forged = await pdf((d) => {
      d.image(c.toBuffer('image/png'), 0, 0, { width: 620 });
      d.addContent('3 Tr');
      d.text('Owner Name: Lakshmi Gowda', 40, 60);
      d.text('Survey No: 45/2 in Hebbal village, Mysuru taluk', 40, 100);
    }, { size: [620, 450], margin: 0 });
    const { reading, hints } = await inspect(forged);
    expect(reading.extracted.ownerName).toMatch(/Rajesh/);
    expect(hints.filter((h) => h.startsWith('Hidden text'))).toHaveLength(2);
  }, 60000);

  it('notices a photo editor and a date in the future', async () => {
    const reading = { extracted: extractFieldsFromText('Date: 12/03/2031'), tokens: [], spans: {} };
    const r = inspectAuthenticity({ buffer: Buffer.from('....Adobe Photoshop 25...'), isImage: true, reading, now: new Date('2026-12-15') });
    expect(r.hints).toHaveLength(2);
  });

  it('refuses PDFs that carry programs or hidden files', async () => {
    const script = await pdf((d) => { d.text('Sale deed'); d._root.data.OpenAction = d.ref({ S: 'JavaScript', JS: new String('app.alert(1)') }); d._root.data.OpenAction.end(); });
    await expect(readDocument(script, 'a.pdf', 'eng')).rejects.toThrow(/program or hidden files/);
    const attached = await pdf((d) => { d.text('Sale deed'); d.file(Buffer.from('x'), { name: 'x.exe' }); });
    await expect(readDocument(attached, 'a.pdf', 'eng')).rejects.toThrow(/program or hidden files/);
  });
});

describe('Evidence', () => {
  it('points to the exact place each fact was read', async () => {
    const buffer = await pdf((d) => { d.text('Cover page for the deed and its enclosures, issued at Mysuru'); d.addPage(); d.fontSize(14).text('Survey No: 45/2', 100, 200); });
    const r = await readDocument(buffer, 'x.pdf', 'eng');
    const { page, boxes: [[x, y, w, h]] } = r.evidence.surveyNumber;
    expect(page).toBe(2);
    // The value starts after its label, inside the line drawn at x=100, y=200 on a 612 x 792 page
    expect(x * 612).toBeGreaterThan(140);
    expect(x * 612).toBeLessThan(190);
    expect(y * 792).toBeGreaterThan(190);
    expect((y + h) * 792).toBeLessThan(225);
    expect(w * 612).toBeLessThan(40);
    expect((await renderDocumentPage(buffer, 'application/pdf', 2)).body.subarray(1, 4).toString()).toBe('PNG');
    expect(await renderDocumentPage(buffer, 'application/pdf', 3)).toBeNull();
  });

  it('gives a position and a confidence for words read from a photo', async () => {
    const c = createCanvas(1000, 300);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 300);
    g.fillStyle = '#000'; g.font = '44px Arial'; g.fillText('Survey No: 45/2', 60, 160);
    const r = await readDocument(c.toBuffer('image/png'), 'x.png', 'eng');
    expect(r.extracted.surveyNumber).toBe('45/2');
    expect(r.evidence.surveyNumber.boxes[0][0]).toBeGreaterThan(0.2);
    expect(r.evidence.surveyNumber.confidence).toBeGreaterThan(50);
  }, 60000);
});

describe('Comparing papers', () => {
  const app = { id: 'A1', seller_name: 'Lakshmi Gowda', buyer_name: 'Meera Rao', survey_number: '45/2', agreed_price_inr: 5000000 };
  const land = { id: 'L1', area: '2 acres 10 guntas' };
  const doc = (id, doc_type, extracted) => ({ id, doc_type, sha256_hash: `h${id}`, extracted: { dates: [], ...extracted }, evidence: {}, ocr_text: '' });
  const noGaps = { problems: [] };

  it('understands Karnataka land units', () => {
    expect(areaInSqft('2 acres 10 guntas')).toBe(98010);
    expect(areaInSqft('98,010 sq.ft')).toBe(98010);
    expect(extractFieldsFromText('Extent: 2 acres 10 guntas in village').area).toBe('2 acres 10 guntas');
  });

  it('says which paper disagrees, and with what', () => {
    const docs = [doc(1, 'sale_deed', { area: '98,010 sq.ft', ownerName: 'Lakshmi Gowda' }), doc(2, 'khata_rtc', { area: '2 acres', ownerName: 'L. Gowda' })];
    const row = compareDocuments(app, land, docs).find((r) => r.key === 'area');
    expect(row.status).toBe('mismatch');
    expect(row.cells.map((c) => c.status)).toEqual(['match', 'mismatch']);
    const flags = collectFlags(getDb(':memory:'), app, land, docs, noGaps);
    expect(flags).toHaveLength(1);
    expect(flags[0].text).toBe('Size does not match. The Khata / RTC says 2 acres. The buyer entered 2 acres 10 guntas, and the Sale deed says the same.');
  });

  it('gives a replaced paper a new warning, so an old explanation cannot cover it', () => {
    const db = getDb(':memory:');
    const key = (hash) => collectFlags(db, app, land, [{ ...doc(2, 'khata_rtc', { area: '2 acres' }), sha256_hash: hash }], noGaps)[0].key;
    expect(key('one')).toBe(key('one'));
    expect(key('one')).not.toBe(key('two'));
  });

  it('finds gaps in the chain of owners', () => {
    const link = (id, from_name, to_name, transfer_date) => ({ id, from_name, to_name, transfer_date, how: 'sale' });
    const good = [link(2, 'Siddappa', 'Lakshmi Gowda', '2019-03-12'), link(1, 'Government', 'Siddappa', '1974-01-01')];
    expect(examineOwnership(good, 'Lakshmi Gowda').problems).toEqual([]);
    expect(examineOwnership([good[1], link(3, 'Basavaraj', 'Lakshmi Gowda', '2019-03-12')], 'Lakshmi Gowda').problems[0].text).toMatch(/gap/);
    expect(examineOwnership(good, 'Someone Else').problems[0].text).toMatch(/last recorded owner/);
  });
});

describe('Virus scanner', () => {
  const scanner = (reply) => new Promise((resolve) => {
    const s = net.createServer((c) => { c.on('data', (d) => { if (d.subarray(-4).equals(Buffer.alloc(4))) c.end(reply); }); c.on('error', () => {}); });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
  it('passes clean files, stops infected ones, and never skips silently', async () => {
    for (const [reply, infected] of [['stream: OK\0', false], ['stream: Eicar FOUND\0', true]]) {
      const s = await scanner(reply);
      expect(await scanForMalware(Buffer.from('file'), { host: '127.0.0.1', port: s.address().port })).toEqual({ scanned: true, infected });
      s.close();
    }
    await expect(scanForMalware(Buffer.from('x'), { host: '127.0.0.1', port: 1 })).rejects.toThrow(/safety scan/);
    expect(await scanForMalware(Buffer.from('x'), { host: '' })).toEqual({ scanned: false, infected: false });
  });
});
