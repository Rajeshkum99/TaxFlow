import { IncomeTaxComputation, Voucher, ClientCompany, TDSRecord } from '../types';

export interface TaxCalculationResult {
  taxableValue: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalTax: number;
  grandTotal: number;
}

export function calculateGST(
  rate: number,
  quantity: number,
  unitRate: number,
  discount: number,
  isInterState: boolean,
  cessRate: number = 0
): TaxCalculationResult {
  const baseValue = quantity * unitRate;
  const taxableValue = Math.max(0, baseValue - discount);

  let cgstRate = 0;
  let sgstRate = 0;
  let igstRate = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (isInterState) {
    igstRate = rate;
    igstAmount = Number(((taxableValue * igstRate) / 100).toFixed(2));
  } else {
    cgstRate = rate / 2;
    sgstRate = rate / 2;
    cgstAmount = Number(((taxableValue * cgstRate) / 100).toFixed(2));
    sgstAmount = Number(((taxableValue * sgstRate) / 100).toFixed(2));
  }

  const cessAmount = cessRate > 0 ? Number(((taxableValue * cessRate) / 100).toFixed(2)) : 0;
  const totalTax = Number((cgstAmount + sgstAmount + igstAmount + cessAmount).toFixed(2));
  const grandTotal = Number((taxableValue + totalTax).toFixed(2));

  return {
    taxableValue,
    cgstRate,
    sgstRate,
    igstRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    cessAmount,
    totalTax,
    grandTotal
  };
}

export const TDS_SECTIONS_CONFIG: Record<string, { name: string; standardRate: number; threshold: number; desc: string }> = {
  '194C': { name: 'Payment to Contractors & Subcontractors', standardRate: 1.0, threshold: 30000, desc: '1% for Indiv/HUF, 2% for Company/LLP (Single bill >30k or Annual >1L)' },
  '194J': { name: 'Fees for Professional / Technical Services', standardRate: 10.0, threshold: 30000, desc: '10% for Professional, 2% for Technical services (>30,000 p.a.)' },
  '194I_Land': { name: 'Rent on Land, Building or Furniture', standardRate: 10.0, threshold: 240000, desc: '10% TDS for Rent on immovable property (>2.4 Lakhs p.a.)' },
  '194I_Machinery': { name: 'Rent on Plant, Equipment & Machinery', standardRate: 2.0, threshold: 240000, desc: '2% TDS on hiring of machinery or equipment (>2.4 Lakhs p.a.)' },
  '194H': { name: 'Commission and Brokerage', standardRate: 2.0, threshold: 15000, desc: '2% TDS on brokerage/commission (>15,000 p.a.)' },
  '194Q': { name: 'TDS on Purchase of Goods', standardRate: 0.1, threshold: 5000000, desc: '0.1% TDS on purchase value exceeding 50 Lakhs from resident supplier' },
  '194A': { name: 'Interest other than Interest on Securities', standardRate: 10.0, threshold: 40000, desc: '10% on bank interest exceeding 40,000 (50k for senior citizens)' },
  '192': { name: 'Salaries', standardRate: 0.0, threshold: 750000, desc: 'Average rate of Income Tax applicable on employee taxable salary' }
};

export function calculateTDS(
  amount: number,
  section: string,
  pan: string,
  isCompanyDeductee: boolean = false
): { tdsRate: number; tdsAmount: number; isHighRateSection206AA: boolean; explanation: string } {
  const panValid = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan.trim().toUpperCase());
  
  if (!panValid) {
    // Section 206AA penalty rate
    const tdsAmount = Number(((amount * 20) / 100).toFixed(2));
    return {
      tdsRate: 20,
      tdsAmount,
      isHighRateSection206AA: true,
      explanation: 'Higher 20% rate applied u/s 206AA due to invalid or non-furnished PAN.'
    };
  }

  const config = TDS_SECTIONS_CONFIG[section] || { name: 'General TDS', standardRate: 2.0, threshold: 0, desc: '' };
  let rate = config.standardRate;

  if (section === '194C') {
    rate = isCompanyDeductee ? 2.0 : 1.0;
  }

  const tdsAmount = Number(((amount * rate) / 100).toFixed(2));
  return {
    tdsRate: rate,
    tdsAmount,
    isHighRateSection206AA: false,
    explanation: `${rate}% u/s ${section} (${config.name})`
  };
}

