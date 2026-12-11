import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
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

      portal_overview: 'Overview',
      portal_applications: 'My verifications',
      portal_properties: 'Property records',
      portal_calculator: 'Stamp duty calculator',
      portal_officer: 'Review queue',
      portal_insights: 'Insights & audit',
      portal_help: 'Help & guide'
    }
  },
  kn: {
    translation: {
      nav_how: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
      nav_documents: 'ದಾಖಲೆಗಳು',
      nav_verify: 'ಪ್ರಮಾಣಪತ್ರ ಪರಿಶೀಲಿಸಿ',
      nav_pricing: 'ಮುದ್ರಾಂಕ ಶುಲ್ಕ',
      nav_faq: 'ಪ್ರಶ್ನೆಗಳು',
      login: 'ಲಾಗಿನ್',
      signUp: 'ಪ್ರಾರಂಭಿಸಿ',
      signOut: 'ಸೈನ್ ಔಟ್',
      dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',

      hero_badge: 'ಕರ್ನಾಟಕದ ಆಸ್ತಿ ಖರೀದಿಗಾಗಿ ನಿರ್ಮಿಸಲಾಗಿದೆ',
      hero_title_1: 'ಆಸ್ತಿಯನ್ನು ಖರೀದಿಸಿ',
      hero_title_2: 'ಭರವಸೆಯಿಂದಲ್ಲ, ಪುರಾವೆಯಿಂದ.',
      hero_desc: 'ಮಾರಾಟಗಾರರ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. PlotProof ಪ್ರತಿಯೊಂದನ್ನೂ ಪರಿಶೀಲಿಸುತ್ತದೆ — ಹೆಸರು, ಸರ್ವೆ ಸಂಖ್ಯೆ, ಸಾಲ, ತೆರಿಗೆ ಮತ್ತು ತಿದ್ದುಪಡಿ — ನಂತರ ಪರಿಣಿತ ಅಧಿಕಾರಿ ಅನುಮೋದಿಸುತ್ತಾರೆ. ನಿಮಗೆ ಸ್ಪಷ್ಟ ಉತ್ತರ ಮತ್ತು QR ಪರಿಶೀಲಿತ ಪ್ರಮಾಣಪತ್ರ ಸಿಗುತ್ತದೆ.',
      hero_cta: 'ಉಚಿತ ಪರಿಶೀಲನೆ ಪ್ರಾರಂಭಿಸಿ',
      hero_cta_2: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',

      portal_overview: 'ಅವಲೋಕನ',
      portal_applications: 'ನನ್ನ ಪರಿಶೀಲನೆಗಳು',
      portal_properties: 'ಆಸ್ತಿ ದಾಖಲೆಗಳು',
      portal_calculator: 'ಮುದ್ರಾಂಕ ಶುಲ್ಕ ಲೆಕ್ಕಾಚಾರ',
      portal_officer: 'ಪರಿಶೀಲನಾ ಸರತಿ',
      portal_insights: 'ಒಳನೋಟ ಮತ್ತು ಲೆಕ್ಕಪರಿಶೋಧನೆ',
      portal_help: 'ಸಹಾಯ ಮತ್ತು ಮಾರ್ಗದರ್ಶಿ'
    }
  },
  hi: {
    translation: {
      nav_how: 'यह कैसे काम करता है',
      nav_documents: 'दस्तावेज़',
      nav_verify: 'प्रमाणपत्र जाँचें',
      nav_pricing: 'स्टांप ड्यूटी',
      nav_faq: 'सवाल-जवाब',
      login: 'लॉग इन',
      signUp: 'शुरू करें',
      signOut: 'साइन आउट',
      dashboard: 'डैशबोर्ड',

      hero_badge: 'कर्नाटक में संपत्ति खरीद के लिए बनाया गया',
      hero_title_1: 'संपत्ति खरीदें',
      hero_title_2: 'वादों पर नहीं, सबूत पर।',
      hero_desc: 'विक्रेता के दस्तावेज़ अपलोड करें। PlotProof हर दस्तावेज़ की जाँच करता है — नाम, सर्वे नंबर, कर्ज़, टैक्स और छेड़छाड़ — फिर एक विशेषज्ञ अधिकारी मंज़ूरी देता है। आपको स्पष्ट जवाब और QR-सत्यापित प्रमाणपत्र मिलता है।',
      hero_cta: 'मुफ़्त जाँच शुरू करें',
      hero_cta_2: 'देखें यह कैसे काम करता है',

      portal_overview: 'अवलोकन',
      portal_applications: 'मेरी जाँचें',
      portal_properties: 'संपत्ति रिकॉर्ड',
      portal_calculator: 'स्टांप ड्यूटी कैलकुलेटर',
      portal_officer: 'समीक्षा कतार',
      portal_insights: 'इनसाइट्स और ऑडिट',
      portal_help: 'मदद और गाइड'
    }
  }
};

const savedLang = typeof window !== 'undefined' ? localStorage.getItem('plotproof_lang') : null;

i18n.use(initReactI18next).init({
  resources,
  lng: savedLang || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
});

export default i18n;
