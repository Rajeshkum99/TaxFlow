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

export interface ClientCompany {
  id: string;
  name: string;
  tradeName?: string;
  gstin: string;
  pan: string;
  tan: string;
  state: string;
  stateCode: string;
  constitution: string;
  financialYear: string; // e.g. "2025-26"
  assessmentYear: string; // e.g. "2026-27"
  turnoverCategory?: 'below_5cr' | 'above_5cr';
  turnoverLastFY?: number;
  eInvoicingApplicable: boolean;
  address?: string;
  phone?: string;
  email?: string;
  isCompositionScheme?: boolean;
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

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  action: string;
  entityType: 'Voucher' | 'GST Return' | 'TDS Return' | 'Tax Computation' | 'Company Settings' | 'User Management' | string;
  entityId: string;
  details: string;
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


