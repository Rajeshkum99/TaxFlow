import { SalaryBreakupInput, SalaryBreakupResult, TDSMasterRate } from '../types';

export function calculateSalaryBreakup(input: SalaryBreakupInput): SalaryBreakupResult {
  const {
    annualCTC,
    basicPercentage = 50,
    hraPercentage = 50,
    isEpwCappedAt15k = true,
    isEsicApplicable = true,
    gratuityApplicable = true,
    professionalTaxMonthly = 200
  } = input;

  const monthlyCTC = Math.round(annualCTC / 12);

  // 1. Basic Salary
  const annualBasic = Math.round(annualCTC * (basicPercentage / 100));
  const monthlyBasic = Math.round(annualBasic / 12);

  // 2. HRA (Metro 50% or Non-Metro 40% of Basic)
  const monthlyHRA = Math.round(monthlyBasic * (hraPercentage / 100));
  const annualHRA = monthlyHRA * 12;

  // 3. Employer Statutory Contributions (Part of CTC)
  // Employer EPF: 12% of Basic, capped at ₹1,800/mo (12% of ₹15,000 ceiling) if opted
  let monthlyEmployerEPF = 0;
  if (isEpwCappedAt15k) {
    monthlyEmployerEPF = Math.min(1800, Math.round(monthlyBasic * 0.12));
  } else {
    monthlyEmployerEPF = Math.round(monthlyBasic * 0.12);
  }
  const annualEmployerEPF = monthlyEmployerEPF * 12;

  // Gratuity provision: (15/26 * Basic / 12) ~ 4.81% of Basic
  const monthlyGratuityProvision = gratuityApplicable ? Math.round(monthlyBasic * 0.0481) : 0;
  const annualGratuityProvision = monthlyGratuityProvision * 12;

  // Preliminary Gross to evaluate ESIC applicability (ceiling ₹21,000/mo)
  const preliminaryGross = monthlyCTC - monthlyEmployerEPF - monthlyGratuityProvision;
  const actualEsicApplicable = isEsicApplicable && preliminaryGross <= 21000;

  let monthlyEmployerESIC = 0;
  if (actualEsicApplicable) {
    // ESIC is 3.25% on gross wages
    monthlyEmployerESIC = Math.round(preliminaryGross * 0.0325);
  }
  const annualEmployerESIC = monthlyEmployerESIC * 12;

  // 4. Special Allowance / Flexible Benefit Plan (Balancing figure in CTC)
  const totalEmployerCosts = monthlyEmployerEPF + monthlyEmployerESIC + monthlyGratuityProvision;
  const monthlyGrossSalary = monthlyCTC - totalEmployerCosts;
  const annualGrossSalary = monthlyGrossSalary * 12;

  const monthlySpecialAllowance = Math.max(0, monthlyGrossSalary - monthlyBasic - monthlyHRA);
  const annualSpecialAllowance = monthlySpecialAllowance * 12;

  // 5. Employee Deductions (Deducted from Gross Salary)
  // Employee EPF: Matches 12% (up to ₹1,800 or actual)
  const monthlyEmployeeEPF = monthlyEmployerEPF;
  const annualEmployeeEPF = monthlyEmployeeEPF * 12;

  // Employee ESIC: 0.75% of Gross Wages
  const monthlyEmployeeESIC = actualEsicApplicable ? Math.round(monthlyGrossSalary * 0.0075) : 0;
  const annualEmployeeESIC = monthlyEmployeeESIC * 12;

  // Professional Tax (Standard ₹200/mo, ₹300 in Feb = ₹2,500/yr)
  const monthlyProfessionalTax = professionalTaxMonthly;
  const annualProfessionalTax = monthlyProfessionalTax * 12;

  // Estimated Monthly TDS under Section 115BAC (New Tax Regime Default):
  // ₹75,000 standard deduction u/s 16(ia)
  const taxableAnnualSalary = Math.max(0, annualGrossSalary - 75000);
  let annualIncomeTax = 0;
  if (taxableAnnualSalary > 300000) {
    if (taxableAnnualSalary <= 700000) {
      annualIncomeTax = (taxableAnnualSalary - 300000) * 0.05;
    } else if (taxableAnnualSalary <= 1000000) {
      annualIncomeTax = 20000 + (taxableAnnualSalary - 700000) * 0.10;
    } else if (taxableAnnualSalary <= 1200000) {
      annualIncomeTax = 50000 + (taxableAnnualSalary - 1000000) * 0.15;
    } else if (taxableAnnualSalary <= 1500000) {
      annualIncomeTax = 80000 + (taxableAnnualSalary - 1200000) * 0.20;
    } else {
      annualIncomeTax = 140000 + (taxableAnnualSalary - 1500000) * 0.30;
    }
  }

  // Sec 87A rebate: If total taxable income <= ₹7,00,000, 100% tax rebate
  if (taxableAnnualSalary <= 700000) {
    annualIncomeTax = 0;
  } else {
    // Add 4% Cess
    annualIncomeTax = Math.round(annualIncomeTax * 1.04);
  }
  const monthlyEstimatedTDS = Math.round(annualIncomeTax / 12);
  const annualEstimatedTDS = annualIncomeTax;

  const totalMonthlyDeductions = monthlyEmployeeEPF + monthlyEmployeeESIC + monthlyProfessionalTax + monthlyEstimatedTDS;
  const totalAnnualDeductions = totalMonthlyDeductions * 12;

  // 6. Net Take-Home / In-Hand Salary
  const monthlyTakeHome = Math.max(0, monthlyGrossSalary - totalMonthlyDeductions);
  const annualTakeHome = monthlyTakeHome * 12;
  const takeHomePercentageOfCTC = Number(((annualTakeHome / (annualCTC || 1)) * 100).toFixed(1));

  return {
    annualCTC,
    monthlyCTC,
    monthlyBasic,
    annualBasic,
    monthlyHRA,
    annualHRA,
    monthlySpecialAllowance,
    annualSpecialAllowance,
    monthlyGrossSalary,
    annualGrossSalary,
    monthlyEmployerEPF,
    annualEmployerEPF,
    monthlyEmployerESIC,
    annualEmployerESIC,
    monthlyGratuityProvision,
    annualGratuityProvision,
    totalEmployerContributions: annualEmployerEPF + annualEmployerESIC + annualGratuityProvision,
    monthlyEmployeeEPF,
    annualEmployeeEPF,
    monthlyEmployeeESIC,
    annualEmployeeESIC,
    monthlyProfessionalTax,
    annualProfessionalTax,
    monthlyEstimatedTDS,
    annualEstimatedTDS,
    totalMonthlyDeductions,
    totalAnnualDeductions,
    monthlyTakeHome,
    annualTakeHome,
    takeHomePercentageOfCTC
  };
}

