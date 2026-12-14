import {
  ChallanMajorHead,
  ChallanNatureType,
  ChallanVerificationStatus,
  TDSChallan281,
  TDSRecord
} from '../types';

export interface BSRBankInfo {
  bsrCode: string;
  bankName: string;
  branchCity: string;
  rbiAuthorized: boolean;
}

export const BSR_BANK_DIRECTORY: Record<string, BSRBankInfo> = {
  '0210088': { bsrCode: '0210088', bankName: 'HDFC Bank Ltd', branchCity: 'Mumbai — Fort Treasury Branch', rbiAuthorized: true },
  '0002480': { bsrCode: '0002480', bankName: 'State Bank of India', branchCity: 'Mumbai — Main Corporate Treasury', rbiAuthorized: true },
  '0300012': { bsrCode: '0300012', bankName: 'ICICI Bank Ltd', branchCity: 'Mumbai — BKC Corporate Clearing', rbiAuthorized: true },
  '0510002': { bsrCode: '0510002', bankName: 'Axis Bank Ltd', branchCity: 'Pune — Bund Garden Branch', rbiAuthorized: true },
  '0220015': { bsrCode: '0220015', bankName: 'Kotak Mahindra Bank', branchCity: 'Mumbai — Nariman Point', rbiAuthorized: true },
  '0240010': { bsrCode: '0240010', bankName: 'Bank of Baroda', branchCity: 'Bengaluru — MG Road Clearing', rbiAuthorized: true },
  '0280001': { bsrCode: '0280001', bankName: 'Punjab National Bank', branchCity: 'New Delhi — Sansad Marg', rbiAuthorized: true },
  '0250004': { bsrCode: '0250004', bankName: 'Canara Bank', branchCity: 'Bengaluru — Town Hall', rbiAuthorized: true },
  '0290005': { bsrCode: '0290005', bankName: 'Union Bank of India', branchCity: 'Mumbai — Samachar Marg', rbiAuthorized: true }
};

const BANK_PREFIX_MAP: Array<{ prefix: string; bank: string }> = [
  { prefix: '000', bank: 'State Bank of India (OLTAS Clearing)' },
  { prefix: '021', bank: 'HDFC Bank Ltd (Authorized Agency Bank)' },
  { prefix: '022', bank: 'Kotak Mahindra Bank (Authorized Agency Bank)' },
  { prefix: '024', bank: 'Bank of Baroda (Authorized Agency Bank)' },
  { prefix: '025', bank: 'Canara Bank (Authorized Agency Bank)' },
  { prefix: '028', bank: 'Punjab National Bank (Authorized Agency Bank)' },
  { prefix: '029', bank: 'Union Bank of India (Authorized Agency Bank)' },
  { prefix: '030', bank: 'ICICI Bank Ltd (Authorized Agency Bank)' },
  { prefix: '051', bank: 'Axis Bank Ltd (Authorized Agency Bank)' }
];

export interface Challan281SectionMeta {
  section: string;
  oltasCode: string;
  nature: ChallanNatureType;
  label: string;
}

export const CHALLAN_281_SECTIONS: Challan281SectionMeta[] = [
  { section: '192', oltasCode: '92A', nature: 'TDS', label: 'Sec 192 — Salary TDS (Corporate / Govt / Other Employees)' },
  { section: '194A', oltasCode: '94A', nature: 'TDS', label: 'Sec 194A — Interest other than Securities' },
  { section: '194C', oltasCode: '94C', nature: 'TDS', label: 'Sec 194C — Payments to Contractors & Sub-Contractors' },
  { section: '194H', oltasCode: '94H', nature: 'TDS', label: 'Sec 194H — Commission or Brokerage' },
  { section: '194I', oltasCode: '94I', nature: 'TDS', label: 'Sec 194I — Rent (Land, Building, Plant & Machinery)' },
  { section: '194J', oltasCode: '94J', nature: 'TDS', label: 'Sec 194J — Fees for Professional or Technical Services' },
  { section: '194Q', oltasCode: '94Q', nature: 'TDS', label: 'Sec 194Q — Purchase of Goods (> ₹50 Lakhs)' },
  { section: '195', oltasCode: '195', nature: 'TDS', label: 'Sec 195 — Payments to Non-Residents / Foreign Entities' },
  { section: '206C(1H)', oltasCode: '6CR', nature: 'TCS', label: 'Sec 206C(1H) — TCS on Sale of Goods / Scrap / Minerals' },
  { section: '206C(1F)', oltasCode: '6CA', nature: 'TCS', label: 'Sec 206C(1F) — TCS on Motor Vehicles / Overseas Tour' }
];

export function detectMajorHeadFromPan(pan?: string): ChallanMajorHead {
  const clean = (pan || '').trim().toUpperCase();
  // 4th character of PAN: 'C' denotes Company (Corporate Deductee -> Major Head 0020)
  if (clean.length >= 4 && clean[3] === 'C') {
    return '0020';
  }
  return '0021';
}

