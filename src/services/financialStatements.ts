import { AccountLedger, ClientCompany, UserProfile, Voucher } from '../types';

export interface FinancialStatementConfig {
  periodStart: string;
  periodEnd: string;
  asAtDate: string;
  incomeTaxRatePct: number;
  depreciationAdjustment: number;
  closingInventory: number;
  includeZeroBalances: boolean;
  includeItemizedSchedules: boolean;
  preparedBy: string;
  auditorName: string;
  auditorMembershipNo: string;
  firmName: string;
}

export interface TrialBalanceLine {
  id: string;
  code: string;
  name: string;
  group: string;
  openingBalance: number;
  openingType: 'Dr' | 'Cr';
  debitBalance: number;
  creditBalance: number;
}

export interface GroupSummaryRow {
  group: string;
  nature: 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Expense';
  ledgerCount: number;
  debitTotal: number;
  creditTotal: number;
  netBalance: number;
  netType: 'Dr' | 'Cr';
}

export interface StatementLineItem {
  code?: string;
  label: string;
  group?: string;
  amount: number;
}

export interface FinancialStatementsReport {
  company: ClientCompany;
  config: FinancialStatementConfig;
  generatedAt: string;
  trialBalance: {
    lines: TrialBalanceLine[];
    groupSummaries: GroupSummaryRow[];
    totalOpeningDebit: number;
    totalOpeningCredit: number;
    totalDebit: number;
    totalCredit: number;
    difference: number; // totalDebit - totalCredit
    isBalanced: boolean;
  };
  profitAndLoss: {
    revenueItems: StatementLineItem[];
    revenueSource: 'ledgers' | 'vouchers';
    totalRevenueFromOperations: number;
    otherIncomeItems: StatementLineItem[];
    totalOtherIncome: number;
    totalIncome: number;
    directExpenseItems: StatementLineItem[];
    totalDirectExpenses: number;
    grossProfit: number;
    grossMarginPct: number;
    indirectExpenseItems: StatementLineItem[];
    totalIndirectExpenses: number;
    depreciationExpense: number;
    totalOperatingAndOtherExpenses: number;
    totalExpenses: number;
    profitBeforeTax: number;
    taxProvision: number;
    netProfitAfterTax: number;
    netMarginPct: number;
  };
  balanceSheet: {
    capitalItems: StatementLineItem[];
    shareCapital: number;
    reservesAndSurplus: number; // Retained / Current PAT
    totalShareholdersFunds: number;
    nonCurrentLiabilityItems: StatementLineItem[];
    totalNonCurrentLiabilities: number;
    tradePayablesItems: StatementLineItem[];
    totalTradePayables: number;
    dutiesTaxesPayableItems: StatementLineItem[];
    totalDutiesTaxesPayable: number;
    otherCurrentLiabilityItems: StatementLineItem[];
    totalOtherCurrentLiabilities: number;
    shortTermTaxProvision: number;
    totalCurrentLiabilities: number;
    totalEquityAndLiabilities: number;
    fixedAssetItems: StatementLineItem[];
    grossFixedAssets: number;
    accumulatedDepreciationAdj: number;
    netFixedAssets: number;
    closingInventory: number;
    tradeReceivableItems: StatementLineItem[];
    totalTradeReceivables: number;
    cashAndBankItems: StatementLineItem[];
    totalCashAndBank: number;
    taxCreditAndCurrentAssetItems: StatementLineItem[];
    totalOtherCurrentAssets: number;
    totalCurrentAssets: number;
    totalAssets: number;
    reconciliationDifference: number; // totalAssets - totalEquityAndLiabilities
    isBalanced: boolean;
  };
  ratios: {
    currentRatio: number | null;
    grossProfitMarginPct: number;
    netProfitMarginPct: number;
    returnOnEquityPct: number | null;
    workingCapital: number;
  };
}

