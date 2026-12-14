// npm run samples    makes practice papers in samples/ for trying PlotProof. Every page is marked as a sample.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../samples');
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

export function samplePaper(title, rows, { pasted = null } = {}) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 60 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.save().rotate(-35, { origin: [300, 420] }).fontSize(46).fillColor('#f0d9d6').text('SAMPLE - NOT REAL', 60, 400, { lineBreak: false }).restore();
    doc.fillColor('#8a1c14').fontSize(10).text('PRACTICE PAPER MADE FOR TESTING PLOTPROOF. NOT A REAL DOCUMENT.', 60, 50);
    doc.fillColor('#111').fontSize(20).text(title, 60, 90);
    let y = 150;
    for (const [k, v] of rows) {
      doc.font('Helvetica').fontSize(13).text(`${k}: `, 60, y, { continued: true }).font(k === pasted ? 'Times-Bold' : 'Helvetica').text(v).font('Helvetica');
      y += 34;
    }
    doc.end();
  });
}

const owner = ['Owner Name', 'Lakshmi Gowda'];
const survey = ['Survey No', '45/2'];
const size = ['Extent', '1,200 sq.ft'];
export const SAMPLES = {
  '1-buyer-id': ['Buyer ID (practice)', [['Name', 'Meera Rao'], ['PAN', 'ABCDE1234F']]],
  '2-seller-id': ['Seller ID (practice)', [['Name', 'Lakshmi Gowda'], ['PAN', 'PQRSX6789K']]],
  '3-sale-deed': ['Sale deed (practice)', [['Document No', 'SAMPLE-04521-2019'], ['Date', '2019-03-12'], owner, survey, size, ['Village', 'Hebbal, Mysuru'], ['Schedule', 'East: road. West: site 46.'], ['Witnesses', 'Two present']]],
  '4-encumbrance-certificate': ['Encumbrance Certificate (practice)', [['Certificate No', 'SAMPLE-EC-7781'], ['Issue Date', day(-6)], owner, survey, size, ['Entries found', 'Sale in 2019'], ['Mortgage', 'None recorded']]],
  '5-tax-receipt': ['Property tax receipt (practice)', [['Receipt No', 'SAMPLE-TR-3390'], ['Date', day(-20)], owner, survey, ['Status', 'Paid']]],
  '6-khata-WRONG-SIZE': ['Khata extract (practice)', [['Khata number', '118'], owner, survey, ['Extent', '1,020 sq.ft'], ['Ward', 'Hebbal'], ['Tax status', 'Paid']]],
  '6-khata-correct': ['Khata extract (practice)', [['Khata number', '118'], owner, survey, size, ['Ward', 'Hebbal'], ['Tax status', 'Paid']]],
  '7-sale-agreement': ['Sale agreement (practice)', [owner, ['Buyer', 'Meera Rao'], survey, size, ['Sale Price', 'Rs 60,00,000'], ['Date', day(-3)]]],
  'extra-sale-deed-EDITED': ['Sale deed (practice)', [['Document No', 'SAMPLE-04521-2019'], ['Date', '2019-03-12'], ['Owner Name', 'Rajesh Patil'], survey, size, ['Village', 'Hebbal, Mysuru'], ['Schedule', 'East: road. West: site 46.'], ['Witnesses', 'Two present']], { pasted: 'Owner Name' }]
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, args] of Object.entries(SAMPLES)) fs.writeFileSync(path.join(OUT, `${name}.pdf`), await samplePaper(...args));
  console.log(`Made ${Object.keys(SAMPLES).length} practice papers in ${OUT}
Add a property in the app with: house or site in another city, number 45/2, size 1,200 sq.ft, Mysuru district, owner Lakshmi Gowda.
Buyer Meera Rao, price 6000000.`);
}
