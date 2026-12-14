import { 
  ClientCompany, 
  UserProfile, 
  Voucher, 
  AccountLedger, 
  TDSRecord, 
  GovtCircular, 
  ComplianceDeadline, 
  AuditLog,
  Employee,
  AttendanceRecord,
  APIKey,
  WebhookConfig,
  BiometricDeviceConfig,
  GmailMessage
} from './types';

export const INITIAL_COMPANIES: ClientCompany[] = [
  {
    id: 'comp-1',
    name: 'Apex Infotech Solutions Pvt Ltd',
    tradeName: 'Apex Cloud & Software',
    gstin: '27AABCA1234F1Z8',
    pan: 'AABCA1234F',
    tan: 'PNEA12345B',
    state: 'Maharashtra',
    stateCode: '27',
    constitution: 'Pvt Ltd',
    financialYear: '2025-26',
    assessmentYear: '2026-27',
    turnoverCategory: 'above_5cr',
    eInvoicingApplicable: true,
    address: 'Unit 402, Cyber Tower, Hinjewadi Phase 1, Pune - 411057',
    phone: '+91 98230 45678',
    email: 'finance@apexsolutions.in'
  },
  {
    id: 'comp-2',
    name: 'Vedic Naturals & Organics LLP',
    tradeName: 'Vedic Pure Foods',
    gstin: '29ABCDE5678G2Z4',
    pan: 'ABCDE5678G',
    tan: 'BLRV67890C',
    state: 'Karnataka',
    stateCode: '29',
    constitution: 'LLP',
    financialYear: '2025-26',
    assessmentYear: '2026-27',
    turnoverCategory: 'below_5cr',
    eInvoicingApplicable: false,
    address: '14, Indiranagar 100ft Road, Bengaluru - 560038',
    phone: '+91 99011 23456',
    email: 'accounts@vedicorganics.co.in'
  },
  {
    id: 'comp-3',
    name: 'Sharma Freight & Supply Chain Logistics',
    tradeName: 'Sharma Logistics',
    gstin: '07AAAFS9988H1ZU',
    pan: 'AAAFS9988H',
    tan: 'DELR11223D',
    state: 'Delhi',
    stateCode: '07',
    constitution: 'Proprietorship',
    financialYear: '2025-26',
    assessmentYear: '2026-27',
    turnoverCategory: 'above_5cr',
    eInvoicingApplicable: true,
    address: 'Plot 88, Okhla Industrial Area Phase III, New Delhi - 110020',
    phone: '+91 98100 88990',
    email: 'tax@sharmalogistics.com'
  }
];

export const INITIAL_USERS: UserProfile[] = [
  {
    id: 'usr-1',
    name: 'CA Raghavendra Iyer (FCA)',
    email: 'accounts3@assetmax.in',
    role: 'admin_ca',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
    membershipNo: 'ICAI-M# 408921',
    firmName: 'R. Iyer & Associates Chartered Accountants'
  },
  {
    id: 'usr-2',
    name: 'Priya Sundaram',
    email: 'priya.tax@assetmax.in',
    role: 'tax_auditor',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=120&auto=format&fit=crop&q=80',
    firmName: 'Direct & Indirect Tax Advisory'
  },
  {
    id: 'usr-3',
    name: 'Suresh Mahajan',
    email: 'suresh.m@assetmax.in',
    role: 'accountant',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
    firmName: 'Accounts & Compliance Team'
  },
  {
    id: 'usr-4',
    name: 'Vikramaditya Singhania',
    email: 'vikram@apexsolutions.in',
    role: 'client_viewer',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80',
    firmName: 'Apex Infotech Solutions Pvt Ltd'
  }
];