export function computeIncomeTax(data: {
  taxpayerCategory: 'Individual (<60)' | 'Senior Citizen (60-80)' | 'Super Senior (>80)' | 'Firm/LLP' | 'Domestic Company';
  salaryIncomeGross: number;
  professionalTax: number;
  incomeFromHouseProperty: number;
  profitsFromBusinessProfession: number;
  shortTermCapitalGains: number; // STCG (20%)
  longTermCapitalGains: number;  // LTCG (12.5%)
  incomeFromOtherSources: number;
  deduction80C: number;
  deduction80D: number;
  deduction80CCD_1B: number;
  deduction80G: number;
  deduction80TTA: number;
  otherDeductions: number;
  tdsPaidTotal: number;
  advanceTaxPaid: number;
  selfAssessmentTaxPaid: number;
}): {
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
  recommendedRegime: 'New Regime (Default u/s 115BAC)' | 'Old Regime';
  taxSavingsAmount: number;
  netPayableOrRefund: number;
} {
  const {
    salaryIncomeGross,
    professionalTax,
    incomeFromHouseProperty,
    profitsFromBusinessProfession,
    shortTermCapitalGains,
    longTermCapitalGains,
    incomeFromOtherSources,
    deduction80C,
    deduction80D,
    deduction80CCD_1B,
    deduction80G,
    deduction80TTA,
    otherDeductions,
    tdsPaidTotal,
    advanceTaxPaid,
    selfAssessmentTaxPaid
  } = data;

  // Capital Gains special rates (Post Budget amendments: STCG 20%, LTCG 12.5% above 1.25L)
  const taxableLTCG = Math.max(0, longTermCapitalGains - 125000);
  const specialRateTax = Number(((shortTermCapitalGains * 0.20) + (taxableLTCG * 0.125)).toFixed(2));

  // Regular income excluding special rate capital gains
  const otherNormalIncome = profitsFromBusinessProfession + incomeFromHouseProperty + incomeFromOtherSources;

  // --- NEW REGIME CALCULATION (FY 2025-26 / Sec 115BAC) ---
  const newStdDeduction = salaryIncomeGross > 0 ? Math.min(75000, salaryIncomeGross) : 0;
  const newNetSalary = Math.max(0, salaryIncomeGross - newStdDeduction - professionalTax);
  const newGrossTotal = newNetSalary + otherNormalIncome + shortTermCapitalGains + longTermCapitalGains;
  const newSlabTaxableIncome = Math.max(0, newNetSalary + otherNormalIncome);

  let newTaxOnSlabs = 0;
  if (newSlabTaxableIncome > 300000) {
    if (newSlabTaxableIncome <= 700000) {
      newTaxOnSlabs += (newSlabTaxableIncome - 300000) * 0.05;
    } else if (newSlabTaxableIncome <= 1000000) {
      newTaxOnSlabs += 400000 * 0.05 + (newSlabTaxableIncome - 700000) * 0.10;
    } else if (newSlabTaxableIncome <= 1200000) {
      newTaxOnSlabs += 400000 * 0.05 + 300000 * 0.10 + (newSlabTaxableIncome - 1000000) * 0.15;
    } else if (newSlabTaxableIncome <= 1500000) {
      newTaxOnSlabs += 400000 * 0.05 + 300000 * 0.10 + 200000 * 0.15 + (newSlabTaxableIncome - 1200000) * 0.20;
    } else {
      newTaxOnSlabs += 400000 * 0.05 + 300000 * 0.10 + 200000 * 0.15 + 300000 * 0.20 + (newSlabTaxableIncome - 1500000) * 0.30;
    }
  }

  let newTotalTaxBeforeRebate = newTaxOnSlabs + specialRateTax;
  let newRebate87A = 0;

  // New regime 87A rebate: If total taxable income <= 7,00,000, 100% tax rebate
  const totalNewTaxable = newSlabTaxableIncome + shortTermCapitalGains + taxableLTCG;
  if (totalNewTaxable <= 700000) {
    newRebate87A = newTotalTaxBeforeRebate;
  }

  const newTaxAfterRebate = Math.max(0, newTotalTaxBeforeRebate - newRebate87A);
  
  // Surcharge (New regime capped at 25%)
  let newSurcharge = 0;
  if (totalNewTaxable > 5000000 && totalNewTaxable <= 10000000) {
    newSurcharge = newTaxAfterRebate * 0.10;
  } else if (totalNewTaxable > 10000000 && totalNewTaxable <= 20000000) {
    newSurcharge = newTaxAfterRebate * 0.15;
  } else if (totalNewTaxable > 20000000) {
    newSurcharge = newTaxAfterRebate * 0.25;
  }

  const newCess = Number(((newTaxAfterRebate + newSurcharge) * 0.04).toFixed(2));
  const newRegimeTotalTax = Math.round(newTaxAfterRebate + newSurcharge + newCess);

  // --- OLD REGIME CALCULATION ---
  const oldStdDeduction = salaryIncomeGross > 0 ? Math.min(50000, salaryIncomeGross) : 0;
  const oldNetSalary = Math.max(0, salaryIncomeGross - oldStdDeduction - professionalTax);
  const oldGrossTotal = oldNetSalary + otherNormalIncome + shortTermCapitalGains + longTermCapitalGains;

  // Chapter VI-A Deductions
  const capped80C = Math.min(150000, Math.max(0, deduction80C));
  const capped80D = Math.min(100000, Math.max(0, deduction80D));
  const capped80CCD = Math.min(50000, Math.max(0, deduction80CCD_1B));
  const capped80TTA = Math.min(10000, Math.max(0, deduction80TTA));
  const totalDeductions = capped80C + capped80D + capped80CCD + capped80TTA + deduction80G + otherDeductions;

  const oldSlabTaxableIncome = Math.max(0, (oldNetSalary + otherNormalIncome) - totalDeductions);

  let oldTaxOnSlabs = 0;
  let basicExemption = 250000;
  if (data.taxpayerCategory === 'Senior Citizen (60-80)') basicExemption = 300000;
  if (data.taxpayerCategory === 'Super Senior (>80)') basicExemption = 500000;

  if (oldSlabTaxableIncome > basicExemption) {
    if (oldSlabTaxableIncome <= 500000) {
      oldTaxOnSlabs += (oldSlabTaxableIncome - basicExemption) * 0.05;
    } else if (oldSlabTaxableIncome <= 1000000) {
      oldTaxOnSlabs += (500000 - basicExemption) * 0.05 + (oldSlabTaxableIncome - 500000) * 0.20;
    } else {
      oldTaxOnSlabs += (500000 - basicExemption) * 0.05 + 500000 * 0.20 + (oldSlabTaxableIncome - 1000000) * 0.30;
    }
  }

  let oldTotalTaxBeforeRebate = oldTaxOnSlabs + specialRateTax;
  let oldRebate87A = 0;
  const totalOldTaxable = oldSlabTaxableIncome + shortTermCapitalGains + taxableLTCG;

  if (totalOldTaxable <= 500000) {
    oldRebate87A = Math.min(12500, oldTotalTaxBeforeRebate);
  }

  const oldTaxAfterRebate = Math.max(0, oldTotalTaxBeforeRebate - oldRebate87A);

  let oldSurcharge = 0;
  if (totalOldTaxable > 5000000 && totalOldTaxable <= 10000000) {
    oldSurcharge = oldTaxAfterRebate * 0.10;
  } else if (totalOldTaxable > 10000000 && totalOldTaxable <= 20000000) {
    oldSurcharge = oldTaxAfterRebate * 0.15;
  } else if (totalOldTaxable > 20000000 && totalOldTaxable <= 50000000) {
    oldSurcharge = oldTaxAfterRebate * 0.25;
  } else if (totalOldTaxable > 50000000) {
    oldSurcharge = oldTaxAfterRebate * 0.37;
  }

  const oldCess = Number(((oldTaxAfterRebate + oldSurcharge) * 0.04).toFixed(2));
  const oldRegimeTotalTax = Math.round(oldTaxAfterRebate + oldSurcharge + oldCess);

  const recommendedRegime = newRegimeTotalTax <= oldRegimeTotalTax ? 'New Regime (Default u/s 115BAC)' : 'Old Regime';
  const taxSavingsAmount = Math.abs(newRegimeTotalTax - oldRegimeTotalTax);

  const chosenTax = recommendedRegime.startsWith('New') ? newRegimeTotalTax : oldRegimeTotalTax;
  const totalTaxesPaid = tdsPaidTotal + advanceTaxPaid + selfAssessmentTaxPaid;
  const netPayableOrRefund = chosenTax - totalTaxesPaid;

  return {
    newRegime: {
      grossTotalIncome: newGrossTotal,
      standardDeduction: newStdDeduction,
      taxableIncome: totalNewTaxable,
      taxOnSlabs: newTaxOnSlabs,
      specialRateTax,
      rebate87A: newRebate87A,
      taxAfterRebate: newTaxAfterRebate,
      surcharge: newSurcharge,
      cess: newCess,
      totalTaxLiability: newRegimeTotalTax
    },
    oldRegime: {
      grossTotalIncome: oldGrossTotal,
      standardDeduction: oldStdDeduction,
      chapterVIADeductions: totalDeductions,
      taxableIncome: totalOldTaxable,
      taxOnSlabs: oldTaxOnSlabs,
      specialRateTax,
      rebate87A: oldRebate87A,
      taxAfterRebate: oldTaxAfterRebate,
      surcharge: oldSurcharge,
      cess: oldCess,
      totalTaxLiability: oldRegimeTotalTax
    },
    recommendedRegime,
    taxSavingsAmount,
    netPayableOrRefund
  };
}

