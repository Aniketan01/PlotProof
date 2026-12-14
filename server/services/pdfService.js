import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { DOC_LABELS } from '../../shared/propertyRules.js';

const BRAND = '#14624d';
const BRAND_DARK = '#0b2e25';
const INK = '#0f172a';
const MUTED = '#64748b';
const LINE = '#e2e8f0';
const GOLD = '#b08d2e';

const DOC_STATUS = { Verified: 'Matches', Rejected: 'Does not match', 'Needs Review': 'Needs a look' };

const inr = (n) => `INR ${Number(n || 0).toLocaleString('en-IN')}`;

/** The built-in PDF fonts have no rupee sign or curly quotes. */
const plain = (v) => String(v).replace(/₹/g, 'INR ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

function buildPdfBuffer(drawFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true, info: { Title: 'PlotProof', Author: 'PlotProof' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    Promise.resolve(drawFn(doc))
      .then(() => doc.end())
      .catch(reject);
  });
}

function header(doc, title, subtitle) {
  doc.rect(0, 0, doc.page.width, 92).fill(BRAND_DARK);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('PlotProof', 50, 30);
  doc.font('Helvetica').fontSize(9).fillColor('#a7d7c5').text('Independent property document verification', 50, 56);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#ffffff').text(title, 300, 32, { width: 245, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor('#a7d7c5').text(subtitle, 300, 50, { width: 245, align: 'right' });
  doc.y = 120;
  doc.x = 50;
}

function sectionTitle(doc, text) {
  doc.moveDown(0.8);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(BRAND).text(text.toUpperCase(), 50, doc.y, { characterSpacing: 0.6 });
  const y = doc.y + 4;
  doc.moveTo(50, y).lineTo(545, y).lineWidth(0.6).strokeColor(LINE).stroke();
  doc.y = y + 8;
}

function keyValueRows(doc, rows) {
  for (const [k, v] of rows) {
    const y = doc.y;
    doc.font('Helvetica').fontSize(9.5).fillColor(MUTED).text(k, 50, y, { width: 170 });
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(INK).text(String(v ?? '—'), 225, y, { width: 320 });
    doc.y = Math.max(doc.y, y + 14) + 3;
  }
}

function footer(doc, note) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // allow writing inside the bottom margin without a page break
    const y = doc.page.height - 60;
    doc.moveTo(50, y).lineTo(545, y).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor(MUTED)
      .text(note, 50, y + 8, { width: 495, align: 'center', lineBreak: true });
    doc.font('Helvetica').fontSize(7.5).fillColor(MUTED)
      .text(`Page ${i - range.start + 1} of ${range.count}`, 50, y + 32, { width: 495, align: 'center' });
    doc.page.margins.bottom = prevBottom;
  }
}

