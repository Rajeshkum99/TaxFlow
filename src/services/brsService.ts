import { BankReconciliationRecord, BankStatementEntry, ClientCompany, Voucher } from '../types';

export function computeBankReconciliation(params: {
  company: ClientCompany;
  vouchers: Voucher[];
  bankEntries: BankStatementEntry[];
  statementPeriod: string;
  bankName: string;
  accountNumber: string;
  bankLedgerId?: string;
}): BankReconciliationRecord {
  const { company, vouchers, bankEntries, statementPeriod, bankName, accountNumber, bankLedgerId } = params;

  // Filter bank vouchers (receipt, payment, contra where bank is involved)
  const bankVouchers = vouchers.filter(
    (v) =>
      v.companyId === company.id &&
      (v.voucherType === 'receipt' || v.voucherType === 'payment' || v.voucherType === 'contra') &&
      (!bankLedgerId || v.debitAccount === bankLedgerId || v.creditAccount === bankLedgerId || v.partyName.toLowerCase().includes(bankName.toLowerCase()))
  );

  const filteredBankEntries = bankEntries.filter(
    (e) => !bankLedgerId || e.bankLedgerId === bankLedgerId || !e.bankLedgerId
  );

  // Cash book bank balance (net sum of bank vouchers)
  const cashBookBalance = bankVouchers.reduce((acc, v) => {
    if (v.voucherType === 'receipt') return acc + v.grandTotal;
    if (v.voucherType === 'payment') return acc - v.grandTotal;
    // contra
    return acc + v.grandTotal;
  }, 1250000); // Base opening bank ledger balance e.g., ₹12.50 Lakhs

  // Bank statement closing balance (sum of bank entries)
  const bankStatementBalance = filteredBankEntries.reduce((acc, e) => acc + e.amount, cashBookBalance);

  // Unpresented cheques (vouchers issued as payments but not matched in bank statement)
  const unmatchedPayments = bankVouchers.filter(
    (v) => v.voucherType === 'payment' && !filteredBankEntries.some((e) => e.matchedVoucherId === v.id)
  );
  const unpresentedCheques = unmatchedPayments.map((v) => ({
    voucherNo: v.voucherNumber,
    date: v.date,
    partyName: v.partyName,
    amount: v.grandTotal
  }));
  const unpresentedTotal = unpresentedCheques.reduce((acc, c) => acc + c.amount, 0);

  // Uncredited deposits (vouchers received but not matched in bank statement)
  const unmatchedReceipts = bankVouchers.filter(
    (v) => (v.voucherType === 'receipt' || v.voucherType === 'contra') && !filteredBankEntries.some((e) => e.matchedVoucherId === v.id)
  );
  const uncreditedDeposits = unmatchedReceipts.map((v) => ({
    voucherNo: v.voucherNumber,
    date: v.date,
    partyName: v.partyName,
    amount: v.grandTotal
  }));
  const uncreditedTotal = uncreditedDeposits.reduce((acc, d) => acc + d.amount, 0);

  // Unrecorded bank charges / interest from unmatched bank statement debits/credits
  const unmatchedBankDebits = filteredBankEntries.filter((e) => e.type === 'debit' && !e.matchedVoucherId);
  const bankChargesUnrecorded = unmatchedBankDebits.map((e) => ({
    date: e.date,
    description: e.description,
    amount: Math.abs(e.amount)
  }));
  const bankChargesTotal = bankChargesUnrecorded.reduce((acc, b) => acc + b.amount, 0);

  const unmatchedBankCredits = filteredBankEntries.filter((e) => e.type === 'credit' && !e.matchedVoucherId);
  const directDepositsUnrecorded = unmatchedBankCredits.map((e) => ({
    date: e.date,
    description: e.description,
    amount: Math.abs(e.amount)
  }));
  const directDepositsTotal = directDepositsUnrecorded.reduce((acc, d) => acc + d.amount, 0);

  // Reconciled Difference
  const computedReconciled =
    cashBookBalance +
    unpresentedTotal -
    uncreditedTotal -
    bankChargesTotal +
    directDepositsTotal;
  const reconciledDifference = Math.abs(computedReconciled - bankStatementBalance);

  const status: BankReconciliationRecord['status'] =
    reconciledDifference <= 1 ? 'Reconciled' : 'Pending Discrepancies';

  return {
    id: `brs-${company.id}-${bankLedgerId || 'default'}-${statementPeriod.replace(/\s+/g, '-')}`,
    companyId: company.id,
    statementPeriod,
    bankName,
    accountNumber,
    cashBookBalance,
    bankStatementBalance,
    unpresentedCheques,
    uncreditedDeposits,
    bankChargesUnrecorded,
    directDepositsUnrecorded,
    reconciledDifference,
    status,
    updatedAt: new Date().toISOString(),
    updatedBy: 'Automated Multi-Bank BRS Engine'
  };
}