// -------------------------------------------------------------
// CORPORATE TAX CALCULATOR (Section 115BAA vs Normal with MAT 115JB)
// -------------------------------------------------------------
export interface CorporateTaxResult {
  turnover: number;
  bookProfitPBT: number;
  taxableBusinessIncome: number;
  capitalGainsTax: number;
  
  sec115BAA: {
    taxableIncome: number;
    baseTaxRate: number; // 22%
    baseTax: number;
    surchargeRate: number; // 10%
    surcharge: number;
    cess: number; // 4%
    effectiveTaxRate: number; // 25.168%
    totalTaxLiability: number;
    matApplicable: boolean;
  };

  normalRegime: {
    taxableIncome: number;
    baseTaxRate: number; // 25% (<=400Cr) or 30%
    baseTax: number;
    surchargeRate: number; // 7% (>1Cr to 10Cr) or 12% (>10Cr)
    surcharge: number;
    cess: number; // 4%
    normalTaxLiability: number;
    
    matBookProfit: number;
    matBaseRate: number; // 15%
    matBaseTax: number;
    matSurcharge: number;
    matCess: number;
    matLiability: number;
    
    isMatPayable: boolean;
    finalPayable: number;
    matCreditGenerated: number;
  };

  recommendedRegime: 'Section 115BAA (22% Concessional)' | 'Normal Corporate Regime';
  taxSavingsAmount: number;
  totalTaxesPaid: number;
  netPayableOrRefund: number;
}