export const TDS_MASTER_RATES: TDSMasterRate[] = [
  {
    section: '194C',
    oltasCode: '94C',
    natureOfPayment: 'Payment to Contractors & Subcontractors (Civil, Transport, Advertising, Catering, Works)',
    thresholdLimitINR: 30000,
    thresholdDescription: 'Single bill > ₹30,000 or Aggregate in FY > ₹1,00,000',
    rateIndividualHUF: 1.0,
    rateCompanyFirmLLP: 2.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: 'Transport contractors exempt if PAN provided and owning <= 10 goods carriages'
  },
  {
    section: '194J(a)',
    oltasCode: '94J',
    natureOfPayment: 'Fees for Technical Services (FTS) & Royalty / Call Center Operator Charges',
    thresholdLimitINR: 30000,
    thresholdDescription: 'Aggregate in FY > ₹30,000',
    rateIndividualHUF: 2.0,
    rateCompanyFirmLLP: 2.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: 'Reduced 2% rate applicable to Technical Services and Royalty under recent Finance Acts'
  },
  {
    section: '194J(b)',
    oltasCode: '94J',
    natureOfPayment: 'Fees for Professional Services (Legal, Medical, Engineering, CA/CS, Architecture, Director Fees)',
    thresholdLimitINR: 30000,
    thresholdDescription: 'Aggregate in FY > ₹30,000 (No threshold on Director Remuneration/Sitting Fees)',
    rateIndividualHUF: 10.0,
    rateCompanyFirmLLP: 10.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: 'Director sitting fees / commission taxable at 10% without any basic threshold'
  },
  {
    section: '194I(a)',
    oltasCode: '94I',
    natureOfPayment: 'Rent of Plant, Machinery, Equipment & Computer Hardware',
    thresholdLimitINR: 240000,
    thresholdDescription: 'Annual rent > ₹2,40,000 per payee',
    rateIndividualHUF: 2.0,
    rateCompanyFirmLLP: 2.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: '2% rate for movable equipment & machinery lease'
  },
  {
    section: '194I(b)',
    oltasCode: '94I',
    natureOfPayment: 'Rent of Immovable Property (Land, Commercial Office, Factory Building & Furniture)',
    thresholdLimitINR: 240000,
    thresholdDescription: 'Annual rent > ₹2,40,000 per payee',
    rateIndividualHUF: 10.0,
    rateCompanyFirmLLP: 10.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: '10% on commercial & factory leases. Subject to RCM under GST if unregistered landlord'
  },
  {
    section: '194Q',
    oltasCode: '94Q',
    natureOfPayment: 'TDS on Purchase of Goods (> ₹50 Lakhs) by Buyer having Turnover > ₹10 Crores',
    thresholdLimitINR: 5000000,
    thresholdDescription: 'Purchases > ₹50 Lakhs in FY from a resident seller',
    rateIndividualHUF: 0.1,
    rateCompanyFirmLLP: 0.1,
    penalty206AA: 5.0,
    applicableForm: '26Q',
    notes: 'Takes precedence over TCS Sec 206C(1H). 5% if seller fails to furnish PAN'
  },
  {
    section: '194H',
    oltasCode: '94H',
    natureOfPayment: 'Commission or Brokerage (excluding Insurance Commission u/s 194D)',
    thresholdLimitINR: 15000,
    thresholdDescription: 'Annual commission > ₹15,000 per payee',
    rateIndividualHUF: 2.0,
    rateCompanyFirmLLP: 2.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: 'Budget amendment reduced rate from 5% to 2% for ease of doing business'
  },
  {
    section: '194A',
    oltasCode: '94A',
    natureOfPayment: 'Interest other than Interest on Securities (Bank Fixed Deposits, Unsecured Loan Interest)',
    thresholdLimitINR: 40000,
    thresholdDescription: '₹40,000 (Banks/Co-op) / ₹50,000 (Senior Citizens) / ₹5,000 (Others)',
    rateIndividualHUF: 10.0,
    rateCompanyFirmLLP: 10.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: 'Form 15G / 15H valid for NIL deduction if estimated total income is below basic exemption'
  },
  {
    section: '194DA',
    oltasCode: '94D',
    natureOfPayment: 'Payment in respect of Life Insurance Policy Maturity / Payouts',
    thresholdLimitINR: 100000,
    thresholdDescription: 'Payout > ₹1,00,000 in FY',
    rateIndividualHUF: 5.0,
    rateCompanyFirmLLP: 5.0,
    penalty206AA: 20.0,
    applicableForm: '26Q',
    notes: 'Deducted only on income/gain component (Payout minus total premiums paid)'
  },
  {
    section: '206C(1H)',
    oltasCode: '6CR',
    natureOfPayment: 'TCS on Receipt of Sale Consideration for Goods exceeding ₹50 Lakhs',
    thresholdLimitINR: 5000000,
    thresholdDescription: 'Receipt > ₹50 Lakhs in FY (Seller Turnover > ₹10 Cr in previous FY)',
    rateIndividualHUF: 0.1,
    rateCompanyFirmLLP: 0.1,
    penalty206AA: 1.0,
    applicableForm: '27EQ' as any,
    notes: 'Not applicable if buyer has already deducted TDS u/s 194Q'
  }
];