export function getOltasCodeForSection(section: string): { oltasCode: string; nature: ChallanNatureType } {
  const normalized = section.replace(/_(Land|Machinery)$/i, '').trim();
  const match = CHALLAN_281_SECTIONS.find(
    (s) => s.section.toLowerCase() === normalized.toLowerCase()
  );
  if (match) {
    return { oltasCode: match.oltasCode, nature: match.nature };
  }
  if (normalized.startsWith('206C')) {
    return { oltasCode: '6CR', nature: 'TCS' };
  }
  return { oltasCode: normalized.replace(/^1/, ''), nature: 'TDS' };
}

export function getChallanDueDate(deductionMonth: string): string {
  // deductionMonth: YYYY-MM
  const parts = deductionMonth.split('-').map(Number);
  const year = parts[0] || 2026;
  const month = parts[1] || 8; // 1..12

  // March TDS (month === 3) is due April 30; all other months due 7th of following month
  if (month === 3) {
    return `${year}-04-30`;
  }
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-07`;
}

export interface BSRValidationResult {
  valid: boolean;
  normalized: string;
  bankName: string;
  branchCity: string;
  rbiAuthorized: boolean;
  message: string;
}

export function validateBSRCode(bsrInput?: string): BSRValidationResult {
  const clean = (bsrInput || '').trim();
  if (!clean) {
    return {
      valid: false,
      normalized: '',
      bankName: 'Not Provided',
      branchCity: 'Pending Bank Deposit',
      rbiAuthorized: false,
      message: '7-digit BSR code is required from bank challan counterfoil.'
    };
  }

  if (!/^\d{7}$/.test(clean)) {
    return {
      valid: false,
      normalized: clean,
      bankName: 'Unrecognized BSR Format',
      branchCity: 'Must be exactly 7 numeric digits',
      rbiAuthorized: false,
      message: 'Invalid BSR code: RBI/OLTAS BSR codes must be exactly 7 numeric digits (e.g. 0210088).'
    };
  }

  const exact = BSR_BANK_DIRECTORY[clean];
  if (exact) {
    return {
      valid: true,
      normalized: clean,
      bankName: exact.bankName,
      branchCity: exact.branchCity,
      rbiAuthorized: exact.rbiAuthorized,
      message: `Verified ${exact.bankName} (${exact.branchCity}).`
    };
  }

  const prefixMatch = BANK_PREFIX_MAP.find((p) => clean.startsWith(p.prefix));
  return {
    valid: true,
    normalized: clean,
    bankName: prefixMatch ? prefixMatch.bank : 'RBI Authorized Collecting Bank Branch',
    branchCity: `Branch Code ${clean.slice(3)}`,
    rbiAuthorized: true,
    message: `Valid 7-digit OLTAS BSR code (${prefixMatch ? prefixMatch.bank : 'Collecting Bank'}).`
  };
}

export interface CINCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface Challan281VerificationResult {
  status: ChallanVerificationStatus;
  cinComposite: string;
  bsrResult: BSRValidationResult;
  serialValid: boolean;
  dateValid: boolean;
  isLateDeposit: boolean;
  monthsDelayed: number;
  estimatedInterest201_1A: number;
  checks: CINCheckItem[];
}

export function calculateInterest201_1A(
  baseTaxAmount: number,
  dueDateStr: string,
  depositDateStr?: string
): { isLateDeposit: boolean; monthsDelayed: number; estimatedInterest: number } {
  if (!depositDateStr || !dueDateStr || baseTaxAmount <= 0) {
    return { isLateDeposit: false, monthsDelayed: 0, estimatedInterest: 0 };
  }
  const due = new Date(`${dueDateStr}T00:00:00Z`);
  const dep = new Date(`${depositDateStr}T00:00:00Z`);
  if (Number.isNaN(due.getTime()) || Number.isNaN(dep.getTime()) || dep <= due) {
    return { isLateDeposit: false, monthsDelayed: 0, estimatedInterest: 0 };
  }

  // Under Sec 201(1A)(ii): 1.5% for every month or part of a month from date of deduction to deposit
  const monthDiff =
    (dep.getUTCFullYear() - due.getUTCFullYear()) * 12 +
    (dep.getUTCMonth() - due.getUTCMonth());
  const monthsDelayed = Math.max(1, monthDiff + (dep.getUTCDate() > due.getUTCDate() ? 1 : 0));
  const estimatedInterest = Math.round(baseTaxAmount * 0.015 * monthsDelayed);
  return { isLateDeposit: true, monthsDelayed, estimatedInterest };
}

export function verifyChallan281BSRAndCIN(
  challan: Pick<
    TDSChallan281,
    'bsrCode' | 'challanSerialNo' | 'depositDate' | 'dueDate' | 'majorHead' | 'minorHead' | 'taxAmount' | 'totalAmount'
  >
): Challan281VerificationResult {
  const bsrResult = validateBSRCode(challan.bsrCode);
  const serial = (challan.challanSerialNo || '').trim().toUpperCase();
  const depDate = (challan.depositDate || '').trim();

  const isOltasFiveDigit = /^\d{5}$/.test(serial);
  const isEPayTaxCRN = /^[A-Z0-9]{6,20}$/.test(serial);
  const serialValid = isOltasFiveDigit || isEPayTaxCRN;

  const parsedDate = depDate ? new Date(`${depDate}T00:00:00Z`) : null;
  const dateValid = Boolean(depDate && /^\d{4}-\d{2}-\d{2}$/.test(depDate) && parsedDate && !Number.isNaN(parsedDate.getTime()));

  const { isLateDeposit, monthsDelayed, estimatedInterest } = calculateInterest201_1A(
    challan.taxAmount,
    challan.dueDate,
    dateValid ? depDate : undefined
  );

  const headValid =
    (challan.majorHead === '0020' || challan.majorHead === '0021') &&
    (challan.minorHead === '200' || challan.minorHead === '400');

  const amountValid = challan.totalAmount > 0 && challan.taxAmount >= 0;

  const compactDate = dateValid ? depDate.replace(/-/g, '') : 'PENDING';
  const cinComposite =
    bsrResult.valid && dateValid && serialValid
      ? `${bsrResult.normalized}-${compactDate}-${serial}`
      : 'PENDING-CIN';

  const checks: CINCheckItem[] = [
    {
      id: 'bsr',
      label: '7-Digit RBI/OLTAS BSR Code',
      passed: bsrResult.valid,
      detail: bsrResult.message
    },
    {
      id: 'serial',
      label: 'Challan Serial No. / CIN Format',
      passed: serialValid,
      detail: isOltasFiveDigit
        ? `Valid 5-digit OLTAS Challan Serial #${serial}.`
        : isEPayTaxCRN
        ? `Valid e-Pay Tax 2.0 CIN/CRN reference #${serial}.`
        : 'Must be a 5-digit OLTAS serial (e.g. 88491) or valid e-Pay Tax CRN.'
    },
    {
      id: 'date',
      label: 'Deposit Tender Date & Due Date Check',
      passed: dateValid,
      detail: !dateValid
        ? 'Deposit date (YYYY-MM-DD) missing.'
        : isLateDeposit
        ? `Deposited on ${depDate} (${monthsDelayed} month(s) past due date ${challan.dueDate}; Sec 201(1A) interest est. ₹${estimatedInterest.toLocaleString('en-IN')}).`
        : `Deposited timely on ${depDate} (within due date ${challan.dueDate}).`
    },
    {
      id: 'heads',
      label: 'Major Head (0020/0021) & Minor Head (200/400)',
      passed: headValid,
      detail: `Major Head ${challan.majorHead} (${challan.majorHead === '0020' ? 'Company Deductees' : 'Non-Company Deductees'}) · Minor Head ${challan.minorHead}.`
    },
    {
      id: 'amount',
      label: 'Positive Challan Amount Validation',
      passed: amountValid,
      detail: amountValid
        ? `Total Challan Value ₹${challan.totalAmount.toLocaleString('en-IN')} verified.`
        : 'Challan total amount must be greater than zero.'
    }
  ];

  let status: ChallanVerificationStatus = 'Pending Deposit';
  if (!bsrResult.normalized && !serial && !depDate) {
    status = 'Pending Deposit';
  } else if (bsrResult.valid && serialValid && dateValid && headValid && amountValid) {
    status = 'Verified';
  } else {
    status = 'Format Warning';
  }

  return {
    status,
    cinComposite,
    bsrResult,
    serialValid,
    dateValid,
    isLateDeposit,
    monthsDelayed,
    estimatedInterest201_1A: estimatedInterest,
    checks
  };
}

