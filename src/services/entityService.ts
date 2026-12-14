import { ClientCompany, EntityConstitution } from '../types';

export type CanonicalConstitution = 'Domestic Company' | 'Partnership Firm' | 'LLP' | 'Proprietorship';

export interface EntityStatutoryProfile {
  id: CanonicalConstitution;
  label: string;
  governingAct: string;
  regulatoryAuthority: string;
  itrForm: 'ITR-6' | 'ITR-5' | 'ITR-3 / ITR-4';
  panFourthLetter: 'C' | 'F' | 'P';
  baseTaxRatePct: number;
  effectiveTaxRateDescription: string;
  surchargeRules: string;
  alternateTaxMechanism: string; // e.g. MAT u/s 115JB or AMT u/s 115JC
  partnerDeductionsApplicable: boolean; // Sec 40(b)
  presumptiveTaxationAvailable: boolean; // Sec 44AD / 44ADA
  majorFilings: string[];
  auditRequirements: string;
  tds194CRate: number; // 1% for Indiv/Prop, 2% for Company/Firm/LLP
}

export function normalizeConstitution(raw?: string): CanonicalConstitution {
  if (!raw) return 'Domestic Company';
  const val = raw.toLowerCase().trim();

  if (val.includes('llp') || val.includes('limited liability partnership')) {
    return 'LLP';
  }
  if (val.includes('partnership') || val.includes('firm')) {
    return 'Partnership Firm';
  }
  if (val.includes('proprietor') || val.includes('individual') || val.includes('sole')) {
    return 'Proprietorship';
  }
  if (val.includes('company') || val.includes('ltd') || val.includes('pvt') || val.includes('private') || val.includes('public')) {
    return 'Domestic Company';
  }

  return 'Domestic Company';
}

