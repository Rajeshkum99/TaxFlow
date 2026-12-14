export type UserRole = 'admin_ca' | 'tax_auditor' | 'accountant' | 'client_viewer';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string;
  membershipNo?: string; // e.g., ICAI Membership No for CAs
  firmName?: string;
}

export type EntityConstitution = 
  | 'Domestic Company'
  | 'Partnership Firm'
  | 'LLP'
  | 'Proprietorship'
  | 'Sole Proprietorship'
  | 'Pvt Ltd'
  | 'Public Ltd';

export interface ClientCompany {
  id: string;
  name: string;
  tradeName?: string;
  gstin: string;
  pan: string;
  tan: string;
  state: string;
  stateCode: string;
  constitution: EntityConstitution | string;
  financialYear: string; // e.g. "2025-26"
  assessmentYear: string; // e.g. "2026-27"
  turnoverCategory?: 'below_5cr' | 'above_5cr';
  turnoverLastFY?: number;
  eInvoicingApplicable: boolean;
  address?: string;
  phone?: string;
  email?: string;
  isCompositionScheme?: boolean;

  // Specific Statutory Identifiers for the 4 Entity Types
  cin?: string; // Corporate Identification Number for Domestic Companies (e.g. U72200MH2021PTC123456)
  llpin?: string; // LLP Identification Number for LLPs (e.g. AAB-5678)
  rofRegNo?: string; // Registrar of Firms Registration No. for Partnership Firms
  proprietorName?: string; // Proprietor Legal Name for Proprietary Firms
  udyamRegNo?: string; // MSME Udyam Registration No.
  partnerCount?: number; // Number of Partners / Designated Partners
  corporateTaxRegime?: '115BAA_22' | 'Normal_25' | 'Normal_30';
  isOpted115BAA?: boolean; // Whether opted for concessional 22% rate u/s 115BAA
  partnershipAgreementDate?: string; // Date of Partnership Deed / LLP Agreement
}

export type VoucherType = 'sales' | 'purchase' | 'payment' | 'receipt' | 'journal' | 'contra';

export interface InvoiceItem {
  id: string;
  description: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  rate: number;
  discount: number;
  taxableValue: number;
  gstRate: number; // e.g. 18 for 18%
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalAmount: number;
}

export interface Voucher {
  id: string;
  companyId: string;
  voucherNumber: string;
  voucherType: VoucherType;
  date: string;
  partyName: string;
  partyGstin?: string;
  partyPan?: string;
  partyState?: string;
  partyStateCode?: string;
  isInterState: boolean;
  items: InvoiceItem[];
  subtotal: number;
  totalTax: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  cessTotal: number;
  grandTotal: number;
  
  // TDS Details if applicable
  tdsApplicable: boolean;
  tdsSection?: string; // e.g. "194C", "194J", "194I", "194Q"
  tdsRate?: number;
  tdsAmount?: number;
  netPayableReceivable: number;

  // Accounting Ledger linkage
  debitAccount: string;
  creditAccount: string;
  narration: string;
  status: 'draft' | 'posted' | 'reconciled' | 'cancelled';
  itcEligibility?: 'eligible' | 'ineligible_17_5' | 'capital_goods' | 'exempt';
  createdAt: string;
  createdBy: string;
  lastModifiedBy?: string;
}

export interface AccountLedger {
  id: string;
  code: string;
  name: string;
  group: 'Current Assets' | 'Fixed Assets' | 'Current Liabilities' | 'Direct Expenses' | 'Indirect Expenses' | 'Sales Accounts' | 'Purchase Accounts' | 'Duties & Taxes' | 'Capital Account' | 'Bank Accounts' | 'Sundry Debtors' | 'Sundry Creditors' | string;
  openingBalance: number;
  balanceType: 'Dr' | 'Cr';
  currentBalance: number;
  closingBalanceType: 'Dr' | 'Cr';
}

export interface GSTR1Summary {
  financialYear: string;
  returnPeriod: string; // e.g. "Jul 2026"
  b2bInvoicesCount: number;
  b2bTaxableValue: number;
  b2bTotalTax: number;
  b2csTaxableValue: number;
  b2csTotalTax: number;
  cdnrTaxableValue: number;
  cdnrTotalTax: number;
  hsnSummaryCount: number;
  totalOutwardTaxable: number;
  totalCGST: number;
  totalSGST: number;
  totalIGST: number;
  totalInvoiceValue: number;
  filingStatus: 'Pending' | 'Ready to File' | 'Filed' | 'Acknowledged';
  arn?: string;
  filedDate?: string;
}