export interface StatutoryUpdateItem {
  id: string;
  category: 'IT' | 'TDS' | 'GST' | 'ROC' | 'ESIC & EPF' | 'Salary Breakup' | 'Other';
  authority: string;
  circularNo: string;
  date: string;
  effectiveFrom: string;
  title: string;
  summary: string;
  impactScore: 'High' | 'Medium' | 'Critical';
  actionableSteps: string[];
}

export const LATEST_STATUTORY_UPDATES: StatutoryUpdateItem[] = [
  // Income Tax Updates
  {
    id: 'upd-it-1',
    category: 'IT',
    authority: 'CBDT / Ministry of Finance',
    circularNo: 'Notification No. 82/2025 • Finance Act',
    date: '2025-07-28',
    effectiveFrom: 'AY 2026-27 (FY 2025-26)',
    title: 'Revised Section 115BAC New Tax Regime Slabs & ₹75,000 Standard Deduction',
    summary: 'Central Board of Direct Taxes announced rationalized tax slabs under New Tax Regime: Nil up to 3L, 5% (3-7L), 10% (7-10L), 15% (10-12L), 20% (12-15L), 30% (>15L). Standard deduction for salaried assessees increased to ₹75,000 u/s 16(ia). Family pension deduction increased to ₹25,000.',
    impactScore: 'Critical',
    actionableSteps: [
      'Update employer payroll tax deduction (TDS u/s 192) using revised ₹75k standard deduction',
      'Verify Section 87A rebate eligibility (tax is NIL up to ₹7,00,000 taxable income)',
      'Check highest surcharge rate capped at 25% (previously 37% in Old Regime)'
    ]
  },
  {
    id: 'upd-it-2',
    category: 'IT',
    authority: 'CBDT',
    circularNo: 'Circular 14/2025 • Sec 111A & 112A',
    date: '2025-08-05',
    effectiveFrom: '2025-07-23 onwards',
    title: 'Rationalized Capital Gains: STCG @ 20% & LTCG @ 12.5% with ₹1.25L Exemption',
    summary: 'Short Term Capital Gains u/s 111A on listed equities/units increased to 20%. Long Term Capital Gains u/s 112A taxed at flat 12.5% with annual exemption ceiling raised from ₹1,00,000 to ₹1,25,000.',
    impactScore: 'High',
    actionableSteps: [
      'Recalculate advance tax installments for Q2, Q3, and Q4 considering revised 20% STCG and 12.5% LTCG',
      'Separate gains into pre and post July 23, 2024 periods for Schedule CG in ITR'
    ]
  },
  {
    id: 'upd-it-3',
    category: 'IT',
    authority: 'CBDT',
    circularNo: 'Order u/s 119 • Sec 115BAA',
    date: '2025-09-12',
    effectiveFrom: 'AY 2026-27',
    title: 'Corporate Tax Regime Sec 115BAA (22%) & MAT Sec 115JB Exemption Rules',
    summary: 'Domestic companies opting for Section 115BAA (22% flat base rate + 10% surcharge + 4% cess = 25.168% effective) are permanently exempted from Minimum Alternate Tax (MAT u/s 115JB). Companies retaining normal tax rates (25%/30%) continue to be subject to 15% MAT on Book Profits.',
    impactScore: 'High',
    actionableSteps: [
      'Assess Form 10-IC filing status before filing ITR-6',
      'Compare unabsorbed MAT credit u/s 115JAA versus future 25.168% tax liability'
    ]
  },

  // TDS Updates
  {
    id: 'upd-tds-1',
    category: 'TDS',
    authority: 'CBDT',
    circularNo: 'Circular No. 19/2025 • Finance Act',
    date: '2025-10-01',
    effectiveFrom: '2025-10-01',
    title: 'Reduction of TDS Rate on Commission u/s 194H from 5% to 2%',
    summary: 'Tax deduction at source rate on commission and brokerage payments under Section 194H has been officially reduced from 5% to 2% to improve business cash flows and align with technical service rates.',
    impactScore: 'High',
    actionableSteps: [
      'Update ERP & accounting voucher tax rates for Commission ledgers from 5% to 2%',
      'Ensure Form 26Q quarterly returns for Q3 reflects 2% deduction rate'
    ]
  },
  {
    id: 'upd-tds-2',
    category: 'TDS',
    authority: 'Income Tax Department',
    circularNo: 'Directorate of Systems • ITD-TDS-02',
    date: '2025-09-15',
    effectiveFrom: 'Immediate',
    title: 'Mandatory PAN-Aadhaar Linkage Verification & 20% Penal Rate u/s 206AA',
    summary: 'All deductors must verify inoperative PANs. Under Rule 114AAA, TDS on inoperative PANs must be deducted at higher penal rate of 20% u/s 206AA. Deductors who deduct at normal rate face short-deduction demand with 1% interest.',
    impactScore: 'Critical',
    actionableSteps: [
      'Run automated PAN-Aadhaar verification check in TaxMax TDS Module',
      'Issue warning notice to vendors with inoperative PANs prior to bill clearance'
    ]
  },

  // GST Updates
  {
    id: 'upd-gst-1',
    category: 'GST',
    authority: 'CBIC / GST Council',
    circularNo: 'Notification No. 12/2025-Central Tax',
    date: '2025-08-20',
    effectiveFrom: '2025-10-01',
    title: 'Mandatory B2B E-Invoicing u/s Rule 48(4) for Turnover > ₹5 Crores',
    summary: 'All registered taxpayers whose Aggregate Annual Turnover (AATO) in any preceding financial year from 2017-18 exceeds ₹5 Crores must generate 64-character Invoice Reference Numbers (IRN) and signed QR codes from IRP.',
    impactScore: 'Critical',
    actionableSteps: [
      'Ensure B2B sales invoices have valid 64-char IRN hash before dispatching goods',
      'Un-invoiced sales cannot be claimed as Input Tax Credit by buyers'
    ]
  },
  {
    id: 'upd-gst-2',
    category: 'GST',
    authority: 'GST Council / CBIC',
    circularNo: 'Circular No. 228/22/2025-GST',
    date: '2025-11-04',
    effectiveFrom: '2025-10-10',
    title: 'Commercial Property Renting under Reverse Charge Mechanism (RCM) u/s 9(3)',
    summary: 'Renting of commercial immovable property by an unregistered person to any registered business entity has been placed under Reverse Charge Mechanism. Registered tenant must pay GST @ 18% under cash ledger and claim ITC.',
    impactScore: 'High',
    actionableSteps: [
      'Book monthly commercial rent under RCM voucher type',
      'Deposit 18% GST via cash ledger in GSTR-3B Table 3.1(d) and avail ITC in Table 4(A)(3)'
    ]
  },

  // ROC & MCA Updates
  {
    id: 'upd-roc-1',
    category: 'ROC',
    authority: 'Ministry of Corporate Affairs (MCA)',
    circularNo: 'General Circular No. 04/2025 • Rule 3(1)',
    date: '2025-06-30',
    effectiveFrom: 'Mandatory Audit Period FY 2025-26',
    title: 'Strict MCA Audit Trail & Edit Log Mandate for Statutory Auditors',
    summary: 'Companies (Accounts) Rules, 2014 Rule 3(1) mandates every company using accounting software to maintain tamper-proof audit trail recording every edit, change, date stamp, and user ID throughout the financial year. Statutory auditors must explicitly report compliance in CARO 2020.',
    impactScore: 'Critical',
    actionableSteps: [
      'TaxMax SHA-256 sealed cryptographic hash chain satisfies MCA Rule 3(1) requirements',
      'Generate Auditor MCA Verification Certificate from Audit Trail module before AGM'
    ]
  },
  {
    id: 'upd-roc-2',
    category: 'ROC',
    authority: 'MCA',
    circularNo: 'Notification S.O. 1820(E) • Sec 2(85)',
    date: '2025-07-15',
    effectiveFrom: 'AY 2026-27',
    title: 'Small Company Threshold: Paid-up Capital <= ₹4 Cr & Turnover <= ₹40 Cr',
    summary: 'Threshold limits for Small Company classification under Section 2(85) of Companies Act 2013 stand at Paid-up Capital not exceeding ₹4 Crores and Annual Turnover not exceeding ₹40 Crores. Eligible for abridged annual returns (MGT-7A) and exemption from Cash Flow Statement.',
    impactScore: 'Medium',
    actionableSteps: [
      'Check company eligibility to file Form MGT-7A instead of standard MGT-7',
      'Verify CARO 2020 exemption if private company meets small company criteria'
    ]
  },

  // ESIC & EPF Updates
  {
    id: 'upd-epf-1',
    category: 'ESIC & EPF',
    authority: 'EPFO (Ministry of Labour & Employment)',
    circularNo: 'Circular No. Act/82/2025 • EPFO Rules',
    date: '2025-07-02',
    effectiveFrom: 'FY 2025-26',
    title: 'EPF Interest Rate Confirmed at 8.25% & ₹15,000 Wage Ceiling Rules',
    summary: 'Central Board of Trustees approved 8.25% annual interest on EPF accumulations for FY 2024-25 / FY 2025-26. Statutory wage ceiling remains at ₹15,000/month for compulsory EPF coverage. Employer EPS contribution capped at ₹1,250 (8.33% of ₹15,000).',
    impactScore: 'High',
    actionableSteps: [
      'Reconcile Electronic Challan cum Return (ECR) monthly filing by 15th of each month',
      'Maintain separate accounting for EDLI (0.5%) and Admin Charges (0.5%)'
    ]
  },
  {
    id: 'upd-esic-1',
    category: 'ESIC & EPF',
    authority: 'ESIC (Ministry of Labour & Employment)',
    circularNo: 'ESIC Notification No. 11/2025',
    date: '2025-08-14',
    effectiveFrom: 'Immediate',
    title: 'ESIC Wage Ceiling of ₹21,000 & 4% Total Contribution Rate',
    summary: 'ESIC coverage applies to all employees drawing monthly gross wages up to ₹21,000 (₹25,000 for persons with disability). Employee contribution is 0.75% of gross wages and Employer contribution is 3.25%, totaling 4.00%. Monthly deposit due by 15th of following month.',
    impactScore: 'High',
    actionableSteps: [
      'Audit monthly salary register: auto-exclude employees crossing ₹21,000 wage ceiling',
      'Deposit ESIC challan via ESIC portal before 15th to avoid 12% penal interest'
    ]
  }
];
