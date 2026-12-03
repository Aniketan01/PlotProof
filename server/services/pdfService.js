import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

function buildPdfBuffer(drawFn) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    Promise.resolve(drawFn(doc))
      .then(() => doc.end())
      .catch(reject);
  });
}

export async function generateVerificationReportPdf(application, documents = []) {
  return buildPdfBuffer((doc) => {
    doc.fontSize(18).fillColor('#064e3b').text('PlotProof — Document Verification Report');
    doc.fontSize(10).fillColor('#475569').text(`Generated: ${new Date().toISOString()}`);
    doc.moveDown();

    doc.fontSize(12).fillColor('#0f172a').text(`Application ID: ${application.id}`);
    doc.fontSize(10).text(`Survey Number: ${application.survey_number}`);
    doc.text(`Buyer: ${application.buyer_name} (${application.buyer_national_id})`);
    doc.text(`Registered Owner / Seller: ${application.seller_name}`);
    doc.text(`Decision: ${application.decision} | Confidence Score: ${application.confidence_score}%`);
    doc.text(`Fraud Risk Level: ${application.risk_level} (${application.risk_score || 0}/100)`);
    doc.moveDown();

    const breakdown = application.doc_breakdown || {};
    doc.fontSize(12).fillColor('#064e3b').text('Per-Document Breakdown');
    doc.moveDown(0.4);
    for (const [key, info] of Object.entries(breakdown)) {
      doc.fontSize(10).fillColor('#0f172a')
        .text(`• ${info.label || key}: ${info.score}% [${info.status}]${info.reason ? ` — ${info.reason}` : ''}`);
    }
    doc.moveDown();

    if (documents.length > 0) {
      doc.fontSize(12).fillColor('#064e3b').text('Extracted OCR Fields');
      doc.moveDown(0.4);
      for (const d of documents) {
        const ext = d.extracted || {};
        doc.fontSize(9).fillColor('#334155')
          .text(`${d.doc_type} (${d.file_name}): Owner=${ext.ownerName || 'N/A'}, Survey=${ext.surveyNumber || 'N/A'}, Area=${ext.area || 'N/A'}, Price=${ext.price || 'N/A'}`);
      }
      doc.moveDown();
    }

    const reasons = application.rejection_reasons || [];
    if (reasons.length > 0) {
      doc.fontSize(12).fillColor('#9f1239').text('Flags & Rejection Reasons');
      doc.moveDown(0.4);
      for (const r of reasons) {
        doc.fontSize(10).fillColor('#881337').text(`• ${r}`);
      }
    }
  });
}

export async function generateTransferCertificatePdf(cert, verifyUrl) {
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 140, margin: 1 });
  const qrBuf = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  return buildPdfBuffer((doc) => {
    doc.rect(25, 25, 545, 792).stroke('#064e3b');
    doc.fontSize(11).fillColor('#064e3b').text('GOVERNMENT OF KARNATAKA • DEPARTMENT OF REVENUE', { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(20).fillColor('#0f172a').text('DIGITAL LAND TRANSFER CERTIFICATE', { align: 'center' });
    doc.moveDown();

    doc.fontSize(11).fillColor('#334155').text(`Certificate ID: ${cert.cert_id}`);
    doc.text(`Application ID: ${cert.application_id}`);
    doc.text(`Survey Number: ${cert.survey_number}`);
    doc.text(`Previous Owner (Seller): ${cert.seller_name}`);
    doc.text(`New Registered Owner (Buyer): ${cert.buyer_name}`);
    doc.text(`Agreed Consideration: INR ${Number(cert.agreed_price_inr).toLocaleString('en-IN')}`);
    doc.text(`Stamp Duty Paid: INR ${Number(cert.stamp_duty_inr).toLocaleString('en-IN')}`);
    doc.text(`Registration Fee Paid: INR ${Number(cert.registration_fee_inr).toLocaleString('en-IN')}`);
    doc.text(`Issued At: ${cert.issued_at}`);
    doc.text(`Verification Hash: ${cert.cert_hash}`);
    doc.moveDown(1.5);

    doc.image(qrBuf, 45, doc.y, { width: 110 });
    doc.fontSize(9).fillColor('#475569').text(`Scan QR code or visit:\n${verifyUrl}`, 170, doc.y + 25);
  });
}