export async function generateVerificationReportPdf(application, documents = []) {
  return buildPdfBuffer((doc) => {
    header(doc, 'Verification Report', `Generated ${new Date().toLocaleString('en-IN')}`);

    // Summary box
    const decision = application.decision || 'Pending';
    const tone = decision === 'Approved' ? BRAND : decision === 'Rejected' ? '#be123c' : '#b45309';
    doc.roundedRect(50, doc.y, 495, 70, 8).fillAndStroke('#f8fafc', LINE);
    const top = doc.y;
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text('RESULT', 66, top + 14);
    doc.font('Helvetica-Bold').fontSize(17).fillColor(tone).text(decision, 66, top + 28);
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text('DOCUMENT MATCH', 230, top + 14);
    doc.font('Helvetica-Bold').fontSize(17).fillColor(INK).text(`${Math.round(application.confidence_score || 0)}%`, 230, top + 28);
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text('FRAUD RISK', 390, top + 14);
    doc.font('Helvetica-Bold').fontSize(17).fillColor(INK).text(`${application.risk_level || 'Low'}`, 390, top + 28);
    doc.y = top + 84;

    sectionTitle(doc, 'Application');
    keyValueRows(doc, [
      ['Application ID', application.id],
      ['Survey number', application.survey_number],
      ['Location', application.location],
      ['Property type', application.categoryLabel],
      ['Buyer', application.buyer_name],
      ['Seller (as declared by buyer)', application.seller_name],
      ['Decided by', application.decided_by ? `${application.decided_by}, ${application.decided_at} UTC` : 'Not decided yet'],
      ['Agreed price', application.agreed_price_inr ? inr(application.agreed_price_inr) : '—']
    ]);

    const breakdown = application.doc_breakdown || {};
    if (Object.keys(breakdown).length > 0) {
      sectionTitle(doc, 'Document checks');
      for (const [key, info] of Object.entries(breakdown)) {
        const y = doc.y;
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(INK).text(info.label || DOC_LABELS[key] || key, 50, y, { width: 260 });
        doc.font('Helvetica').fontSize(9.5).fillColor(info.status === 'Verified' ? BRAND : '#b45309')
          .text(`${DOC_STATUS[info.status] || info.status} · ${info.score}%`, 320, y, { width: 225, align: 'right' });
        doc.y = Math.max(doc.y, y + 13);
        if (info.reason) {
          doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(info.reason, 50, doc.y, { width: 495 });
        }
        doc.moveDown(0.35);
      }
    }

    if (documents.length > 0) {
      sectionTitle(doc, 'Details read from documents');
      for (const d of documents) {
        const ext = d.extracted || {};
        doc.font('Helvetica-Bold').fontSize(9).fillColor(INK).text(`${DOC_LABELS[d.doc_type] || d.doc_type}`, 50, doc.y);
        doc.font('Helvetica').fontSize(8.5).fillColor(MUTED)
          .text(`Owner: ${ext.ownerName || '—'}   Survey: ${ext.surveyNumber || '—'}   Area: ${ext.area || '—'}   Price: ${ext.price || '—'}`);
        doc.moveDown(0.3);
      }
    }

    if (application.ownership?.chain.length) {
      sectionTitle(doc, 'Ownership history');
      for (const l of application.ownership.chain) {
        if (doc.y > 730) doc.addPage();
        doc.font('Helvetica').fontSize(9.5).fillColor(INK).text(`${l.transfer_date}   ${l.from_name} to ${l.to_name}   (${l.how_label}${l.reference ? `, ${l.reference}` : ''})`, 50, doc.y, { width: 495 });
        doc.moveDown(0.25);
      }
    }

    const unexplained = (application.flags || []).filter((f) => !f.review);
    const explained = (application.flags || []).filter((f) => f.review);
    if (explained.length) {
      sectionTitle(doc, 'Warnings an officer looked into');
      for (const f of explained) {
        if (doc.y > 710) doc.addPage();
        doc.font('Helvetica').fontSize(9.5).fillColor(INK).text(plain(f.text), 50, doc.y, { width: 495 });
        doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(plain(`${f.review.by}: ${f.review.reason}`), 50, doc.y, { width: 495 });
        doc.moveDown(0.35);
      }
    }

    if (application.officialChecks?.length) {
      const STATUS = { pass: 'Cleared', fail: 'Problem found', na: 'Not applicable' };
      sectionTitle(doc, 'Checks made by the officer on official records');
      for (const c of application.officialChecks) {
        if (doc.y > 720) doc.addPage();
        const y = doc.y;
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(INK).text(c.label, 50, y, { width: 370 });
        const after = doc.y;
        doc.font('Helvetica').fontSize(9.5).fillColor(c.status === 'pass' ? BRAND : '#b45309').text(STATUS[c.status] || 'Not done', 425, y, { width: 120, align: 'right' });
        doc.y = after;
        const detail = [c.reference && `Ref: ${c.reference}`, c.note, c.by && `${c.by}, ${String(c.at).slice(0, 10)}`].filter(Boolean).join('  |  ');
        if (detail) doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(detail, 50, doc.y, { width: 495 });
        doc.moveDown(0.35);
      }
    }

    const reasons = application.flags ? [...(application.rejection_reasons || []).filter((r) => r.startsWith('Officer:') || r.startsWith('Certificate revoked') || r.endsWith(' missing')), ...unexplained.map((f) => f.text)] : application.rejection_reasons || [];
    if (reasons.length > 0) {
      sectionTitle(doc, 'Findings that need attention');
      for (const r of reasons) {
        doc.font('Helvetica').fontSize(9.5).fillColor('#9f1239').text(plain(`•  ${r}`), 50, doc.y, { width: 495 });
        doc.moveDown(0.2);
      }
    }

    footer(doc, 'This report is generated by PlotProof from the documents submitted. It supports, but does not replace, legal due diligence and registration at the Sub-Registrar office.');
  });
}