export function computeCorporateTax(data: {
  turnover: number;
  bookProfitPBT: number;
  bookDepreciation: number;
  itActSec32Depreciation: number;
  disallowances43B: number;
  shortTermCapitalGains: number;
  longTermCapitalGains: number;
  otherIncome: number;
  tdsPaidTotal: number;
  advanceTaxPaid: number;
  turnoverExceeds400Cr?: boolean;
}): CorporateTaxResult {
  const {
    turnover,
    bookProfitPBT,
    bookDepreciation,
    itActSec32Depreciation,
    disallowances43B,
    shortTermCapitalGains,
    longTermCapitalGains,
    otherIncome,
    tdsPaidTotal,
    advanceTaxPaid,
    turnoverExceeds400Cr = false
  } = data;

  // Capital gains tax
  const capGainsTax = Math.round((shortTermCapitalGains * 0.20) + (Math.max(0, longTermCapitalGains - 125000) * 0.125));

  // Compute taxable business income:
  // Book PBT + Book Dep - IT Act Dep + 43B Disallowances
  const adjustedBusinessIncome = Math.max(
    0,
    bookProfitPBT + bookDepreciation - itActSec32Depreciation + disallowances43B
  );
  const totalTaxableIncome = adjustedBusinessIncome + otherIncome + shortTermCapitalGains + longTermCapitalGains;

  // 1. SECTION 115BAA (Concessional 22%)
  const baaBaseRate = 0.22;
  const baaBaseTax = Math.round(totalTaxableIncome * baaBaseRate);
  const baaSurchargeRate = 0.10; // Flat 10%
  const baaSurcharge = Math.round(baaBaseTax * baaSurchargeRate);
  const baaCess = Math.round((baaBaseTax + baaSurcharge) * 0.04);
  const baaTotalLiability = baaBaseTax + baaSurcharge + baaCess;

  // 2. NORMAL CORPORATE REGIME (25% or 30% + MAT u/s 115JB @ 15%)
  const normBaseRate = turnoverExceeds400Cr ? 0.30 : 0.25;
  const normBaseTax = Math.round(totalTaxableIncome * normBaseRate);
  
  let normSurchargeRate = 0;
  if (totalTaxableIncome > 10000000 && totalTaxableIncome <= 100000000) {
    normSurchargeRate = 0.07; // 7%
  } else if (totalTaxableIncome > 100000000) {
    normSurchargeRate = 0.12; // 12%
  }
  const normSurcharge = Math.round(normBaseTax * normSurchargeRate);
  const normCess = Math.round((normBaseTax + normSurcharge) * 0.04);
  const normNormalTaxLiability = normBaseTax + normSurcharge + normCess;

  // MAT Calculation u/s 115JB (15% on Book Profit)
  const matBookProfit = Math.max(0, bookProfitPBT);
  const matBaseRate = 0.15;
  const matBaseTax = Math.round(matBookProfit * matBaseRate);
  let matSurchargeRate = 0;
  if (matBookProfit > 10000000 && matBookProfit <= 100000000) {
    matSurchargeRate = 0.07;
  } else if (matBookProfit > 100000000) {
    matSurchargeRate = 0.12;
  }
  const matSurcharge = Math.round(matBaseTax * matSurchargeRate);
  const matCess = Math.round((matBaseTax + matSurcharge) * 0.04);
  const matLiability = matBaseTax + matSurcharge + matCess;

  const isMatPayable = matLiability > normNormalTaxLiability;
  const normFinalPayable = Math.max(normNormalTaxLiability, matLiability);
  const matCreditGenerated = Math.max(0, matLiability - normNormalTaxLiability);

  const recommendedRegime = baaTotalLiability <= normFinalPayable
    ? 'Section 115BAA (22% Concessional)'
    : 'Normal Corporate Regime';
  const taxSavingsAmount = Math.abs(baaTotalLiability - normFinalPayable);

  const selectedTax = recommendedRegime.includes('115BAA') ? baaTotalLiability : normFinalPayable;
  const totalTaxesPaid = tdsPaidTotal + advanceTaxPaid;
  const netPayableOrRefund = selectedTax - totalTaxesPaid;

  return {
    turnover,
    bookProfitPBT,
    taxableBusinessIncome: adjustedBusinessIncome,
    capitalGainsTax: capGainsTax,
    sec115BAA: {
      taxableIncome: totalTaxableIncome,
      baseTaxRate: 22,
      baseTax: baaBaseTax,
      surchargeRate: 10,
      surcharge: baaSurcharge,
      cess: baaCess,
      effectiveTaxRate: 25.168,
      totalTaxLiability: baaTotalLiability,
      matApplicable: false
    },
    normalRegime: {
      taxableIncome: totalTaxableIncome,
      baseTaxRate: normBaseRate * 100,
      baseTax: normBaseTax,
      surchargeRate: normSurchargeRate * 100,
      surcharge: normSurcharge,
      cess: normCess,
      normalTaxLiability: normNormalTaxLiability,
      matBookProfit,
      matBaseRate: 15,
      matBaseTax,
      matSurcharge,
      matCess,
      matLiability,
      isMatPayable,
      finalPayable: normFinalPayable,
      matCreditGenerated
    },
    recommendedRegime,
    taxSavingsAmount,
    totalTaxesPaid,
    netPayableOrRefund
  };
}