export interface GSTR3BSummary {
  financialYear: string;
  returnPeriod: string;
  // Outward Taxable Supplies (Table 3.1)
  outwardTaxableValue: number;
  outwardIGST: number;
  outwardCGST: number;
  outwardSGST: number;
  outwardCess: number;
  // Eligible ITC (Table 4)
  itcIGST: number;
  itcCGST: number;
  itcSGST: number;
  itcCess: number;
  // Tax Payable in Cash (Table 6.1)
  taxPayableCashIGST: number;
  taxPayableCashCGST: number;
  taxPayableCashSGST: number;
  interestAndLateFee: number;
  filingStatus: 'Pending' | 'Computation Ready' | 'Challan Generated' | 'Filed';
  challanNumber?: string;
  filingArn?: string;
}

export type GSTR2BInvoiceType = 'B2B' | 'CDNR' | 'ISD' | 'IMPG';

export interface GSTR2BEntry {
  id: string;
  companyId: string;
  returnPeriod: string; // e.g. "July 2026"
  supplierGstin: string;
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string; // YYYY-MM-DD
  invoiceType: GSTR2BInvoiceType;
  placeOfSupply: string; // State code e.g. "27"
  reverseCharge: 'Y' | 'N';
  taxableValue: number;
  igstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  cessAmount: number;
  totalTax: number;
  invoiceValue: number;
  itcAvailability: 'Available' | 'Not Available' | 'Partial';
  gstr1FilingStatus: 'Filed' | 'Not Filed' | 'Submitted';
  gstr1FilingDate?: string;
  reasonNotAvailable?: string;
  source?: 'Portal Sync' | 'JSON Upload' | 'Manual Entry';
}

export type ReconciliationStatus =
  | 'Exact Match'
  | 'Matched (Within Tolerance)'
  | 'Value / Tax Mismatch'
  | 'Tax Head Mismatch (IGST vs CGST/SGST)'
  | 'Date / Invoice # Mismatch'
  | 'Missing in GSTR-2B (Books Only)'
  | 'Missing in Books (2B Only)'
  | 'Ineligible ITC u/s 17(5)';

export type ITCClaimDecision =
  | 'Claim Full ITC'
  | 'Claim as per 2B (Lower)'
  | 'Hold / Defer ITC (Rule 36(4))'
  | 'Ineligible / Reverse ITC'
  | 'Accept & Book in Register';

export type DiscrepancySeverity = 'critical' | 'warning' | 'info';

export interface GSTR2BDiscrepancyFlag {
  code:
    | 'DISC_MISSING_2B'
    | 'DISC_MISSING_BOOKS'
    | 'DISC_TAX_EXCESS_BOOKS'
    | 'DISC_TAX_EXCESS_2B'
    | 'DISC_TAXABLE_DIFF'
    | 'DISC_HEAD_MISMATCH'
    | 'DISC_DATE_MISMATCH'
    | 'DISC_INV_FORMAT'
    | 'DISC_SEC_17_5'
    | 'DISC_2B_NOT_AVAILABLE'
    | 'DISC_RCM'
    | 'DISC_TOLERANCE_OK';
  severity: DiscrepancySeverity;
  label: string;
  description: string;
}

