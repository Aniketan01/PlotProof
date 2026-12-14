import { hashPassword } from '../services/authService.js';

export function seedDatabase(db) {
  const userCount = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, phone, national_id, role, department, password_hash, totp_secret)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertUser.run('Anand Verma', 'anand.verma@citizen.in', '9845012345', 'IND-UID-8839-2210', 'buyer', 'Citizen Land Conveyance', hashPassword('CitizenPass@2026'), null);
    insertUser.run('Priya Nair', 'priya.nair@property.in', '9880098765', 'IND-UID-1102-8874', 'seller', 'Citizen Land Conveyance', hashPassword('SellerPass@2026'), null);
    insertUser.run('S. K. Kulkarni', 'officer@demo.plotproof.in', '9448011223', 'PP-OFF-4402', 'officer', 'PlotProof Verification Desk', hashPassword('OfficerSecure#99'), 'PLOTPROOF_OFFICER_2FA_SECRET');
  }

  const landCount = db.prepare('SELECT COUNT(*) as cnt FROM lands').get().cnt;
  if (landCount === 0) {
    const insertLand = db.prepare(`
      INSERT INTO lands (
        id, survey_number, title_deed_no, location, area, area_sqft,
        current_owner, owner_national_id, property_type, valuation,
        valuation_inr, guidance_value_inr, status, tax_clearance,
        encumbrance_free, registration_date, coordinates
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const lands = [
      [
        'LND-2024-001', 'SY-452/3A', 'TD-882910-K', 'Green Valley Sector 4, Bangalore',
        '2,400 sq.ft (5.5 Cents)', 2400, 'Arun Kumar Sharma', 'IND-UID-9281-4432',
        'Residential Plot', '₹1,20,00,000', 12000000, 11200000, 'Verified', 1, 1,
        '2021-04-12', '12.9716° N, 77.5946° E'
      ],
      [
        'LND-2024-002', 'SY-108/1B', 'TD-440192-M', 'Palm Meadows Ridge, Mysore',
        '4,800 sq.ft (11 Cents)', 4800, 'Ramesh Kumar', 'IND-UID-1102-8874',
        'Commercial Land', '₹2,60,00,000', 26000000, 24000000, 'Transfer Pending', 1, 1,
        '2019-11-20', '12.2958° N, 76.6394° E'
      ],
      [
        'LND-2024-003', 'SY-912/7', 'TD-331004-R', 'Sunrise Agro Hills, Hubli',
        '2.5 Acres (108,900 sq.ft)', 108900, 'Rajesh Patil', 'IND-UID-6571-0021',
        'Agricultural Farmland', '₹78,00,000', 7800000, 7200000, 'Verified', 1, 1,
        '2018-02-15', '15.3647° N, 75.1240° E'
      ],
      [
        'LND-2024-004', 'SY-229/4C', 'TD-774431-T', 'Coastal Bay Vista, Mangalore',
        '3,200 sq.ft (7.3 Cents)', 3200, 'Devika Menon', 'IND-UID-4309-7712',
        'Residential Villa Plot', '₹1,75,00,000', 17500000, 16500000, 'Transferred', 1, 1,
        '2024-08-10', '12.9141° N, 74.8560° E'
      ]
    ];

    for (const l of lands) insertLand.run(...l);
  }

  const txCount = db.prepare('SELECT COUNT(*) as cnt FROM transfers').get().cnt;
  if (txCount === 0) {
    const insertTx = db.prepare(`
      INSERT INTO transfers (
        transfer_id, land_id, application_id, previous_owner, new_owner,
        new_owner_national_id, transfer_date, agreed_price, stamp_duty_paid,
        registrar_office, tx_hash, status, steps_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertTx.run(
      'TX-9901-TRF', 'LND-2024-004', 'APP-2026-004', 'Vikramaditya Rao', 'Devika Menon',
      'IND-UID-4309-7712', '2024-08-10 14:32:00', '₹1,75,00,000', '₹11,55,000',
      'Mangalore Sub-Registrar Office #4', '0x8fa3...b419c8d2', 'Completed',
      JSON.stringify({ deedDrafted: true, surveyorInspected: true, encumbranceChecked: true, dutyPaid: true, registrarApproved: true })
    );
    insertTx.run(
      'TX-9902-TRF', 'LND-2024-002', 'APP-2026-003', 'Ramesh Kumar', 'Vikram Sethi',
      'IND-UID-5541-9920', '2026-10-28 11:15:22', '₹2,60,00,000', '₹17,16,000',
      'Mysore Central Registry Zone B', '0x3ec9...77d19a4f', 'Under Review',
      JSON.stringify({ deedDrafted: true, surveyorInspected: true, encumbranceChecked: true, dutyPaid: true, registrarApproved: false })
    );
  }

  const appCount = db.prepare('SELECT COUNT(*) as cnt FROM applications').get().cnt;
  if (appCount === 0) {
    const insertApp = db.prepare(`
      INSERT INTO applications (
        id, land_id, survey_number, buyer_name, buyer_national_id, buyer_email,
        seller_name, seller_phone, agreed_price_inr, status, decision,
        confidence_score, risk_level, rejection_reasons_json, doc_breakdown_json, timeline_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertDoc = db.prepare(`
      INSERT INTO application_documents (
        application_id, doc_type, file_name, ocr_lang, ocr_text,
        extracted_json, quality_json, confidence_score, status, mismatch_reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1. Valid (Approved) case
    insertApp.run(
      'APP-2026-001', 'LND-2024-001', 'SY-452/3A', 'Anand Verma', 'IND-UID-8839-2210',
      'anand.verma@citizen.in', 'Arun Kumar Sharma', '9845012345', 12000000,
      'Approved', 'Approved', 94, 'Low',
      JSON.stringify([]),
      JSON.stringify({
        buyer_id: { score: 96, status: 'Verified' },
        seller_id: { score: 95, status: 'Verified' },
        sale_deed: { score: 94, status: 'Verified' },
        ec: { score: 95, status: 'Verified' },
        tax_receipt: { score: 92, status: 'Verified' },
        khata_rtc: { score: 93, status: 'Verified' },
        sale_agreement: { score: 93, status: 'Verified' }
      }),
      JSON.stringify([
        { step: 'Submitted', done: true, at: '2026-11-28 10:00' },
        { step: 'OCR done', done: true, at: '2026-11-28 10:02' },
        { step: 'Cross-checked', done: true, at: '2026-11-28 10:03' },
        { step: 'Officer review', done: true, at: '2026-11-28 14:15' },
        { step: 'Approved', done: true, at: '2026-11-28 14:20' }
      ])
    );

    const validDocs = [
      ['buyer_id', 'anand_aadhaar.png', 'eng', 'Name: Anand Verma ID: IND-UID-8839-2210', { ownerName: 'Anand Verma' }, 96, 'Verified', null],
      ['seller_id', 'arun_aadhaar.png', 'eng', 'Name: Arun Kumar Sharma ID: IND-UID-9281-4432', { ownerName: 'Arun Kumar Sharma' }, 95, 'Verified', null],
      ['sale_deed', 'sale_deed_452.png', 'eng', 'Sale Deed Owner: Arun Kumar Sharma Survey No: SY-452/3A Area: 2400 sq.ft Price: ₹1,20,00,000 Date: 2026-11-20', { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-452/3A', area: '2400 sq.ft', price: '12000000' }, 94, 'Verified', null],
      ['ec', 'ec_cert_452.png', 'eng', 'Encumbrance Certificate Nil Survey No: SY-452/3A Date: 2026-11-25', { surveyNumber: 'SY-452/3A', dates: ['2026-11-25'] }, 95, 'Verified', null],
      ['tax_receipt', 'bbmp_tax_2026.png', 'eng', 'Tax Receipt 2026-27 Owner: Arun Kumar Sharma Survey No: SY-452/3A', { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-452/3A' }, 92, 'Verified', null],
      ['khata_rtc', 'rtc_kannada_452.png', 'eng+kan', 'RTC Pahani ಸರ್ವೆ ನಂ: SY-452/3A ಖಾತೆದಾರ: Arun Kumar Sharma 2400 sq.ft', { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-452/3A', area: '2400 sq.ft' }, 93, 'Verified', null],
      ['sale_agreement', 'agreement_452.png', 'eng', 'Sale Agreement Vendor: Arun Kumar Sharma Consideration: ₹1,20,00,000', { ownerName: 'Arun Kumar Sharma', price: '12000000' }, 93, 'Verified', null]
    ];
    for (const d of validDocs) {
      insertDoc.run('APP-2026-001', d[0], d[1], d[2], d[3], JSON.stringify(d[4]), JSON.stringify({ ok: true, warnings: [] }), d[5], d[6], d[7]);
    }

    // 2. Rejected case (missing Tax Receipt & Khata/RTC)
    insertApp.run(
      'APP-2026-002', 'LND-2024-003', 'SY-912/7', 'Kiran Hegde', 'IND-UID-7721-9011',
      'kiran.hegde@citizen.in', 'Rajesh Patil', '9845099887', 7800000,
      'Rejected', 'Rejected', 42, 'High',
      JSON.stringify(['Tax receipt missing', 'Khata / RTC missing', 'Owner name mismatch on Sale Deed (45% match)']),
      JSON.stringify({
        buyer_id: { score: 90, status: 'Verified' },
        seller_id: { score: 85, status: 'Verified' },
        sale_deed: { score: 45, status: 'Rejected' },
        ec: { score: 75, status: 'Needs Review' },
        tax_receipt: { score: 0, status: 'Missing' },
        khata_rtc: { score: 0, status: 'Missing' },
        sale_agreement: { score: 0, status: 'Missing' }
      }),
      JSON.stringify([
        { step: 'Submitted', done: true, at: '2026-11-29 09:10' },
        { step: 'OCR done', done: true, at: '2026-11-29 09:12' },
        { step: 'Cross-checked', done: true, at: '2026-11-29 09:13' },
        { step: 'Officer review', done: true, at: '2026-11-29 11:00' },
        { step: 'Rejected', done: true, at: '2026-11-29 11:05' }
      ])
    );

    insertDoc.run('APP-2026-002', 'buyer_id', 'kiran_id.png', 'eng', 'Name: Kiran Hegde', JSON.stringify({ ownerName: 'Kiran Hegde' }), JSON.stringify({ ok: true, warnings: [] }), 90, 'Verified', null);
    insertDoc.run('APP-2026-002', 'sale_deed', 'deed_912.png', 'eng', 'Owner: Rakesh Gowda Survey No: SY-912/7', JSON.stringify({ ownerName: 'Rakesh Gowda', surveyNumber: 'SY-912/7' }), JSON.stringify({ ok: false, warnings: ['Low sharpness (blurry)'] }), 45, 'Rejected', 'Owner name mismatch: 45% match');

    // 3. Mismatch / Fuzzy Match case ("Ramesh K." vs "Ramesh Kumar")
    insertApp.run(
      'APP-2026-003', 'LND-2024-002', 'SY-108/1B', 'Vikram Sethi', 'IND-UID-5541-9920',
      'vikram.sethi@citizen.in', 'Ramesh Kumar', '9880098765', 26000000,
      'Needs Review', 'Needs Review', 79, 'Medium',
      JSON.stringify(['Owner name partial fuzzy match: "Ramesh K." vs "Ramesh Kumar" (82% match)', 'Missing Sale Agreement']),
      JSON.stringify({
        buyer_id: { score: 92, status: 'Verified' },
        seller_id: { score: 82, status: 'Verified' },
        sale_deed: { score: 85, status: 'Verified' },
        ec: { score: 88, status: 'Verified' },
        tax_receipt: { score: 84, status: 'Verified' },
        khata_rtc: { score: 82, status: 'Needs Review' },
        sale_agreement: { score: 40, status: 'Missing' }
      }),
      JSON.stringify([
        { step: 'Submitted', done: true, at: '2026-12-01 11:00' },
        { step: 'OCR done', done: true, at: '2026-12-01 11:03' },
        { step: 'Cross-checked', done: true, at: '2026-12-01 11:04' },
        { step: 'Officer review', done: false, at: null },
        { step: 'Approved', done: false, at: null }
      ])
    );

    insertDoc.run('APP-2026-003', 'seller_id', 'ramesh_k_id.png', 'eng', 'Name: Ramesh K. ID: IND-UID-1102-8874', JSON.stringify({ ownerName: 'Ramesh K.' }), JSON.stringify({ ok: true, warnings: [] }), 82, 'Verified', 'Fuzzy initial match (82%)');
    insertDoc.run('APP-2026-003', 'khata_rtc', 'rtc_108.png', 'eng+kan', 'Survey No: SY-108/1B Owner: Ramesh K. Area: 4800 sq.ft', JSON.stringify({ ownerName: 'Ramesh K.', surveyNumber: 'SY-108/1B', area: '4800 sq.ft' }), JSON.stringify({ ok: true, warnings: [] }), 82, 'Needs Review', 'Fuzzy initial match (82%)');

    // 4. Duplicate-sale case (SY-229/4C already Transferred)
    insertApp.run(
      'APP-2026-004', 'LND-2024-004', 'SY-229/4C', 'Meera Joshi', 'IND-UID-3319-1122',
      'meera.joshi@citizen.in', 'Devika Menon', '9845077112', 17500000,
      'Rejected', 'Rejected', 51, 'High',
      JSON.stringify(['Duplicate sale detected: Survey number SY-229/4C already transferred']),
      JSON.stringify({
        buyer_id: { score: 90, status: 'Verified' },
        seller_id: { score: 88, status: 'Verified' },
        sale_deed: { score: 30, status: 'Rejected' },
        ec: { score: 30, status: 'Rejected' },
        tax_receipt: { score: 60, status: 'Needs Review' },
        khata_rtc: { score: 60, status: 'Needs Review' },
        sale_agreement: { score: 0, status: 'Missing' }
      }),
      JSON.stringify([
        { step: 'Submitted', done: true, at: '2026-12-02 15:00' },
        { step: 'OCR done', done: true, at: '2026-12-02 15:02' },
        { step: 'Cross-checked', done: true, at: '2026-12-02 15:03' },
        { step: 'Officer review', done: true, at: '2026-12-02 16:00' },
        { step: 'Rejected', done: true, at: '2026-12-02 16:05' }
      ])
    );
    db.prepare("UPDATE applications SET seller_consent = 1 WHERE id IN ('APP-2026-001', 'APP-2026-003')").run();
  }

  const certCount = db.prepare('SELECT COUNT(*) as cnt FROM certificates').get().cnt;
  if (certCount === 0) {
    db.prepare(`
      INSERT INTO certificates (
        cert_id, application_id, survey_number, buyer_name, seller_name,
        agreed_price_inr, stamp_duty_inr, registration_fee_inr, cert_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'CERT-2026-001', 'APP-2026-001', 'SY-452/3A', 'Anand Verma', 'Arun Kumar Sharma',
      12000000, 672000, 240000, '0x94a7c2e1f8b304d5a6c7e8f90123456789abcdef'
    );
  }

  // Keep sample records in step with the newer columns
  db.prepare("UPDATE users SET phone_verified = 1 WHERE email IN ('anand.verma@citizen.in', 'priya.nair@property.in')").run();
  db.prepare('UPDATE applications SET buyer_user_id = (SELECT id FROM users WHERE users.email = applications.buyer_email) WHERE buyer_user_id IS NULL').run();
  const place = db.prepare('UPDATE lands SET category = ?, district = ? WHERE id = ? AND category IS NULL');
  place.run('bengaluru', 'Bengaluru Urban', 'LND-2024-001');
  place.run('city', 'Mysuru', 'LND-2024-002');
  place.run('agricultural', 'Dharwad', 'LND-2024-003');
  place.run('city', 'Dakshina Kannada', 'LND-2024-004');
  db.prepare("UPDATE applications SET auto_result = CASE decision WHEN 'Approved' THEN 'Passed' WHEN 'Rejected' THEN 'Issues' ELSE 'Review' END WHERE auto_result IS NULL AND decision != 'Pending' AND id IN ('APP-2026-001', 'APP-2026-002', 'APP-2026-003', 'APP-2026-004')").run();
  db.prepare("INSERT INTO consents (user_id, notice_version) SELECT id, 'demo' FROM users WHERE email IN ('anand.verma@citizen.in', 'priya.nair@property.in') AND id NOT IN (SELECT user_id FROM consents)").run();
}