// -------------------------------------------------------------
// PARTNERSHIP FIRM & LLP TAX CALCULATOR (Sec 40(b) & AMT 115JC)
// -------------------------------------------------------------
export interface PartnershipLLPTaxResult {
  constitution: 'Partnership Firm' | 'LLP';
  grossTurnover: number;
  bookProfitBeforeRemuneration: number;
  statutoryMaxRemuneration40b: number;
  claimedRemuneration: number;
  allowedRemuneration: number;
  disallowedRemuneration: number;
  claimedInterestOnCapital: number;
  allowedInterestOnCapital: number;
  disallowedInterest: number;
  netTaxableIncome: number;
  baseTaxRate: number; // 30%
  baseTax: number;
  surchargeRate: number; // 12% if > 1 Cr
  surcharge: number;
  cess: number; // 4%
  normalTaxLiability: number;
  adjustedTotalIncome: number;
  amtBaseRate: number; // 18.5%
  amtBaseTax: number;
  amtSurcharge: number;
  amtCess: number;
  amtLiability: number;
  isAmtPayable: boolean;
  totalTaxLiability: number;
  amtCreditCarriedForward: number;
  totalTaxesPaid: number;
  netPayableOrRefund: number;
}

export function computePartnershipAndLLPTax(data: {
  constitution: 'Partnership Firm' | 'LLP';
  grossTurnover: number;
  bookProfitBeforeRemuneration: number;
  claimedPartnerRemuneration: number;
  claimedPartnerCapitalInterest: number; // Interest up to 12% allowed
  partnerCapitalBalance: number;
  otherIncome: number;
  deductionsChapterVIA: number; // Sec 80JJAA etc
  tdsPaidTotal: number;
  advanceTaxPaid: number;
}): PartnershipLLPTaxResult {
  const {
    constitution,
    grossTurnover,
    bookProfitBeforeRemuneration,
    claimedPartnerRemuneration,
    claimedPartnerCapitalInterest,
    partnerCapitalBalance,
    otherIncome,
    deductionsChapterVIA,
    tdsPaidTotal,
    advanceTaxPaid
  } = data;

  // 1. Statutory Section 40(b) Working Partner Remuneration Ceiling
  let statutoryMax40b = 150000;
  if (bookProfitBeforeRemuneration <= 0) {
    statutoryMax40b = 150000;
  } else if (bookProfitBeforeRemuneration <= 300000) {
    statutoryMax40b = Math.max(150000, Math.round(bookProfitBeforeRemuneration * 0.90));
  } else {
    statutoryMax40b = Math.round(270000 + ((bookProfitBeforeRemuneration - 300000) * 0.60));
  }

  const allowedRemuneration = Math.min(claimedPartnerRemuneration, statutoryMax40b);
  const disallowedRemuneration = Math.max(0, claimedPartnerRemuneration - statutoryMax40b);

  // 2. Partner Capital Interest (Max 12% simple interest per annum u/s 40(b)(iv))
  const max12PctInterest = Math.round(partnerCapitalBalance * 0.12);
  const allowedInterest = Math.min(claimedPartnerCapitalInterest, max12PctInterest);
  const disallowedInterest = Math.max(0, claimedPartnerCapitalInterest - max12PctInterest);

  // Net Taxable Total Income
  const netBusinessIncome = Math.max(
    0,
    bookProfitBeforeRemuneration - allowedRemuneration - allowedInterest
  );
  const netTaxableIncome = Math.max(0, netBusinessIncome + otherIncome - deductionsChapterVIA);

  // 3. Normal Tax @ Flat 30%
  const baseTaxRate = 30;
  const baseTax = Math.round(netTaxableIncome * 0.30);
  
  let surchargeRate = 0;
  if (netTaxableIncome > 10000000) {
    surchargeRate = 12; // 12% if total income exceeds ₹1 Crore
  }
  const surcharge = Math.round(baseTax * (surchargeRate / 100));
  const cess = Math.round((baseTax + surcharge) * 0.04);
  const normalTaxLiability = baseTax + surcharge + cess;

  // 4. Alternate Minimum Tax (AMT) u/s 115JC @ 18.5%
  const adjustedTotalIncome = netTaxableIncome + deductionsChapterVIA;
  const amtBaseRate = 18.5;
  const amtBaseTax = Math.round(adjustedTotalIncome * 0.185);
  let amtSurchargeRate = 0;
  if (adjustedTotalIncome > 10000000) {
    amtSurchargeRate = 12;
  }
  const amtSurcharge = Math.round(amtBaseTax * (amtSurchargeRate / 100));
  const amtCess = Math.round((amtBaseTax + amtSurcharge) * 0.04);
  const amtLiability = amtBaseTax + amtSurcharge + amtCess;

  const isAmtPayable = amtLiability > normalTaxLiability;
  const totalTaxLiability = Math.max(normalTaxLiability, amtLiability);
  const amtCreditCarriedForward = Math.max(0, amtLiability - normalTaxLiability);

  const totalTaxesPaid = tdsPaidTotal + advanceTaxPaid;
  const netPayableOrRefund = totalTaxLiability - totalTaxesPaid;

  return {
    constitution,
    grossTurnover,
    bookProfitBeforeRemuneration,
    statutoryMaxRemuneration40b: statutoryMax40b,
    claimedRemuneration: claimedPartnerRemuneration,
    allowedRemuneration,
    disallowedRemuneration,
    claimedInterestOnCapital: claimedPartnerCapitalInterest,
    allowedInterestOnCapital: allowedInterest,
    disallowedInterest,
    netTaxableIncome,
    baseTaxRate,
    baseTax,
    surchargeRate,
    surcharge,
    cess,
    normalTaxLiability,
    adjustedTotalIncome,
    amtBaseRate,
    amtBaseTax,
    amtSurcharge,
    amtCess,
    amtLiability,
    isAmtPayable,
    totalTaxLiability,
    amtCreditCarriedForward,
    totalTaxesPaid,
    netPayableOrRefund
  };
}

