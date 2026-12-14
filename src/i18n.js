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
      hero_desc: 'Upload the property papers. PlotProof compares names, survey numbers, dates and prices, then an officer checks official records. You get a clear report before you pay.',
      hero_cta: 'Start a free check',
      hero_cta_2: 'See how it works',

      portal_overview: 'Overview',
      portal_applications: 'My verifications',
      portal_properties: 'Properties',
      portal_calculator: 'Stamp duty calculator',
      portal_officer: 'Review queue',
      portal_insights: 'Insights & audit',
      portal_account: 'Privacy & account'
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
      hero_desc: 'ಆಸ್ತಿಯ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ. PlotProof ಹೆಸರು, ಸರ್ವೆ ಸಂಖ್ಯೆ, ದಿನಾಂಕ ಮತ್ತು ಬೆಲೆಯನ್ನು ಹೋಲಿಸುತ್ತದೆ. ನಂತರ ನಮ್ಮ ಅಧಿಕಾರಿ ಅಧಿಕೃತ ದಾಖಲೆಗಳನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ. ಹಣ ಪಾವತಿಸುವ ಮೊದಲು ನಿಮಗೆ ಸ್ಪಷ್ಟ ವರದಿ ಸಿಗುತ್ತದೆ.',
      hero_cta: 'ಉಚಿತ ಪರಿಶೀಲನೆ ಪ್ರಾರಂಭಿಸಿ',
      hero_cta_2: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',

      portal_overview: 'ಅವಲೋಕನ',
      portal_applications: 'ನನ್ನ ಪರಿಶೀಲನೆಗಳು',
      portal_properties: 'ಆಸ್ತಿಗಳು',
      portal_calculator: 'ಮುದ್ರಾಂಕ ಶುಲ್ಕ ಲೆಕ್ಕಾಚಾರ',
      portal_officer: 'ಪರಿಶೀಲನಾ ಸರತಿ',
      portal_insights: 'ಒಳನೋಟ ಮತ್ತು ಲೆಕ್ಕಪರಿಶೋಧನೆ',
      portal_account: 'ಗೌಪ್ಯತೆ ಮತ್ತು ಖಾತೆ'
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
      hero_desc: 'संपत्ति के दस्तावेज़ अपलोड करें। PlotProof नाम, सर्वे नंबर, तारीख और कीमत का मिलान करता है। फिर हमारा अधिकारी आधिकारिक रिकॉर्ड जाँचता है। भुगतान से पहले आपको स्पष्ट रिपोर्ट मिलती है।',
      hero_cta: 'मुफ़्त जाँच शुरू करें',
      hero_cta_2: 'देखें यह कैसे काम करता है',

      portal_overview: 'अवलोकन',
      portal_applications: 'मेरी जाँचें',
      portal_properties: 'संपत्तियाँ',
      portal_calculator: 'स्टांप ड्यूटी कैलकुलेटर',
      portal_officer: 'समीक्षा कतार',
      portal_insights: 'इनसाइट्स और ऑडिट',
      portal_account: 'गोपनीयता और खाता'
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
