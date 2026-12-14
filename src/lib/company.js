/**
 * Real company details, shown on the privacy, terms and contact pages.
 * Fill in every value before launch. Never invent them: they are legal statements.
 */
export const COMPANY = {
  legalName: '',
  cin: '',
  address: '',
  grievanceOfficer: '',
  grievanceEmail: '',
  phone: ''
};

export const missingCompanyDetails = () => Object.values(COMPANY).some((v) => !v);