export function calculateGSTR3BSetoff(
  outward: { igst: number; cgst: number; sgst: number; cess: number },
  itc: { igst: number; cgst: number; sgst: number; cess: number }
) {
  let remainingITC_IGST = itc.igst;
  let remainingITC_CGST = itc.cgst;
  let remainingITC_SGST = itc.sgst;
  let remainingITC_Cess = itc.cess;

  let liabIGST = outward.igst;
  let liabCGST = outward.cgst;
  let liabSGST = outward.sgst;
  let liabCess = outward.cess;

  // Step 1: Utilize IGST ITC against IGST liability
  const igstSetoffIGST = Math.min(remainingITC_IGST, liabIGST);
  remainingITC_IGST -= igstSetoffIGST;
  liabIGST -= igstSetoffIGST;

  // Step 2: Utilize remaining IGST ITC against CGST and then SGST
  const igstSetoffCGST = Math.min(remainingITC_IGST, liabCGST);
  remainingITC_IGST -= igstSetoffCGST;
  liabCGST -= igstSetoffCGST;

  const igstSetoffSGST = Math.min(remainingITC_IGST, liabSGST);
  remainingITC_IGST -= igstSetoffSGST;
  liabSGST -= igstSetoffSGST;

  // Step 3: Utilize CGST ITC against CGST liability, then IGST
  const cgstSetoffCGST = Math.min(remainingITC_CGST, liabCGST);
  remainingITC_CGST -= cgstSetoffCGST;
  liabCGST -= cgstSetoffCGST;

  const cgstSetoffIGST = Math.min(remainingITC_CGST, liabIGST);
  remainingITC_CGST -= cgstSetoffIGST;
  liabIGST -= cgstSetoffIGST;

  // Step 4: Utilize SGST ITC against SGST liability, then IGST
  const sgstSetoffSGST = Math.min(remainingITC_SGST, liabSGST);
  remainingITC_SGST -= sgstSetoffSGST;
  liabSGST -= sgstSetoffSGST;

  const sgstSetoffIGST = Math.min(remainingITC_SGST, liabIGST);
  remainingITC_SGST -= sgstSetoffIGST;
  liabIGST -= sgstSetoffIGST;

  // Step 5: Cess ITC against Cess liability
  const cessSetoff = Math.min(remainingITC_Cess, liabCess);
  remainingITC_Cess -= cessSetoff;
  liabCess -= cessSetoff;

  return {
    payableInCash: {
      igst: Math.round(liabIGST),
      cgst: Math.round(liabCGST),
      sgst: Math.round(liabSGST),
      cess: Math.round(liabCess),
      total: Math.round(liabIGST + liabCGST + liabSGST + liabCess)
    },
    closingITCBalance: {
      igst: Math.round(remainingITC_IGST),
      cgst: Math.round(remainingITC_CGST),
      sgst: Math.round(remainingITC_SGST),
      cess: Math.round(remainingITC_Cess),
      total: Math.round(remainingITC_IGST + remainingITC_CGST + remainingITC_SGST + remainingITC_Cess)
    }
  };
}