export async function generateTransferCertificatePdf(cert, verifyUrl) {
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 220, margin: 1, color: { dark: '#0b2e25' } });
  const qrBuf = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  return buildPdfBuffer((doc) => {
    const W = doc.page.width;
    const H = doc.page.height;
    doc.rect(22, 22, W - 44, H - 44).lineWidth(2).strokeColor(BRAND_DARK).stroke();
    doc.rect(30, 30, W - 60, H - 60).lineWidth(0.6).strokeColor(GOLD).stroke();

    doc.font('Helvetica-Bold').fontSize(13).fillColor(BRAND).text('PlotProof', 0, 70, { width: W, align: 'center', characterSpacing: 2 });
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text('INDEPENDENT PROPERTY DOCUMENT VERIFICATION', 0, 88, { width: W, align: 'center', characterSpacing: 1.2 });

    doc.font('Times-Bold').fontSize(28).fillColor(INK).text('Certificate of Verification', 0, 130, { width: W, align: 'center' });
    doc.moveTo(W / 2 - 60, 172).lineTo(W / 2 + 60, 172).lineWidth(1).strokeColor(GOLD).stroke();

    doc.font('Helvetica').fontSize(10.5).fillColor('#334155').text(
      `This is to certify that the property documents submitted for survey number ${cert.survey_number} were examined by PlotProof and compared with the official records listed in the verification report.`,
      90, 190, { width: W - 180, align: 'center', lineGap: 3 }
    );

    doc.y = 246;
    const rows = [
      ['Certificate ID', cert.cert_id],
      ['Application ID', cert.application_id],
      ['Survey number', cert.survey_number],
      ['Location', cert.location || '-'],
      ['Seller', cert.seller_name],
      ['Buyer', cert.buyer_name],
      ['Agreed consideration', inr(cert.agreed_price_inr)],
      ['Estimated stamp duty', inr(cert.stamp_duty_inr)],
      ['Estimated registration fee', inr(cert.registration_fee_inr)],
      ['Issued on', `${cert.issued_at} UTC`],
      ['Valid until', cert.expires_at ? `${cert.expires_at} UTC` : '-'],
      ['Verified by', cert.officer_name || '-']
    ];
    for (const [k, v] of rows) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(10).fillColor(MUTED).text(k, 110, y, { width: 170 });
      doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(String(v ?? '—'), 290, y, { width: 200 });
      doc.y = y + 22;
      doc.moveTo(110, doc.y - 6).lineTo(W - 110, doc.y - 6).lineWidth(0.4).strokeColor(LINE).stroke();
    }

    const qrY = doc.y + 20;
    doc.image(qrBuf, W / 2 - 55, qrY, { width: 110 });
    doc.font('Helvetica-Bold').fontSize(9).fillColor(INK).text('Scan to confirm this certificate is genuine', 0, qrY + 118, { width: W, align: 'center' });
    doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(verifyUrl, 0, qrY + 132, { width: W, align: 'center' });
    doc.font('Courier').fontSize(7.5).fillColor(MUTED).text(`Signature fingerprint ${cert.cert_hash}`, 0, qrY + 148, { width: W, align: 'center' });

    doc.font('Helvetica').fontSize(7.5).fillColor(MUTED).text(
      'PlotProof is an independent verification service. It is not a government body. This certificate is not proof of ownership, legal advice or a registered sale deed. Ownership changes only when the deed is registered at the Sub-Registrar office.',
      70, H - 95, { width: W - 140, align: 'center', height: 40 }
    );
  });
}