export const INITIAL_LEDGERS: AccountLedger[] = [
  { id: 'led-1', code: '1001', name: 'HDFC Bank Corporate A/c (9842)', group: 'Bank Accounts', openingBalance: 1845000, balanceType: 'Dr', currentBalance: 3421500, closingBalanceType: 'Dr' },
  { id: 'led-2', code: '1002', name: 'ICICI Bank Current A/c (1102)', group: 'Bank Accounts', openingBalance: 650000, balanceType: 'Dr', currentBalance: 890000, closingBalanceType: 'Dr' },
  { id: 'led-3', code: '2001', name: 'Output CGST 9%', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Cr', currentBalance: 425700, closingBalanceType: 'Cr' },
  { id: 'led-4', code: '2002', name: 'Output SGST 9%', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Cr', currentBalance: 425700, closingBalanceType: 'Cr' },
  { id: 'led-5', code: '2003', name: 'Output IGST 18%', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Cr', currentBalance: 684000, closingBalanceType: 'Cr' },
  { id: 'led-6', code: '2004', name: 'Input CGST (ITC Eligible)', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Dr', currentBalance: 215000, closingBalanceType: 'Dr' },
  { id: 'led-7', code: '2005', name: 'Input SGST (ITC Eligible)', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Dr', currentBalance: 215000, closingBalanceType: 'Dr' },
  { id: 'led-8', code: '2006', name: 'Input IGST (ITC Eligible)', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Dr', currentBalance: 395000, closingBalanceType: 'Dr' },
  { id: 'led-9', code: '2010', name: 'TDS Payable u/s 194C', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Cr', currentBalance: 18500, closingBalanceType: 'Cr' },
  { id: 'led-10', code: '2011', name: 'TDS Payable u/s 194J', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Cr', currentBalance: 45000, closingBalanceType: 'Cr' },
  { id: 'led-11', code: '2012', name: 'TDS Payable u/s 194I', group: 'Duties & Taxes', openingBalance: 0, balanceType: 'Cr', currentBalance: 36000, closingBalanceType: 'Cr' },
  { id: 'led-12', code: '3001', name: 'Software Development & SaaS Revenue', group: 'Sales Accounts', openingBalance: 0, balanceType: 'Cr', currentBalance: 8640000, closingBalanceType: 'Cr' },
  { id: 'led-13', code: '3002', name: 'Consulting & Implementation Services', group: 'Sales Accounts', openingBalance: 0, balanceType: 'Cr', currentBalance: 2450000, closingBalanceType: 'Cr' },
  { id: 'led-14', code: '4001', name: 'Cloud Infrastructure & AWS Hosting', group: 'Direct Expenses', openingBalance: 0, balanceType: 'Dr', currentBalance: 1240000, closingBalanceType: 'Dr' },
  { id: 'led-15', code: '4002', name: 'Contract Developer & Subcontracting Charges', group: 'Direct Expenses', openingBalance: 0, balanceType: 'Dr', currentBalance: 1850000, closingBalanceType: 'Dr' },
  { id: 'led-16', code: '5001', name: 'Office Rent & Maintenance', group: 'Indirect Expenses', openingBalance: 0, balanceType: 'Dr', currentBalance: 720000, closingBalanceType: 'Dr' },
  { id: 'led-17', code: '5002', name: 'Legal, Audit & Professional Fees', group: 'Indirect Expenses', openingBalance: 0, balanceType: 'Dr', currentBalance: 450000, closingBalanceType: 'Dr' },
  { id: 'led-18', code: '5003', name: 'Employee Salaries & Allowances', group: 'Indirect Expenses', openingBalance: 0, balanceType: 'Dr', currentBalance: 3200000, closingBalanceType: 'Dr' },
  { id: 'led-19', code: '6001', name: 'Infosys BPM Technologies', group: 'Sundry Debtors', openingBalance: 450000, balanceType: 'Dr', currentBalance: 1180000, closingBalanceType: 'Dr' },
  { id: 'led-20', code: '6002', name: 'Tata Digital Services Ltd', group: 'Sundry Debtors', openingBalance: 0, balanceType: 'Dr', currentBalance: 2360000, closingBalanceType: 'Dr' },
  { id: 'led-21', code: '7001', name: 'Amazon Web Services India Pvt Ltd', group: 'Sundry Creditors', openingBalance: 0, balanceType: 'Cr', currentBalance: 480000, closingBalanceType: 'Cr' },
  { id: 'led-22', code: '7002', name: 'Verma Tech Consultancy Services', group: 'Sundry Creditors', openingBalance: 0, balanceType: 'Cr', currentBalance: 270000, closingBalanceType: 'Cr' },
  { id: 'led-23', code: '8001', name: 'Equity Share Capital', group: 'Capital Account', openingBalance: 2500000, balanceType: 'Cr', currentBalance: 2500000, closingBalanceType: 'Cr' }
];

export const INITIAL_VOUCHERS: Voucher[] = [
  {
    id: 'vch-101',
    companyId: 'comp-1',
    voucherNumber: 'INV/2026/089',
    voucherType: 'sales',
    date: '2026-08-05',
    partyName: 'Tata Digital Services Ltd',
    partyGstin: '27AAACT2727Q1ZT',
    partyPan: 'AAACT2727Q',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    items: [
      {
        id: 'item-1',
        description: 'Enterprise AI Workflow Orchestrator - Annual Subscription',
        hsnSac: '998314',
        quantity: 1,
        unit: 'Year',
        rate: 2000000,
        discount: 0,
        taxableValue: 2000000,
        gstRate: 18,
        cgstAmount: 180000,
        sgstAmount: 180000,
        igstAmount: 0,
        cessAmount: 0,
        totalAmount: 2360000
      }
    ],
    subtotal: 2000000,
    totalTax: 360000,
    cgstTotal: 180000,
    sgstTotal: 180000,
    igstTotal: 0,
    cessTotal: 0,
    grandTotal: 2360000,
    tdsApplicable: false,
    netPayableReceivable: 2360000,
    debitAccount: 'Tata Digital Services Ltd',
    creditAccount: 'Software Development & SaaS Revenue',
    narration: 'Being enterprise SaaS subscription billed to Tata Digital for FY 2026-27',
    status: 'posted',
    itcEligibility: 'eligible',
    createdAt: '2026-08-05T10:30:00Z',
    createdBy: 'CA Raghavendra Iyer'
  },
  {
    id: 'vch-102',
    companyId: 'comp-1',
    voucherNumber: 'INV/2026/090',
    voucherType: 'sales',
    date: '2026-08-08',
    partyName: 'Infosys BPM Technologies',
    partyGstin: '29AAACI4567A1Z2',
    partyPan: 'AAACI4567A',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: true,
    items: [
      {
        id: 'item-2',
        description: 'Custom Financial Data Pipeline & Integration API',
        hsnSac: '998313',
        quantity: 1,
        unit: 'Project',
        rate: 3800000,
        discount: 0,
        taxableValue: 3800000,
        gstRate: 18,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 684000,
        cessAmount: 0,
        totalAmount: 4484000
      }
    ],
    subtotal: 3800000,
    totalTax: 684000,
    cgstTotal: 0,
    sgstTotal: 0,
    igstTotal: 684000,
    cessTotal: 0,
    grandTotal: 4484000,
    tdsApplicable: false,
    netPayableReceivable: 4484000,
    debitAccount: 'Infosys BPM Technologies',
    creditAccount: 'Software Development & SaaS Revenue',
    narration: 'Being milestone billing for custom API integration inter-state supply to Bengaluru',
    status: 'posted',
    itcEligibility: 'eligible',
    createdAt: '2026-08-08T14:15:00Z',
    createdBy: 'Priya Sundaram'
  },
  {
    id: 'vch-103',
    companyId: 'comp-1',
    voucherNumber: 'PUR/2026/044',
    voucherType: 'purchase',
    date: '2026-08-02',
    partyName: 'Amazon Web Services India Pvt Ltd',
    partyGstin: '27AABCA3456C1Z9',
    partyPan: 'AABCA3456C',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    items: [
      {
        id: 'item-3',
        description: 'AWS Cloud Compute & Database Hosting Services (July Usage)',
        hsnSac: '998315',
        quantity: 1,
        unit: 'Month',
        rate: 550000,
        discount: 0,
        taxableValue: 550000,
        gstRate: 18,
        cgstAmount: 49500,
        sgstAmount: 49500,
        igstAmount: 0,
        cessAmount: 0,
        totalAmount: 649000
      }
    ],
    subtotal: 550000,
    totalTax: 99000,
    cgstTotal: 49500,
    sgstTotal: 49500,
    igstTotal: 0,
    cessTotal: 0,
    grandTotal: 649000,
    tdsApplicable: false,
    netPayableReceivable: 649000,
    debitAccount: 'Cloud Infrastructure & AWS Hosting',
    creditAccount: 'Amazon Web Services India Pvt Ltd',
    narration: 'Being cloud server usage invoice for Pune data centers',
    status: 'reconciled',
    itcEligibility: 'eligible',
    createdAt: '2026-08-02T11:00:00Z',
    createdBy: 'Suresh Mahajan'
  },
  {
    id: 'vch-104',
    companyId: 'comp-1',
    voucherNumber: 'PMT/2026/078',
    voucherType: 'payment',
    date: '2026-08-07',
    partyName: 'Verma Tech Consultancy Services',
    partyGstin: '27AADFV4455N1ZK',
    partyPan: 'AADFV4455N',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    items: [
      {
        id: 'item-4',
        description: 'Senior Fullstack Engineering Advisory & Code Audit',
        hsnSac: '998319',
        quantity: 1,
        unit: 'Month',
        rate: 300000,
        discount: 0,
        taxableValue: 300000,
        gstRate: 18,
        cgstAmount: 27000,
        sgstAmount: 27000,
        igstAmount: 0,
        cessAmount: 0,
        totalAmount: 354000
      }
    ],
    subtotal: 300000,
    totalTax: 54000,
    cgstTotal: 27000,
    sgstTotal: 27000,
    igstTotal: 0,
    cessTotal: 0,
    grandTotal: 354000,
    tdsApplicable: true,
    tdsSection: '194J',
    tdsRate: 10,
    tdsAmount: 30000,
    netPayableReceivable: 324000,
    debitAccount: 'Legal, Audit & Professional Fees',
    creditAccount: 'HDFC Bank Corporate A/c (9842)',
    narration: 'Payment for tech consultancy after deducting 10% TDS u/s 194J (Rs. 30,000)',
    status: 'posted',
    itcEligibility: 'eligible',
    createdAt: '2026-08-07T16:20:00Z',
    createdBy: 'CA Raghavendra Iyer'
  },
  {
    id: 'vch-105',
    companyId: 'comp-1',
    voucherNumber: 'PMT/2026/079',
    voucherType: 'payment',
    date: '2026-08-09',
    partyName: 'Cyber Park Developers LLP (Office Rent)',
    partyGstin: '27AAAFC8877P1ZP',
    partyPan: 'AAAFC8877P',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    items: [
      {
        id: 'item-5',
        description: 'Office Commercial Space Rent for Unit 402 - August 2026',
        hsnSac: '997212',
        quantity: 1,
        unit: 'Month',
        rate: 360000,
        discount: 0,
        taxableValue: 360000,
        gstRate: 18,
        cgstAmount: 32400,
        sgstAmount: 32400,
        igstAmount: 0,
        cessAmount: 0,
        totalAmount: 424800
      }
    ],
    subtotal: 360000,
    totalTax: 64800,
    cgstTotal: 32400,
    sgstTotal: 32400,
    igstTotal: 0,
    cessTotal: 0,
    grandTotal: 424800,
    tdsApplicable: true,
    tdsSection: '194I_Land',
    tdsRate: 10,
    tdsAmount: 36000,
    netPayableReceivable: 388800,
    debitAccount: 'Office Rent & Maintenance',
    creditAccount: 'HDFC Bank Corporate A/c (9842)',
    narration: 'Rent paid via RTGS with TDS 10% deducted u/s 194I',
    status: 'posted',
    itcEligibility: 'eligible',
    createdAt: '2026-08-09T09:40:00Z',
    createdBy: 'Suresh Mahajan'
  }
];

export const INITIAL_TDS_RECORDS: TDSRecord[] = [
  {
    id: 'tds-1',
    companyId: 'comp-1',
    deducteeName: 'Verma Tech Consultancy Services',
    deducteePan: 'AADFV4455N',
    isPanValid: true,
    section: '194J',
    sectionDescription: 'Fees for Professional Services',
    paymentDate: '2026-08-07',
    natureOfPayment: 'Tech Architecture Advisory',
    amountPaid: 300000,
    tdsRate: 10,
    tdsAmount: 30000,
    surcharge: 0,
    cess: 0,
    totalTdsDeducted: 30000,
    quarter: 'Q2',
    formType: '26Q',
    minorHead: '200',
    certificateIssued: true,
    certificateNo: 'TDS-2026-Q2-0041',
    challanBSRCode: '0210088',
    challanNo: '88491',
    challanDate: '2026-08-08'
  },
  {
    id: 'tds-2',
    companyId: 'comp-1',
    deducteeName: 'Cyber Park Developers LLP',
    deducteePan: 'AAAFC8877P',
    isPanValid: true,
    section: '194I',
    sectionDescription: 'Rent on Immovable Commercial Property',
    paymentDate: '2026-08-09',
    natureOfPayment: 'Hinjewadi Office Space Rent',
    amountPaid: 360000,
    tdsRate: 10,
    tdsAmount: 36000,
    surcharge: 0,
    cess: 0,
    totalTdsDeducted: 36000,
    quarter: 'Q2',
    formType: '26Q',
    minorHead: '200',
    certificateIssued: false
  },
  {
    id: 'tds-3',
    companyId: 'comp-1',
    deducteeName: 'Speedy Transport & Packing Co',
    deducteePan: 'BVHPS2233M',
    isPanValid: true,
    section: '194C',
    sectionDescription: 'Contractor Work (Non-Corporate)',
    paymentDate: '2026-07-24',
    natureOfPayment: 'Server rack relocation & logistics',
    amountPaid: 185000,
    tdsRate: 1,
    tdsAmount: 1850,
    surcharge: 0,
    cess: 0,
    totalTdsDeducted: 1850,
    quarter: 'Q2',
    formType: '26Q',
    minorHead: '200',
    certificateIssued: true,
    certificateNo: 'TDS-2026-Q2-0029',
    challanBSRCode: '0210088',
    challanNo: '88301',
    challanDate: '2026-08-05'
  }
];

export const INITIAL_CIRCULARS: GovtCircular[] = [
  {
    id: 'cir-2026-01',
    circularNo: 'Circular No. 228/22/2026-GST',
    authority: 'CBIC (GST)',
    date: '2026-08-01',
    title: 'Mandatory e-Invoicing Rollout for B2B Supplies Exceeding ₹5 Crore Turnover',
    summary: 'CBIC notifies strict mandatory issuance of electronic invoices (IRN generation on IRP portal) for all registered taxpayers with aggregate annual turnover surpassing ₹5 Crores in any preceding financial year.',
    keyTakeaways: [
      'Applicable on all B2B invoices, export invoices, and credit/debit notes.',
      'Invoices issued without IRN and QR code deemed invalid under GST Rule 48(4).',
      'Buyer cannot claim Input Tax Credit (ITC) if supplier fails to generate valid e-invoice.'
    ],
    impactArea: 'GST Invoicing',
    officialGazetteRef: 'Gazette of India, Extraordinary, Part II, Sec 3(i)',
    isImportant: true
  },
  {
    id: 'cir-2026-02',
    circularNo: 'Notification No. 84/2026 / F. No. 370142/18/2026-TPL',
    authority: 'CBDT (Income Tax)',
    date: '2026-07-28',
    title: 'Revised Standard Deduction of ₹75,000 and Section 87A Marginal Relief Guidelines',
    summary: 'CBDT operationalizes enhanced standard deduction of ₹75,000 under the New Tax Regime (Section 115BAC) and clarifies marginal relief calculation on incomes marginally exceeding ₹7,00,000 threshold.',
    keyTakeaways: [
      'Salaried individuals under New Regime get ₹75,000 deduction (Old regime remains ₹50,000).',
      'Net taxable income up to ₹7.75 Lakhs attracts zero tax liability under New Regime.',
      'Surcharge rate capped at 25% for high-net-worth individuals under Section 115BAC.'
    ],
    impactArea: 'Income Tax Slabs',
    officialGazetteRef: 'CBDT Income Tax Gazette Notification 84/2026',
    isImportant: true
  },
  {
    id: 'cir-2026-03',
    circularNo: 'Circular No. 12/2026-IT',
    authority: 'CBDT (Income Tax)',
    date: '2026-07-15',
    title: 'Higher TDS Deduction u/s 206AB and 206AA on Non-Operative / Inoperative PANs',
    summary: 'Deductors must mandatorily verify deductee PAN linkage with Aadhaar before applying standard TDS rates. Inoperative PAN attracts flat 20% TDS under Section 206AA.',
    keyTakeaways: [
      'Automated PAN-Aadhaar seeding status check required prior to filing Form 26Q/24Q.',
      'Deductor will be treated as assessee-in-default if lower TDS is deducted for inoperative PAN.',
      'No retrospective correction allowed without paying differential TDS interest u/s 201(1A).'
    ],
    impactArea: 'TDS Rates',
    officialGazetteRef: 'CBDT Circular 12/2026 on TDS Compliance',
    isImportant: true
  },
  {
    id: 'cir-2026-04',
    circularNo: 'Instruction No. 04/2026-GST',
    authority: 'CBIC (GST)',
    date: '2026-06-30',
    title: 'Automated Red-Flag Mechanism for GSTR-1 vs GSTR-3B and GSTR-2B ITC Mismatches',
    summary: 'GST portal introduces real-time DRC-01B and DRC-01C notices where tax liability or ITC variation between GSTR-1 and GSTR-3B exceeds the 10% or ₹25,000 threshold.',
    keyTakeaways: [
      'System auto-restricts subsequent month GSTR-1 filing if DRC-01B/C explanation is pending.',
      'Taxpayers have 7 days to deposit differential tax or submit reasoned justification.',
      'Suppliers with high ITC cancellation ratios will be flagged for automated physical audits.'
    ],
    impactArea: 'ITC Rules',
    officialGazetteRef: 'CBIC GST Compliance Circular 04/2026',
    isImportant: true
  },
  {
    id: 'cir-2026-05',
    circularNo: 'Press Release - Ministry of Finance',
    authority: 'Ministry of Finance',
    date: '2026-06-12',
    title: 'Rationalization of Capital Gains Tax: STCG at 20% and LTCG at 12.5% with ₹1.25L Exemption',
    summary: 'Standardization of holding periods and tax rates across equity, mutual funds, unlisted shares, and real estate for FY 2025-26 and AY 2026-27.',
    keyTakeaways: [
      'Short Term Capital Gain (STCG) on specified financial assets taxed at 20%.',
      'Long Term Capital Gain (LTCG) taxed at flat 12.5% with annual exemption increased to ₹1,25,000.',
      'Indexation benefit removed for real estate acquired post July 2024, with option for pre-2024 assets.'
    ],
    impactArea: 'Income Tax Slabs',
    officialGazetteRef: 'MoF Press Note 118/2026',
    isImportant: true
  }
];

export const INITIAL_DEADLINES: ComplianceDeadline[] = [
  {
    id: 'dl-1',
    title: 'GSTR-1 Monthly Return Filing',
    authority: 'GST',
    dueDate: '2026-08-11',
    formName: 'GSTR-1',
    description: 'Statement of outward supplies of goods or services for July 2026',
    period: 'July 2026',
    isMandatory: true,
    status: 'due_soon'
  },
  {
    id: 'dl-2',
    title: 'GSTR-3B Monthly Tax Payment & ITC Return',
    authority: 'GST',
    dueDate: '2026-08-20',
    formName: 'GSTR-3B',
    description: 'Summary return and payment of tax for taxpayers with turnover > ₹5 Cr',
    period: 'July 2026',
    isMandatory: true,
    status: 'upcoming'
  },
  {
    id: 'dl-3',
    title: 'TDS / TCS Deposit Challan 281 for July 2026',
    authority: 'TDS',
    dueDate: '2026-08-07',
    formName: 'Challan ITNS 281',
    description: 'Payment of tax deducted at source for the month of July 2026',
    period: 'July 2026',
    isMandatory: true,
    status: 'completed'
  },
  {
    id: 'dl-4',
    title: 'Advance Tax 2nd Installment (45%)',
    authority: 'Income Tax',
    dueDate: '2026-09-15',
    formName: 'Advance Tax Challan 280',
    description: 'Payment of 45% of estimated total income tax liability for FY 2026-27',
    period: 'Q2 (FY 2026-27)',
    isMandatory: true,
    status: 'upcoming'
  },
  {
    id: 'dl-5',
    title: 'Quarterly TDS Return Filing Form 26Q & 24Q (Q2)',
    authority: 'TDS',
    dueDate: '2026-10-31',
    formName: 'Form 26Q / 24Q',
    description: 'Quarterly statement of TDS deduction and deposit for Quarter 2 (Jul-Sep)',
    period: 'Q2 (FY 2026-27)',
    isMandatory: true,
    status: 'upcoming'
  },
  {
    id: 'dl-6',
    title: 'Income Tax Return (ITR) Filing for Non-Audit Assessees',
    authority: 'Income Tax',
    dueDate: '2026-07-31',
    formName: 'ITR-1 / ITR-2 / ITR-4',
    description: 'Annual return for individuals, HUFs, and non-audit business entities',
    period: 'AY 2026-27',
    isMandatory: true,
    status: 'completed'
  },
  {
    id: 'dl-7',
    title: 'Tax Audit Report u/s 44AB & ITR for Corporate Taxpayers',
    authority: 'Income Tax',
    dueDate: '2026-10-31',
    formName: 'Form 3CA/3CB-3CD & ITR-6',
    description: 'Submission of statutory tax audit report and corporate ITR',
    period: 'AY 2026-27',
    isMandatory: true,
    status: 'upcoming'
  }
];

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    timestamp: '2026-08-14T07:45:00Z',
    userId: 'usr-1',
    userName: 'CA Raghavendra Iyer',
    action: 'Cloud Synced Ledger & Tax Balances',
    entityType: 'Company Settings',
    entityId: 'comp-1',
    details: 'Synchronized local changes with Cloud Database replica and checked GSTIN status.'
  },
  {
    id: 'log-2',
    timestamp: '2026-08-12T11:20:00Z',
    userId: 'usr-2',
    userName: 'Priya Sundaram',
    action: 'Generated GSTR-1 JSON Payload',
    entityType: 'GST Return',
    entityId: 'GSTR1-2026-07',
    details: 'Validated 12 B2B invoices and HSN Table 12 for return period July 2026.'
  },
  {
    id: 'log-3',
    timestamp: '2026-08-09T14:10:00Z',
    userId: 'usr-3',
    userName: 'Suresh Mahajan',
    action: 'Posted Payment Voucher with 10% TDS',
    entityType: 'Voucher',
    entityId: 'vch-105',
    details: 'Office rent voucher posted with ₹36,000 TDS deducted u/s 194I.'
  }
];

export const INITIAL_EMPLOYEES: Employee[] = [
  {
    id: 'emp-101',
    companyId: 'comp-1',
    empCode: 'APX-001',
    name: 'Ananya Sharma',
    email: 'ananya.s@apexsolutions.in',
    phone: '+91 98201 12345',
    designation: 'Lead Software Architect',
    department: 'Engineering',
    pan: 'BNTPS4521Q',
    aadhaar: 'XXXX-XXXX-8921',
    uan: '100982347612',
    esicNumber: '',
    joiningDate: '2023-04-15',
    bankAccount: '5010023948123',
    bankIfsc: 'HDFC0000452',
    bankName: 'HDFC Bank Ltd',
    basicMonthly: 75000,
    hraMonthly: 37500,
    daMonthly: 0,
    specialAllowanceMonthly: 32500,
    conveyanceMonthly: 3000,
    otherAllowanceMonthly: 2000,
    ptMonthly: 200,
    pfDeductionOpted: true,
    esiEligible: false,
    taxRegime: 'New',
    tdsMonthlyEstimated: 12500,
    status: 'Active'
  },
  {
    id: 'emp-102',
    companyId: 'comp-1',
    empCode: 'APX-002',
    name: 'Rohan Mehra',
    email: 'rohan.m@apexsolutions.in',
    phone: '+91 98450 67890',
    designation: 'Senior Frontend Developer',
    department: 'Engineering',
    pan: 'CPLPM8901R',
    aadhaar: 'XXXX-XXXX-4512',
    uan: '100876543219',
    esicNumber: '',
    joiningDate: '2023-08-01',
    bankAccount: '002104000129384',
    bankIfsc: 'ICIC0000021',
    bankName: 'ICICI Bank Ltd',
    basicMonthly: 45000,
    hraMonthly: 22500,
    daMonthly: 0,
    specialAllowanceMonthly: 17500,
    conveyanceMonthly: 2500,
    otherAllowanceMonthly: 1500,
    ptMonthly: 200,
    pfDeductionOpted: true,
    esiEligible: false,
    taxRegime: 'New',
    tdsMonthlyEstimated: 4500,
    status: 'Active'
  },
  {
    id: 'emp-103',
    companyId: 'comp-1',
    empCode: 'APX-003',
    name: 'Kavita Deshmukh',
    email: 'kavita.d@apexsolutions.in',
    phone: '+91 97654 32109',
    designation: 'Accountant & Tax Executive',
    department: 'Finance & Accounts',
    pan: 'DKRPD1245T',
    aadhaar: 'XXXX-XXXX-9834',
    uan: '100765439812',
    esicNumber: '',
    joiningDate: '2024-01-10',
    bankAccount: '918020045612345',
    bankIfsc: 'UTIB0000918',
    bankName: 'Axis Bank Ltd',
    basicMonthly: 28000,
    hraMonthly: 14000,
    daMonthly: 0,
    specialAllowanceMonthly: 8000,
    conveyanceMonthly: 2000,
    otherAllowanceMonthly: 1000,
    ptMonthly: 200,
    pfDeductionOpted: true,
    esiEligible: false,
    taxRegime: 'New',
    tdsMonthlyEstimated: 850,
    status: 'Active'
  },
  {
    id: 'emp-104',
    companyId: 'comp-1',
    empCode: 'APX-004',
    name: 'Santosh Kumar Yadav',
    email: 'santosh.y@apexsolutions.in',
    phone: '+91 91234 56780',
    designation: 'Office Admin & IT Support',
    department: 'Operations',
    pan: 'AYTPY6789N',
    aadhaar: 'XXXX-XXXX-3341',
    uan: '100654321908',
    esicNumber: '31008945671234567',
    joiningDate: '2024-03-01',
    bankAccount: '30492817264',
    bankIfsc: 'SBIN0001234',
    bankName: 'State Bank of India',
    basicMonthly: 11000,
    hraMonthly: 5500,
    daMonthly: 0,
    specialAllowanceMonthly: 2000,
    conveyanceMonthly: 1000,
    otherAllowanceMonthly: 500,
    ptMonthly: 200,
    pfDeductionOpted: true,
    esiEligible: true, // Gross = 20,000 <= 21,000 (ESIC Applicable)
    taxRegime: 'New',
    tdsMonthlyEstimated: 0,
    status: 'Active'
  },
  {
    id: 'emp-105',
    companyId: 'comp-1',
    empCode: 'APX-005',
    name: 'Pooja Iyer',
    email: 'pooja.i@apexsolutions.in',
    phone: '+91 99887 76655',
    designation: 'HR & Talent Manager',
    department: 'Human Resources',
    pan: 'AJTPI3344K',
    aadhaar: 'XXXX-XXXX-1122',
    uan: '100543210987',
    esicNumber: '',
    joiningDate: '2023-11-15',
    bankAccount: '601298451234',
    bankIfsc: 'KKBK0000456',
    bankName: 'Kotak Mahindra Bank',
    basicMonthly: 38000,
    hraMonthly: 19000,
    daMonthly: 0,
    specialAllowanceMonthly: 13000,
    conveyanceMonthly: 2000,
    otherAllowanceMonthly: 1500,
    ptMonthly: 200,
    pfDeductionOpted: true,
    esiEligible: false,
    taxRegime: 'New',
    tdsMonthlyEstimated: 2600,
    status: 'Active'
  }
];

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'att-1',
    companyId: 'comp-1',
    employeeId: 'emp-101',
    employeeName: 'Ananya Sharma',
    empCode: 'APX-001',
    department: 'Engineering',
    date: '2026-08-14',
    punchInTime: '09:12:45 AM',
    punchOutTime: '06:15:30 PM',
    status: 'Present',
    workHours: 9.0,
    lateMinutes: 0,
    overtimeHours: 0.5,
    location: 'Cyber Tower Pune (Biometric Reader #1)',
    punchMethod: 'Biometric Device',
    deviceId: 'bio-01',
    syncedWithDevice: true,
    timestamp: '2026-08-14T03:42:45Z'
  },
  {
    id: 'att-2',
    companyId: 'comp-1',
    employeeId: 'emp-102',
    employeeName: 'Rohan Mehra',
    empCode: 'APX-002',
    department: 'Engineering',
    date: '2026-08-14',
    punchInTime: '09:28:10 AM',
    punchOutTime: '',
    status: 'Work From Home',
    workHours: 8.0,
    lateMinutes: 0,
    overtimeHours: 0,
    location: 'Bengaluru Remote (PWA Geo-Punch)',
    punchMethod: 'Web PWA',
    syncedWithDevice: true,
    timestamp: '2026-08-14T03:58:10Z'
  },
  {
    id: 'att-3',
    companyId: 'comp-1',
    employeeId: 'emp-103',
    employeeName: 'Kavita Deshmukh',
    empCode: 'APX-003',
    department: 'Finance & Accounts',
    date: '2026-08-14',
    punchInTime: '09:05:00 AM',
    punchOutTime: '06:02:18 PM',
    status: 'Present',
    workHours: 8.9,
    lateMinutes: 0,
    overtimeHours: 0,
    location: 'Cyber Tower Pune (Biometric Reader #2)',
    punchMethod: 'Biometric Device',
    deviceId: 'bio-02',
    syncedWithDevice: true,
    timestamp: '2026-08-14T03:35:00Z'
  },
  {
    id: 'att-4',
    companyId: 'comp-1',
    employeeId: 'emp-104',
    employeeName: 'Santosh Kumar Yadav',
    empCode: 'APX-004',
    department: 'Operations',
    date: '2026-08-14',
    punchInTime: '08:55:12 AM',
    punchOutTime: '05:58:40 PM',
    status: 'Present',
    workHours: 9.0,
    lateMinutes: 0,
    overtimeHours: 1.0,
    location: 'Cyber Tower Pune (Biometric Reader #1)',
    punchMethod: 'Biometric Device',
    deviceId: 'bio-01',
    syncedWithDevice: true,
    timestamp: '2026-08-14T03:25:12Z'
  },
  {
    id: 'att-5',
    companyId: 'comp-1',
    employeeId: 'emp-105',
    employeeName: 'Pooja Iyer',
    empCode: 'APX-005',
    department: 'Human Resources',
    date: '2026-08-14',
    punchInTime: '09:40:22 AM',
    punchOutTime: '',
    status: 'Present',
    workHours: 7.8,
    lateMinutes: 10,
    overtimeHours: 0,
    location: 'Cyber Tower Pune (Mobile App GPS Punch)',
    punchMethod: 'Mobile GPS',
    syncedWithDevice: true,
    timestamp: '2026-08-14T04:10:22Z'
  }
];

export const INITIAL_API_KEYS: APIKey[] = [
  {
    id: 'key-1',
    name: 'Tally Prime / ERP Real-Time Sync Key',
    key: 'tx_live_79a8bc43f1e924a088924bce',
    keyPrefix: 'tx_live_79a8...bce',
    scopes: ['all'],
    createdAt: '2026-08-01T10:00:00Z',
    lastUsedAt: '2026-08-14T06:12:00Z',
    status: 'Active'
  },
  {
    id: 'key-2',
    name: 'ZKTeco Biometric Machine Webhook Key',
    key: 'tx_bio_8832a0c4f8812e99bca210ef',
    keyPrefix: 'tx_bio_8832...0ef',
    scopes: ['attendance:sync'],
    createdAt: '2026-08-05T14:30:00Z',
    lastUsedAt: '2026-08-14T03:42:45Z',
    status: 'Active'
  },
  {
    id: 'key-3',
    name: 'HDFC Corporate Banking Payroll Batch Key',
    key: 'tx_bank_3391fe2a44bb012290145cde',
    keyPrefix: 'tx_bank_3391...cde',
    scopes: ['payroll:read', 'payroll:write'],
    createdAt: '2026-08-10T09:15:00Z',
    lastUsedAt: '2026-08-12T16:00:00Z',
    status: 'Active'
  }
];

export const INITIAL_WEBHOOKS: WebhookConfig[] = [
  {
    id: 'wh-1',
    url: 'https://api.apexsolutions.in/webhooks/biometric-punch',
    event: 'attendance.punch',
    secret: 'whsec_991823abce440192',
    createdAt: '2026-08-01T10:00:00Z',
    lastTriggeredAt: '2026-08-14T04:10:22Z',
    status: 'Active'
  },
  {
    id: 'wh-2',
    url: 'https://erp.apexsolutions.in/hooks/voucher-created',
    event: 'voucher.posted',
    secret: 'whsec_778129bbcc990145',
    createdAt: '2026-08-05T12:00:00Z',
    lastTriggeredAt: '2026-08-13T18:45:10Z',
    status: 'Active'
  }
];

export const INITIAL_BIOMETRIC_DEVICES: BiometricDeviceConfig[] = [
  {
    id: 'bio-01',
    deviceName: 'ZKTeco BioStation Pro (Main Entrance)',
    deviceType: 'ZKTeco',
    ipAddress: '192.168.1.120',
    port: 4370,
    location: 'Cyber Tower Hinjewadi Gate #1',
    lastSyncTime: '2026-08-14 09:15 AM',
    status: 'Online',
    autoSyncIntervalMinutes: 5
  },
  {
    id: 'bio-02',
    deviceName: 'eSSL SilkBio-101 (Finance & Server Floor)',
    deviceType: 'eSSL',
    ipAddress: '192.168.1.125',
    port: 5005,
    location: '4th Floor Accounts Wing',
    lastSyncTime: '2026-08-14 09:05 AM',
    status: 'Online',
    autoSyncIntervalMinutes: 10
  }
];

export const INITIAL_GMAIL_MESSAGES: GmailMessage[] = [
  {
    id: 'msg-gst-001',
    threadId: 'th-gst-001',
    subject: 'GST Portal Alert: GSTR-1 for July 2026 Processed Successfully [ARN: AA2707260192834]',
    from: 'GST System Helpdesk <donotreply@gst.gov.in>',
    to: 'accounts3@assetmax.in',
    date: '14 Aug 2026, 09:30 AM',
    internalDate: '1786689000000',
    labelIds: ['INBOX', 'STARRED'],
    snippet: 'Dear Taxpayer, GSTR-1 filed for GSTIN 27AAACA1234F1Z5 with ARN AA2707260192834 has been processed. 14 B2B invoices and credit notes synced...',
    bodyHtml: `<div style="font-family: Arial, sans-serif; padding: 16px; color: #1e293b;">
      <h3 style="color: #1e3a8a;">Goods and Services Tax Portal, India</h3>
      <p>Dear Taxpayer (Apex Technologies Private Limited),</p>
      <p>Your return <strong>GSTR-1</strong> for the tax period <strong>July 2026</strong> has been successfully validated and processed.</p>
      <table style="width: 100%; border-collapse: collapse; margin-top: 12px;">
        <tr style="background: #f1f5f9;"><td style="padding: 8px; border: 1px solid #cbd5e1;"><strong>GSTIN</strong></td><td style="padding: 8px; border: 1px solid #cbd5e1;">27AAACA1234F1Z5</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #cbd5e1;"><strong>Acknowledgement Reference No (ARN)</strong></td><td style="padding: 8px; border: 1px solid #cbd5e1;">AA2707260192834</td></tr>
        <tr style="background: #f1f5f9;"><td style="padding: 8px; border: 1px solid #cbd5e1;"><strong>Total Invoices</strong></td><td style="padding: 8px; border: 1px solid #cbd5e1;">14 Tax Invoices (₹18,45,000 Total Value)</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #cbd5e1;"><strong>Total Tax Auto-populated in GSTR-2B</strong></td><td style="padding: 8px; border: 1px solid #cbd5e1;">₹3,32,100 (CGST: ₹1,66,050 | SGST: ₹1,66,050)</td></tr>
      </table>
      <p style="margin-top: 14px; font-size: 13px; color: #64748b;">This is a system generated email. Please do not reply directly to this mail.</p>
    </div>`,
    category: 'gst',
    hasAttachments: true
  },
  {
    id: 'msg-tds-002',
    threadId: 'th-tds-002',
    subject: 'TRACES CPC: TDS Statement 26Q Q1 FY 2026-27 Accepted Without Defaults',
    from: 'TDS Reconciliation Analysis and Correction Enabling System <tdspc@cpc.gov.in>',
    to: 'accounts3@assetmax.in',
    date: '13 Aug 2026, 04:15 PM',
    internalDate: '1786603500000',
    labelIds: ['INBOX'],
    snippet: 'TAN: PNEC01928F. Form 26Q filed for Q1 (Apr-Jun 2026) verified with Token #9918237190. No short deduction or Section 234E late fee identified...',
    bodyHtml: `<div style="font-family: Arial, sans-serif; padding: 16px; color: #1e293b;">
      <h3 style="color: #047857;">Centralized Processing Cell (TDS) - TRACES</h3>
      <p>Dear Deductor,</p>
      <p>The Quarterly TDS Statement in <strong>Form 26Q</strong> for <strong>Quarter 1, FY 2026-27</strong> has been processed under Section 200A of Income Tax Act, 1961.</p>
      <ul>
        <li><strong>TAN:</strong> PNEC01928F</li>
        <li><strong>Deductee Records Processed:</strong> 18 valid PAN entries</li>
        <li><strong>Total Tax Deducted u/s 194C & 194J:</strong> ₹84,500</li>
        <li><strong>Default Status:</strong> NIL (Clean processing)</li>
      </ul>
      <p>Form 16A certificates can now be downloaded in batch from TRACES portal.</p>
    </div>`,
    category: 'tds',
    hasAttachments: false
  },
  {
    id: 'msg-inv-003',
    threadId: 'th-inv-003',
    subject: 'Tax Invoice #INV-2026-088 - Tech Mahindra Ltd - ERP Implementation Billing',
    from: 'Finance Team Tech Mahindra <vendor.billing@techmahindra.com>',
    to: 'accounts3@assetmax.in',
    date: '12 Aug 2026, 11:20 AM',
    internalDate: '1786500000000',
    labelIds: ['INBOX'],
    snippet: 'Please find attached Tax Invoice #INV-2026-088 for Cloud Infrastructure & Accounting Integration. Net amount ₹4,13,000 (Incl 18% GST). Payment due in 15 days...',
    bodyHtml: `<div style="font-family: Arial, sans-serif; padding: 16px; color: #1e293b;">
      <p>Hi Accounts Team,</p>
      <p>Please find attached our digitally signed Tax Invoice for the month of July 2026 regarding ERP Data Gateway implementation.</p>
      <p><strong>Invoice Details:</strong></p>
      <ul>
        <li><strong>Invoice No:</strong> TM/PUN/2026/088</li>
        <li><strong>Taxable Base:</strong> ₹3,50,000.00</li>
        <li><strong>GST @ 18% (SAC 998313):</strong> ₹63,000.00 (CGST ₹31,500 + SGST ₹31,500)</li>
        <li><strong>Invoice Total:</strong> ₹4,13,000.00</li>
        <li><strong>TDS Deductible u/s 194J (2%):</strong> ₹7,000.00</li>
        <li><strong>Net Payout Payable:</strong> ₹4,06,000.00</li>
      </ul>
      <p>Kindly process payment to HDFC Bank A/c 5020001928374 (IFSC: HDFC0000128).</p>
    </div>`,
    category: 'invoice',
    hasAttachments: true
  },
  {
    id: 'msg-pay-004',
    threadId: 'th-pay-004',
    subject: 'EPFO Electronic Challan cum Return (ECR) for July 2026 Uploaded Successfully',
    from: 'EPFO Web Portal <epfo.ecr@epfindia.gov.in>',
    to: 'accounts3@assetmax.in',
    date: '10 Aug 2026, 06:40 PM',
    internalDate: '1786350000000',
    labelIds: ['INBOX'],
    snippet: 'Establishment ID: MH/PUN/0091823/000. TRRN 1012608001928 generated. Total 12 member accounts credited with EPF, EPS and EDLI contributions of ₹1,42,800...',
    bodyHtml: `<div style="font-family: Arial, sans-serif; padding: 16px; color: #1e293b;">
      <h3 style="color: #b91c1c;">Employees Provident Fund Organisation, India</h3>
      <p>Dear Employer,</p>
      <p>Your Monthly ECR file for <strong>July 2026</strong> has been received and TRRN has been generated.</p>
      <p><strong>TRRN:</strong> 1012608001928 | <strong>Total Wage Month:</strong> 07/2026 | <strong>Employees Covered:</strong> 12</p>
      <p>Challan payment confirmation received from State Bank of India Gateway.</p>
    </div>`,
    category: 'payroll',
    hasAttachments: false
  },
  {
    id: 'msg-itr-005',
    threadId: 'th-itr-005',
    subject: 'Income Tax Department: Intimation u/s 143(1) for AY 2026-27 [PAN: AAACA1234F]',
    from: 'CPC Income Tax Bengaluru <intimations@cpc.incometax.gov.in>',
    to: 'accounts3@assetmax.in',
    date: '08 Aug 2026, 02:10 PM',
    internalDate: '1786180000000',
    labelIds: ['INBOX', 'STARRED'],
    snippet: 'Intimation under section 143(1) for Assessment Year 2026-27. Total taxable income determined as returned. Tax refund of ₹24,180 credited directly to Axis Bank...',
    bodyHtml: `<div style="font-family: Arial, sans-serif; padding: 16px; color: #1e293b;">
      <h3 style="color: #1e3a8a;">Income Tax Department, Government of India</h3>
      <p>Intimation under section 143(1) of the Income Tax Act, 1961</p>
      <p><strong>PAN:</strong> AAACA1234F | <strong>Assessment Year:</strong> 2026-27 | <strong>e-Filing Acknowledgment:</strong> 991823719283719</p>
      <p>Your Return of Income has been processed at CPC Bengaluru without any adjustments. Refund of ₹24,180 including interest u/s 244A has been released to verified bank account.</p>
    </div>`,
    category: 'incometax',
    hasAttachments: true
  }
];

export const EMAIL_TEMPLATES = [
  {
    id: 'tmpl-tax-invoice',
    title: 'Sales Tax Invoice Dispatch',
    category: 'invoice',
    subject: 'Tax Invoice #[InvoiceNumber] - [CompanyName] - Total ₹[Amount]',
    body: `Dear Client,\n\nPlease find attached the Tax Invoice for services/goods delivered during the recent period.\n\nInvoice Details:\n• Invoice No: [InvoiceNumber]\n• Date: [Date]\n• GSTIN: [GSTIN]\n• Taxable Amount: ₹[TaxableAmount]\n• Total Amount (Incl. GST): ₹[GrandTotal]\n\nKindly acknowledge receipt and initiate payment as per agreed terms.\n\nWarm regards,\nFinance & Accounts Team\n[CompanyName]`
  },
  {
    id: 'tmpl-tds-cert',
    title: 'TDS Certificate (Form 16A / Section 194J) Advice',
    category: 'tds',
    subject: 'TDS Deduction Advice for [Period] - Form 16A Details - PAN: [PAN]',
    body: `Dear Associate,\n\nThis is to notify you that Tax Deducted at Source (TDS) u/s 194J / 194C has been withheld and deposited against your PAN [PAN] for the period [Period].\n\nChallan Details:\n• Section: 194J (Fees for Professional / Technical Services)\n• Gross Bill Amount: ₹[GrossAmount]\n• TDS Withheld @ 2% / 10%: ₹[TDSAmount]\n• Challan BSR Code & Date: Deposited to Govt Treasury via OLTAS\n\nYou can verify the credit in your AIS / Form 26AS on the Income Tax Portal.\n\nBest regards,\nAccounts Department`
  },
  {
    id: 'tmpl-salary-payslip',
    title: 'Monthly Salary Pay Slip Dispatch',
    category: 'payroll',
    subject: 'Salary Pay Slip for [Month] [Year] - [EmployeeName] (Emp ID: [EmpID])',
    body: `Dear [EmployeeName],\n\nPlease find attached your Monthly Salary Pay Slip for [Month] [Year].\n\nSummary of Earnings & Deductions:\n• Gross Salary: ₹[GrossPay]\n• EPF Deduction (12%): ₹[EPF]\n• ESIC Deduction: ₹[ESIC]\n• Professional Tax (PT): ₹[PT]\n• TDS u/s 192: ₹[TDS]\n• Net Payout Credited: ₹[NetPay]\n\nThe net amount has been credited to your registered bank account.\n\nRegards,\nHuman Resources & Payroll Office`
  },
  {
    id: 'tmpl-gst-reconciliation',
    title: 'GST 2B ITC Discrepancy & Missing Invoice Reminder',
    category: 'gst',
    subject: 'Urgent: Missing Invoice in GSTR-2B for GSTIN [VendorGSTIN] - ITC Clearance Request',
    body: `Dear Vendor,\n\nUpon reconciling our purchase register with the GSTR-2B statement on the GST Portal, we noticed that Invoice #[InvoiceNo] dated [InvoiceDate] of ₹[Amount] has not yet been reflected in our eligible Input Tax Credit (ITC).\n\nKindly ensure this invoice is reported in your outward GSTR-1 before the 11th so that we can avail valid ITC u/s 16(2)(aa) of CGST Act.\n\nThank you for your prompt cooperation.\n\nTax & Compliance Cell`
  }
];