export function getDefaultFinancialStatementConfig(
  company: ClientCompany,
  user?: UserProfile
): FinancialStatementConfig {
  // Derive period dates from FY string e.g. "2025-26" -> 2025-04-01 to 2026-03-31
  const match = (company.financialYear || '2025-26').match(/(\d{4})-(\d{2,4})/);
  let startYear = 2025;
  let endYear = 2026;
  if (match) {
    startYear = Number(match[1]);
    endYear = match[2].length === 2 ? Number(String(startYear).slice(0, 2) + match[2]) : Number(match[2]);
  }

  return {
    periodStart: `${startYear}-04-01`,
    periodEnd: `${endYear}-03-31`,
    asAtDate: `${endYear}-03-31`,
    incomeTaxRatePct: 25,
    depreciationAdjustment: 0,
    closingInventory: 0,
    includeZeroBalances: true,
    includeItemizedSchedules: true,
    preparedBy: user?.name || 'Authorized Signatory',
    auditorName: user?.role === 'admin_ca' || user?.role === 'tax_auditor' ? user.name : 'CA Raghavendra Iyer (FCA)',
    auditorMembershipNo: user?.membershipNo || 'ICAI-M# 408921',
    firmName: user?.firmName || 'R. Iyer & Associates Chartered Accountants'
  };
}

function classifyLedgerNature(ledger: AccountLedger): GroupSummaryRow['nature'] {
  switch (ledger.group) {
    case 'Fixed Assets':
    case 'Bank Accounts':
    case 'Sundry Debtors':
    case 'Current Assets':
      return 'Asset';
    case 'Sundry Creditors':
    case 'Current Liabilities':
      return 'Liability';
    case 'Capital Account':
      return 'Equity';
    case 'Sales Accounts':
      return 'Income';
    case 'Direct Expenses':
    case 'Indirect Expenses':
    case 'Purchase Accounts':
      return 'Expense';
    case 'Duties & Taxes':
      return ledger.closingBalanceType === 'Dr' ? 'Asset' : 'Liability';
    default:
      return ledger.closingBalanceType === 'Dr' ? 'Asset' : 'Liability';
  }
}

