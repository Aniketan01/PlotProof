import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      brandSubtitle: 'Government of Karnataka • Dept. of Revenue',
      home: 'Home',
      landParcels: 'Land Parcels',
      requiredDocs: 'Required Documents',
      login: 'Login',
      signUp: 'Sign Up',
      signOut: 'Sign Out',
      dashboard: 'Dashboard →',
      initiateTransfer: 'Initiate Transfer',
      auditLedger: 'Audit Ledger',
      verificationStatus: 'Verification & Status',
      officerDesk: 'Officer Desk'
    }
  },
  kn: {
    translation: {
      brandSubtitle: 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ • ಕಂದಾಯ ಇಲಾಖೆ',
      home: 'ಮುಖಪುಟ',
      landParcels: 'ಭೂ ದಾಖಲೆಗಳು',
      requiredDocs: 'ಅಗತ್ಯ ದಾಖಲೆಗಳು',
      login: 'ಲಾಗಿನ್',
      signUp: 'ನೋಂದಣಿ',
      signOut: 'ಲಾಗ್ ಔಟ್',
      dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ →',
      initiateTransfer: 'ವರ್ಗಾವಣೆ ಪ್ರಾರಂಭಿಸಿ',
      auditLedger: 'ಲೆಕ್ಕಪತ್ರ ಲೆಡ್ಜರ್',
      verificationStatus: 'ಪರಿಶೀಲನೆ ಮತ್ತು ಸ್ಥಿತಿ',
      officerDesk: 'ಅಧಿಕಾರಿ ಡೆಸ್ಕ್'
    }
  },
  hi: {
    translation: {
      brandSubtitle: 'कर्नाटक सरकार • राजस्व विभाग',
      home: 'होम',
      landParcels: 'भूमि अभिलेख',
      requiredDocs: 'आवश्यक दस्तावेज़',
      login: 'लॉगिन',
      signUp: 'साइन अप',
      signOut: 'साइन आउट',
      dashboard: 'डैशबोर्ड →',
      initiateTransfer: 'हस्तांतरण शुरू करें',
      auditLedger: 'ऑडिट लेज़र',
      verificationStatus: 'सत्यापन और स्थिति',
      officerDesk: 'अधिकारी डेस्क'
    }
  }
};

i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem('plotproof_lang') || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
});

export default i18n;