export interface ReconciliationResolution {
  pairKey: string;
  companyId: string;
  decision: ITCClaimDecision;
  remarks?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface GSTR2BReconResultRow {
  pairKey: string;
  status: ReconciliationStatus;
  booksVoucher?: Voucher;
  gstr2bEntry?: GSTR2BEntry;
  supplierGstin: string;
  supplierName: string;
  invoiceNumber: string;
  gstr2bInvoiceNumber?: string;
  invoiceDate: string;
  gstr2bInvoiceDate?: string;
  booksTaxable: number;
  gstr2bTaxable: number;
  booksTax: number;
  gstr2bTax: number;
  booksIGST: number;
  booksCGST: number;
  booksSGST: number;
  gstr2bIGST: number;
  gstr2bCGST: number;
  gstr2bSGST: number;
  taxableDifference: number;
  taxDifference: number; // booksTax - gstr2bTax
  flags: GSTR2BDiscrepancyFlag[];
  hasCriticalFlag: boolean;
  hasWarningFlag: boolean;
  recommendedDecision: ITCClaimDecision;
  selectedDecision: ITCClaimDecision;
  isOverridden: boolean;
  claimableIGST: number;
  claimableCGST: number;
  claimableSGST: number;
  claimableCess: number;
  claimableITCTotal: number;
  deferredITCTotal: number;
  ineligibleITCTotal: number;
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface GSTR2BVendorSummary {
  supplierGstin: string;
  supplierName: string;
  totalInvoices: number;
  matchedCount: number;
  mismatchCount: number;
  missingIn2BCount: number;
  missingInBooksCount: number;
  booksTax: number;
  gstr2bTax: number;
  claimableITC: number;
  atRiskITC: number;
  netTaxVariance: number;
  complianceRating: 'Compliant' | 'Attention Needed' | 'Non-Compliant Risk';
}

export interface GSTR2BReconciliationSummary {
  totalPairs: number;
  exactMatchCount: number;
  toleranceMatchCount: number;
  mismatchCount: number;
  missingIn2BCount: number;
  missingInBooksCount: number;
  ineligible17_5Count: number;
  discrepancyCount: number;
  booksTotalTaxable: number;
  gstr2bTotalTaxable: number;
  booksTotalTax: number;
  gstr2bTotalTax: number;
  claimableITCTotal: number;
  claimableIGST: number;
  claimableCGST: number;
  claimableSGST: number;
  claimableCess: number;
  deferredITCTotal: number;
  ineligibleITCTotal: number;
  netVarianceAbs: number;
  matchRatePct: number;
}

export type EWayBillSupplyType = 'Outward' | 'Inward';
export type EWayBillSubSupplyType =
  | 'Supply'
  | 'Export'
  | 'Job Work'
  | 'SKD/CKD/Lots'
  | 'Recipient Not Known'
  | 'For Own Use'
  | 'Exhibition or Fairs'
  | 'Line Sales'
  | 'Others';
export type EWayBillDocType =
  | 'Tax Invoice'
  | 'Bill of Supply'
  | 'Bill of Entry'
  | 'Delivery Challan'
  | 'Others';
export type EWayBillTransportMode = '1 - Road' | '2 - Rail' | '3 - Air' | '4 - Ship';
export type EWayBillVehicleType = 'Regular' | 'Over Dimensional Cargo (ODC)';
export type EWayBillTransactionType =
  | 'Regular'
  | 'Bill To - Ship To'
  | 'Bill From - Dispatch From'
  | 'Combination of 2 and 3';
export type EWayBillStatus =
  | 'Part-A Slip (Pending Part-B)'
  | 'Active (Valid)'
  | 'Expiring Soon'
  | 'Expired'
  | 'Cancelled';

export interface EWayBillItem {
  id: string;
  productName: string;
  productDesc: string;
  hsnCode: string;
  quantity: number;
  qtyUnit: string;
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
}

export interface EWayBill {
  id: string;
  companyId: string;
  ewbNo: string; // 12-digit NIC EWB number
  ewbDate: string; // YYYY-MM-DD HH:mm
  validUpto: string; // YYYY-MM-DD HH:mm
  status: EWayBillStatus;
  sourceVoucherId?: string;
  // Part-A: Consignment & Document Details
  supplyType: EWayBillSupplyType;
  subSupplyType: EWayBillSubSupplyType;
  docType: EWayBillDocType;
  docNo: string;
  docDate: string; // YYYY-MM-DD
  transactionType: EWayBillTransactionType;
  fromGstin: string;
  fromTrdName: string;
  fromAddr1: string;
  fromPlace: string;
  fromPincode: string;
  fromStateCode: string;
  actFromStateCode: string;
  toGstin: string;
  toTrdName: string;
  toAddr1: string;
  toPlace: string;
  toPincode: string;
  toStateCode: string;
  actToStateCode: string;
  totalValue: number;
  cgstValue: number;
  sgstValue: number;
  igstValue: number;
  cessValue: number;
  totInvValue: number;
  mainHsnCode: string;
  items: EWayBillItem[];
  // Part-B: Transporter & Transit Distance Details
  transporterId?: string; // 15-char GSTIN / TRANSIN
  transporterName?: string;
  transMode: EWayBillTransportMode;
  transDistanceKm: number;
  distanceSource: 'PIN-to-PIN Auto' | 'Manual Override';
  transDocNo?: string;
  transDocDate?: string;
  vehicleNo?: string;
  vehicleType: EWayBillVehicleType;
  validityDays: number;
  thresholdEligible: boolean;
  cancelReason?: string;
  cancelledAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface TDSRecord {
  id: string;
  companyId: string;
  deducteeName: string;
  deducteePan: string;
  isPanValid: boolean;
  section: string; // "194C" | "194J" | "194I" | "194H" | "194Q" | "192"
  sectionDescription?: string;
  sectionCode?: string;
  paymentDate: string;
  natureOfPayment?: string;
  amountPaid: number;
  tdsRate: number; // e.g. 1% or 2% or 10%
  tdsAmount: number;
  surcharge?: number;
  cess?: number;
  totalTdsDeducted?: number;
  challanBSRCode?: string;
  challanNo?: string;
  challanDate?: string;
  minorHead?: '200' | '400';
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | string;
  formType: '24Q' | '26Q' | '27Q' | string;
  certificateIssued?: boolean;
  certificateNo?: string;
  isHighRateSection206AA?: boolean;
  challanStatus?: 'Paid' | 'Unpaid' | 'Challan Generated' | string;
  bsrCode?: string;
}

export type ChallanMajorHead = '0020' | '0021'; // 0020 = Corporate (Company), 0021 = Non-Corporate
export type ChallanMinorHead = '200' | '400'; // 200 = Taxpayer Self Payment, 400 = Regular Assessment
export type ChallanNatureType = 'TDS' | 'TCS';
export type ChallanVerificationStatus = 'Verified' | 'Format Warning' | 'Pending Deposit';

export interface TDSChallan281 {
  id: string;
  companyId: string;
  challanRefNo: string; // Internal reference or e-Pay Tax CRN
  deductorTan: string;
  assessmentYear: string; // e.g. '2026-27'
  financialYear: string; // e.g. '2025-26'
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | string;
  deductionMonth: string; // YYYY-MM e.g. '2026-08'
  natureType: ChallanNatureType; // 'TDS' | 'TCS'
  majorHead: ChallanMajorHead; // '0020' Corporate | '0021' Non-Corporate
  minorHead: ChallanMinorHead; // '200' | '400'
  section: string; // e.g. '194J', '194C', '194I', '206C'
  oltasSectionCode: string; // e.g. '94J', '94C', '6CR'
  taxAmount: number;
  surcharge: number;
  educationCess: number;
  interest: number;
  penaltyOrFee: number;
  totalAmount: number;
  paymentMode: 'Net Banking (e-Pay Tax 2.0)' | 'NEFT / RTGS' | 'Over the Counter (Bank)' | 'UPI / Debit Card';
  bankName?: string;
  bsrCode?: string; // 7-digit BSR code
  challanSerialNo?: string; // 5-digit OLTAS serial or e-Pay CIN
  depositDate?: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD (7th of following month / 30 Apr for March)
  cinComposite?: string; // BSR(7)-YYYYMMDD-Serial(5)
  verificationStatus: ChallanVerificationStatus;
  verifiedAt?: string;
  verifiedBy?: string;
  linkedRecordIds?: string[];
  remarks?: string;
  createdAt: string;
}

export interface IncomeTaxComputation {
  assessmentYear: string;
  financialYear: string;
  taxpayerName: string;
  pan: string;
  taxpayerCategory: 'Individual (<60)' | 'Senior Citizen (60-80)' | 'Super Senior (>80)' | 'Firm/LLP' | 'Domestic Company';
  residentialStatus?: 'Resident' | 'Non-Resident' | 'RNOR';
  
  // Income Heads
  salaryIncomeGross: number;
  salaryStandardDeduction?: number;
  professionalTax: number;
  incomeFromHouseProperty: number;
  profitsFromBusinessProfession: number;
  shortTermCapitalGains: number;
  longTermCapitalGains: number;
  incomeFromOtherSources: number;
  grossTotalIncome?: number;

  // Deductions under Chapter VI-A (Old Regime only)
  deduction80C: number;
  deduction80D: number;
  deduction80CCD_1B: number;
  deduction80G: number;
  deduction80TTA: number;
  otherDeductions: number;
  totalChapterVIADeductions?: number;

  // Computations
  newRegime: {
    grossTotalIncome: number;
    standardDeduction: number;
    taxableIncome: number;
    taxOnSlabs: number;
    specialRateTax: number;
    rebate87A: number;
    taxAfterRebate: number;
    surcharge: number;
    cess: number;
    totalTaxLiability: number;
  };
  oldRegime: {
    grossTotalIncome: number;
    standardDeduction: number;
    chapterVIADeductions: number;
    taxableIncome: number;
    taxOnSlabs: number;
    specialRateTax: number;
    rebate87A: number;
    taxAfterRebate: number;
    surcharge: number;
    cess: number;
    totalTaxLiability: number;
  };

  // Comparison
  recommendedRegime: 'New Regime (Default u/s 115BAC)' | 'Old Regime';
  taxSavingsAmount: number;
  netPayableOrRefund: number;

  // Taxes Paid
  tdsPaidTotal: number;
  advanceTaxPaid: number;
  selfAssessmentTaxPaid: number;
  balanceTaxPayableRefund?: number;
}

export interface GovtCircular {
  id: string;
  circularNo?: string;
  circularNumber?: string;
  authority: string;
  date?: string;
  issueDate?: string;
  effectiveDate?: string;
  title: string;
  summary: string;
  keyTakeaways: string[];
  impactArea: string;
  pdfUrl?: string;
  officialGazetteRef?: string;
  isImportant?: boolean;
}

export interface ComplianceDeadline {
  id: string;
  title: string;
  authority: string;
  dueDate: string;
  formName?: string;
  description: string;
  period?: string;
  isMandatory?: boolean;
  status: 'upcoming' | 'due_soon' | 'completed' | 'overdue' | string;
}

export type AuditCategory =
  | 'login_session'
  | 'voucher_edit'
  | 'statutory_filing'
  | 'ledger_config'
  | 'payroll_compliance'
  | 'system_sync';

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole?: UserRole | string;
  userEmail?: string;
  membershipNo?: string;
  companyId?: string;
  category?: AuditCategory;
  action: string;
  entityType:
    | 'User Session'
    | 'Voucher'
    | 'GST Return'
    | 'E-Way Bill'
    | 'TDS Return'
    | 'Tax Computation'
    | 'Financial Statements'
    | 'Fixed Asset Register'
    | 'Bank Reconciliation'
    | 'E-Invoicing'
    | 'Company Settings'
    | 'User Management'
    | 'Audit Log'
    | string;
  entityId: string;
  details: string;
  // Tamper-evident hash chain (MCA Rule 11(g))
  sequence?: number;
  previousHash?: string;
  entryHash?: string;
  immutable?: boolean;
  // Login session details
  sessionId?: string;
  authMethod?: string;
  // Voucher / Ledger edit diff details
  beforeSnapshot?: Record<string, string | number | boolean | null>;
  afterSnapshot?: Record<string, string | number | boolean | null>;
  changedFields?: string[];
  // Statutory filing details
  filingForm?: string;
  filingPeriod?: string;
  filingReference?: string;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  totalEntries: number;
  verifiedEntries: number;
  brokenSequence?: number;
  brokenId?: string;
  reason?: string;
  genesisHash: string;
  headHash: string;
  verifiedAt: string;
}

export interface CloudSyncState {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  pendingChangesCount: number;
  cloudDbStatus: 'Connected' | 'Replicating' | 'Sync Idle' | 'Offline Cache';
  activeCollaborators: {
    userId: string;
    userName: string;
    role: UserRole;
    currentModule: string;
    lastPing: string;
  }[];
}

// -----------------------------------------------------------------
// PAYROLL & ATTENDANCE TYPES (INDIAN STATUTORY RULES & REAL-TIME)
// -----------------------------------------------------------------
export type AttendanceStatus = 'Present' | 'Absent' | 'Half-Day' | 'On Leave' | 'Work From Home' | 'Holiday' | 'Overtime';
export type PunchMethod = 'Web PWA' | 'Biometric Device' | 'Mobile GPS' | 'Manual CA Entry' | 'API Sync';

export interface Employee {
  id: string;
  companyId: string;
  empCode: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: 'Engineering' | 'Finance & Accounts' | 'Taxation' | 'Sales & Marketing' | 'Operations' | 'Human Resources' | string;
  pan: string;
  aadhaar?: string;
  uan: string; // Universal Account Number (EPFO)
  esicNumber?: string;
  joiningDate: string;
  bankAccount: string;
  bankIfsc: string;
  bankName: string;
  
  // Salary Structure (Monthly in INR)
  basicMonthly: number;
  hraMonthly: number;
  daMonthly: number;
  specialAllowanceMonthly: number;
  conveyanceMonthly: number;
  otherAllowanceMonthly: number;
  ptMonthly: number; // Professional Tax
  pfDeductionOpted: boolean; // 12% on Basic
  esiEligible: boolean; // Applicable if gross <= 21,000
  taxRegime: 'New' | 'Old';
  tdsMonthlyEstimated: number; // Monthly TDS u/s 192
  
  status: 'Active' | 'On Notice' | 'Resigned' | 'Terminated';
  avatar?: string;
}

export interface AttendanceRecord {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  empCode: string;
  department: string;
  date: string; // YYYY-MM-DD
  punchInTime?: string; // e.g. "09:15:22 AM"
  punchOutTime?: string; // e.g. "06:30:10 PM"
  status: AttendanceStatus;
  workHours: number; // e.g. 8.5
  lateMinutes: number;
  overtimeHours: number;
  location?: string;
  punchMethod: PunchMethod;
  deviceId?: string;
  remarks?: string;
  syncedWithDevice: boolean;
  timestamp: string; // ISO
}

export interface Payslip {
  id: string;
  payrollRunId: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  empCode: string;
  designation: string;
  department: string;
  pan: string;
  uan: string;
  bankAccount: string;
  bankIfsc: string;
  month: string; // e.g. "March 2026"
  monthIndex: number; // 0-11
  year: number;
  
  // Attendance Summary for the month
  totalCalendarDays: number;
  paidDays: number;
  presentDays: number;
  wfhDays: number;
  paidLeaveDays: number;
  lossOfPayDays: number; // Absent without pay
  
  // Earnings (INR)
  basicSalary: number;
  hra: number;
  da: number;
  specialAllowance: number;
  conveyance: number;
  otherAllowances: number;
  overtimePay: number;
  grossEarnings: number;
  
  // Deductions (INR)
  epfEmployee: number; // 12%
  esicEmployee: number; // 0.75%
  professionalTax: number;
  tds192: number; // Income tax deducted at source
  lossOfPayDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  
  // Net Pay
  netPayable: number;
  
  // Employer Contributions (Cost to Company side)
  epfEmployer: number; // 3.67% EPF + 8.33% EPS
  esicEmployer: number; // 3.25%
  
  paymentMode: 'Bank Transfer (NEFT/RTGS)' | 'Cheque' | 'Cash';
  paymentStatus: 'Pending' | 'Processed' | 'Disbursed';
  disbursementDate?: string;
}

export interface PayrollRun {
  id: string;
  companyId: string;
  month: string;
  year: number;
  generatedAt: string;
  totalEmployees: number;
  totalGrossPay: number;
  totalDeductions: number;
  totalNetPay: number;
  totalEPFContribution: number; // Employee + Employer
  totalESICContribution: number;
  totalTDSWithheld: number;
  totalPTWithheld: number;
  status: 'Draft' | 'Approved' | 'Disbursed';
  payslips: Payslip[];
  voucherPostedId?: string; // Link to General Ledger Voucher
}

// -----------------------------------------------------------------
// API INTEGRATION & WEBHOOKS
// -----------------------------------------------------------------
export interface APIKey {
  id: string;
  name: string;
  key: string;
  keyPrefix: string;
  scopes: ('payroll:read' | 'payroll:write' | 'attendance:sync' | 'vouchers:read' | 'vouchers:write' | 'tax:filings' | 'all')[];
  createdAt: string;
  lastUsedAt?: string;
  status: 'Active' | 'Revoked';
}

export interface WebhookConfig {
  id: string;
  url: string;
  event: 'attendance.punch' | 'payroll.disbursed' | 'voucher.posted' | 'gst.filed' | 'tds.calculated' | 'all';
  secret: string;
  createdAt: string;
  lastTriggeredAt?: string;
  status: 'Active' | 'Paused';
}

export interface BiometricDeviceConfig {
  id: string;
  deviceName: string;
  deviceType: 'ZKTeco' | 'eSSL' | 'Realtime' | 'Hikvision' | 'Custom REST API';
  ipAddress: string;
  port: number;
  location: string;
  lastSyncTime?: string;
  status: 'Online' | 'Offline' | 'Syncing';
  autoSyncIntervalMinutes: number;
}

// -----------------------------------------------------------------
// GMAIL INTEGRATION TYPES
// -----------------------------------------------------------------
export interface GmailMessageHeader {
  name: string;
  value: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  historyId?: string;
  internalDate: string;
  labelIds: string[];
  subject?: string;
  from?: string;
  to?: string;
  date?: string;
  bodyHtml?: string;
  bodyText?: string;
  hasAttachments?: boolean;
  category?: 'gst' | 'incometax' | 'tds' | 'payroll' | 'invoice' | 'notice' | 'general';
}

export interface GmailSendPayload {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  isHtml?: boolean;
  relatedDocType?: 'voucher' | 'gst_return' | 'payslip' | 'tds_challan' | 'custom';
  relatedDocId?: string;
}

// -----------------------------------------------------------------
// FIXED ASSET REGISTER & DEPRECIATION TYPES (COMPANIES ACT & IT ACT)
// -----------------------------------------------------------------
export type AssetCategoryCoAct =
  | 'Computers & End-User Devices'
  | 'Servers & Networks'
  | 'Plant & Machinery (General)'
  | 'Furniture & Fittings'
  | 'Office Equipment'
  | 'Motor Cars & Vehicles'
  | 'Commercial Vehicles & Lorries'
  | 'Electrical Installations'
  | 'Factory Buildings'
  | 'Office / RCC Buildings'
  | 'Intangible Assets (Software & Licenses)'
  | 'Freehold Land';

export type AssetMethodCoAct = 'WDV' | 'SLM';
export type AssetShiftType = 'Single Shift' | 'Double Shift (+50%)' | 'Triple Shift (+100%)';

export type ITAssetBlockId =
  | 'IT_B1_BLDG_RES'
  | 'IT_B2_BLDG_COMM'
  | 'IT_B3_FURNITURE'
  | 'IT_B4_PM_15'
  | 'IT_B5_VEHICLES_30'
  | 'IT_B6_COMPUTERS_40'
  | 'IT_B7_INTANGIBLE_25'
  | 'IT_B8_RENEWABLE_40'
  | 'IT_B9_LAND_0';

export type FixedAssetStatus = 'Active' | 'Fully Depreciated' | 'Disposed / Sold';

export interface FixedAsset {
  id: string;
  companyId: string;
  assetCode: string; // e.g., "FA-2025-001"
  assetName: string;
  description?: string;
  location: string;
  department?: string;
  serialOrRegNo?: string;
  vendorName?: string;
  invoiceRef?: string;

  // Acquisition & Financial Cost
  acquisitionDate: string; // YYYY-MM-DD
  putToUseDate: string; // YYYY-MM-DD (critical for 180-day IT Act & Co Act pro-rata)
  purchaseCost: number; // Base capitalized value (excluding claimable GST ITC)
  gstItcClaimed: number; // Informational GST ITC availed

  // Companies Act 2013 (Schedule II) Parameters
  coActCategory: AssetCategoryCoAct;
  coActMethod: AssetMethodCoAct;
  usefulLifeYears: number; // Schedule II Part C useful life (0 for Land)
  residualValue: number; // Usually 5% of purchaseCost per Schedule II Note 5
  shiftType: AssetShiftType;

  // Income Tax Act 1961 (Section 32) Parameters
  itBlockId: ITAssetBlockId;
  eligibleForAddlDep32iia: boolean; // 20% (or 10% <180d) on new Manufacturing P&M

  // Disposal / Retirement (if sold or scrapped)
  status: FixedAssetStatus;
  disposalDate?: string; // YYYY-MM-DD
  saleProceeds?: number;
  disposalReason?: string;

  createdBy: string;
  createdAt: string;
}

export interface FixedAssetCoActRow {
  asset: FixedAsset;
  fyLabel: string;
  effectiveMethod: AssetMethodCoAct;
  annualRatePct: number;
  shiftMultiplier: number;
  openingGrossBlock: number;
  additionsDuringFY: number;
  disposalsGrossBlock: number;
  closingGrossBlock: number;
  openingAccumDep: number;
  daysActiveInFY: number;
  totalDaysInFY: number;
  currentFYDepreciation: number;
  disposalAccumDepAdjustment: number;
  closingAccumDep: number;
  openingNetBlock: number;
  closingNetBlock: number;
  profitOrLossOnDisposal: number | null;
}

export interface ITBlockAssetBreakdown {
  assetId: string;
  assetCode: string;
  assetName: string;
  putToUseDate: string;
  classification: 'Opening Pool' | 'Addition (>= 180 Days)' | 'Addition (< 180 Days)' | 'Disposed During FY';
  daysPutToUseInFY: number;
  costOrProceeds: number;
  addlDep32iiaAmount: number;
}

export interface ITBlockDepreciationSummary {
  blockId: ITAssetBlockId;
  blockName: string;
  sectionRef: string;
  ratePct: number;
  openingWDV: number;
  additionsFullRate: number; // >= 180 days
  additionsHalfRate: number; // < 180 days
  totalAdditions: number;
  disposalsProceeds: number;
  netBlockBeforeDep: number;
  halfRateBase: number;
  fullRateBase: number;
  normalDepreciation: number;
  additionalDepreciation32iia: number;
  totalITDepreciation: number;
  closingWDV: number;
  stcgOrLossSec50: number; // >0 = Short-Term Capital Gain u/s 50; <0 = Terminal STCL
  assetBreakdowns: ITBlockAssetBreakdown[];
}

export interface FixedAssetScheduleReport {
  fyLabel: string;
  fyStartDate: string;
  fyEndDate: string;
  totalDaysInFY: number;
  coActRows: FixedAssetCoActRow[];
  coActTotals: {
    openingGrossBlock: number;
    additionsDuringFY: number;
    disposalsGrossBlock: number;
    closingGrossBlock: number;
    openingAccumDep: number;
    currentFYDepreciation: number;
    closingAccumDep: number;
    openingNetBlock: number;
    closingNetBlock: number;
    netDisposalGainLoss: number;
  };
  itBlocks: ITBlockDepreciationSummary[];
  itTotals: {
    openingWDV: number;
    additionsFullRate: number;
    additionsHalfRate: number;
    disposalsProceeds: number;
    normalDepreciation: number;
    additionalDepreciation: number;
    totalITDepreciation: number;
    closingWDV: number;
    totalStcgSec50: number;
  };
  deferredTax: {
    applicableTaxRatePct: number;
    bookClosingNetBlock: number;
    taxClosingWDV: number;
    cumulativeTimingDifference: number; // Book Net Block - Tax WDV
    currentYearTimingDiff: number; // CoAct Dep - IT Act Dep
    deferredTaxBalance: number;
    deferredTaxPosition: 'Deferred Tax Liability (DTL)' | 'Deferred Tax Asset (DTA)' | 'Nil Timing Difference';
  };
}

export interface BankStatementEntry {
  id: string;
  companyId: string;
  bankLedgerId?: string; // Linked bank ledger account ID
  date: string; // YYYY-MM-DD
  description: string;
  refNo?: string;
  amount: number; // positive = credit/deposit, negative = debit/withdrawal
  type: 'credit' | 'debit';
  matchedVoucherId?: string;
  status: 'Matched' | 'Unmatched' | 'Adjustment Required';
  matchedAt?: string;
}

export interface BankReconciliationRecord {
  id: string;
  companyId: string;
  statementPeriod: string; // e.g. "July 2026"
  bankName: string;
  accountNumber: string;
  cashBookBalance: number;
  bankStatementBalance: number;
  unpresentedCheques: { voucherNo: string; date: string; partyName: string; amount: number }[];
  uncreditedDeposits: { voucherNo: string; date: string; partyName: string; amount: number }[];
  bankChargesUnrecorded: { date: string; description: string; amount: number }[];
  directDepositsUnrecorded: { date: string; description: string; amount: number }[];
  reconciledDifference: number;
  status: 'Reconciled' | 'Pending Discrepancies';
  updatedAt: string;
  updatedBy: string;
}

export interface EInvoiceRecord {
  id: string;
  companyId: string;
  voucherId: string;
  irnNo: string; // 64-character hex IRN hash
  ackNo: string; // IRP acknowledgment number
  ackDate: string; // Acknowledgment timestamp
  signedQrCodePayload: string; // Base64 or signed string for QR code
  signedInvoiceJson: string; // Complete JSON payload signed by IRP
  status: 'Generated' | 'Cancelled';
  buyerGstin: string;
  buyerName: string;
  sellerGstin: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceValue: number;
  createdBy: string;
  createdAt: string;
}

export interface TaxPeriodConfig {
  fy: string; // e.g. "2025-26"
  ay: string; // e.g. "2026-27"
  ty: string; // e.g. "TY 2025-26"
  label: string; // e.g. "FY 2025-26 • AY 2026-27"
  status: 'Current' | 'Upcoming' | 'Previous' | 'Historical';
  startDate: string;
  endDate: string;
  description: string;
}

export const TAX_PERIODS: TaxPeriodConfig[] = [
  { 
    fy: '2025-26', 
    ay: '2026-27', 
    ty: 'TY 2025-26', 
    label: 'FY 2025-26 • AY 2026-27 (Current Active)', 
    status: 'Current', 
    startDate: '2025-04-01', 
    endDate: '2026-03-31',
    description: 'Active Financial & Assessment Year for returns and advance tax'
  },
  { 
    fy: '2026-27', 
    ay: '2027-28', 
    ty: 'TY 2026-27', 
    label: 'FY 2026-27 • AY 2027-28 (Upcoming / Budget)', 
    status: 'Upcoming', 
    startDate: '2026-04-01', 
    endDate: '2027-03-31',
    description: 'Next Budget period for corporate forecasting and tax planning'
  },
  { 
    fy: '2024-25', 
    ay: '2025-26', 
    ty: 'TY 2024-25', 
    label: 'FY 2024-25 • AY 2025-26 (Previous Year)', 
    status: 'Previous', 
    startDate: '2024-04-01', 
    endDate: '2025-03-31',
    description: 'Prior Assessment Year for assessment, scrutiny, and revisions'
  },
  { 
    fy: '2023-24', 
    ay: '2024-25', 
    ty: 'TY 2023-24', 
    label: 'FY 2023-24 • AY 2024-25 (Historical Records)', 
    status: 'Historical', 
    startDate: '2023-04-01', 
    endDate: '2024-03-31',
    description: 'Closed financial year archived for tax audits and historical records'
  }
];

export interface SalaryBreakupInput {
  annualCTC: number;
  basicPercentage: number; // typically 40% - 50%
  hraPercentage: number; // 50% for metro, 40% for non-metro
  isMetro: boolean;
  isEpwCappedAt15k: boolean; // whether employer EPF is capped at ₹15,000 wage ceiling (₹1,800/mo)
  isEsicApplicable: boolean; // if monthly gross <= 21,000
  gratuityApplicable: boolean; // 4.81% of basic
  professionalTaxMonthly: number; // ₹200 standard
}

export interface SalaryBreakupResult {
  annualCTC: number;
  monthlyCTC: number;
  
  // Earnings
  monthlyBasic: number;
  annualBasic: number;
  monthlyHRA: number;
  annualHRA: number;
  monthlySpecialAllowance: number;
  annualSpecialAllowance: number;
  monthlyGrossSalary: number;
  annualGrossSalary: number;

  // Employer Contributions (part of CTC)
  monthlyEmployerEPF: number;
  annualEmployerEPF: number;
  monthlyEmployerESIC: number;
  annualEmployerESIC: number;
  monthlyGratuityProvision: number;
  annualGratuityProvision: number;
  totalEmployerContributions: number;

  // Employee Deductions (from Gross Salary)
  monthlyEmployeeEPF: number;
  annualEmployeeEPF: number;
  monthlyEmployeeESIC: number;
  annualEmployeeESIC: number;
  monthlyProfessionalTax: number;
  annualProfessionalTax: number;
  monthlyEstimatedTDS: number;
  annualEstimatedTDS: number;
  totalMonthlyDeductions: number;
  totalAnnualDeductions: number;

  // Take Home / Net In-Hand
  monthlyTakeHome: number;
  annualTakeHome: number;
  takeHomePercentageOfCTC: number;
}

export interface TDSMasterRate {
  section: string;
  oltasCode: string;
  natureOfPayment: string;
  thresholdLimitINR: number;
  thresholdDescription: string;
  rateIndividualHUF: number;
  rateCompanyFirmLLP: number;
  penalty206AA: number;
  applicableForm: '26Q' | '24Q' | '27Q';
  notes: string;
}