export function generateFinancialStatements(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  partialConfig?: Partial<FinancialStatementConfig>,
  user?: UserProfile
): FinancialStatementsReport {
  const defaults = getDefaultFinancialStatementConfig(company, user);
  const config: FinancialStatementConfig = {
    ...defaults,
    ...partialConfig,
    incomeTaxRatePct: Math.max(0, Math.min(100, Number(partialConfig?.incomeTaxRatePct ?? defaults.incomeTaxRatePct) || 0)),
    depreciationAdjustment: Math.max(0, Number(partialConfig?.depreciationAdjustment ?? defaults.depreciationAdjustment) || 0),
    closingInventory: Math.max(0, Number(partialConfig?.closingInventory ?? defaults.closingInventory) || 0)
  };

  // Filter vouchers by configured period if dates are valid
  const periodVouchers = vouchers.filter((v) => {
    if (!v.date) return true;
    if (config.periodStart && v.date < config.periodStart) return false;
    if (config.periodEnd && v.date > config.periodEnd) return false;
    return v.status !== 'cancelled';
  });

  // 1. TRIAL BALANCE
  let totalOpeningDebit = 0;
  let totalOpeningCredit = 0;
  let totalDebit = 0;
  let totalCredit = 0;

  const tbLinesAll: TrialBalanceLine[] = ledgers.map((l) => {
    const opDr = l.balanceType === 'Dr' ? l.openingBalance : 0;
    const opCr = l.balanceType === 'Cr' ? l.openingBalance : 0;
    const drVal = l.closingBalanceType === 'Dr' ? l.currentBalance : 0;
    const crVal = l.closingBalanceType === 'Cr' ? l.currentBalance : 0;

    totalOpeningDebit += opDr;
    totalOpeningCredit += opCr;
    totalDebit += drVal;
    totalCredit += crVal;

    return {
      id: l.id,
      code: l.code,
      name: l.name,
      group: l.group,
      openingBalance: l.openingBalance,
      openingType: l.balanceType,
      debitBalance: drVal,
      creditBalance: crVal
    };
  });

  const tbLines = config.includeZeroBalances
    ? tbLinesAll
    : tbLinesAll.filter((l) => l.debitBalance !== 0 || l.creditBalance !== 0 || l.openingBalance !== 0);

  // Group summary map
  const groupMap = new Map<string, GroupSummaryRow>();
  ledgers.forEach((l) => {
    const existing = groupMap.get(l.group);
    const drVal = l.closingBalanceType === 'Dr' ? l.currentBalance : 0;
    const crVal = l.closingBalanceType === 'Cr' ? l.currentBalance : 0;
    if (!existing) {
      const net = drVal - crVal;
      groupMap.set(l.group, {
        group: l.group,
        nature: classifyLedgerNature(l),
        ledgerCount: 1,
        debitTotal: drVal,
        creditTotal: crVal,
        netBalance: Math.abs(net),
        netType: net >= 0 ? 'Dr' : 'Cr'
      });
    } else {
      existing.ledgerCount += 1;
      existing.debitTotal += drVal;
      existing.creditTotal += crVal;
      const net = existing.debitTotal - existing.creditTotal;
      existing.netBalance = Math.abs(net);
      existing.netType = net >= 0 ? 'Dr' : 'Cr';
    }
  });

  const tbDifference = Number((totalDebit - totalCredit).toFixed(2));
  const tbBalanced = Math.abs(tbDifference) < 0.01;

  // 2. PROFIT & LOSS ACCOUNT (Schedule III)
  const salesLedgers = ledgers.filter((l) => l.group === 'Sales Accounts');
  const signedSalesTotal = (l: AccountLedger) => (l.closingBalanceType === 'Cr' ? l.currentBalance : -l.currentBalance);
  const ledgerSalesSum = salesLedgers.reduce((sum, l) => sum + signedSalesTotal(l), 0);
  const voucherSales = periodVouchers.filter((v) => v.voucherType === 'sales');
  const voucherSalesSum = voucherSales.reduce((sum, v) => sum + (v.subtotal || 0), 0);

  const useLedgersForRevenue = salesLedgers.length > 0 && ledgerSalesSum !== 0;
  const revenueItems: StatementLineItem[] = useLedgersForRevenue
    ? salesLedgers.map((l) => ({
        code: l.code,
        label: l.name,
        group: l.group,
        amount: signedSalesTotal(l)
      }))
    : voucherSales.map((v) => ({
        code: v.voucherNumber,
        label: `${v.partyName} (${v.voucherNumber})`,
        group: 'Sales Vouchers',
        amount: v.subtotal || 0
      }));

  const totalRevenueFromOperations = useLedgersForRevenue ? ledgerSalesSum : voucherSalesSum;

  const otherIncomeItems: StatementLineItem[] = [];
  if (config.closingInventory > 0) {
    otherIncomeItems.push({
      label: 'Closing Stock / Work-in-Progress Adjustment',
      group: 'Inventory Adjustment',
      amount: config.closingInventory
    });
  }
  const totalOtherIncome = otherIncomeItems.reduce((sum, i) => sum + i.amount, 0);
  const totalIncome = totalRevenueFromOperations + totalOtherIncome;

  const signedExpense = (l: AccountLedger) => (l.closingBalanceType === 'Dr' ? l.currentBalance : -l.currentBalance);

  const directExpenseLedgers = ledgers.filter(
    (l) => l.group === 'Direct Expenses' || l.group === 'Purchase Accounts'
  );
  const directExpenseItems: StatementLineItem[] = directExpenseLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedExpense(l)
  }));
  const totalDirectExpenses = directExpenseItems.reduce((sum, i) => sum + i.amount, 0);

  const grossProfit = totalIncome - totalDirectExpenses;
  const grossMarginPct = totalIncome > 0 ? Number(((grossProfit / totalIncome) * 100).toFixed(2)) : 0;

  const indirectExpenseLedgers = ledgers.filter((l) => l.group === 'Indirect Expenses');
  const indirectExpenseItems: StatementLineItem[] = indirectExpenseLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedExpense(l)
  }));
  const totalIndirectExpenses = indirectExpenseItems.reduce((sum, i) => sum + i.amount, 0);
  const depreciationExpense = config.depreciationAdjustment;
  const totalOperatingAndOtherExpenses = totalIndirectExpenses + depreciationExpense;
  const totalExpenses = totalDirectExpenses + totalOperatingAndOtherExpenses;

  const profitBeforeTax = totalIncome - totalExpenses;
  const taxProvision =
    profitBeforeTax > 0 ? Math.round((profitBeforeTax * config.incomeTaxRatePct) / 100) : 0;
  const netProfitAfterTax = profitBeforeTax - taxProvision;
  const netMarginPct = totalIncome > 0 ? Number(((netProfitAfterTax / totalIncome) * 100).toFixed(2)) : 0;

  // 3. BALANCE SHEET (Schedule III)
  const signedCrBalance = (l: AccountLedger) => (l.closingBalanceType === 'Cr' ? l.currentBalance : -l.currentBalance);
  const signedDrBalance = (l: AccountLedger) => (l.closingBalanceType === 'Dr' ? l.currentBalance : -l.currentBalance);

  // Equity
  const capitalLedgers = ledgers.filter((l) => l.group === 'Capital Account');
  const capitalItems: StatementLineItem[] = capitalLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedCrBalance(l)
  }));
  const shareCapital = capitalItems.reduce((sum, i) => sum + i.amount, 0);
  const reservesAndSurplus = netProfitAfterTax;
  const totalShareholdersFunds = shareCapital + reservesAndSurplus;

  const nonCurrentLiabilityItems: StatementLineItem[] = [];
  const totalNonCurrentLiabilities = 0;

  // Current Liabilities
  const creditorLedgers = ledgers.filter((l) => l.group === 'Sundry Creditors');
  const tradePayablesItems: StatementLineItem[] = creditorLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedCrBalance(l)
  }));
  const totalTradePayables = tradePayablesItems.reduce((sum, i) => sum + i.amount, 0);

  const dutiesPayableLedgers = ledgers.filter(
    (l) => l.group === 'Duties & Taxes' && l.closingBalanceType === 'Cr'
  );
  const dutiesTaxesPayableItems: StatementLineItem[] = dutiesPayableLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: l.currentBalance
  }));
  const totalDutiesTaxesPayable = dutiesTaxesPayableItems.reduce((sum, i) => sum + i.amount, 0);

  const otherCurrentLiabLedgers = ledgers.filter((l) => l.group === 'Current Liabilities');
  const otherCurrentLiabilityItems: StatementLineItem[] = otherCurrentLiabLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedCrBalance(l)
  }));
  const totalOtherCurrentLiabilities = otherCurrentLiabilityItems.reduce((sum, i) => sum + i.amount, 0);

  const shortTermTaxProvision = taxProvision;
  const totalCurrentLiabilities =
    totalTradePayables +
    totalDutiesTaxesPayable +
    totalOtherCurrentLiabilities +
    shortTermTaxProvision;

  const totalEquityAndLiabilities =
    totalShareholdersFunds + totalNonCurrentLiabilities + totalCurrentLiabilities;

  // Assets
  const fixedAssetLedgers = ledgers.filter((l) => l.group === 'Fixed Assets');
  const fixedAssetItems: StatementLineItem[] = fixedAssetLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedDrBalance(l)
  }));
  const grossFixedAssets = fixedAssetItems.reduce((sum, i) => sum + i.amount, 0);
  const accumulatedDepreciationAdj = config.depreciationAdjustment;
  const netFixedAssets = grossFixedAssets - accumulatedDepreciationAdj;

  const debtorLedgers = ledgers.filter((l) => l.group === 'Sundry Debtors');
  const tradeReceivableItems: StatementLineItem[] = debtorLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedDrBalance(l)
  }));
  const totalTradeReceivables = tradeReceivableItems.reduce((sum, i) => sum + i.amount, 0);

  const bankLedgers = ledgers.filter((l) => l.group === 'Bank Accounts');
  const cashAndBankItems: StatementLineItem[] = bankLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: signedDrBalance(l)
  }));
  const totalCashAndBank = cashAndBankItems.reduce((sum, i) => sum + i.amount, 0);

  const otherCurrentAssetLedgers = ledgers.filter(
    (l) => l.group === 'Current Assets' || (l.group === 'Duties & Taxes' && l.closingBalanceType === 'Dr')
  );
  const taxCreditAndCurrentAssetItems: StatementLineItem[] = otherCurrentAssetLedgers.map((l) => ({
    code: l.code,
    label: l.name,
    group: l.group,
    amount: l.currentBalance
  }));
  const totalOtherCurrentAssets = taxCreditAndCurrentAssetItems.reduce((sum, i) => sum + i.amount, 0);

  const totalCurrentAssets =
    config.closingInventory +
    totalTradeReceivables +
    totalCashAndBank +
    totalOtherCurrentAssets;

  const totalAssets = netFixedAssets + totalCurrentAssets;
  const reconciliationDifference = Number((totalAssets - totalEquityAndLiabilities).toFixed(2));
  const bsBalanced = Math.abs(reconciliationDifference) < 0.01;

  // Ratios
  const currentRatio =
    totalCurrentLiabilities > 0
      ? Number((totalCurrentAssets / totalCurrentLiabilities).toFixed(2))
      : null;
  const returnOnEquityPct =
    totalShareholdersFunds > 0
      ? Number(((netProfitAfterTax / totalShareholdersFunds) * 100).toFixed(2))
      : null;
  const workingCapital = totalCurrentAssets - totalCurrentLiabilities;

  return {
    company,
    config,
    generatedAt: new Date().toISOString(),
    trialBalance: {
      lines: tbLines,
      groupSummaries: Array.from(groupMap.values()),
      totalOpeningDebit,
      totalOpeningCredit,
      totalDebit,
      totalCredit,
      difference: tbDifference,
      isBalanced: tbBalanced
    },
    profitAndLoss: {
      revenueItems,
      revenueSource: useLedgersForRevenue ? 'ledgers' : 'vouchers',
      totalRevenueFromOperations,
      otherIncomeItems,
      totalOtherIncome,
      totalIncome,
      directExpenseItems,
      totalDirectExpenses,
      grossProfit,
      grossMarginPct,
      indirectExpenseItems,
      totalIndirectExpenses,
      depreciationExpense,
      totalOperatingAndOtherExpenses,
      totalExpenses,
      profitBeforeTax,
      taxProvision,
      netProfitAfterTax,
      netMarginPct
    },
    balanceSheet: {
      capitalItems,
      shareCapital,
      reservesAndSurplus,
      totalShareholdersFunds,
      nonCurrentLiabilityItems,
      totalNonCurrentLiabilities,
      tradePayablesItems,
      totalTradePayables,
      dutiesTaxesPayableItems,
      totalDutiesTaxesPayable,
      otherCurrentLiabilityItems,
      totalOtherCurrentLiabilities,
      shortTermTaxProvision,
      totalCurrentLiabilities,
      totalEquityAndLiabilities,
      fixedAssetItems,
      grossFixedAssets,
      accumulatedDepreciationAdj,
      netFixedAssets,
      closingInventory: config.closingInventory,
      tradeReceivableItems,
      totalTradeReceivables,
      cashAndBankItems,
      totalCashAndBank,
      taxCreditAndCurrentAssetItems,
      totalOtherCurrentAssets,
      totalCurrentAssets,
      totalAssets,
      reconciliationDifference,
      isBalanced: bsBalanced
    },
    ratios: {
      currentRatio,
      grossProfitMarginPct: grossMarginPct,
      netProfitMarginPct: netMarginPct,
      returnOnEquityPct,
      workingCapital
    }
  };
}