export function buildChallanDraftFromPendingRecords(
  records: TDSRecord[],
  tan: string,
  companyId: string,
  financialYear: string,
  assessmentYear: string,
  majorHead: ChallanMajorHead
): Omit<TDSChallan281, 'id' | 'createdAt'> {
  const first = records[0];
  const baseTax = records.reduce((sum, r) => sum + (r.tdsAmount || 0), 0);
  const surcharge = records.reduce((sum, r) => sum + (r.surcharge || 0), 0);
  const cess = records.reduce((sum, r) => sum + (r.cess || 0), 0);
  const section = first ? first.section.replace(/_(Land|Machinery)$/i, '') : '194J';
  const { oltasCode, nature } = getOltasCodeForSection(section);
  const deductionMonth = first ? first.paymentDate.slice(0, 7) : '2026-08';
  const dueDate = getChallanDueDate(deductionMonth);

  return {
    companyId,
    challanRefNo: `ITNS281-${Date.now().toString().slice(-6)}`,
    deductorTan: tan,
    assessmentYear,
    financialYear,
    quarter: first?.quarter || 'Q2',
    deductionMonth,
    natureType: nature,
    majorHead,
    minorHead: first?.minorHead || '200',
    section,
    oltasSectionCode: oltasCode,
    taxAmount: baseTax,
    surcharge,
    educationCess: cess,
    interest: 0,
    penaltyOrFee: 0,
    totalAmount: baseTax + surcharge + cess,
    paymentMode: 'Net Banking (e-Pay Tax 2.0)',
    dueDate,
    verificationStatus: 'Pending Deposit',
    linkedRecordIds: records.map((r) => r.id),
    remarks: `Auto-compiled from ${records.length} pending TDS register entry(ies)`
  };
}