export const ENTITY_STATUTORY_PROFILES: Record<CanonicalConstitution, EntityStatutoryProfile> = {
  'Domestic Company': {
    id: 'Domestic Company',
    label: 'Domestic Company (Pvt Ltd / Public Ltd)',
    governingAct: 'Companies Act, 2013',
    regulatoryAuthority: 'Ministry of Corporate Affairs (MCA) & ROC',
    itrForm: 'ITR-6',
    panFourthLetter: 'C',
    baseTaxRatePct: 22.0, // Section 115BAA
    effectiveTaxRateDescription: '25.168% u/s 115BAA (22% Base + 10% Surcharge + 4% Cess), or 25%/30% in Normal Regime',
    surchargeRules: 'Sec 115BAA: Flat 10%. Normal Regime: 7% (Total Income > ₹1 Cr & <= ₹10 Cr), 12% (> ₹10 Cr)',
    alternateTaxMechanism: 'Minimum Alternate Tax (MAT) u/s 115JB @ 15% on Book Profit (Exempt if opting for Sec 115BAA)',
    partnerDeductionsApplicable: false,
    presumptiveTaxationAvailable: false,
    majorFilings: [
      'MCA Form AOC-4 (Financial Statements with XBRL)',
      'MCA Form MGT-7 / MGT-7A (Annual Return)',
      'Income Tax Form ITR-6',
      'Tax Audit Form 3CA / 3CD',
      'DIR-3 KYC (Directors KYC by Sep 30)'
    ],
    auditRequirements: 'Mandatory Statutory Audit under Companies Act 2013; CARO 2020 & MCA Audit Trail (Accounts Rule 3(1))',
    tds194CRate: 2.0
  },
  'Partnership Firm': {
    id: 'Partnership Firm',
    label: 'Partnership Firm (Partnership Act 1932)',
    governingAct: 'Indian Partnership Act, 1932',
    regulatoryAuthority: 'Registrar of Firms (ROF)',
    itrForm: 'ITR-5',
    panFourthLetter: 'F',
    baseTaxRatePct: 30.0,
    effectiveTaxRateDescription: 'Flat 30% Base Tax + 12% Surcharge (if Total Income > ₹1 Cr) + 4% Health & Education Cess (Effective 31.20% or 34.944%)',
    surchargeRules: '12% if Total Income exceeds ₹1,00,00,000 (Subject to Marginal Relief)',
    alternateTaxMechanism: 'Alternate Minimum Tax (AMT) u/s 115JC @ 18.5% on Adjusted Total Income',
    partnerDeductionsApplicable: true, // Sec 40(b) Remuneration & 12% Capital Interest
    presumptiveTaxationAvailable: true, // Sec 44AD
    majorFilings: [
      'Income Tax Form ITR-5',
      'Tax Audit Form 3CB / 3CD (u/s 44AB)',
      'Partnership Deed Filing with Registrar of Firms (ROF)',
      'GSTR-1, GSTR-3B & GSTR-9 (if registered under GST)'
    ],
    auditRequirements: 'Tax Audit u/s 44AB if Business Turnover > ₹1 Cr (or ₹10 Cr if cash transactions <= 5%)',
    tds194CRate: 2.0
  },
  'LLP': {
    id: 'LLP',
    label: 'Limited Liability Partnership (LLP Act 2008)',
    governingAct: 'Limited Liability Partnership Act, 2008',
    regulatoryAuthority: 'Ministry of Corporate Affairs (MCA) & ROC',
    itrForm: 'ITR-5',
    panFourthLetter: 'F',
    baseTaxRatePct: 30.0,
    effectiveTaxRateDescription: 'Flat 30% Base Tax + 12% Surcharge (if Total Income > ₹1 Cr) + 4% Health & Education Cess (Effective 31.20% or 34.944%)',
    surchargeRules: '12% if Total Income exceeds ₹1,00,00,000 (Subject to Marginal Relief)',
    alternateTaxMechanism: 'Alternate Minimum Tax (AMT) u/s 115JC @ 18.5% on Adjusted Total Income',
    partnerDeductionsApplicable: true, // Sec 40(b) Remuneration & 12% Capital Interest
    presumptiveTaxationAvailable: true, // Sec 44AD
    majorFilings: [
      'MCA Form 11 (Annual Return — Due May 30)',
      'MCA Form 8 (Statement of Account & Solvency — Due Oct 30)',
      'Income Tax Form ITR-5',
      'Tax Audit Form 3CB / 3CD (if applicable u/s 44AB)'
    ],
    auditRequirements: 'Mandatory Audit under LLP Act if Turnover > ₹40 Lakhs or Contribution > ₹25 Lakhs; Tax Audit u/s 44AB if Turnover > ₹1 Cr / ₹10 Cr',
    tds194CRate: 2.0
  },
  'Proprietorship': {
    id: 'Proprietorship',
    label: 'Proprietary Firm (Sole Proprietorship)',
    governingAct: 'Sole Proprietorship / Indian Contract Act, 1872',
    regulatoryAuthority: 'State Commercial Taxes & MSME / Udyam',
    itrForm: 'ITR-3 / ITR-4',
    panFourthLetter: 'P',
    baseTaxRatePct: 0.0, // Graduated slab rates
    effectiveTaxRateDescription: 'New Regime u/s 115BAC (Default Slabs: 0% to 30% with 100% Rebate u/s 87A up to ₹7 Lakhs) or Old Regime Slabs',
    surchargeRules: 'New Regime: 10% (> ₹50L), 15% (> ₹1 Cr), 25% (> ₹2 Cr). Old Regime: up to 37% (> ₹5 Cr)',
    alternateTaxMechanism: 'Alternate Minimum Tax (AMT) u/s 115JC (Only under Old Regime if claiming Chapter VI-A deductions)',
    partnerDeductionsApplicable: false,
    presumptiveTaxationAvailable: true, // Sec 44AD (6%/8%) & Sec 44ADA (50%)
    majorFilings: [
      'Income Tax Form ITR-3 (Regular Books) or ITR-4 Sugam (Presumptive)',
      'Tax Audit Form 3CB / 3CD (if turnover exceeds Section 44AB limits)',
      'MSME Udyam Registration & Shop & Establishment Renewal'
    ],
    auditRequirements: 'Tax Audit u/s 44AB if Business Turnover > ₹1 Cr (or ₹10 Cr if cash transactions <= 5%) or declared profit < 6%/8%',
    tds194CRate: 1.0 // 1% for Individual / Sole Proprietor
  }
};

export function getEntityProfile(company?: ClientCompany): EntityStatutoryProfile {
  const canonical = normalizeConstitution(company?.constitution);
  return ENTITY_STATUTORY_PROFILES[canonical];
}

export function validatePanForEntity(pan: string, constitution: string): { valid: boolean; message: string } {
  const clean = (pan || '').trim().toUpperCase();
  if (clean.length !== 10) {
    return { valid: false, message: 'PAN must be exactly 10 alphanumeric characters.' };
  }
  const canonical = normalizeConstitution(constitution);
  const expectedLetter = ENTITY_STATUTORY_PROFILES[canonical].panFourthLetter;
  const fourthChar = clean[3];

  if (fourthChar !== expectedLetter) {
    return {
      valid: false,
      message: `Fourth character of PAN for ${canonical} should be '${expectedLetter}', but found '${fourthChar}'.`
    };
  }
  return { valid: true, message: `PAN 4th character '${fourthChar}' matches ${canonical}.` };
}
