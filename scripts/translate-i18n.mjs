import translate from 'google-translate-api-x';
import fs from 'node:fs';
import path from 'node:path';

export const EN_STRINGS = {
  nav_how: 'How it works',
  nav_documents: 'Documents',
  nav_verify: 'Verify certificate',
  nav_pricing: 'Stamp duty',
  nav_faq: 'FAQ',
  login: 'Log in',
  signUp: 'Get started',
  signOut: 'Sign out',
  dashboard: 'Dashboard',

  hero_badge: 'Built for Karnataka property purchases',
  hero_title_1: 'Buy property with',
  hero_title_2: 'proof, not promises.',
  hero_desc: 'Upload the seller’s documents and PlotProof checks every one of them — names, survey numbers, loans, tax and tampering — then an expert officer signs off. You get a clear answer and a QR-verified certificate.',
  hero_cta: 'Start a free check',
  hero_cta_2: 'See how it works',
  hero_go_verif: 'Go to my verifications',
  hero_chip_1: 'Encrypted & audited',
  hero_chip_2: 'English · ಕನ್ನಡ',
  hero_chip_3: 'Officer-reviewed',

  stat_1: 'documents cross-checked',
  stat_2: 'fraud signals monitored',
  stat_3: 'for automatic checks',
  stat_4: 'certificate anyone can verify',

  how_eyebrow: 'How it works',
  how_title: 'Four simple steps. No paperwork confusion.',
  how_text: 'PlotProof always shows you the one thing to do next — so first-time buyers never feel lost.',
  step_1_title: 'Upload documents',
  step_1_text: 'Add photos or PDFs of the 7 property documents. We tell you exactly what each one is and where to get it.',
  step_2_title: 'Automatic checks',
  step_2_text: 'We read every page in English or Kannada and cross-check names, survey numbers, dates and prices.',
  step_3_title: 'Expert review',
  step_3_text: 'A verification officer reviews flagged items, can ask for missing papers, and signs off.',
  step_4_title: 'Get your certificate',
  step_4_text: 'Download a report and a QR certificate your bank, lawyer or family can verify in seconds.',

  docs_eyebrow: 'What we check',
  docs_title: 'The 7 documents every property buyer needs.',
  docs_text: 'Not sure what an EC or RTC is? Tap any document to see what it is and where to get it.',
  docs_cta: 'Start checking',
  docs_what: 'What it is',
  docs_where: 'Where to get it',

  sec_eyebrow: 'Fraud protection',
  sec_title: 'Built to catch what people miss.',
  sec_text: 'Property fraud usually hides in small details. PlotProof checks them every single time.',
  feat_1_title: 'Double-sale detection',
  feat_1_text: 'Flags a survey number that is already sold or has another open application.',
  feat_2_title: 'Tamper hints',
  feat_2_text: 'Spots edited PDFs, re-used files and suspicious document metadata.',
  feat_3_title: 'Smart name matching',
  feat_3_text: '“Ramesh K.” vs “Ramesh Kumar” — we catch real mismatches without false alarms.',
  feat_4_title: 'Seller consent by OTP',
  feat_4_text: 'Nothing proceeds until the registered owner confirms the sale with a one-time code.',
  feat_5_title: 'Price sanity check',
  feat_5_text: 'Compares the agreed price against the guidance value to surface undervaluation.',
  feat_6_title: 'Complete audit trail',
  feat_6_text: 'Every upload, decision and comment is logged with time and person.',

  role_1_title: 'Buyers',
  role_1_text: 'Know the property is clean before you pay a single rupee. Track every step from your phone.',
  role_1_cta: 'Verify a property',
  role_2_title: 'Sellers',
  role_2_text: 'Confirm the sale securely with an OTP and close faster with a buyer who trusts your papers.',
  role_2_cta: 'Create seller account',
  role_3_title: 'Banks, lawyers & officers',
  role_3_text: 'Inspect documents side-by-side with OCR text, verify QR certificates and export audit reports.',
  role_3_cta: 'Officer sign in',

  calc_eyebrow: 'Karnataka rates',
  calc_title: 'Estimate your stamp duty & registration fee.',
  calc_text: 'Enter the agreed sale price and plot size. We compare against guidance value and break down every fee.',

  verify_eyebrow: 'Public verification',
  verify_title: 'Have a PlotProof certificate? Verify it here.',
  verify_text: 'Enter the certificate ID printed under the QR code — anyone can confirm it is genuine without logging in.',
  verify_btn: 'Verify',

  faq_eyebrow: 'Common questions',
  faq_title: 'Everything you might want to ask.',
  faq_1_q: 'Do I need to know anything legal to use PlotProof?',
  faq_1_a: 'No. Each document comes with a plain-language explanation and a note on where to get it. The app always shows you the single next step to take.',
  faq_2_q: 'How long does a verification take?',
  faq_2_a: 'Automatic checks finish in under a minute once documents are uploaded. If something needs a human look, an officer usually reviews it within one working day.',
  faq_3_q: 'Is my data safe?',
  faq_3_a: 'Uploads are fingerprinted (SHA-256) so they can’t be swapped later, accounts are password-protected, officers use two-factor login, and every action is recorded in an audit log.',
  faq_4_q: 'Does PlotProof register the property for me?',
  faq_4_a: 'No. PlotProof verifies documents before you pay or register. The legal registration still happens at your Sub-Registrar office — we just help you get there with confidence.',
  faq_5_q: 'What if a document is rejected?',
  faq_5_a: 'You’ll see exactly which document had a problem and why, in simple words. Upload a corrected copy for just that document — you don’t start over.',
  faq_6_q: 'Can someone check my certificate?',
  faq_6_a: 'Yes. Anyone can scan the QR code or enter the certificate ID on our Verify page to confirm it is genuine.',

  portal_overview: 'Overview',
  portal_applications: 'My verifications',
  portal_properties: 'Property records',
  portal_calculator: 'Stamp duty calculator',
  portal_officer: 'Review queue',
  portal_insights: 'Insights & audit',
  portal_help: 'Help & guide'
};

async function run() {
  const keys = Object.keys(EN_STRINGS);
  const values = keys.map((k) => EN_STRINGS[k]);
  console.log(`Translating ${keys.length} strings to Kannada (kn) using google-translate-api-x...`);

  const res = await translate(values, { from: 'en', to: 'kn' });
  const knMap = {};
  keys.forEach((k, idx) => {
    knMap[k] = res[idx]?.text || EN_STRINGS[k];
  });

  const out = `import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: ${JSON.stringify(EN_STRINGS, null, 6)}
  },
  kn: {
    translation: ${JSON.stringify(knMap, null, 6)}
  }
};

const savedLang = typeof window !== 'undefined' ? localStorage.getItem('plotproof_lang') : null;
const initialLang = savedLang === 'kn' ? 'kn' : 'en';

i18n.use(initReactI18next).init({
  resources,
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
});

export default i18n;
`;

  fs.writeFileSync(path.resolve('src/i18n.js'), out, 'utf8');
  console.log('Successfully generated src/i18n.js with EN and KN!');
}

run().catch((err) => {
  console.error('Translation failed:', err);
  process.exit(1);
});
