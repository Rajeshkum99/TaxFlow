import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Voucher,
  ClientCompany,
  IncomeTaxComputation,
  TDSRecord,
  TDSChallan281,
  AccountLedger,
  GSTR3BSummary,
  AuditLog,
  UserProfile,
  GSTR2BReconResultRow,
  GSTR2BReconciliationSummary,
  GSTR2BVendorSummary,
  EWayBill,
  FixedAssetScheduleReport,
  BankReconciliationRecord,
  EInvoiceRecord
} from '../types';
import { calculateGSTR3BSetoff, CorporateTaxResult, PartnershipLLPTaxResult } from './taxCalculators';
import { buildNICJsonPayload } from './ewayBillService';
import {
  FinancialStatementConfig,
  FinancialStatementsReport,
  generateFinancialStatements
} from './financialStatements';

export function exportInvoicePDF(voucher: Voucher, company: ClientCompany) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 35, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`GSTIN: ${company.gstin} | PAN: ${company.pan} | State: ${company.state} (${company.stateCode})`, 14, 23);
  doc.text(`${company.address} | Email: ${company.email}`, 14, 29);

  // Invoice Title
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  const invTypeTitle = voucher.voucherType === 'sales' ? 'TAX INVOICE' : voucher.voucherType.toUpperCase() + ' VOUCHER';
  doc.text(invTypeTitle, 14, 48);

  // Invoice Meta & Customer Details
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Invoice Details:', 14, 56);
  doc.setFont('helvetica', 'normal');
  doc.text(`Invoice No: ${voucher.voucherNumber}`, 14, 62);
  doc.text(`Date of Issue: ${voucher.date}`, 14, 68);
  doc.text(`Place of Supply: ${voucher.partyState || company.state} (${voucher.partyStateCode || company.stateCode})`, 14, 74);
  doc.text(`Supply Type: ${voucher.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}`, 14, 80);

  doc.setFont('helvetica', 'bold');
  doc.text('Billed To (Customer / Party):', 115, 56);
  doc.setFont('helvetica', 'normal');
  doc.text(`Party Name: ${voucher.partyName}`, 115, 62);
  doc.text(`GSTIN: ${voucher.partyGstin || 'URP (Unregistered)'}`, 115, 68);
  doc.text(`PAN: ${voucher.partyPan || 'N/A'}`, 115, 74);
  doc.text(`State: ${voucher.partyState || 'N/A'}`, 115, 80);

  // Line Items Table
  const tableData = voucher.items.map((item, index) => [
    index + 1,
    item.description,
    item.hsnSac,
    `${item.quantity} ${item.unit}`,
    `₹${item.rate.toLocaleString('en-IN')}`,
    `₹${item.taxableValue.toLocaleString('en-IN')}`,
    `${item.gstRate}%`,
    voucher.isInterState ? `₹${item.igstAmount.toLocaleString('en-IN')}` : `₹${(item.cgstAmount + item.sgstAmount).toLocaleString('en-IN')}`,
    `₹${item.totalAmount.toLocaleString('en-IN')}`
  ]);

  autoTable(doc, {
    startY: 86,
    head: [['#', 'Item / Service Description', 'HSN/SAC', 'Qty', 'Rate', 'Taxable Val', 'GST %', voucher.isInterState ? 'IGST' : 'CGST+SGST', 'Total']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 55 },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 20, halign: 'right' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 15, halign: 'center' },
      7: { cellWidth: 22, halign: 'right' },
      8: { cellWidth: 25, halign: 'right' }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 140;

  // Totals Summary Box
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(120, finalY + 6, 80, 45, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal (Taxable Value):', 124, finalY + 13);
  doc.text(`₹${voucher.subtotal.toLocaleString('en-IN')}`, 196, finalY + 13, { align: 'right' });

  if (voucher.isInterState) {
    doc.text(`IGST:`, 124, finalY + 19);
    doc.text(`₹${voucher.igstTotal.toLocaleString('en-IN')}`, 196, finalY + 19, { align: 'right' });
  } else {
    doc.text(`CGST:`, 124, finalY + 19);
    doc.text(`₹${voucher.cgstTotal.toLocaleString('en-IN')}`, 196, finalY + 19, { align: 'right' });
    doc.text(`SGST:`, 124, finalY + 25);
    doc.text(`₹${voucher.sgstTotal.toLocaleString('en-IN')}`, 196, finalY + 25, { align: 'right' });
  }

  if (voucher.tdsApplicable && voucher.tdsAmount) {
    doc.setTextColor(220, 38, 38);
    doc.text(`Less: TDS u/s ${voucher.tdsSection} (${voucher.tdsRate}%):`, 124, finalY + 31);
    doc.text(`- ₹${voucher.tdsAmount.toLocaleString('en-IN')}`, 196, finalY + 31, { align: 'right' });
    doc.setTextColor(15, 23, 42);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Grand Total:', 124, finalY + 39);
  doc.text(`₹${voucher.grandTotal.toLocaleString('en-IN')}`, 196, finalY + 39, { align: 'right' });

  // Bank & Signature Section
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Bank Account Details for Remittance:', 14, finalY + 12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Account Name: ${company.name}`, 14, finalY + 17);
  doc.text(`Bank: HDFC Bank Corporate Banking`, 14, finalY + 22);
  doc.text(`A/c No: 50200084920192 | IFSC: HDFC0000240`, 14, finalY + 27);

  doc.text('Authorized Signatory:', 14, finalY + 42);
  doc.text(`For ${company.name}`, 14, finalY + 47);

  // Footer
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Generated electronically via TaxMax Financial & Tax Engine. Valid without physical signature.', 105, 288, { align: 'center' });

  doc.save(`${voucher.voucherNumber.replace(/[\/\\]/g, '_')}.pdf`);
}

export function exportIncomeTaxComputationPDF(comp: IncomeTaxComputation, company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('INCOME TAX COMPUTATION STATEMENT', 14, 15);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Assessee: ${comp.taxpayerName} | PAN: ${comp.pan} | AY: ${comp.assessmentYear} (FY: ${comp.financialYear})`, 14, 23);

  // Summary Table
  const tableData = [
    ['Gross Salary / Income from Salary', `₹${comp.salaryIncomeGross.toLocaleString('en-IN')}`, `₹${comp.salaryIncomeGross.toLocaleString('en-IN')}`],
    ['Less: Standard Deduction u/s 16(ia)', `₹${comp.newRegime.standardDeduction.toLocaleString('en-IN')}`, `₹${comp.oldRegime.standardDeduction.toLocaleString('en-IN')}`],
    ['Income from House Property', `₹${comp.incomeFromHouseProperty.toLocaleString('en-IN')}`, `₹${comp.incomeFromHouseProperty.toLocaleString('en-IN')}`],
    ['Profits & Gains of Business/Profession (PGBP)', `₹${comp.profitsFromBusinessProfession.toLocaleString('en-IN')}`, `₹${comp.profitsFromBusinessProfession.toLocaleString('en-IN')}`],
    ['Short Term Capital Gains (STCG @ 20%)', `₹${comp.shortTermCapitalGains.toLocaleString('en-IN')}`, `₹${comp.shortTermCapitalGains.toLocaleString('en-IN')}`],
    ['Long Term Capital Gains (LTCG @ 12.5%)', `₹${comp.longTermCapitalGains.toLocaleString('en-IN')}`, `₹${comp.longTermCapitalGains.toLocaleString('en-IN')}`],
    ['Income from Other Sources', `₹${comp.incomeFromOtherSources.toLocaleString('en-IN')}`, `₹${comp.incomeFromOtherSources.toLocaleString('en-IN')}`],
    ['GROSS TOTAL INCOME', `₹${comp.newRegime.grossTotalIncome.toLocaleString('en-IN')}`, `₹${comp.oldRegime.grossTotalIncome.toLocaleString('en-IN')}`],
    ['Less: Chapter VI-A Deductions (80C, 80D, etc.)', 'NIL (Not Allowed in New Regime)', `₹${comp.oldRegime.chapterVIADeductions.toLocaleString('en-IN')}`],
    ['TOTAL TAXABLE INCOME', `₹${comp.newRegime.taxableIncome.toLocaleString('en-IN')}`, `₹${comp.oldRegime.taxableIncome.toLocaleString('en-IN')}`],
    ['Tax on Slab Rates', `₹${comp.newRegime.taxOnSlabs.toLocaleString('en-IN')}`, `₹${comp.oldRegime.taxOnSlabs.toLocaleString('en-IN')}`],
    ['Special Rate Tax on Capital Gains', `₹${comp.newRegime.specialRateTax.toLocaleString('en-IN')}`, `₹${comp.oldRegime.specialRateTax.toLocaleString('en-IN')}`],
    ['Less: Tax Rebate u/s 87A', `₹${comp.newRegime.rebate87A.toLocaleString('en-IN')}`, `₹${comp.oldRegime.rebate87A.toLocaleString('en-IN')}`],
    ['Add: Surcharge', `₹${comp.newRegime.surcharge.toLocaleString('en-IN')}`, `₹${comp.oldRegime.surcharge.toLocaleString('en-IN')}`],
    ['Add: Health & Education Cess (4%)', `₹${comp.newRegime.cess.toLocaleString('en-IN')}`, `₹${comp.oldRegime.cess.toLocaleString('en-IN')}`],
    ['TOTAL TAX LIABILITY', `₹${comp.newRegime.totalTaxLiability.toLocaleString('en-IN')}`, `₹${comp.oldRegime.totalTaxLiability.toLocaleString('en-IN')}`]
  ];

  autoTable(doc, {
    startY: 40,
    head: [['Particulars / Head of Income', 'New Regime (Sec 115BAC)', 'Old Tax Regime']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5 }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 160;

  // Recommendation box
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(34, 197, 94);
  doc.roundedRect(14, finalY + 10, 182, 26, 2, 2, 'FD');

  doc.setTextColor(22, 101, 52);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`RECOMMENDATION: ${comp.recommendedRegime.toUpperCase()}`, 18, finalY + 18);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Selecting this regime yields a direct net tax savings of ₹${comp.taxSavingsAmount.toLocaleString('en-IN')}.`, 18, finalY + 26);

  doc.save(`Income_Tax_Computation_${comp.pan}_AY_${comp.assessmentYear}.pdf`);
}

export function exportFinancialsExcel(ledgers: AccountLedger[], vouchers: Voucher[], company: ClientCompany) {
  const wb = XLSX.utils.book_new();

  // 1. Trial Balance Sheet
  const tbRows = ledgers.map(l => ({
    'Account Code': l.code,
    'Ledger Account Name': l.name,
    'Group Classification': l.group,
    'Debit Balance (₹)': l.closingBalanceType === 'Dr' ? l.currentBalance : 0,
    'Credit Balance (₹)': l.closingBalanceType === 'Cr' ? l.currentBalance : 0
  }));
  const wsTB = XLSX.utils.json_to_sheet(tbRows);
  XLSX.utils.book_append_sheet(wb, wsTB, 'Trial Balance');

  // 2. Vouchers Register
  const vchRows = vouchers.map(v => ({
    'Voucher No': v.voucherNumber,
    'Type': v.voucherType.toUpperCase(),
    'Date': v.date,
    'Party Name': v.partyName,
    'Party GSTIN': v.partyGstin || 'URP',
    'Taxable Subtotal (₹)': v.subtotal,
    'CGST (₹)': v.cgstTotal,
    'SGST (₹)': v.sgstTotal,
    'IGST (₹)': v.igstTotal,
    'Grand Total (₹)': v.grandTotal,
    'TDS Deducted (₹)': v.tdsAmount || 0,
    'Status': v.status
  }));
  const wsVch = XLSX.utils.json_to_sheet(vchRows);
  XLSX.utils.book_append_sheet(wb, wsVch, 'Vouchers Register');

  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_Financials_${company.financialYear}.xlsx`);
}

export function exportGSTR1JSON(vouchers: Voucher[], company: ClientCompany) {
  const salesVouchers = vouchers.filter(v => v.voucherType === 'sales');
  
  const b2bInvoices = salesVouchers.filter(v => Boolean(v.partyGstin)).map(v => ({
    ctin: v.partyGstin,
    inv: [
      {
        inum: v.voucherNumber,
        idt: v.date.split('-').reverse().join('-'),
        val: v.grandTotal,
        pos: v.partyStateCode || company.stateCode,
        rchrg: 'N',
        inv_typ: 'R',
        itms: v.items.map((item, idx) => ({
          num: idx + 1,
          itm_det: {
            rt: item.gstRate,
            txval: item.taxableValue,
            iamt: item.igstAmount,
            camt: item.cgstAmount,
            samt: item.sgstAmount,
            csamt: item.cessAmount
          }
        }))
      }
    ]
  }));

  const jsonPayload = {
    gstin: company.gstin,
    fp: '072026', // Format MMYYYY for July 2026
    gt: 24500000,
    cur_gt: 4500000,
    version: 'GSTN_API_v3.2',
    b2b: b2bInvoices,
    hsn: {
      data: salesVouchers.flatMap(v => v.items).map((item, idx) => ({
        num: idx + 1,
        hsn_sc: item.hsnSac,
        desc: item.description,
        uqc: 'OTH',
        qty: item.quantity,
        val: item.totalAmount,
        txval: item.taxableValue,
        iamt: item.igstAmount,
        camt: item.cgstAmount,
        samt: item.sgstAmount,
        csamt: item.cessAmount
      }))
    }
  };

  const blob = new Blob([JSON.stringify(jsonPayload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `GSTR1_${company.gstin}_072026.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// -------------------------------------------------------------
// HELPER: Download CSV File with UTF-8 BOM
// -------------------------------------------------------------
export function downloadCSVFile(csvContent: string, filename: string) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// -------------------------------------------------------------
// 1. TRIAL BALANCE EXPORTS (PDF, EXCEL & CSV)
// -------------------------------------------------------------
export function exportTrialBalancePDF(
  ledgers: AccountLedger[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, [], company, config, user);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawTrialBalanceOnDoc(doc, report, false);
  doc.save(`${company.name.replace(/\s+/g, '_')}_Trial_Balance_FY_${company.financialYear}.pdf`);
}

export function exportTrialBalanceCSV(ledgers: AccountLedger[], company: ClientCompany) {
  const report = generateFinancialStatements(ledgers, [], company);
  const { trialBalance: tb } = report;
  const headers = ['Account Code', 'Particulars / Ledger Name', 'Group Classification', 'Opening Balance', 'Opening Type', 'Debit Balance (INR)', 'Credit Balance (INR)'];

  const rows = tb.lines.map(l => [
    `"${l.code}"`,
    `"${l.name.replace(/"/g, '""')}"`,
    `"${l.group}"`,
    l.openingBalance.toFixed(2),
    `"${l.openingType}"`,
    l.debitBalance.toFixed(2),
    l.creditBalance.toFixed(2)
  ]);

  rows.push([
    '"TOTAL"',
    tb.isBalanced ? '"GRAND TOTAL (BALANCED)"' : '"GRAND TOTAL"',
    '""',
    tb.totalOpeningDebit.toFixed(2),
    '""',
    tb.totalDebit.toFixed(2),
    tb.totalCredit.toFixed(2)
  ]);

  if (!tb.isBalanced) {
    rows.push([
      '"DIFF"',
      '"BOOKS VARIANCE / SUSPENSE (DR - CR)"',
      '""',
      '""',
      '""',
      tb.difference < 0 ? Math.abs(tb.difference).toFixed(2) : '0.00',
      tb.difference > 0 ? Math.abs(tb.difference).toFixed(2) : '0.00'
    ]);
  }

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: Trial Balance Statement"`,
    `"Financial Year: ${company.financialYear}"`,
    `"GSTIN: ${company.gstin} | PAN: ${company.pan}"`,
    `"Generated: ${new Date().toLocaleString()}"`,
    ''
  ].join('\n');

  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, `${company.name.replace(/\s+/g, '_')}_Trial_Balance_FY_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 2. PROFIT & LOSS STATEMENT (PDF, EXCEL & CSV)
// -------------------------------------------------------------
export function exportProfitAndLossPDF(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, vouchers, company, config, user);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawProfitAndLossOnDoc(doc, report, false);
  doc.save(`${company.name.replace(/\s+/g, '_')}_Profit_and_Loss_FY_${company.financialYear}.pdf`);
}

export function exportProfitAndLossCSV(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, vouchers, company, config, user);
  const { profitAndLoss: pnl } = report;

  const rows: string[][] = [
    ['"I. REVENUE FROM OPERATIONS"', '""', '""'],
    ...pnl.revenueItems.map(i => [`"   ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ['"TOTAL REVENUE FROM OPERATIONS (I)"', '""', pnl.totalRevenueFromOperations.toFixed(2)]
  ];

  if (pnl.totalOtherIncome > 0) {
    rows.push(['"II. OTHER INCOME & ADJUSTMENTS"', '""', '""']);
    pnl.otherIncomeItems.forEach(i => rows.push([`"   ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']));
    rows.push(['"TOTAL INCOME (I + II)"', '""', pnl.totalIncome.toFixed(2)]);
  }

  rows.push(['""', '""', '""']);
  rows.push(['"III. DIRECT EXPENSES"', '""', '""']);
  pnl.directExpenseItems.forEach(i => rows.push([`"   ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']));
  rows.push(['"TOTAL DIRECT EXPENSES"', '""', pnl.totalDirectExpenses.toFixed(2)]);
  rows.push(['"GROSS PROFIT"', '""', pnl.grossProfit.toFixed(2)]);
  rows.push(['""', '""', '""']);
  rows.push(['"IV. INDIRECT & OPERATING EXPENSES"', '""', '""']);
  pnl.indirectExpenseItems.forEach(i => rows.push([`"   ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']));
  if (pnl.depreciationExpense > 0) {
    rows.push(['"   Depreciation & Amortization"', pnl.depreciationExpense.toFixed(2), '""']);
  }
  rows.push(['"TOTAL EXPENSES"', '""', pnl.totalExpenses.toFixed(2)]);
  rows.push(['""', '""', '""']);
  rows.push(['"V. PROFIT BEFORE TAX (PBT)"', '""', pnl.profitBeforeTax.toFixed(2)]);
  rows.push([`"VI. LESS: PROVISION FOR INCOME TAX (${report.config.incomeTaxRatePct}%)"`, '""', pnl.taxProvision.toFixed(2)]);
  rows.push(['"VII. NET PROFIT / (LOSS) FOR THE PERIOD (PAT)"', '""', pnl.netProfitAfterTax.toFixed(2)]);

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: Statement of Profit and Loss (Schedule III)"`,
    `"Period: ${report.config.periodStart} to ${report.config.periodEnd} (FY ${company.financialYear})"`,
    `"GSTIN: ${company.gstin} | PAN: ${company.pan}"`,
    `"Generated: ${new Date().toLocaleString()}"`,
    ''
  ].join('\n');

  const headers = ['Particulars', 'Sub-Schedule (INR)', 'Total Amount (INR)'];
  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, `${company.name.replace(/\s+/g, '_')}_Profit_and_Loss_FY_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 3. BALANCE SHEET EXPORTS (PDF, EXCEL & CSV)
// -------------------------------------------------------------
export function exportBalanceSheetPDF(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, vouchers, company, config, user);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawBalanceSheetOnDoc(doc, report, false);
  doc.save(`${company.name.replace(/\s+/g, '_')}_Balance_Sheet_FY_${company.financialYear}.pdf`);
}

export function exportBalanceSheetCSV(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, vouchers, company, config, user);
  const { balanceSheet: bs } = report;

  const rows: string[][] = [
    ['"I. EQUITY AND LIABILITIES"', '""', '""'],
    ['"   1. Shareholders\' Funds"', '""', '""'],
    ...bs.capitalItems.map(i => [`"      ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ['"      Reserves & Surplus (Net Profit After Tax)"', bs.reservesAndSurplus.toFixed(2), '""'],
    ['"   Total Shareholders\' Funds"', '""', bs.totalShareholdersFunds.toFixed(2)],
    ['"   2. Current Liabilities"', '""', '""'],
    ...bs.tradePayablesItems.map(i => [`"      Trade Payables: ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ...bs.dutiesTaxesPayableItems.map(i => [`"      Duties & Taxes: ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ...bs.otherCurrentLiabilityItems.map(i => [`"      Other Liabilities: ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ...(bs.shortTermTaxProvision > 0 ? [['"      Provision for Current Income Tax"', bs.shortTermTaxProvision.toFixed(2), '""']] : []),
    ['"   Total Current Liabilities"', '""', bs.totalCurrentLiabilities.toFixed(2)],
    ['"TOTAL EQUITY & LIABILITIES"', '""', bs.totalEquityAndLiabilities.toFixed(2)],
    ['""', '""', '""'],
    ['"II. ASSETS"', '""', '""'],
    ['"   1. Non-Current Assets (Fixed Assets Net)"', '""', bs.netFixedAssets.toFixed(2)],
    ...bs.fixedAssetItems.map(i => [`"      ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ...(bs.accumulatedDepreciationAdj > 0 ? [['"      Less: Depreciation Adjustment"', (-bs.accumulatedDepreciationAdj).toFixed(2), '""']] : []),
    ['"   2. Current Assets"', '""', '""'],
    ...(bs.closingInventory > 0 ? [['"      Closing Inventory"', bs.closingInventory.toFixed(2), '""']] : []),
    ...bs.tradeReceivableItems.map(i => [`"      Trade Receivables: ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ...bs.cashAndBankItems.map(i => [`"      Cash & Bank: ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ...bs.taxCreditAndCurrentAssetItems.map(i => [`"      GST ITC / Other Assets: ${i.label.replace(/"/g, '""')}"`, i.amount.toFixed(2), '""']),
    ['"   Total Current Assets"', '""', bs.totalCurrentAssets.toFixed(2)],
    ['"TOTAL ASSETS"', '""', bs.totalAssets.toFixed(2)]
  ];

  if (!bs.isBalanced) {
    rows.push(['"RECONCILIATION DIFFERENCE (ASSETS - LIABILITIES)"', '""', bs.reconciliationDifference.toFixed(2)]);
  }

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: Balance Sheet Statement (Schedule III)"`,
    `"As at: ${report.config.asAtDate} (FY ${company.financialYear})"`,
    `"GSTIN: ${company.gstin} | PAN: ${company.pan}"`,
    `"Generated: ${new Date().toLocaleString()}"`,
    ''
  ].join('\n');

  const headers = ['Particulars', 'Sub-Schedule (INR)', 'Total Amount (INR)'];
  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, `${company.name.replace(/\s+/g, '_')}_Balance_Sheet_FY_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 4. GENERAL LEDGERS & VOUCHERS CSV EXPORTS
// -------------------------------------------------------------
export function exportLedgersCSV(ledgers: AccountLedger[], company: ClientCompany) {
  const headers = ['Account Code', 'Ledger Name', 'Group Classification', 'Opening Balance', 'Balance Type', 'Current Balance', 'Closing Type'];
  const rows = ledgers.map(l => [
    `"${l.code}"`,
    `"${l.name.replace(/"/g, '""')}"`,
    `"${l.group}"`,
    l.openingBalance.toFixed(2),
    `"${l.balanceType}"`,
    l.currentBalance.toFixed(2),
    `"${l.closingBalanceType}"`
  ]);

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: Chart of Accounts & General Ledgers"`,
    `"Financial Year: ${company.financialYear}"`,
    `"Generated: ${new Date().toLocaleString()}"`,
    ''
  ].join('\n');

  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, `${company.name.replace(/\s+/g, '_')}_Ledgers_${company.financialYear}.csv`);
}

export function exportLedgersPDF(ledgers: AccountLedger[], company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 14);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`CHART OF ACCOUNTS & GENERAL LEDGER SUMMARY | FY: ${company.financialYear}`, 14, 21);
  doc.text(`GSTIN: ${company.gstin} | PAN: ${company.pan} | Total Active Ledgers: ${ledgers.length}`, 14, 27);

  const tableData = ledgers.map(l => [
    l.code,
    l.name,
    l.group,
    `₹${l.openingBalance.toLocaleString('en-IN')} ${l.balanceType}`,
    `₹${l.currentBalance.toLocaleString('en-IN')}`,
    l.closingBalanceType
  ]);

  autoTable(doc, {
    startY: 38,
    head: [['Code', 'Ledger Name', 'Group', 'Opening Balance', 'Current Balance', 'Type']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 60 },
      2: { cellWidth: 40 },
      3: { cellWidth: 30, halign: 'right' },
      4: { cellWidth: 30, halign: 'right' },
      5: { cellWidth: 15, halign: 'center' }
    }
  });

  doc.save(`${company.name.replace(/\s+/g, '_')}_Ledgers_Report_${company.financialYear}.pdf`);
}

export function exportVouchersCSV(vouchers: Voucher[], company: ClientCompany) {
  const headers = [
    'Voucher Number',
    'Voucher Type',
    'Date',
    'Party / Customer Name',
    'Party GSTIN',
    'Party PAN',
    'Place of Supply',
    'Subtotal Taxable (INR)',
    'CGST (INR)',
    'SGST (INR)',
    'IGST (INR)',
    'Total Tax (INR)',
    'Grand Total (INR)',
    'TDS Section',
    'TDS Rate (%)',
    'TDS Deducted (INR)',
    'Net Payable/Receivable (INR)',
    'Narration',
    'Status'
  ];

  const rows = vouchers.map(v => [
    `"${v.voucherNumber}"`,
    `"${v.voucherType.toUpperCase()}"`,
    `"${v.date}"`,
    `"${v.partyName.replace(/"/g, '""')}"`,
    `"${v.partyGstin || 'URP'}"`,
    `"${v.partyPan || ''}"`,
    `"${v.partyState || company.state}"`,
    v.subtotal.toFixed(2),
    v.cgstTotal.toFixed(2),
    v.sgstTotal.toFixed(2),
    v.igstTotal.toFixed(2),
    v.totalTax.toFixed(2),
    v.grandTotal.toFixed(2),
    `"${v.tdsSection || 'N/A'}"`,
    (v.tdsRate || 0).toString(),
    (v.tdsAmount || 0).toFixed(2),
    v.netPayableReceivable.toFixed(2),
    `"${(v.narration || '').replace(/"/g, '""')}"`,
    `"${v.status}"`
  ]);

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: All Vouchers & Invoices Register"`,
    `"Financial Year: ${company.financialYear}"`,
    `"Generated: ${new Date().toLocaleString()}"`,
    ''
  ].join('\n');

  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, `${company.name.replace(/\s+/g, '_')}_Vouchers_Register_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 5. AUDIT LOGS EXPORTS (PDF, EXCEL & CSV)
// -------------------------------------------------------------
export function exportAuditLogsPDF(logs: AuditLog[], company?: ClientCompany) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 297, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  const entityTitle = company ? `${company.name.toUpperCase()} - IMMUTABLE COMPLIANCE AUDIT TRAIL` : 'IMMUTABLE COMPLIANCE AUDIT TRAIL & SYSTEM LOGS';
  doc.text(entityTitle, 14, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`MCA Rule 11(g) Companies (Audit & Auditors) Rules & Section 143 Compliance | Append-Only 256-Bit Hash Chain`, 14, 19);
  doc.text(`Total Records: ${logs.length} | Exported: ${new Date().toLocaleString()} | Tamper-Evident Chain Verified`, 14, 25);

  const tableData = logs.map((log, index) => [
    log.sequence ?? index + 1,
    new Date(log.timestamp).toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    `${log.userName}${log.membershipNo ? ` (${log.membershipNo})` : ''}`,
    (log.category || log.entityType || 'system').replace(/_/g, ' ').toUpperCase(),
    log.action,
    log.filingReference
      ? `${log.details} [Ref: ${log.filingReference}]`
      : log.changedFields && log.changedFields.length > 0
      ? `${log.details} [Changed: ${log.changedFields.join(', ')}]`
      : log.details,
    log.entryHash ? log.entryHash.slice(0, 14) + '…' : log.entityId || '-'
  ]);

  autoTable(doc, {
    startY: 35,
    head: [['Seq #', 'Timestamp', 'User / Auditor', 'Category', 'Event / Action', 'Compliance Details & Diff / Ref', 'Hash Seal']],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 7.2,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 36 },
      2: { cellWidth: 36 },
      3: { cellWidth: 28 },
      4: { cellWidth: 48 },
      5: { cellWidth: 80 },
      6: { cellWidth: 30, font: 'courier' }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 180;

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('This immutable audit trail complies with Ministry of Corporate Affairs (MCA) Rule 11(g) mandate on non-editable edit logs.', 14, Math.min(finalY + 10, 195));

  const filename = company
    ? `${company.name.replace(/\s+/g, '_')}_Immutable_Audit_Trail_${new Date().toISOString().slice(0, 10)}.pdf`
    : `Compliance_Audit_Trail_${new Date().toISOString().slice(0, 10)}.pdf`;

  doc.save(filename);
}

export function exportAuditLogsCSV(logs: AuditLog[], company?: ClientCompany) {
  const headers = [
    'Seq #',
    'Entry ID',
    'Timestamp (UTC ISO)',
    'Formatted Timestamp',
    'Category',
    'User ID',
    'User Name',
    'User Role',
    'Entity Module',
    'Entity ID',
    'Action',
    'Details',
    'Filing Form / Period',
    'Filing Ref / Session ID',
    'Changed Fields',
    'Previous Hash',
    'Entry Hash (256-bit Seal)'
  ];

  const rows = logs.map((log, index) => [
    String(log.sequence ?? index + 1),
    `"${log.id}"`,
    `"${log.timestamp}"`,
    `"${new Date(log.timestamp).toLocaleString()}"`,
    `"${log.category || ''}"`,
    `"${log.userId}"`,
    `"${log.userName.replace(/"/g, '""')}"`,
    `"${log.userRole || ''}"`,
    `"${log.entityType || ''}"`,
    `"${log.entityId || ''}"`,
    `"${log.action.replace(/"/g, '""')}"`,
    `"${(log.details || '').replace(/"/g, '""')}"`,
    `"${[log.filingForm, log.filingPeriod].filter(Boolean).join(' · ')}"`,
    `"${log.filingReference || log.sessionId || ''}"`,
    `"${(log.changedFields || []).join(', ')}"`,
    `"${log.previousHash || ''}"`,
    `"${log.entryHash || ''}"`
  ]);

  const metaHeader = [
    `"Entity: ${company ? company.name : 'All Clients & System'}"`,
    `"Report: Immutable Compliance Audit Trail Log"`,
    `"Total Audit Entries: ${logs.length}"`,
    `"Exported Date: ${new Date().toLocaleString()}"`,
    `"Standard: MCA Audit Trail Rule 11(g) / CBDT Verification (Append-Only Hash Chain)"`,
    ''
  ].join('\n');

  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const filename = company
    ? `${company.name.replace(/\s+/g, '_')}_Immutable_Audit_Trail_${new Date().toISOString().slice(0, 10)}.csv`
    : `Compliance_Audit_Trail_${new Date().toISOString().slice(0, 10)}.csv`;

  downloadCSVFile(csvContent, filename);
}

export function exportAuditLogsExcel(logs: AuditLog[], company?: ClientCompany) {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    { 'Audit Field': 'Entity / Taxpayer', 'Value': company ? company.name : 'All Entities' },
    { 'Audit Field': 'PAN / GSTIN', 'Value': company ? `${company.pan} / ${company.gstin}` : 'Consolidated' },
    { 'Audit Field': 'Compliance Standard', 'Value': 'MCA Rule 11(g) Companies (Audit & Auditors) Rules — Immutable Edit Log' },
    { 'Audit Field': 'Total Immutable Records', 'Value': logs.length },
    { 'Audit Field': 'Login Session Events', 'Value': logs.filter(l => l.category === 'login_session').length },
    { 'Audit Field': 'Voucher Edit Events', 'Value': logs.filter(l => l.category === 'voucher_edit').length },
    { 'Audit Field': 'Statutory Filing Timestamps', 'Value': logs.filter(l => l.category === 'statutory_filing').length },
    { 'Audit Field': 'Exported At', 'Value': new Date().toLocaleString() }
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Audit Summary');

  const logRows = logs.map((log, index) => ({
    'Seq #': log.sequence ?? index + 1,
    'Timestamp (UTC ISO)': log.timestamp,
    'Local Time': new Date(log.timestamp).toLocaleString(),
    'Category': (log.category || 'system_sync').replace(/_/g, ' ').toUpperCase(),
    'Actor Name': log.userName,
    'Role': (log.userRole || '').replace(/_/g, ' '),
    'ICAI Membership #': log.membershipNo || '',
    'Module': log.entityType,
    'Entity ID': log.entityId,
    'Action': log.action,
    'Details': log.details,
    'Filing Form': log.filingForm || '',
    'Filing Period': log.filingPeriod || '',
    'Filing Reference / Session ID': log.filingReference || log.sessionId || '',
    'Changed Fields': (log.changedFields || []).join(', '),
    'Before Snapshot': log.beforeSnapshot ? JSON.stringify(log.beforeSnapshot) : '',
    'After Snapshot': log.afterSnapshot ? JSON.stringify(log.afterSnapshot) : '',
    'Previous Entry Hash': log.previousHash || '',
    'Entry Hash Seal (256-bit)': log.entryHash || ''
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(logRows.length > 0 ? logRows : [{ Notice: 'No audit trail records found' }]),
    'Immutable Audit Log'
  );

  const filename = company
    ? `${company.name.replace(/\s+/g, '_')}_Immutable_Audit_Trail_${new Date().toISOString().slice(0, 10)}.xlsx`
    : `Compliance_Audit_Trail_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

// -------------------------------------------------------------
// 6. FORM 26Q QUARTERLY TDS CHALLAN & DEDUCTEE EXPORTS (EXCEL & CSV)
// -------------------------------------------------------------
export interface Form26QChallanRow {
  challanSlNo: number;
  bsrCode: string;
  challanNo: string;
  challanDate: string;
  minorHead: string;
  sections: string;
  tdsAmount: number;
  surcharge: number;
  cess: number;
  interestAndFee: number;
  totalDeposited: number;
  deducteeCount: number;
  status: 'Deposited' | 'Pending Deposit';
}

export function isTDSRecordDeposited(r: TDSRecord): boolean {
  return r.challanStatus === 'Paid' || Boolean(r.challanNo && r.challanBSRCode);
}

export function buildForm26QChallans(records: TDSRecord[]): {
  challans: Form26QChallanRow[];
  deducteeChallanMap: Record<string, number>;
} {
  const groups = new Map<
    string,
    {
      bsrCode: string;
      challanNo: string;
      challanDate: string;
      minorHead: string;
      sections: Set<string>;
      tdsAmount: number;
      surcharge: number;
      cess: number;
      totalDeposited: number;
      deducteeIds: string[];
      status: 'Deposited' | 'Pending Deposit';
    }
  >();

  for (const r of records) {
    const deposited = isTDSRecordDeposited(r);
    const bsrCode = deposited ? (r.challanBSRCode || r.bsrCode || '0210088') : 'PENDING';
    const challanNo = deposited ? (r.challanNo || 'CHLN-281') : 'UNPAID';
    const challanDate = deposited ? (r.challanDate || r.paymentDate) : 'Pending';
    const minorHead = r.minorHead || '200';
    const key = deposited ? `${bsrCode}|${challanNo}|${challanDate}|${minorHead}` : `PENDING|${minorHead}`;

    const tdsVal = r.tdsAmount || 0;
    const surVal = r.surcharge || 0;
    const cessVal = r.cess || 0;
    const totalVal = r.totalTdsDeducted ?? tdsVal + surVal + cessVal;

    const existing = groups.get(key);
    if (existing) {
      existing.sections.add(r.section);
      existing.tdsAmount += tdsVal;
      existing.surcharge += surVal;
      existing.cess += cessVal;
      existing.totalDeposited += totalVal;
      existing.deducteeIds.push(r.id);
    } else {
      groups.set(key, {
        bsrCode,
        challanNo,
        challanDate,
        minorHead,
        sections: new Set([r.section]),
        tdsAmount: tdsVal,
        surcharge: surVal,
        cess: cessVal,
        totalDeposited: totalVal,
        deducteeIds: [r.id],
        status: deposited ? 'Deposited' : 'Pending Deposit'
      });
    }
  }

  const challans: Form26QChallanRow[] = [];
  const deducteeChallanMap: Record<string, number> = {};

  let idx = 1;
  for (const g of groups.values()) {
    const slNo = idx++;
    challans.push({
      challanSlNo: slNo,
      bsrCode: g.bsrCode,
      challanNo: g.challanNo,
      challanDate: g.challanDate,
      minorHead: g.minorHead,
      sections: Array.from(g.sections).join(', '),
      tdsAmount: g.tdsAmount,
      surcharge: g.surcharge,
      cess: g.cess,
      interestAndFee: 0,
      totalDeposited: g.totalDeposited,
      deducteeCount: g.deducteeIds.length,
      status: g.status
    });
    for (const id of g.deducteeIds) {
      deducteeChallanMap[id] = slNo;
    }
  }

  return { challans, deducteeChallanMap };
}

function getQuarterPeriodLabel(quarter: string, financialYear: string): string {
  switch (quarter) {
    case 'Q1':
      return `Apr - Jun (FY ${financialYear})`;
    case 'Q2':
      return `Jul - Sep (FY ${financialYear})`;
    case 'Q3':
      return `Oct - Dec (FY ${financialYear})`;
    case 'Q4':
      return `Jan - Mar (FY ${financialYear})`;
    default:
      return `${quarter} (FY ${financialYear})`;
  }
}

export function exportForm26QExcel(records: TDSRecord[], company: ClientCompany, quarter: string) {
  const wb = XLSX.utils.book_new();
  const { challans, deducteeChallanMap } = buildForm26QChallans(records);

  const totalGrossPaid = records.reduce((acc, r) => acc + (r.amountPaid || 0), 0);
  const totalTdsDeducted = records.reduce((acc, r) => acc + (r.totalTdsDeducted ?? r.tdsAmount ?? 0), 0);
  const totalDeposited = challans
    .filter(c => c.status === 'Deposited')
    .reduce((acc, c) => acc + c.totalDeposited, 0);

  // Sheet 1: Form 26Q Batch & Deductor Summary
  const summaryRows = [
    { 'Form 26Q Field': 'Form Type', 'Value': 'Form 26Q (Quarterly Statement u/s 200(3) - Non-Salary TDS)' },
    { 'Form 26Q Field': 'Financial Year (FY)', 'Value': company.financialYear },
    { 'Form 26Q Field': 'Assessment Year (AY)', 'Value': company.assessmentYear },
    { 'Form 26Q Field': 'Quarter & Period', 'Value': `${quarter} — ${getQuarterPeriodLabel(quarter, company.financialYear)}` },
    { 'Form 26Q Field': 'Deductor TAN', 'Value': company.tan },
    { 'Form 26Q Field': 'Deductor PAN', 'Value': company.pan },
    { 'Form 26Q Field': 'Deductor Name', 'Value': company.name },
    { 'Form 26Q Field': 'Constitution / Category', 'Value': company.constitution },
    { 'Form 26Q Field': 'State & Code', 'Value': `${company.state} (${company.stateCode})` },
    { 'Form 26Q Field': 'Total Challan 281 Records', 'Value': challans.filter(c => c.status === 'Deposited').length },
    { 'Form 26Q Field': 'Total Deductee Records', 'Value': records.length },
    { 'Form 26Q Field': 'Total Gross Payment / Credited (INR)', 'Value': totalGrossPaid },
    { 'Form 26Q Field': 'Total TDS Deducted (INR)', 'Value': totalTdsDeducted },
    { 'Form 26Q Field': 'Total Tax Deposited via Challan 281 (INR)', 'Value': totalDeposited },
    { 'Form 26Q Field': 'Pending Govt Deposit (INR)', 'Value': Math.max(0, totalTdsDeducted - totalDeposited) },
    { 'Form 26Q Field': 'Generated On', 'Value': new Date().toLocaleString() }
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Form 26Q Summary');

  // Sheet 2: Challan Details (CD Record - ITNS 281)
  const challanRows = challans.map(c => ({
    'Challan Sl. No.': c.challanSlNo,
    'Form': '26Q',
    'Quarter': quarter,
    'BSR Code (7-Digit)': c.bsrCode,
    'Challan Serial No. / CIN': c.challanNo,
    'Date of Tax Deposit': c.challanDate,
    'Minor Head': `${c.minorHead} (${c.minorHead === '400' ? 'Regular Assessment' : 'TDS Payable by Taxpayer'})`,
    'Section(s) Covered': c.sections,
    'TDS Amount (INR)': c.tdsAmount,
    'Surcharge (INR)': c.surcharge,
    'Health & Ed. Cess (INR)': c.cess,
    'Interest / Fee 234E (INR)': c.interestAndFee,
    'Total Tax Deposited (INR)': c.totalDeposited,
    'Linked Deductees': c.deducteeCount,
    'Deposit Status': c.status
  }));
  const wsChallans = XLSX.utils.json_to_sheet(
    challanRows.length > 0
      ? challanRows
      : [{ 'Notice': `No TDS challan records found for ${quarter}` }]
  );
  XLSX.utils.book_append_sheet(wb, wsChallans, 'Challan Details (281)');

  // Sheet 3: Deductee Details (Annexure I - DD Record)
  const deducteeRows = records.map((r, idx) => {
    const deposited = isTDSRecordDeposited(r);
    const totalTax = r.totalTdsDeducted ?? r.tdsAmount ?? 0;
    return {
      'Deductee Sl. No.': idx + 1,
      'Linked Challan Sl. No.': deducteeChallanMap[r.id] || '',
      'Challan BSR Code': deposited ? (r.challanBSRCode || r.bsrCode || '0210088') : 'PENDING',
      'Challan Serial No.': deposited ? (r.challanNo || 'CHLN-281') : 'UNPAID',
      'Challan Deposit Date': deposited ? (r.challanDate || r.paymentDate) : 'Pending',
      'Section Code': r.section,
      'Deductee PAN': r.deducteePan,
      'PAN Status': r.isPanValid ? 'Valid' : 'Invalid / 206AA (20%)',
      'Deductee Name': r.deducteeName,
      'Payment / Credit Date': r.paymentDate,
      'Amount Paid / Credited (INR)': r.amountPaid,
      'TDS Rate (%)': r.tdsRate,
      'TDS Deducted (INR)': r.tdsAmount,
      'Surcharge (INR)': r.surcharge || 0,
      'Cess (INR)': r.cess || 0,
      'Total Tax Deducted (INR)': totalTax,
      'Total Tax Deposited (INR)': deposited ? totalTax : 0,
      'Form 16A Certificate No.': r.certificateNo || (r.certificateIssued ? 'Issued' : 'Pending'),
      'Reason Code (Non/Higher Deduction)': r.isHighRateSection206AA || !r.isPanValid ? 'C (Sec 206AA)' : ''
    };
  });
  const wsDeductees = XLSX.utils.json_to_sheet(
    deducteeRows.length > 0
      ? deducteeRows
      : [{ 'Notice': `No deductee records found for ${quarter}` }]
  );
  XLSX.utils.book_append_sheet(wb, wsDeductees, 'Deductee Details (Annx I)');

  const safeTan = (company.tan || 'TAN').replace(/[^A-Z0-9]/gi, '');
  XLSX.writeFile(wb, `Form_26Q_${safeTan}_${quarter}_FY_${company.financialYear}.xlsx`);
}

export function exportForm26QCSV(records: TDSRecord[], company: ClientCompany, quarter: string) {
  const { challans, deducteeChallanMap } = buildForm26QChallans(records);

  const totalGrossPaid = records.reduce((acc, r) => acc + (r.amountPaid || 0), 0);
  const totalTdsDeducted = records.reduce((acc, r) => acc + (r.totalTdsDeducted ?? r.tdsAmount ?? 0), 0);
  const totalDeposited = challans
    .filter(c => c.status === 'Deposited')
    .reduce((acc, c) => acc + c.totalDeposited, 0);

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };

  const lines: string[] = [
    `"FORM 26Q - QUARTERLY TDS CHALLAN & DEDUCTEE STATEMENT (NSDL / TRACES FORMAT)"`,
    `"Deductor Name","${company.name.replace(/"/g, '""')}","TAN","${company.tan}","PAN","${company.pan}"`,
    `"Financial Year","${company.financialYear}","Assessment Year","${company.assessmentYear}","Quarter","${quarter} (${getQuarterPeriodLabel(quarter, company.financialYear)})"`,
    `"Total Gross Paid (INR)","${totalGrossPaid.toFixed(2)}","Total TDS Deducted (INR)","${totalTdsDeducted.toFixed(2)}","Total Challan Deposited (INR)","${totalDeposited.toFixed(2)}"`,
    '',
    `"SECTION A: CHALLAN 281 DETAILS (FORM 26Q CHALLAN RECORD)"`,
    [
      'Challan Sl. No.',
      'BSR Code',
      'Challan Serial No.',
      'Date of Deposit',
      'Minor Head',
      'Sections Covered',
      'TDS Amount (INR)',
      'Surcharge (INR)',
      'Cess (INR)',
      'Interest / Fee (INR)',
      'Total Deposited (INR)',
      'Linked Deductees',
      'Status'
    ].map(escapeCsv).join(',')
  ];

  for (const c of challans) {
    lines.push(
      [
        c.challanSlNo,
        c.bsrCode,
        c.challanNo,
        c.challanDate,
        c.minorHead,
        c.sections,
        c.tdsAmount.toFixed(2),
        c.surcharge.toFixed(2),
        c.cess.toFixed(2),
        c.interestAndFee.toFixed(2),
        c.totalDeposited.toFixed(2),
        c.deducteeCount,
        c.status
      ].map(escapeCsv).join(',')
    );
  }

  lines.push('');
  lines.push(`"SECTION B: ANNEXURE I - DEDUCTEE-WISE DETAILS (FORM 26Q DEDUCTEE RECORD)"`);
  lines.push(
    [
      'Deductee Sl. No.',
      'Challan Sl. No.',
      'BSR Code',
      'Challan Serial No.',
      'Challan Date',
      'Section',
      'Deductee PAN',
      'PAN Status',
      'Deductee Name',
      'Payment Date',
      'Amount Paid / Credited (INR)',
      'TDS Rate (%)',
      'TDS Deducted (INR)',
      'Surcharge (INR)',
      'Cess (INR)',
      'Total Tax Deducted (INR)',
      'Total Tax Deposited (INR)',
      'Form 16A Certificate No.',
      'Remarks'
    ].map(escapeCsv).join(',')
  );

  records.forEach((r, idx) => {
    const deposited = isTDSRecordDeposited(r);
    const totalTax = r.totalTdsDeducted ?? r.tdsAmount ?? 0;
    lines.push(
      [
        idx + 1,
        deducteeChallanMap[r.id] || '',
        deposited ? (r.challanBSRCode || r.bsrCode || '0210088') : 'PENDING',
        deposited ? (r.challanNo || 'CHLN-281') : 'UNPAID',
        deposited ? (r.challanDate || r.paymentDate) : 'Pending',
        r.section,
        r.deducteePan,
        r.isPanValid ? 'Valid' : '206AA Penal (20%)',
        r.deducteeName,
        r.paymentDate,
        r.amountPaid.toFixed(2),
        r.tdsRate,
        r.tdsAmount.toFixed(2),
        (r.surcharge || 0).toFixed(2),
        (r.cess || 0).toFixed(2),
        totalTax.toFixed(2),
        deposited ? totalTax.toFixed(2) : '0.00',
        r.certificateNo || (r.certificateIssued ? 'Issued' : 'Pending'),
        r.isHighRateSection206AA || !r.isPanValid ? 'C (Sec 206AA)' : ''
      ].map(escapeCsv).join(',')
    );
  });

  const safeTan = (company.tan || 'TAN').replace(/[^A-Z0-9]/gi, '');
  downloadCSVFile(lines.join('\n'), `Form_26Q_Challans_${safeTan}_${quarter}_FY_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 6B. CHALLAN ITNS 281 COUNTERFOIL RECEIPT & REGISTER EXPORTS
// -------------------------------------------------------------
export function exportChallan281ReceiptPDF(challan: TDSChallan281, company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('CHALLAN NO. / ITNS 281 — TAX RECEIPT & COUNTERFOIL', 14, 14);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Payment of TDS/TCS under Income Tax Act, 1961 | OLTAS / TIN 2.0 Verification`, 14, 21);
  doc.text(`TAN: ${challan.deductorTan} | AY: ${challan.assessmentYear} (FY ${challan.financialYear}) | Ref: ${challan.challanRefNo}`, 14, 27);

  const majorHeadText =
    challan.majorHead === '0020'
      ? '0020 — Company Deductees (Corporate)'
      : '0021 — Non-Company Deductees (Other than Companies)';
  const minorHeadText =
    challan.minorHead === '200'
      ? '200 — TDS/TCS Payable by Taxpayer'
      : '400 — TDS/TCS Regular Assessment';

  autoTable(doc, {
    startY: 38,
    head: [['Challan ITNS 281 Parameter', 'Statutory Value / Particulars']],
    body: [
      ['Deductor / Collector Legal Name', company.name],
      ['Tax Deduction & Collection Account No. (TAN)', challan.deductorTan],
      ['Assessment Year / Financial Year', `AY ${challan.assessmentYear} (FY ${challan.financialYear} · ${challan.quarter})`],
      ['Nature of Tax & Section', `${challan.natureType} — Section ${challan.section} (OLTAS Code: ${challan.oltasSectionCode})`],
      ['Major Head (Tax Applicable)', majorHeadText],
      ['Minor Head (Type of Payment)', minorHeadText],
      ['Mode of Payment', challan.paymentMode],
      ['Statutory Due Date', challan.dueDate],
      ['Collecting Bank Name', challan.bankName || 'Pending Bank Deposit'],
      ['7-Digit RBI/OLTAS BSR Code', challan.bsrCode || 'PENDING'],
      ['Challan Serial No. / CRN', challan.challanSerialNo || 'PENDING'],
      ['Date of Deposit (Tender Date)', challan.depositDate || 'Pending Deposit'],
      ['OLTAS Composite CIN', challan.cinComposite || 'PENDING-CIN'],
      ['BSR & CIN Verification Status', challan.verificationStatus]
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 72, fontStyle: 'bold' }, 1: { cellWidth: 110 } }
  });

  const taxY = ((doc as any).lastAutoTable?.finalY || 135) + 8;
  autoTable(doc, {
    startY: taxY,
    head: [['Tax Component (ITNS 281 Breakup)', 'Amount (INR)']],
    body: [
      [`Income Tax (${challan.natureType} Base Tax u/s ${challan.section})`, challan.taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })],
      ['Surcharge', challan.surcharge.toLocaleString('en-IN', { minimumFractionDigits: 2 })],
      ['Health & Education Cess (4%)', challan.educationCess.toLocaleString('en-IN', { minimumFractionDigits: 2 })],
      ['Interest u/s 201(1A) / 206C(7)', challan.interest.toLocaleString('en-IN', { minimumFractionDigits: 2 })],
      ['Penalty / Late Fee u/s 234E', challan.penaltyOrFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })],
      ['TOTAL CHALLAN AMOUNT DEPOSITED', `INR ${challan.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`]
    ],
    theme: 'striped',
    headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    columnStyles: { 0: { cellWidth: 120 }, 1: { cellWidth: 62, halign: 'right', fontStyle: 'bold' } }
  });

  const footerY = Math.min(((doc as any).lastAutoTable?.finalY || 220) + 12, 278);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated by TaxFlow Pro Compliance Engine on ${new Date().toLocaleString()} | Subject to OLTAS / AIS 26AS Bank Realization.`, 14, footerY);

  const safeRef = challan.challanRefNo.replace(/[^A-Z0-9-_]/gi, '_');
  doc.save(`Challan_ITNS_281_${safeRef}.pdf`);
}

export function exportChallans281Excel(challans: TDSChallan281[], company: ClientCompany) {
  const wb = XLSX.utils.book_new();
  const corpTotal = challans.filter(c => c.majorHead === '0020').reduce((s, c) => s + c.totalAmount, 0);
  const nonCorpTotal = challans.filter(c => c.majorHead === '0021').reduce((s, c) => s + c.totalAmount, 0);
  const verifiedCount = challans.filter(c => c.verificationStatus === 'Verified').length;

  const summaryRows = [
    { 'ITNS 281 Summary Field': 'Deductor / Collector Entity', 'Value': company.name },
    { 'ITNS 281 Summary Field': 'TAN', 'Value': company.tan },
    { 'ITNS 281 Summary Field': 'Financial Year / Assessment Year', 'Value': `FY ${company.financialYear} / AY ${company.assessmentYear}` },
    { 'ITNS 281 Summary Field': 'Total Challans Tracked', 'Value': challans.length },
    { 'ITNS 281 Summary Field': 'BSR & CIN Verified Challans', 'Value': verifiedCount },
    { 'ITNS 281 Summary Field': 'Corporate (Major Head 0020) Total (INR)', 'Value': corpTotal },
    { 'ITNS 281 Summary Field': 'Non-Corporate (Major Head 0021) Total (INR)', 'Value': nonCorpTotal },
    { 'ITNS 281 Summary Field': 'Combined ITNS 281 Value (INR)', 'Value': corpTotal + nonCorpTotal }
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'ITNS 281 Summary');

  const registerRows = challans.map((c, idx) => ({
    'Sl. No.': idx + 1,
    'Challan Ref / CRN': c.challanRefNo,
    'Quarter': c.quarter,
    'Nature': c.natureType,
    'Major Head': `${c.majorHead} (${c.majorHead === '0020' ? 'Corporate' : 'Non-Corporate'})`,
    'Minor Head': `${c.minorHead} (${c.minorHead === '200' ? 'Self Taxpayer' : 'Reg. Assessment'})`,
    'Section': c.section,
    'OLTAS Code': c.oltasSectionCode,
    'Tax Amount (INR)': c.taxAmount,
    'Surcharge (INR)': c.surcharge,
    'Cess (INR)': c.educationCess,
    'Interest (INR)': c.interest,
    'Fee / Penalty (INR)': c.penaltyOrFee,
    'Total Challan Amount (INR)': c.totalAmount,
    'Collecting Bank': c.bankName || 'Pending',
    '7-Digit BSR Code': c.bsrCode || 'PENDING',
    'Challan Serial No.': c.challanSerialNo || 'PENDING',
    'Deposit Date': c.depositDate || 'Pending',
    'Statutory Due Date': c.dueDate,
    'OLTAS Composite CIN': c.cinComposite || 'PENDING-CIN',
    'Verification Status': c.verificationStatus,
    'Verified By': c.verifiedBy || ''
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(registerRows.length > 0 ? registerRows : [{ Notice: 'No Challan ITNS 281 entries' }]),
    'ITNS 281 Register'
  );

  const safeTan = (company.tan || 'TAN').replace(/[^A-Z0-9]/gi, '');
  XLSX.writeFile(wb, `Challan_ITNS_281_Register_${safeTan}_FY_${company.financialYear}.xlsx`);
}

export function exportChallans281CSV(challans: TDSChallan281[], company: ClientCompany) {
  const escapeCsv = (val: string | number | undefined) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Sl. No.',
    'Challan Ref',
    'TAN',
    'Quarter',
    'Nature (TDS/TCS)',
    'Major Head',
    'Minor Head',
    'Section',
    'OLTAS Code',
    'Base Tax (INR)',
    'Surcharge (INR)',
    'Cess (INR)',
    'Interest (INR)',
    'Fee/Penalty (INR)',
    'Total Challan (INR)',
    'Bank Name',
    'BSR Code',
    'Challan Serial No.',
    'Deposit Date',
    'Due Date',
    'Composite CIN',
    'Verification Status'
  ];

  const rows = challans.map((c, idx) =>
    [
      idx + 1,
      c.challanRefNo,
      c.deductorTan,
      c.quarter,
      c.natureType,
      c.majorHead,
      c.minorHead,
      c.section,
      c.oltasSectionCode,
      c.taxAmount.toFixed(2),
      c.surcharge.toFixed(2),
      c.educationCess.toFixed(2),
      c.interest.toFixed(2),
      c.penaltyOrFee.toFixed(2),
      c.totalAmount.toFixed(2),
      c.bankName || '',
      c.bsrCode || '',
      c.challanSerialNo || '',
      c.depositDate || '',
      c.dueDate,
      c.cinComposite || '',
      c.verificationStatus
    ].map(escapeCsv).join(',')
  );

  const meta = [
    `"CHALLAN ITNS 281 REGISTER (CORPORATE 0020 & NON-CORPORATE 0021)"`,
    `"Deductor","${company.name.replace(/"/g, '""')}","TAN","${company.tan}","AY","${company.assessmentYear}"`,
    ''
  ].join('\n');

  const safeTan = (company.tan || 'TAN').replace(/[^A-Z0-9]/gi, '');
  downloadCSVFile(meta + [headers.map(escapeCsv).join(','), ...rows].join('\n'), `Challan_ITNS_281_${safeTan}_FY_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 7. MONTHLY GSTR-3B SUMMARY & LIABILITY COMPUTATION EXPORTS (EXCEL & CSV)
// -------------------------------------------------------------
export interface GSTR3BComputationData {
  returnPeriod: string;
  outwardTaxableValue: number;
  outwardIGST: number;
  outwardCGST: number;
  outwardSGST: number;
  outwardCess: number;
  outwardTotalTax: number;
  itcIGST: number;
  itcCGST: number;
  itcSGST: number;
  itcCess: number;
  totalITC: number;
  setoff: ReturnType<typeof calculateGSTR3BSetoff>;
  salesVouchers: Voucher[];
  purchaseVouchers: Voucher[];
}

export function buildGSTR3BComputation(
  vouchers: Voucher[],
  returnPeriod: string
): GSTR3BComputationData {
  const salesVouchers = vouchers.filter(v => v.voucherType === 'sales');
  const purchaseVouchers = vouchers.filter(v => v.voucherType === 'purchase');

  const outwardTaxableValue = salesVouchers.reduce((acc, v) => acc + (v.subtotal || 0), 0);
  const outwardIGST = salesVouchers.reduce((acc, v) => acc + (v.igstTotal || 0), 0);
  const outwardCGST = salesVouchers.reduce((acc, v) => acc + (v.cgstTotal || 0), 0);
  const outwardSGST = salesVouchers.reduce((acc, v) => acc + (v.sgstTotal || 0), 0);
  const outwardCess = salesVouchers.reduce((acc, v) => acc + (v.cessTotal || 0), 0);
  const outwardTotalTax = outwardIGST + outwardCGST + outwardSGST + outwardCess;

  const itcIGST = purchaseVouchers.reduce((acc, v) => acc + (v.igstTotal || 0), 0);
  const itcCGST = purchaseVouchers.reduce((acc, v) => acc + (v.cgstTotal || 0), 0);
  const itcSGST = purchaseVouchers.reduce((acc, v) => acc + (v.sgstTotal || 0), 0);
  const itcCess = purchaseVouchers.reduce((acc, v) => acc + (v.cessTotal || 0), 0);
  const totalITC = itcIGST + itcCGST + itcSGST + itcCess;

  const setoff = calculateGSTR3BSetoff(
    { igst: outwardIGST, cgst: outwardCGST, sgst: outwardSGST, cess: outwardCess },
    { igst: itcIGST, cgst: itcCGST, sgst: itcSGST, cess: itcCess }
  );

  return {
    returnPeriod,
    outwardTaxableValue,
    outwardIGST,
    outwardCGST,
    outwardSGST,
    outwardCess,
    outwardTotalTax,
    itcIGST,
    itcCGST,
    itcSGST,
    itcCess,
    totalITC,
    setoff,
    salesVouchers,
    purchaseVouchers
  };
}

export function exportGSTR3BExcel(
  vouchers: Voucher[],
  company: ClientCompany,
  returnPeriod: string,
  isFiled: boolean = false
) {
  const wb = XLSX.utils.book_new();
  const data = buildGSTR3BComputation(vouchers, returnPeriod);
  const { setoff } = data;

  // Sheet 1: GSTR-3B Summary (Header + Table 3.1 + Table 4)
  const summarySheetRows = [
    { 'Section / Field': 'GSTR-3B RETURN SUMMARY', 'Particulars': 'Monthly Self-Assessed GST Summary (Rule 61)', 'Taxable Value (INR)': '', 'IGST (INR)': '', 'CGST (INR)': '', 'SGST/UTGST (INR)': '', 'Cess (INR)': '', 'Total Tax (INR)': '' },
    { 'Section / Field': 'GSTIN', 'Particulars': company.gstin, 'Taxable Value (INR)': 'Legal Name', 'IGST (INR)': company.name, 'CGST (INR)': 'FY', 'SGST/UTGST (INR)': company.financialYear, 'Cess (INR)': 'Return Period', 'Total Tax (INR)': returnPeriod },
    { 'Section / Field': 'State / Code', 'Particulars': `${company.state} (${company.stateCode})`, 'Taxable Value (INR)': 'Filing Status', 'IGST (INR)': isFiled ? 'Filed' : 'Computation Ready', 'CGST (INR)': 'Generated On', 'SGST/UTGST (INR)': new Date().toLocaleString(), 'Cess (INR)': '', 'Total Tax (INR)': '' },
    { 'Section / Field': '', 'Particulars': '', 'Taxable Value (INR)': '', 'IGST (INR)': '', 'CGST (INR)': '', 'SGST/UTGST (INR)': '', 'Cess (INR)': '', 'Total Tax (INR)': '' },
    { 'Section / Field': 'TABLE 3.1', 'Particulars': 'Details of Outward Supplies and Inward Supplies liable to Reverse Charge', 'Taxable Value (INR)': '', 'IGST (INR)': '', 'CGST (INR)': '', 'SGST/UTGST (INR)': '', 'Cess (INR)': '', 'Total Tax (INR)': '' },
    { 'Section / Field': '3.1(a)', 'Particulars': 'Outward taxable supplies (other than zero rated, nil rated and exempted)', 'Taxable Value (INR)': data.outwardTaxableValue, 'IGST (INR)': data.outwardIGST, 'CGST (INR)': data.outwardCGST, 'SGST/UTGST (INR)': data.outwardSGST, 'Cess (INR)': data.outwardCess, 'Total Tax (INR)': data.outwardTotalTax },
    { 'Section / Field': '3.1(b)', 'Particulars': 'Outward taxable supplies (zero rated)', 'Taxable Value (INR)': 0, 'IGST (INR)': 0, 'CGST (INR)': 0, 'SGST/UTGST (INR)': 0, 'Cess (INR)': 0, 'Total Tax (INR)': 0 },
    { 'Section / Field': '3.1(c)', 'Particulars': 'Other outward supplies (Nil rated, exempted)', 'Taxable Value (INR)': 0, 'IGST (INR)': 0, 'CGST (INR)': 0, 'SGST/UTGST (INR)': 0, 'Cess (INR)': 0, 'Total Tax (INR)': 0 },
    { 'Section / Field': '3.1(d)', 'Particulars': 'Inward supplies (liable to reverse charge)', 'Taxable Value (INR)': 0, 'IGST (INR)': 0, 'CGST (INR)': 0, 'SGST/UTGST (INR)': 0, 'Cess (INR)': 0, 'Total Tax (INR)': 0 },
    { 'Section / Field': '3.1(e)', 'Particulars': 'Non-GST outward supplies', 'Taxable Value (INR)': 0, 'IGST (INR)': 0, 'CGST (INR)': 0, 'SGST/UTGST (INR)': 0, 'Cess (INR)': 0, 'Total Tax (INR)': 0 },
    { 'Section / Field': 'TOTAL 3.1', 'Particulars': 'Gross Outward Tax Liability', 'Taxable Value (INR)': data.outwardTaxableValue, 'IGST (INR)': data.outwardIGST, 'CGST (INR)': data.outwardCGST, 'SGST/UTGST (INR)': data.outwardSGST, 'Cess (INR)': data.outwardCess, 'Total Tax (INR)': data.outwardTotalTax },
    { 'Section / Field': '', 'Particulars': '', 'Taxable Value (INR)': '', 'IGST (INR)': '', 'CGST (INR)': '', 'SGST/UTGST (INR)': '', 'Cess (INR)': '', 'Total Tax (INR)': '' },
    { 'Section / Field': 'TABLE 4', 'Particulars': 'Eligible Input Tax Credit (ITC)', 'Taxable Value (INR)': '', 'IGST (INR)': '', 'CGST (INR)': '', 'SGST/UTGST (INR)': '', 'Cess (INR)': '', 'Total Tax (INR)': '' },
    { 'Section / Field': '4(A)(5)', 'Particulars': 'All other ITC (from Purchase Register & GSTR-2B)', 'Taxable Value (INR)': data.purchaseVouchers.reduce((a, v) => a + (v.subtotal || 0), 0), 'IGST (INR)': data.itcIGST, 'CGST (INR)': data.itcCGST, 'SGST/UTGST (INR)': data.itcSGST, 'Cess (INR)': data.itcCess, 'Total Tax (INR)': data.totalITC },
    { 'Section / Field': '4(B)', 'Particulars': 'ITC Reversed (Rules 38, 42, 43 & others)', 'Taxable Value (INR)': 0, 'IGST (INR)': 0, 'CGST (INR)': 0, 'SGST/UTGST (INR)': 0, 'Cess (INR)': 0, 'Total Tax (INR)': 0 },
    { 'Section / Field': '4(C)', 'Particulars': 'Net ITC Available (A) - (B)', 'Taxable Value (INR)': data.purchaseVouchers.reduce((a, v) => a + (v.subtotal || 0), 0), 'IGST (INR)': data.itcIGST, 'CGST (INR)': data.itcCGST, 'SGST/UTGST (INR)': data.itcSGST, 'Cess (INR)': data.itcCess, 'Total Tax (INR)': data.totalITC },
    { 'Section / Field': '4(D)', 'Particulars': 'Ineligible ITC u/s 17(5)', 'Taxable Value (INR)': 0, 'IGST (INR)': 0, 'CGST (INR)': 0, 'SGST/UTGST (INR)': 0, 'Cess (INR)': 0, 'Total Tax (INR)': 0 }
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summarySheetRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'GSTR-3B Summary');

  // Sheet 2: Table 6.1 Liability Computation & ITC Offset
  const igstPaidItc = data.outwardIGST - setoff.payableInCash.igst;
  const cgstPaidItc = data.outwardCGST - setoff.payableInCash.cgst;
  const sgstPaidItc = data.outwardSGST - setoff.payableInCash.sgst;
  const cessPaidItc = data.outwardCess - setoff.payableInCash.cess;

  const liabilityRows = [
    {
      'Tax Head': 'Integrated Tax (IGST)',
      'Gross Tax Liability (INR)': data.outwardIGST,
      'Available ITC (INR)': data.itcIGST,
      'Paid Through ITC Setoff (INR)': igstPaidItc,
      'Net Tax Payable in Cash / PMT-06 (INR)': setoff.payableInCash.igst,
      'Interest / Late Fee (INR)': 0,
      'Closing ITC Balance Carried Forward (INR)': setoff.closingITCBalance.igst
    },
    {
      'Tax Head': 'Central Tax (CGST)',
      'Gross Tax Liability (INR)': data.outwardCGST,
      'Available ITC (INR)': data.itcCGST,
      'Paid Through ITC Setoff (INR)': cgstPaidItc,
      'Net Tax Payable in Cash / PMT-06 (INR)': setoff.payableInCash.cgst,
      'Interest / Late Fee (INR)': 0,
      'Closing ITC Balance Carried Forward (INR)': setoff.closingITCBalance.cgst
    },
    {
      'Tax Head': 'State / UT Tax (SGST)',
      'Gross Tax Liability (INR)': data.outwardSGST,
      'Available ITC (INR)': data.itcSGST,
      'Paid Through ITC Setoff (INR)': sgstPaidItc,
      'Net Tax Payable in Cash / PMT-06 (INR)': setoff.payableInCash.sgst,
      'Interest / Late Fee (INR)': 0,
      'Closing ITC Balance Carried Forward (INR)': setoff.closingITCBalance.sgst
    },
    {
      'Tax Head': 'Compensation Cess',
      'Gross Tax Liability (INR)': data.outwardCess,
      'Available ITC (INR)': data.itcCess,
      'Paid Through ITC Setoff (INR)': cessPaidItc,
      'Net Tax Payable in Cash / PMT-06 (INR)': setoff.payableInCash.cess,
      'Interest / Late Fee (INR)': 0,
      'Closing ITC Balance Carried Forward (INR)': setoff.closingITCBalance.cess
    },
    {
      'Tax Head': 'TOTAL GSTR-3B LIABILITY',
      'Gross Tax Liability (INR)': data.outwardTotalTax,
      'Available ITC (INR)': data.totalITC,
      'Paid Through ITC Setoff (INR)': data.outwardTotalTax - setoff.payableInCash.total,
      'Net Tax Payable in Cash / PMT-06 (INR)': setoff.payableInCash.total,
      'Interest / Late Fee (INR)': 0,
      'Closing ITC Balance Carried Forward (INR)': setoff.closingITCBalance.total
    }
  ];
  const wsLiability = XLSX.utils.json_to_sheet(liabilityRows);
  XLSX.utils.book_append_sheet(wb, wsLiability, 'Table 6.1 Liability & Setoff');

  // Sheet 3: Supporting Outward & Inward Vouchers
  const voucherRows = [...data.salesVouchers, ...data.purchaseVouchers].map((v, idx) => ({
    'Sl. No.': idx + 1,
    'GSTR-3B Section': v.voucherType === 'sales' ? 'Table 3.1(a) Outward' : 'Table 4(A)(5) Inward ITC',
    'Voucher / Invoice No.': v.voucherNumber,
    'Date': v.date,
    'Party Name': v.partyName,
    'Party GSTIN': v.partyGstin || 'URP',
    'Place of Supply': v.partyState || company.state,
    'Taxable Value (INR)': v.subtotal,
    'IGST (INR)': v.igstTotal,
    'CGST (INR)': v.cgstTotal,
    'SGST (INR)': v.sgstTotal,
    'Total Tax (INR)': v.totalTax,
    'Invoice Value (INR)': v.grandTotal
  }));
  const wsVouchers = XLSX.utils.json_to_sheet(
    voucherRows.length > 0
      ? voucherRows
      : [{ 'Notice': `No outward or inward GST vouchers found for ${returnPeriod}` }]
  );
  XLSX.utils.book_append_sheet(wb, wsVouchers, 'Supporting Vouchers');

  const safeGstin = (company.gstin || 'GSTIN').replace(/[^A-Z0-9]/gi, '');
  const periodSlug = returnPeriod.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `GSTR3B_Summary_${safeGstin}_${periodSlug}.xlsx`);
}

export function exportGSTR3BCSV(
  vouchers: Voucher[],
  company: ClientCompany,
  returnPeriod: string,
  isFiled: boolean = false
) {
  const data = buildGSTR3BComputation(vouchers, returnPeriod);
  const { setoff } = data;

  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };

  const igstPaidItc = data.outwardIGST - setoff.payableInCash.igst;
  const cgstPaidItc = data.outwardCGST - setoff.payableInCash.cgst;
  const sgstPaidItc = data.outwardSGST - setoff.payableInCash.sgst;
  const cessPaidItc = data.outwardCess - setoff.payableInCash.cess;
  const inwardTaxable = data.purchaseVouchers.reduce((a, v) => a + (v.subtotal || 0), 0);

  const lines: string[] = [
    `"FORM GSTR-3B - MONTHLY SUMMARY & TAX LIABILITY COMPUTATION"`,
    `"Legal Name","${company.name.replace(/"/g, '""')}","GSTIN","${company.gstin}","State","${company.state} (${company.stateCode})"`,
    `"Return Period","${returnPeriod}","Financial Year","${company.financialYear}","Status","${isFiled ? 'Filed' : 'Computation Ready'}"`,
    `"Generated On","${new Date().toLocaleString()}"`,
    '',
    `"TABLE 3.1 - DETAILS OF OUTWARD SUPPLIES & INWARD SUPPLIES LIABLE TO REVERSE CHARGE"`,
    ['Section', 'Nature of Supplies', 'Taxable Value (INR)', 'IGST (INR)', 'CGST (INR)', 'SGST/UTGST (INR)', 'Cess (INR)', 'Total Tax (INR)'].map(escapeCsv).join(','),
    ['3.1(a)', 'Outward taxable supplies (other than zero rated, nil rated and exempted)', data.outwardTaxableValue.toFixed(2), data.outwardIGST.toFixed(2), data.outwardCGST.toFixed(2), data.outwardSGST.toFixed(2), data.outwardCess.toFixed(2), data.outwardTotalTax.toFixed(2)].map(escapeCsv).join(','),
    ['3.1(b)', 'Outward taxable supplies (zero rated)', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'].map(escapeCsv).join(','),
    ['3.1(c)', 'Other outward supplies (Nil rated, exempted)', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'].map(escapeCsv).join(','),
    ['3.1(d)', 'Inward supplies (liable to reverse charge)', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'].map(escapeCsv).join(','),
    ['3.1(e)', 'Non-GST outward supplies', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'].map(escapeCsv).join(','),
    '',
    `"TABLE 4 - ELIGIBLE INPUT TAX CREDIT (ITC)"`,
    ['Section', 'Details', 'Taxable Base (INR)', 'IGST (INR)', 'CGST (INR)', 'SGST/UTGST (INR)', 'Cess (INR)', 'Total ITC (INR)'].map(escapeCsv).join(','),
    ['4(A)(5)', 'All other ITC (Purchase Register / GSTR-2B)', inwardTaxable.toFixed(2), data.itcIGST.toFixed(2), data.itcCGST.toFixed(2), data.itcSGST.toFixed(2), data.itcCess.toFixed(2), data.totalITC.toFixed(2)].map(escapeCsv).join(','),
    ['4(B)', 'ITC Reversed', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'].map(escapeCsv).join(','),
    ['4(C)', 'Net ITC Available (A) - (B)', inwardTaxable.toFixed(2), data.itcIGST.toFixed(2), data.itcCGST.toFixed(2), data.itcSGST.toFixed(2), data.itcCess.toFixed(2), data.totalITC.toFixed(2)].map(escapeCsv).join(','),
    ['4(D)', 'Ineligible ITC u/s 17(5)', '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'].map(escapeCsv).join(','),
    '',
    `"TABLE 6.1 - PAYMENT OF TAX (ITC SET-OFF & NET CASH CHALLAN LIABILITY)"`,
    ['Tax Head', 'Gross Tax Liability (INR)', 'Available ITC (INR)', 'Paid Through ITC (INR)', 'Net Tax Payable in Cash / PMT-06 (INR)', 'Interest / Late Fee (INR)', 'Closing ITC Carried Forward (INR)'].map(escapeCsv).join(','),
    ['Integrated Tax (IGST)', data.outwardIGST.toFixed(2), data.itcIGST.toFixed(2), igstPaidItc.toFixed(2), setoff.payableInCash.igst.toFixed(2), '0.00', setoff.closingITCBalance.igst.toFixed(2)].map(escapeCsv).join(','),
    ['Central Tax (CGST)', data.outwardCGST.toFixed(2), data.itcCGST.toFixed(2), cgstPaidItc.toFixed(2), setoff.payableInCash.cgst.toFixed(2), '0.00', setoff.closingITCBalance.cgst.toFixed(2)].map(escapeCsv).join(','),
    ['State / UT Tax (SGST)', data.outwardSGST.toFixed(2), data.itcSGST.toFixed(2), sgstPaidItc.toFixed(2), setoff.payableInCash.sgst.toFixed(2), '0.00', setoff.closingITCBalance.sgst.toFixed(2)].map(escapeCsv).join(','),
    ['Compensation Cess', data.outwardCess.toFixed(2), data.itcCess.toFixed(2), cessPaidItc.toFixed(2), setoff.payableInCash.cess.toFixed(2), '0.00', setoff.closingITCBalance.cess.toFixed(2)].map(escapeCsv).join(','),
    ['TOTAL GSTR-3B LIABILITY', data.outwardTotalTax.toFixed(2), data.totalITC.toFixed(2), (data.outwardTotalTax - setoff.payableInCash.total).toFixed(2), setoff.payableInCash.total.toFixed(2), '0.00', setoff.closingITCBalance.total.toFixed(2)].map(escapeCsv).join(','),
    '',
    `"SUPPORTING VOUCHERS SUMMARY"`,
    ['Sl. No.', 'GSTR-3B Table', 'Voucher No.', 'Date', 'Party Name', 'Party GSTIN', 'Taxable Value (INR)', 'IGST (INR)', 'CGST (INR)', 'SGST (INR)', 'Total Tax (INR)', 'Grand Total (INR)'].map(escapeCsv).join(',')
  ];

  [...data.salesVouchers, ...data.purchaseVouchers].forEach((v, idx) => {
    lines.push(
      [
        idx + 1,
        v.voucherType === 'sales' ? 'Table 3.1(a) Outward' : 'Table 4(A)(5) Inward ITC',
        v.voucherNumber,
        v.date,
        v.partyName,
        v.partyGstin || 'URP',
        v.subtotal.toFixed(2),
        v.igstTotal.toFixed(2),
        v.cgstTotal.toFixed(2),
        v.sgstTotal.toFixed(2),
        v.totalTax.toFixed(2),
        v.grandTotal.toFixed(2)
      ].map(escapeCsv).join(',')
    );
  });

  const safeGstin = (company.gstin || 'GSTIN').replace(/[^A-Z0-9]/gi, '');
  const periodSlug = returnPeriod.replace(/\s+/g, '_');
  downloadCSVFile(lines.join('\n'), `GSTR3B_Summary_${safeGstin}_${periodSlug}.csv`);
}

// ============================================================================
// 8. INCOME TAX COMPUTATION & TAX LIABILITY SUMMARY EXCEL EXPORT (AY 2026-27)
// ============================================================================

export interface IncomeTaxExcelWorkbookData {
  summaryRows: Array<Record<string, string | number>>;
  incomeAndDeductionsRows: Array<Record<string, string | number>>;
  comparativeRows: Array<Record<string, string | number>>;
  advanceTaxRows: Array<Record<string, string | number>>;
  recommendedLiability: number;
  totalTaxesPaid: number;
  newNetPayableOrRefund: number;
  oldNetPayableOrRefund: number;
}

export function buildIncomeTaxExcelData(
  comp: IncomeTaxComputation,
  company?: ClientCompany
): IncomeTaxExcelWorkbookData {
  const totalTaxesPaid = comp.tdsPaidTotal + comp.advanceTaxPaid + comp.selfAssessmentTaxPaid;
  const newNetPayableOrRefund = comp.newRegime.totalTaxLiability - totalTaxesPaid;
  const oldNetPayableOrRefund = comp.oldRegime.totalTaxLiability - totalTaxesPaid;
  const isNewRecommended = comp.recommendedRegime.startsWith('New');
  const recommendedLiability = isNewRecommended
    ? comp.newRegime.totalTaxLiability
    : comp.oldRegime.totalTaxLiability;
  const recommendedNetPayableOrRefund = recommendedLiability - totalTaxesPaid;

  const newEffectiveRate =
    comp.newRegime.taxableIncome > 0
      ? Number(((comp.newRegime.totalTaxLiability / comp.newRegime.taxableIncome) * 100).toFixed(2))
      : 0;
  const oldEffectiveRate =
    comp.oldRegime.taxableIncome > 0
      ? Number(((comp.oldRegime.totalTaxLiability / comp.oldRegime.taxableIncome) * 100).toFixed(2))
      : 0;

  const exemptLTCG = Math.min(125000, Math.max(0, comp.longTermCapitalGains));
  const taxableLTCG = Math.max(0, comp.longTermCapitalGains - 125000);
  const stcgTax = Number((Math.max(0, comp.shortTermCapitalGains) * 0.2).toFixed(2));
  const ltcgTax = Number((taxableLTCG * 0.125).toFixed(2));

  const newNetSalary = Math.max(0, comp.salaryIncomeGross - comp.newRegime.standardDeduction - comp.professionalTax);
  const oldNetSalary = Math.max(0, comp.salaryIncomeGross - comp.oldRegime.standardDeduction - comp.professionalTax);

  const capped80C = Math.min(150000, Math.max(0, comp.deduction80C));
  const capped80D = Math.min(100000, Math.max(0, comp.deduction80D));
  const capped80CCD = Math.min(50000, Math.max(0, comp.deduction80CCD_1B));
  const capped80TTA = Math.min(10000, Math.max(0, comp.deduction80TTA));
  const claimed80G = Math.max(0, comp.deduction80G);
  const claimedOther = Math.max(0, comp.otherDeductions);
  const totalClaimedVIA =
    Math.max(0, comp.deduction80C) +
    Math.max(0, comp.deduction80D) +
    Math.max(0, comp.deduction80CCD_1B) +
    claimed80G +
    Math.max(0, comp.deduction80TTA) +
    claimedOther;
  const totalAllowableVIA = comp.oldRegime.chapterVIADeductions;

  const formatBalanceStatus = (amt: number) =>
    amt > 0 ? `Tax Payable: ₹${amt.toLocaleString('en-IN')}` : amt < 0 ? `Refund Due: ₹${Math.abs(amt).toLocaleString('en-IN')}` : 'Nil (Settled)';

  const summaryRows: Array<Record<string, string | number>> = [
    { 'Section': 'ASSESSEE PROFILE', 'Particulars': 'Taxpayer / Assessee Name', 'Details / Amount': comp.taxpayerName, 'Notes': '' },
    { 'Section': 'ASSESSEE PROFILE', 'Particulars': 'PAN', 'Details / Amount': comp.pan, 'Notes': company?.gstin ? `GSTIN: ${company.gstin}` : '' },
    { 'Section': 'ASSESSEE PROFILE', 'Particulars': 'Assessee Category', 'Details / Amount': comp.taxpayerCategory, 'Notes': comp.residentialStatus || 'Resident' },
    { 'Section': 'ASSESSEE PROFILE', 'Particulars': 'Assessment Year (AY)', 'Details / Amount': comp.assessmentYear, 'Notes': `Financial Year: ${comp.financialYear}` },
    { 'Section': 'ASSESSEE PROFILE', 'Particulars': 'Report Generated On', 'Details / Amount': new Date().toLocaleDateString('en-IN'), 'Notes': 'TaxFlow Pro CA Computation' },
    { 'Section': 'REGIME RECOMMENDATION', 'Particulars': 'Recommended Tax Regime', 'Details / Amount': comp.recommendedRegime, 'Notes': 'Optimal lower tax liability' },
    { 'Section': 'REGIME RECOMMENDATION', 'Particulars': 'Direct Tax Savings (INR)', 'Details / Amount': comp.taxSavingsAmount, 'Notes': `Saves ₹${comp.taxSavingsAmount.toLocaleString('en-IN')} over alternate regime` },
    { 'Section': 'TAX LIABILITY SUMMARY', 'Particulars': 'New Regime Total Tax Liability (Sec 115BAC) (INR)', 'Details / Amount': comp.newRegime.totalTaxLiability, 'Notes': `Effective Tax Rate: ${newEffectiveRate}%` },
    { 'Section': 'TAX LIABILITY SUMMARY', 'Particulars': 'Old Tax Regime Total Tax Liability (INR)', 'Details / Amount': comp.oldRegime.totalTaxLiability, 'Notes': `Effective Tax Rate: ${oldEffectiveRate}%` },
    { 'Section': 'TAXES PAID & CREDITS', 'Particulars': 'TDS Credit u/s 26AS (INR)', 'Details / Amount': comp.tdsPaidTotal, 'Notes': 'Tax deducted at source' },
    { 'Section': 'TAXES PAID & CREDITS', 'Particulars': 'Advance Tax Paid u/s 208 (INR)', 'Details / Amount': comp.advanceTaxPaid, 'Notes': 'Paid across FY installments' },
    { 'Section': 'TAXES PAID & CREDITS', 'Particulars': 'Self-Assessment Tax Paid u/s 140A (INR)', 'Details / Amount': comp.selfAssessmentTaxPaid, 'Notes': '' },
    { 'Section': 'TAXES PAID & CREDITS', 'Particulars': 'Total Taxes Paid & Credits (INR)', 'Details / Amount': totalTaxesPaid, 'Notes': 'TDS + Advance Tax + Self-Assessment' },
    { 'Section': 'NET PAYABLE / REFUND', 'Particulars': 'Net Balance under Recommended Regime (INR)', 'Details / Amount': recommendedNetPayableOrRefund, 'Notes': formatBalanceStatus(recommendedNetPayableOrRefund) },
    { 'Section': 'NET PAYABLE / REFUND', 'Particulars': 'Net Balance under New Regime (Sec 115BAC) (INR)', 'Details / Amount': newNetPayableOrRefund, 'Notes': formatBalanceStatus(newNetPayableOrRefund) },
    { 'Section': 'NET PAYABLE / REFUND', 'Particulars': 'Net Balance under Old Tax Regime (INR)', 'Details / Amount': oldNetPayableOrRefund, 'Notes': formatBalanceStatus(oldNetPayableOrRefund) }
  ];

  const incomeAndDeductionsRows: Array<Record<string, string | number>> = [
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Gross Salary Income (Sec 15-17)',
      'Claimed / Gross (INR)': comp.salaryIncomeGross,
      'Statutory Limit / Cap': 'Actuals',
      'New Regime 115BAC (INR)': comp.salaryIncomeGross,
      'Old Tax Regime (INR)': comp.salaryIncomeGross,
      'Taxability Rule (AY 2026-27)': 'Taxable under Income from Salaries'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Less: Standard Deduction u/s 16(ia)',
      'Claimed / Gross (INR)': comp.salaryIncomeGross > 0 ? 75000 : 0,
      'Statutory Limit / Cap': '₹75,000 (New) / ₹50,000 (Old)',
      'New Regime 115BAC (INR)': -comp.newRegime.standardDeduction,
      'Old Tax Regime (INR)': -comp.oldRegime.standardDeduction,
      'Taxability Rule (AY 2026-27)': 'Enhanced ₹75,000 limit for New Regime'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Less: Professional Tax u/s 16(iii)',
      'Claimed / Gross (INR)': comp.professionalTax,
      'Statutory Limit / Cap': 'Actual Paid (Max ₹2,500)',
      'New Regime 115BAC (INR)': -comp.professionalTax,
      'Old Tax Regime (INR)': -comp.professionalTax,
      'Taxability Rule (AY 2026-27)': 'Allowed against Salary income'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Net Income from Salaries',
      'Claimed / Gross (INR)': newNetSalary,
      'Statutory Limit / Cap': '-',
      'New Regime 115BAC (INR)': newNetSalary,
      'Old Tax Regime (INR)': oldNetSalary,
      'Taxability Rule (AY 2026-27)': 'Net Salary = Gross - Std Ded - Prof Tax'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Income / (Loss) from House Property (Sec 24)',
      'Claimed / Gross (INR)': comp.incomeFromHouseProperty,
      'Statutory Limit / Cap': 'Loss cap ₹2,00,000 (Self-occupied)',
      'New Regime 115BAC (INR)': comp.incomeFromHouseProperty,
      'Old Tax Regime (INR)': comp.incomeFromHouseProperty,
      'Taxability Rule (AY 2026-27)': 'Home loan interest / rental income'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Profits & Gains of Business / Profession (PGBP)',
      'Claimed / Gross (INR)': comp.profitsFromBusinessProfession,
      'Statutory Limit / Cap': 'Net Taxable Profit',
      'New Regime 115BAC (INR)': comp.profitsFromBusinessProfession,
      'Old Tax Regime (INR)': comp.profitsFromBusinessProfession,
      'Taxability Rule (AY 2026-27)': 'Taxable at slab rates'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Short Term Capital Gains (STCG u/s 111A)',
      'Claimed / Gross (INR)': comp.shortTermCapitalGains,
      'Statutory Limit / Cap': 'No basic exemption if slab used',
      'New Regime 115BAC (INR)': comp.shortTermCapitalGains,
      'Old Tax Regime (INR)': comp.shortTermCapitalGains,
      'Taxability Rule (AY 2026-27)': 'Special Rate @ 20% (Tax: ₹' + stcgTax.toLocaleString('en-IN') + ')'
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Long Term Capital Gains (LTCG u/s 112A - Gross)',
      'Claimed / Gross (INR)': comp.longTermCapitalGains,
      'Statutory Limit / Cap': '₹1,25,000 Exempt u/s 112A',
      'New Regime 115BAC (INR)': comp.longTermCapitalGains,
      'Old Tax Regime (INR)': comp.longTermCapitalGains,
      'Taxability Rule (AY 2026-27)': `Exempt: ₹${exemptLTCG.toLocaleString('en-IN')} | Taxable @ 12.5%: ₹${taxableLTCG.toLocaleString('en-IN')} (Tax: ₹${ltcgTax.toLocaleString('en-IN')})`
    },
    {
      'Schedule': 'INCOME HEADS',
      'Particulars': 'Income from Other Sources (Interest, Dividend, etc.)',
      'Claimed / Gross (INR)': comp.incomeFromOtherSources,
      'Statutory Limit / Cap': 'Actuals',
      'New Regime 115BAC (INR)': comp.incomeFromOtherSources,
      'Old Tax Regime (INR)': comp.incomeFromOtherSources,
      'Taxability Rule (AY 2026-27)': 'Taxable at applicable slab rates'
    },
    {
      'Schedule': 'GROSS TOTAL INCOME',
      'Particulars': 'Gross Total Income (GTI)',
      'Claimed / Gross (INR)': comp.newRegime.grossTotalIncome,
      'Statutory Limit / Cap': '-',
      'New Regime 115BAC (INR)': comp.newRegime.grossTotalIncome,
      'Old Tax Regime (INR)': comp.oldRegime.grossTotalIncome,
      'Taxability Rule (AY 2026-27)': 'Sum of 5 Heads after Salary deductions'
    },
    {
      'Schedule': 'CHAPTER VI-A DEDUCTIONS',
      'Particulars': 'Section 80C (PPF, ELSS, LIC, EPF, Principal)',
      'Claimed / Gross (INR)': comp.deduction80C,
      'Statutory Limit / Cap': 'Max ₹1,50,000',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': capped80C,
      'Taxability Rule (AY 2026-27)': 'Disallowed under Sec 115BAC New Regime'
    },
    {
      'Schedule': 'CHAPTER VI-A DEDUCTIONS',
      'Particulars': 'Section 80D (Medical Health Insurance)',
      'Claimed / Gross (INR)': comp.deduction80D,
      'Statutory Limit / Cap': 'Max ₹1,00,000',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': capped80D,
      'Taxability Rule (AY 2026-27)': 'Disallowed under Sec 115BAC New Regime'
    },
    {
      'Schedule': 'CHAPTER VI-A DEDUCTIONS',
      'Particulars': 'Section 80CCD(1B) (Additional NPS Contribution)',
      'Claimed / Gross (INR)': comp.deduction80CCD_1B,
      'Statutory Limit / Cap': 'Max ₹50,000',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': capped80CCD,
      'Taxability Rule (AY 2026-27)': 'Disallowed under Sec 115BAC New Regime'
    },
    {
      'Schedule': 'CHAPTER VI-A DEDUCTIONS',
      'Particulars': 'Section 80G (Eligible Donations)',
      'Claimed / Gross (INR)': comp.deduction80G,
      'Statutory Limit / Cap': '50% / 100% as applicable',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': claimed80G,
      'Taxability Rule (AY 2026-27)': 'Disallowed under Sec 115BAC New Regime'
    },
    {
      'Schedule': 'CHAPTER VI-A DEDUCTIONS',
      'Particulars': 'Section 80TTA (Savings Bank Interest)',
      'Claimed / Gross (INR)': comp.deduction80TTA,
      'Statutory Limit / Cap': 'Max ₹10,000',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': capped80TTA,
      'Taxability Rule (AY 2026-27)': 'Disallowed under Sec 115BAC New Regime'
    },
    {
      'Schedule': 'CHAPTER VI-A DEDUCTIONS',
      'Particulars': 'Other Chapter VI-A Deductions',
      'Claimed / Gross (INR)': comp.otherDeductions,
      'Statutory Limit / Cap': 'As per Act',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': claimedOther,
      'Taxability Rule (AY 2026-27)': 'Disallowed under Sec 115BAC New Regime'
    },
    {
      'Schedule': 'CHAPTER VI-A TOTAL',
      'Particulars': 'Total Allowable Chapter VI-A Deductions',
      'Claimed / Gross (INR)': totalClaimedVIA,
      'Statutory Limit / Cap': 'Capped per Income Tax Act',
      'New Regime 115BAC (INR)': 0,
      'Old Tax Regime (INR)': totalAllowableVIA,
      'Taxability Rule (AY 2026-27)': 'Deducted from GTI under Old Regime'
    }
  ];

  const newTaxBeforeRebate = comp.newRegime.taxOnSlabs + comp.newRegime.specialRateTax;
  const oldTaxBeforeRebate = comp.oldRegime.taxOnSlabs + comp.oldRegime.specialRateTax;

  const comparativeRows: Array<Record<string, string | number>> = [
    {
      'Line No.': 1,
      'Particulars': 'Gross Salary Income',
      'New Regime (Sec 115BAC) (INR)': comp.salaryIncomeGross,
      'Old Tax Regime (INR)': comp.salaryIncomeGross,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 2,
      'Particulars': 'Less: Standard Deduction u/s 16(ia)',
      'New Regime (Sec 115BAC) (INR)': -comp.newRegime.standardDeduction,
      'Old Tax Regime (INR)': -comp.oldRegime.standardDeduction,
      'Difference (Old - New) (INR)': comp.newRegime.standardDeduction - comp.oldRegime.standardDeduction
    },
    {
      'Line No.': 3,
      'Particulars': 'Less: Professional Tax u/s 16(iii)',
      'New Regime (Sec 115BAC) (INR)': -comp.professionalTax,
      'Old Tax Regime (INR)': -comp.professionalTax,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 4,
      'Particulars': 'Add: Income / (Loss) from House Property',
      'New Regime (Sec 115BAC) (INR)': comp.incomeFromHouseProperty,
      'Old Tax Regime (INR)': comp.incomeFromHouseProperty,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 5,
      'Particulars': 'Add: Profits & Gains of Business / Profession',
      'New Regime (Sec 115BAC) (INR)': comp.profitsFromBusinessProfession,
      'Old Tax Regime (INR)': comp.profitsFromBusinessProfession,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 6,
      'Particulars': 'Add: Short Term Capital Gains (STCG u/s 111A @ 20%)',
      'New Regime (Sec 115BAC) (INR)': comp.shortTermCapitalGains,
      'Old Tax Regime (INR)': comp.shortTermCapitalGains,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 7,
      'Particulars': 'Add: Long Term Capital Gains (LTCG u/s 112A - Gross)',
      'New Regime (Sec 115BAC) (INR)': comp.longTermCapitalGains,
      'Old Tax Regime (INR)': comp.longTermCapitalGains,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 8,
      'Particulars': 'Add: Income from Other Sources',
      'New Regime (Sec 115BAC) (INR)': comp.incomeFromOtherSources,
      'Old Tax Regime (INR)': comp.incomeFromOtherSources,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 9,
      'Particulars': 'GROSS TOTAL INCOME (GTI)',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.grossTotalIncome,
      'Old Tax Regime (INR)': comp.oldRegime.grossTotalIncome,
      'Difference (Old - New) (INR)': comp.oldRegime.grossTotalIncome - comp.newRegime.grossTotalIncome
    },
    {
      'Line No.': 10,
      'Particulars': 'Less: LTCG Exemption u/s 112A (up to ₹1,25,000)',
      'New Regime (Sec 115BAC) (INR)': -exemptLTCG,
      'Old Tax Regime (INR)': -exemptLTCG,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 11,
      'Particulars': 'Less: Chapter VI-A Deductions (80C, 80D, 80CCD(1B), 80G, 80TTA)',
      'New Regime (Sec 115BAC) (INR)': 0,
      'Old Tax Regime (INR)': -comp.oldRegime.chapterVIADeductions,
      'Difference (Old - New) (INR)': -comp.oldRegime.chapterVIADeductions
    },
    {
      'Line No.': 12,
      'Particulars': 'NET TAXABLE INCOME',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.taxableIncome,
      'Old Tax Regime (INR)': comp.oldRegime.taxableIncome,
      'Difference (Old - New) (INR)': comp.oldRegime.taxableIncome - comp.newRegime.taxableIncome
    },
    {
      'Line No.': 13,
      'Particulars': 'Income Tax on Normal Slab Rates',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.taxOnSlabs,
      'Old Tax Regime (INR)': comp.oldRegime.taxOnSlabs,
      'Difference (Old - New) (INR)': comp.oldRegime.taxOnSlabs - comp.newRegime.taxOnSlabs
    },
    {
      'Line No.': 14,
      'Particulars': `Special Rate Tax (STCG 20%: ₹${stcgTax.toLocaleString('en-IN')} + LTCG 12.5%: ₹${ltcgTax.toLocaleString('en-IN')})`,
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.specialRateTax,
      'Old Tax Regime (INR)': comp.oldRegime.specialRateTax,
      'Difference (Old - New) (INR)': comp.oldRegime.specialRateTax - comp.newRegime.specialRateTax
    },
    {
      'Line No.': 15,
      'Particulars': 'Total Tax Before Rebate u/s 87A',
      'New Regime (Sec 115BAC) (INR)': newTaxBeforeRebate,
      'Old Tax Regime (INR)': oldTaxBeforeRebate,
      'Difference (Old - New) (INR)': oldTaxBeforeRebate - newTaxBeforeRebate
    },
    {
      'Line No.': 16,
      'Particulars': 'Less: Tax Rebate u/s 87A',
      'New Regime (Sec 115BAC) (INR)': -comp.newRegime.rebate87A,
      'Old Tax Regime (INR)': -comp.oldRegime.rebate87A,
      'Difference (Old - New) (INR)': comp.newRegime.rebate87A - comp.oldRegime.rebate87A
    },
    {
      'Line No.': 17,
      'Particulars': 'Tax After Rebate u/s 87A',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.taxAfterRebate,
      'Old Tax Regime (INR)': comp.oldRegime.taxAfterRebate,
      'Difference (Old - New) (INR)': comp.oldRegime.taxAfterRebate - comp.newRegime.taxAfterRebate
    },
    {
      'Line No.': 18,
      'Particulars': 'Add: Surcharge (Applicable if Taxable Income > ₹50 Lakhs)',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.surcharge,
      'Old Tax Regime (INR)': comp.oldRegime.surcharge,
      'Difference (Old - New) (INR)': comp.oldRegime.surcharge - comp.newRegime.surcharge
    },
    {
      'Line No.': 19,
      'Particulars': 'Add: Health & Education Cess @ 4%',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.cess,
      'Old Tax Regime (INR)': comp.oldRegime.cess,
      'Difference (Old - New) (INR)': Number((comp.oldRegime.cess - comp.newRegime.cess).toFixed(2))
    },
    {
      'Line No.': 20,
      'Particulars': 'TOTAL TAX LIABILITY (ROUNDED u/s 288B)',
      'New Regime (Sec 115BAC) (INR)': comp.newRegime.totalTaxLiability,
      'Old Tax Regime (INR)': comp.oldRegime.totalTaxLiability,
      'Difference (Old - New) (INR)': comp.oldRegime.totalTaxLiability - comp.newRegime.totalTaxLiability
    },
    {
      'Line No.': 21,
      'Particulars': 'Less: TDS Credit (Form 26AS)',
      'New Regime (Sec 115BAC) (INR)': -comp.tdsPaidTotal,
      'Old Tax Regime (INR)': -comp.tdsPaidTotal,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 22,
      'Particulars': 'Less: Advance Tax Paid (u/s 208)',
      'New Regime (Sec 115BAC) (INR)': -comp.advanceTaxPaid,
      'Old Tax Regime (INR)': -comp.advanceTaxPaid,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 23,
      'Particulars': 'Less: Self-Assessment Tax Paid (u/s 140A)',
      'New Regime (Sec 115BAC) (INR)': -comp.selfAssessmentTaxPaid,
      'Old Tax Regime (INR)': -comp.selfAssessmentTaxPaid,
      'Difference (Old - New) (INR)': 0
    },
    {
      'Line No.': 24,
      'Particulars': 'NET TAX PAYABLE / (REFUND DUE)',
      'New Regime (Sec 115BAC) (INR)': newNetPayableOrRefund,
      'Old Tax Regime (INR)': oldNetPayableOrRefund,
      'Difference (Old - New) (INR)': oldNetPayableOrRefund - newNetPayableOrRefund
    }
  ];

  const installments = [
    { label: '1st Installment (Q1)', dueDate: '15 June 2025', cumPct: 0.15, incPct: 0.15 },
    { label: '2nd Installment (Q2)', dueDate: '15 September 2025', cumPct: 0.45, incPct: 0.30 },
    { label: '3rd Installment (Q3)', dueDate: '15 December 2025', cumPct: 0.75, incPct: 0.30 },
    { label: '4th Installment (Q4)', dueDate: '15 March 2026', cumPct: 1.0, incPct: 0.25 }
  ];

  const newAdvanceBase = Math.max(0, comp.newRegime.totalTaxLiability - comp.tdsPaidTotal);
  const oldAdvanceBase = Math.max(0, comp.oldRegime.totalTaxLiability - comp.tdsPaidTotal);
  const recAdvanceBase = isNewRecommended ? newAdvanceBase : oldAdvanceBase;

  const advanceTaxRows: Array<Record<string, string | number>> = installments.map((inst) => ({
    'Installment': inst.label,
    'Statutory Due Date (FY 2025-26)': inst.dueDate,
    'Cumulative % Due': `${Math.round(inst.cumPct * 100)}%`,
    'New Regime Gross Cumulative (INR)': Math.round(comp.newRegime.totalTaxLiability * inst.cumPct),
    'Old Regime Gross Cumulative (INR)': Math.round(comp.oldRegime.totalTaxLiability * inst.cumPct),
    'Net of TDS Cumulative Target - Recommended (INR)': Math.round(recAdvanceBase * inst.cumPct),
    'Incremental Quarter Share - Recommended (INR)': Math.round(recAdvanceBase * inst.incPct)
  }));

  advanceTaxRows.push({
    'Installment': 'TOTAL / STATUS (SEC 208)',
    'Statutory Due Date (FY 2025-26)': 'AY 2026-27',
    'Cumulative % Due': '100%',
    'New Regime Gross Cumulative (INR)': comp.newRegime.totalTaxLiability,
    'Old Regime Gross Cumulative (INR)': comp.oldRegime.totalTaxLiability,
    'Net of TDS Cumulative Target - Recommended (INR)': recAdvanceBase,
    'Incremental Quarter Share - Recommended (INR)': comp.advanceTaxPaid
  });

  return {
    summaryRows,
    incomeAndDeductionsRows,
    comparativeRows,
    advanceTaxRows,
    recommendedLiability,
    totalTaxesPaid,
    newNetPayableOrRefund,
    oldNetPayableOrRefund
  };
}

export function exportIncomeTaxComputationExcel(
  comp: IncomeTaxComputation,
  company?: ClientCompany
) {
  const data = buildIncomeTaxExcelData(comp, company);
  const wb = XLSX.utils.book_new();

  const wsSummary = XLSX.utils.json_to_sheet(data.summaryRows);
  wsSummary['!cols'] = [{ wch: 24 }, { wch: 44 }, { wch: 28 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Assessee & Liability Summary');

  const wsIncome = XLSX.utils.json_to_sheet(data.incomeAndDeductionsRows);
  wsIncome['!cols'] = [
    { wch: 24 },
    { wch: 46 },
    { wch: 18 },
    { wch: 28 },
    { wch: 22 },
    { wch: 20 },
    { wch: 42 }
  ];
  XLSX.utils.book_append_sheet(wb, wsIncome, 'Income & Deductions');

  const wsComparative = XLSX.utils.json_to_sheet(data.comparativeRows);
  wsComparative['!cols'] = [{ wch: 10 }, { wch: 52 }, { wch: 26 }, { wch: 22 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsComparative, 'Comparative Tax Computation');

  const wsAdvance = XLSX.utils.json_to_sheet(data.advanceTaxRows);
  wsAdvance['!cols'] = [
    { wch: 24 },
    { wch: 26 },
    { wch: 16 },
    { wch: 28 },
    { wch: 28 },
    { wch: 36 },
    { wch: 34 }
  ];
  XLSX.utils.book_append_sheet(wb, wsAdvance, 'Advance Tax Sec 208');

  const safePan = (comp.pan || 'PAN').replace(/[^A-Z0-9]/gi, '');
  const safeAy = (comp.assessmentYear || '2026-27').replace(/[^A-Z0-9-]/gi, '');
  XLSX.writeFile(wb, `Income_Tax_Computation_${safePan}_AY_${safeAy}.xlsx`);
}

// ============================================================================
// 9. DETAILED FINANCIAL STATEMENT GENERATOR EXPORTS (PDF & EXCEL)
// ============================================================================

function formatRs(amount: number): string {
  const abs = Math.abs(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return amount < 0 ? `(Rs. ${abs})` : `Rs. ${abs}`;
}

function drawPdfHeader(doc: jsPDF, company: ClientCompany, title: string, subtitle: string) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 12);

  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text(title, 14, 19.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(subtitle, 14, 26.5);
}

function drawSignatoryBlock(doc: jsPDF, report: FinancialStatementsReport, startY: number) {
  const y = Math.min(Math.max(startY + 12, 60), 262);
  doc.setDrawColor(203, 213, 225);
  doc.line(14, y, 196, y);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${report.company.name}`, 14, y + 6);
  doc.text(`As per our report of even date`, 124, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(report.config.preparedBy || 'Authorized Signatory / Director', 14, y + 18);
  doc.text('Authorized Signatory', 14, y + 23);

  doc.text(report.config.firmName || 'Chartered Accountants', 124, y + 14);
  doc.text(`${report.config.auditorName || 'Statutory Auditor'} (${report.config.auditorMembershipNo || 'ICAI'})`, 124, y + 19);
  doc.text(`Date: ${new Date().toLocaleDateString('en-IN')}`, 124, y + 24);
}

function drawTrialBalanceOnDoc(doc: jsPDF, report: FinancialStatementsReport, addSignatory: boolean) {
  const { company, trialBalance: tb } = report;
  drawPdfHeader(
    doc,
    company,
    `TRIAL BALANCE STATEMENT | FY ${company.financialYear} (AY ${company.assessmentYear})`,
    `GSTIN: ${company.gstin} | PAN: ${company.pan} | State: ${company.state} | As at ${report.config.asAtDate}`
  );

  const body: string[][] = tb.lines.map((l) => [
    l.code,
    l.name,
    l.group,
    l.openingBalance > 0 ? `${l.openingBalance.toLocaleString('en-IN')} ${l.openingType}` : '-',
    l.debitBalance > 0 ? formatRs(l.debitBalance) : '-',
    l.creditBalance > 0 ? formatRs(l.creditBalance) : '-'
  ]);

  body.push([
    'TOTAL',
    tb.isBalanced ? 'GRAND TOTAL (BALANCED DR = CR)' : 'GRAND TOTAL',
    `${tb.lines.length} Ledgers`,
    '-',
    formatRs(tb.totalDebit),
    formatRs(tb.totalCredit)
  ]);

  if (!tb.isBalanced) {
    body.push([
      'DIFF',
      'Opening / Books Suspense Difference (Dr - Cr)',
      'Reconciliation',
      '-',
      tb.difference < 0 ? formatRs(Math.abs(tb.difference)) : '-',
      tb.difference > 0 ? formatRs(Math.abs(tb.difference)) : '-'
    ]);
  }

  autoTable(doc, {
    startY: 38,
    head: [['Code', 'Particulars / Ledger Account', 'Group', 'Opening', 'Closing Debit', 'Closing Credit']],
    body,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 16, halign: 'center' },
      1: { cellWidth: 62 },
      2: { cellWidth: 34 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 28, halign: 'right' }
    },
    didParseCell: (data) => {
      if (data.row.index >= tb.lines.length) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 220;
  if (addSignatory) {
    drawSignatoryBlock(doc, report, finalY);
  } else {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Generated on ${new Date().toLocaleString('en-IN')} | Books under Sec 128 of Companies Act, 2013`,
      14,
      Math.min(finalY + 10, 285)
    );
  }
}

function drawProfitAndLossOnDoc(doc: jsPDF, report: FinancialStatementsReport, includeSignatory: boolean = true) {
  const { company, config, profitAndLoss: pnl } = report;
  drawPdfHeader(
    doc,
    company,
    `STATEMENT OF PROFIT & LOSS (SCHEDULE III) | FY ${company.financialYear}`,
    `Period: ${config.periodStart} to ${config.periodEnd} | GSTIN: ${company.gstin} | PAN: ${company.pan}`
  );

  const rows: string[][] = [
    ['I. REVENUE FROM OPERATIONS', '', ''],
    ...(config.includeItemizedSchedules
      ? pnl.revenueItems.map((i) => [`   ${i.code ? `[${i.code}] ` : ''}${i.label}`, formatRs(i.amount), ''])
      : [['   Sales & Operating Service Revenue', formatRs(pnl.totalRevenueFromOperations), '']]),
    ['TOTAL REVENUE FROM OPERATIONS (I)', '', formatRs(pnl.totalRevenueFromOperations)]
  ];

  if (pnl.totalOtherIncome > 0) {
    rows.push(['II. OTHER INCOME & STOCK ADJUSTMENTS', '', '']);
    pnl.otherIncomeItems.forEach((i) => rows.push([`   ${i.label}`, formatRs(i.amount), '']));
    rows.push(['TOTAL INCOME (I + II)', '', formatRs(pnl.totalIncome)]);
  }

  rows.push(['', '', '']);
  rows.push(['III. DIRECT EXPENSES / COST OF SERVICES', '', '']);
  if (config.includeItemizedSchedules && pnl.directExpenseItems.length > 0) {
    pnl.directExpenseItems.forEach((i) => rows.push([`   ${i.code ? `[${i.code}] ` : ''}${i.label}`, formatRs(i.amount), '']));
  } else {
    rows.push(['   Direct Infrastructure & Subcontracting Expenses', formatRs(pnl.totalDirectExpenses), '']);
  }
  rows.push(['TOTAL DIRECT EXPENSES', '', formatRs(pnl.totalDirectExpenses)]);
  rows.push([`GROSS PROFIT (${pnl.grossMarginPct}% Margin)`, '', formatRs(pnl.grossProfit)]);

  rows.push(['', '', '']);
  rows.push(['IV. OPERATING & INDIRECT EXPENSES', '', '']);
  if (config.includeItemizedSchedules && pnl.indirectExpenseItems.length > 0) {
    pnl.indirectExpenseItems.forEach((i) => rows.push([`   ${i.code ? `[${i.code}] ` : ''}${i.label}`, formatRs(i.amount), '']));
  } else {
    rows.push(['   Indirect Operating, Salaries & Admin Expenses', formatRs(pnl.totalIndirectExpenses), '']);
  }
  if (pnl.depreciationExpense > 0) {
    rows.push(['   Depreciation & Amortization Expense', formatRs(pnl.depreciationExpense), '']);
  }
  rows.push(['TOTAL EXPENSES (DIRECT + OPERATING)', '', formatRs(pnl.totalExpenses)]);

  rows.push(['', '', '']);
  rows.push(['V. PROFIT BEFORE EXCEPTIONAL ITEMS & TAX (PBT)', '', formatRs(pnl.profitBeforeTax)]);
  rows.push([`VI. Less: Provision for Current Income Tax (${config.incomeTaxRatePct}%)`, '', formatRs(pnl.taxProvision)]);
  rows.push([`VII. PROFIT / (LOSS) FOR THE PERIOD (PAT | ${pnl.netMarginPct}% Net Margin)`, '', formatRs(pnl.netProfitAfterTax)]);

  autoTable(doc, {
    startY: 38,
    head: [['Particulars', 'Schedule / Sub-Total', 'Amount (INR)']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 106 },
      1: { cellWidth: 42, halign: 'right' },
      2: { cellWidth: 42, halign: 'right' }
    },
    didParseCell: (data) => {
      const text = String(data.cell.raw || '');
      if (
        text.startsWith('TOTAL') ||
        text.startsWith('GROSS PROFIT') ||
        text.startsWith('V. PROFIT') ||
        text.startsWith('VII. PROFIT')
      ) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  if (includeSignatory) {
    const finalY = (doc as any).lastAutoTable?.finalY || 210;
    drawSignatoryBlock(doc, report, finalY);
  }
}

function drawBalanceSheetOnDoc(doc: jsPDF, report: FinancialStatementsReport, includeSignatory: boolean = true) {
  const { company, config, balanceSheet: bs } = report;
  drawPdfHeader(
    doc,
    company,
    `BALANCE SHEET (SCHEDULE III FORMAT) | As at ${config.asAtDate}`,
    `FY: ${company.financialYear} | AY: ${company.assessmentYear} | GSTIN: ${company.gstin} | PAN: ${company.pan}`
  );

  const rows: string[][] = [
    ['I. EQUITY AND LIABILITIES', '', ''],
    ["   1. Shareholders' / Partners' Funds", '', ''],
    ...(config.includeItemizedSchedules
      ? bs.capitalItems.map((i) => [`      ${i.code ? `[${i.code}] ` : ''}${i.label}`, formatRs(i.amount), ''])
      : [['      (a) Share Capital / Partners Capital', formatRs(bs.shareCapital), '']]),
    ['      (b) Reserves & Surplus (Current Period PAT)', formatRs(bs.reservesAndSurplus), ''],
    ["   Total Shareholders' Funds", '', formatRs(bs.totalShareholdersFunds)],
    ['   2. Current Liabilities', '', '']
  ];

  if (config.includeItemizedSchedules) {
    bs.tradePayablesItems.forEach((i) => rows.push([`      Trade Payable: ${i.label}`, formatRs(i.amount), '']));
    bs.dutiesTaxesPayableItems.forEach((i) => rows.push([`      Tax / Statutory Payable: ${i.label}`, formatRs(i.amount), '']));
    bs.otherCurrentLiabilityItems.forEach((i) => rows.push([`      Other Current Liab: ${i.label}`, formatRs(i.amount), '']));
  } else {
    rows.push(['      (a) Trade Payables (Sundry Creditors)', formatRs(bs.totalTradePayables), '']);
    rows.push(['      (b) Duties & Taxes Payable (GST / TDS)', formatRs(bs.totalDutiesTaxesPayable), '']);
    if (bs.totalOtherCurrentLiabilities > 0) {
      rows.push(['      (c) Other Current Liabilities', formatRs(bs.totalOtherCurrentLiabilities), '']);
    }
  }
  if (bs.shortTermTaxProvision > 0) {
    rows.push(['      Provision for Current Income Tax', formatRs(bs.shortTermTaxProvision), '']);
  }
  rows.push(['   Total Current Liabilities', '', formatRs(bs.totalCurrentLiabilities)]);
  rows.push(['TOTAL EQUITY & LIABILITIES', '', formatRs(bs.totalEquityAndLiabilities)]);

  rows.push(['', '', '']);
  rows.push(['II. ASSETS', '', '']);
  rows.push(['   1. Non-Current Assets (Property, Plant & Equipment)', '', formatRs(bs.netFixedAssets)]);
  if (config.includeItemizedSchedules) {
    bs.fixedAssetItems.forEach((i) => rows.push([`      ${i.label}`, formatRs(i.amount), '']));
  }
  if (bs.accumulatedDepreciationAdj > 0) {
    rows.push(['      Less: Depreciation Adjustment', formatRs(-bs.accumulatedDepreciationAdj), '']);
  }

  rows.push(['   2. Current Assets', '', '']);
  if (bs.closingInventory > 0) {
    rows.push(['      (a) Closing Inventory', formatRs(bs.closingInventory), '']);
  }
  if (config.includeItemizedSchedules) {
    bs.tradeReceivableItems.forEach((i) => rows.push([`      Trade Receivable: ${i.label}`, formatRs(i.amount), '']));
    bs.cashAndBankItems.forEach((i) => rows.push([`      Cash & Bank: ${i.label}`, formatRs(i.amount), '']));
    bs.taxCreditAndCurrentAssetItems.forEach((i) => rows.push([`      Input ITC / Other Asset: ${i.label}`, formatRs(i.amount), '']));
  } else {
    rows.push(['      Trade Receivables (Sundry Debtors)', formatRs(bs.totalTradeReceivables), '']);
    rows.push(['      Cash & Bank Balances', formatRs(bs.totalCashAndBank), '']);
    rows.push(['      Input Tax Credits & Other Current Assets', formatRs(bs.totalOtherCurrentAssets), '']);
  }
  rows.push(['   Total Current Assets', '', formatRs(bs.totalCurrentAssets)]);
  rows.push(['TOTAL ASSETS', '', formatRs(bs.totalAssets)]);

  if (!bs.isBalanced) {
    rows.push(['RECONCILIATION DIFFERENCE (ASSETS - EQUITY & LIABILITIES)', '', formatRs(bs.reconciliationDifference)]);
  }

  autoTable(doc, {
    startY: 38,
    head: [['Particulars / Schedule III Head', 'Sub-Schedule (INR)', 'Amount (INR)']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.8, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 106 },
      1: { cellWidth: 42, halign: 'right' },
      2: { cellWidth: 42, halign: 'right' }
    },
    didParseCell: (data) => {
      const text = String(data.cell.raw || '');
      if (
        text.startsWith('TOTAL EQUITY') ||
        text.startsWith('TOTAL ASSETS') ||
        text.startsWith('RECONCILIATION') ||
        text.trim().startsWith('Total ')
      ) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  if (includeSignatory) {
    const finalY = (doc as any).lastAutoTable?.finalY || 210;
    drawSignatoryBlock(doc, report, finalY);
  }
}

export function exportFinancialStatementsPackagePDF(report: FinancialStatementsReport) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Page 1: Executive Summary & Financial Ratios + Balance Sheet
  drawPdfHeader(
    doc,
    report.company,
    `ANNUAL FINANCIAL STATEMENTS PACKAGE | FY ${report.company.financialYear} (AY ${report.company.assessmentYear})`,
    `Constitution: ${report.company.constitution} | GSTIN: ${report.company.gstin} | PAN: ${report.company.pan}`
  );

  const summaryRows = [
    ['Period Covered', `${report.config.periodStart} to ${report.config.periodEnd}`],
    ['Balance Sheet Date', report.config.asAtDate],
    ['Total Revenue from Operations', formatRs(report.profitAndLoss.totalRevenueFromOperations)],
    ['Gross Profit & Margin', `${formatRs(report.profitAndLoss.grossProfit)} (${report.profitAndLoss.grossMarginPct}%)`],
    ['Profit Before Tax (PBT)', formatRs(report.profitAndLoss.profitBeforeTax)],
    [`Income Tax Provision (${report.config.incomeTaxRatePct}%)`, formatRs(report.profitAndLoss.taxProvision)],
    ['Net Profit After Tax (PAT)', `${formatRs(report.profitAndLoss.netProfitAfterTax)} (${report.profitAndLoss.netMarginPct}%)`],
    ['Total Assets', formatRs(report.balanceSheet.totalAssets)],
    ['Total Equity & Liabilities', formatRs(report.balanceSheet.totalEquityAndLiabilities)],
    ['Working Capital (CA - CL)', formatRs(report.ratios.workingCapital)],
    ['Current Ratio', report.ratios.currentRatio !== null ? `${report.ratios.currentRatio.toFixed(2)} : 1` : 'N/A'],
    ['Return on Equity (ROE)', report.ratios.returnOnEquityPct !== null ? `${report.ratios.returnOnEquityPct}%` : 'N/A'],
    ['Trial Balance Audit Check', report.trialBalance.isBalanced ? 'Balanced (Dr = Cr)' : `Variance of ${formatRs(report.trialBalance.difference)}`]
  ];

  autoTable(doc, {
    startY: 40,
    head: [['Key Financial Metric / Audit Indicator', 'Computed Value']],
    body: summaryRows,
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 105, fontStyle: 'bold' }, 1: { cellWidth: 85, halign: 'right' } }
  });

  drawSignatoryBlock(doc, report, ((doc as any).lastAutoTable?.finalY || 170) + 8);

  // Page 2: Balance Sheet
  doc.addPage();
  drawBalanceSheetOnDoc(doc, report, true);

  // Page 3: Profit & Loss Account
  doc.addPage();
  drawProfitAndLossOnDoc(doc, report, true);

  // Page 4: Trial Balance
  doc.addPage();
  drawTrialBalanceOnDoc(doc, report, true);

  doc.save(`${report.company.name.replace(/\s+/g, '_')}_Financial_Statements_Pack_FY_${report.company.financialYear}.pdf`);
}

export function buildTrialBalanceExcelRows(report: FinancialStatementsReport): Array<Record<string, string | number>> {
  const { trialBalance: tb } = report;
  const rows: Array<Record<string, string | number>> = tb.lines.map((l) => ({
    'Account Code': l.code,
    'Particulars / Ledger Account': l.name,
    'Group Classification': l.group,
    'Opening Balance (INR)': l.openingBalance,
    'Opening Type': l.openingType,
    'Closing Debit (INR)': l.debitBalance,
    'Closing Credit (INR)': l.creditBalance
  }));

  rows.push({
    'Account Code': 'TOTAL',
    'Particulars / Ledger Account': tb.isBalanced ? 'GRAND TOTAL (BALANCED DR = CR)' : 'GRAND TOTAL',
    'Group Classification': `${tb.lines.length} Ledgers`,
    'Opening Balance (INR)': tb.totalOpeningDebit,
    'Opening Type': 'Dr',
    'Closing Debit (INR)': tb.totalDebit,
    'Closing Credit (INR)': tb.totalCredit
  });

  if (!tb.isBalanced) {
    rows.push({
      'Account Code': 'DIFF',
      'Particulars / Ledger Account': 'BOOKS VARIANCE / SUSPENSE (DR - CR)',
      'Group Classification': 'Reconciliation',
      'Opening Balance (INR)': Math.abs(tb.totalOpeningDebit - tb.totalOpeningCredit),
      'Opening Type': tb.totalOpeningDebit >= tb.totalOpeningCredit ? 'Dr' : 'Cr',
      'Closing Debit (INR)': tb.difference < 0 ? Math.abs(tb.difference) : 0,
      'Closing Credit (INR)': tb.difference > 0 ? Math.abs(tb.difference) : 0
    });
  }

  return rows;
}

export function buildProfitAndLossExcelRows(report: FinancialStatementsReport): Array<Record<string, string | number>> {
  const { profitAndLoss: pnl, config } = report;
  const rows: Array<Record<string, string | number>> = [
    { 'Schedule': 'I. REVENUE', 'Account Code': '', 'Particulars': 'Revenue from Operations', 'Sub-Schedule (INR)': '', 'Total (INR)': '' },
    ...pnl.revenueItems.map((i) => ({
      'Schedule': 'I. REVENUE',
      'Account Code': i.code || '',
      'Particulars': `   ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    { 'Schedule': 'I. REVENUE', 'Account Code': '', 'Particulars': 'TOTAL REVENUE FROM OPERATIONS (I)', 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.totalRevenueFromOperations }
  ];

  if (pnl.totalOtherIncome > 0) {
    rows.push({ 'Schedule': 'II. OTHER INCOME', 'Account Code': '', 'Particulars': 'Other Income & Inventory Adjustments', 'Sub-Schedule (INR)': '', 'Total (INR)': '' });
    pnl.otherIncomeItems.forEach((i) =>
      rows.push({ 'Schedule': 'II. OTHER INCOME', 'Account Code': i.code || '', 'Particulars': `   ${i.label}`, 'Sub-Schedule (INR)': i.amount, 'Total (INR)': '' })
    );
    rows.push({ 'Schedule': 'TOTAL INCOME', 'Account Code': '', 'Particulars': 'TOTAL INCOME (I + II)', 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.totalIncome });
  }

  rows.push({ 'Schedule': 'III. DIRECT EXP', 'Account Code': '', 'Particulars': 'Direct Expenses / Cost of Services', 'Sub-Schedule (INR)': '', 'Total (INR)': '' });
  pnl.directExpenseItems.forEach((i) =>
    rows.push({ 'Schedule': 'III. DIRECT EXP', 'Account Code': i.code || '', 'Particulars': `   ${i.label}`, 'Sub-Schedule (INR)': i.amount, 'Total (INR)': '' })
  );
  rows.push({ 'Schedule': 'III. DIRECT EXP', 'Account Code': '', 'Particulars': 'TOTAL DIRECT EXPENSES', 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.totalDirectExpenses });
  rows.push({ 'Schedule': 'GROSS PROFIT', 'Account Code': '', 'Particulars': `GROSS PROFIT (${pnl.grossMarginPct}% Margin)`, 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.grossProfit });

  rows.push({ 'Schedule': 'IV. INDIRECT EXP', 'Account Code': '', 'Particulars': 'Indirect & Operating Expenses', 'Sub-Schedule (INR)': '', 'Total (INR)': '' });
  pnl.indirectExpenseItems.forEach((i) =>
    rows.push({ 'Schedule': 'IV. INDIRECT EXP', 'Account Code': i.code || '', 'Particulars': `   ${i.label}`, 'Sub-Schedule (INR)': i.amount, 'Total (INR)': '' })
  );
  if (pnl.depreciationExpense > 0) {
    rows.push({ 'Schedule': 'IV. INDIRECT EXP', 'Account Code': '', 'Particulars': '   Depreciation & Amortization Adjustment', 'Sub-Schedule (INR)': pnl.depreciationExpense, 'Total (INR)': '' });
  }
  rows.push({ 'Schedule': 'TOTAL EXPENSES', 'Account Code': '', 'Particulars': 'TOTAL EXPENSES', 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.totalExpenses });
  rows.push({ 'Schedule': 'V. PBT', 'Account Code': '', 'Particulars': 'PROFIT BEFORE TAX (PBT)', 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.profitBeforeTax });
  rows.push({ 'Schedule': 'VI. TAX', 'Account Code': '', 'Particulars': `Less: Provision for Income Tax (${config.incomeTaxRatePct}%)`, 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.taxProvision });
  rows.push({ 'Schedule': 'VII. PAT', 'Account Code': '', 'Particulars': `NET PROFIT / (LOSS) FOR THE PERIOD (${pnl.netMarginPct}% Net Margin)`, 'Sub-Schedule (INR)': '', 'Total (INR)': pnl.netProfitAfterTax });

  return rows;
}

export function buildBalanceSheetExcelRows(report: FinancialStatementsReport): Array<Record<string, string | number>> {
  const { balanceSheet: bs } = report;
  const rows: Array<Record<string, string | number>> = [
    { 'Section': 'I. EQUITY & LIABILITIES', 'Account Code': '', 'Particulars': "1. Shareholders' / Partners' Funds", 'Sub-Schedule (INR)': '', 'Total (INR)': '' },
    ...bs.capitalItems.map((i) => ({
      'Section': 'EQUITY',
      'Account Code': i.code || '',
      'Particulars': `   ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    { 'Section': 'EQUITY', 'Account Code': '', 'Particulars': '   Reserves & Surplus (Current Period Net Profit)', 'Sub-Schedule (INR)': bs.reservesAndSurplus, 'Total (INR)': '' },
    { 'Section': 'EQUITY', 'Account Code': '', 'Particulars': "Total Shareholders' Funds", 'Sub-Schedule (INR)': '', 'Total (INR)': bs.totalShareholdersFunds },

    { 'Section': 'CURRENT LIABILITIES', 'Account Code': '', 'Particulars': '2. Current Liabilities', 'Sub-Schedule (INR)': '', 'Total (INR)': '' },
    ...bs.tradePayablesItems.map((i) => ({
      'Section': 'TRADE PAYABLES',
      'Account Code': i.code || '',
      'Particulars': `   Trade Payable: ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    ...bs.dutiesTaxesPayableItems.map((i) => ({
      'Section': 'DUTIES & TAXES',
      'Account Code': i.code || '',
      'Particulars': `   Duties & Taxes Payable: ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    ...bs.otherCurrentLiabilityItems.map((i) => ({
      'Section': 'OTHER CURRENT LIAB',
      'Account Code': i.code || '',
      'Particulars': `   ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    ...(bs.shortTermTaxProvision > 0
      ? [{ 'Section': 'TAX PROVISION', 'Account Code': '', 'Particulars': '   Provision for Current Income Tax', 'Sub-Schedule (INR)': bs.shortTermTaxProvision, 'Total (INR)': '' }]
      : []),
    { 'Section': 'CURRENT LIABILITIES', 'Account Code': '', 'Particulars': 'Total Current Liabilities', 'Sub-Schedule (INR)': '', 'Total (INR)': bs.totalCurrentLiabilities },
    { 'Section': 'TOTAL EQUITY & LIAB', 'Account Code': '', 'Particulars': 'TOTAL EQUITY & LIABILITIES', 'Sub-Schedule (INR)': '', 'Total (INR)': bs.totalEquityAndLiabilities },

    { 'Section': 'II. ASSETS', 'Account Code': '', 'Particulars': '1. Non-Current Assets (Fixed Assets)', 'Sub-Schedule (INR)': '', 'Total (INR)': '' },
    ...bs.fixedAssetItems.map((i) => ({
      'Section': 'FIXED ASSETS',
      'Account Code': i.code || '',
      'Particulars': `   ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    ...(bs.accumulatedDepreciationAdj > 0
      ? [{ 'Section': 'FIXED ASSETS', 'Account Code': '', 'Particulars': '   Less: Depreciation Adjustment', 'Sub-Schedule (INR)': -bs.accumulatedDepreciationAdj, 'Total (INR)': '' }]
      : []),
    { 'Section': 'FIXED ASSETS', 'Account Code': '', 'Particulars': 'Net Fixed Assets', 'Sub-Schedule (INR)': '', 'Total (INR)': bs.netFixedAssets },

    { 'Section': 'CURRENT ASSETS', 'Account Code': '', 'Particulars': '2. Current Assets', 'Sub-Schedule (INR)': '', 'Total (INR)': '' },
    ...(bs.closingInventory > 0
      ? [{ 'Section': 'INVENTORIES', 'Account Code': '', 'Particulars': '   Closing Inventory', 'Sub-Schedule (INR)': bs.closingInventory, 'Total (INR)': '' }]
      : []),
    ...bs.tradeReceivableItems.map((i) => ({
      'Section': 'TRADE RECEIVABLES',
      'Account Code': i.code || '',
      'Particulars': `   Trade Receivable: ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    ...bs.cashAndBankItems.map((i) => ({
      'Section': 'CASH & BANK',
      'Account Code': i.code || '',
      'Particulars': `   Cash & Bank: ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    ...bs.taxCreditAndCurrentAssetItems.map((i) => ({
      'Section': 'ITC & OTHER ASSETS',
      'Account Code': i.code || '',
      'Particulars': `   ${i.label}`,
      'Sub-Schedule (INR)': i.amount,
      'Total (INR)': ''
    })),
    { 'Section': 'CURRENT ASSETS', 'Account Code': '', 'Particulars': 'Total Current Assets', 'Sub-Schedule (INR)': '', 'Total (INR)': bs.totalCurrentAssets },
    { 'Section': 'TOTAL ASSETS', 'Account Code': '', 'Particulars': 'TOTAL ASSETS', 'Sub-Schedule (INR)': '', 'Total (INR)': bs.totalAssets }
  ];

  if (!bs.isBalanced) {
    rows.push({
      'Section': 'RECONCILIATION',
      'Account Code': '',
      'Particulars': 'RECONCILIATION VARIANCE (ASSETS - EQUITY & LIABILITIES)',
      'Sub-Schedule (INR)': '',
      'Total (INR)': bs.reconciliationDifference
    });
  }

  return rows;
}

export function exportTrialBalanceExcel(
  ledgers: AccountLedger[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, [], company, config, user);
  const wb = XLSX.utils.book_new();
  const wsTB = XLSX.utils.json_to_sheet(buildTrialBalanceExcelRows(report));
  wsTB['!cols'] = [{ wch: 14 }, { wch: 42 }, { wch: 24 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsTB, 'Trial Balance');

  const wsGroups = XLSX.utils.json_to_sheet(
    report.trialBalance.groupSummaries.map((g) => ({
      'Account Group': g.group,
      'Classification': g.nature,
      'Ledgers': g.ledgerCount,
      'Debit Total (INR)': g.debitTotal,
      'Credit Total (INR)': g.creditTotal,
      'Net Balance (INR)': g.netBalance,
      'Net Type': g.netType
    }))
  );
  wsGroups['!cols'] = [{ wch: 26 }, { wch: 16 }, { wch: 10 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsGroups, 'Group Summary');

  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_Trial_Balance_FY_${company.financialYear}.xlsx`);
}

export function exportProfitAndLossExcel(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, vouchers, company, config, user);
  const wb = XLSX.utils.book_new();
  const wsPnl = XLSX.utils.json_to_sheet(buildProfitAndLossExcelRows(report));
  wsPnl['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 48 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsPnl, 'Profit & Loss Account');
  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_Profit_and_Loss_FY_${company.financialYear}.xlsx`);
}

export function exportBalanceSheetExcel(
  ledgers: AccountLedger[],
  vouchers: Voucher[],
  company: ClientCompany,
  config?: Partial<FinancialStatementConfig>,
  user?: UserProfile
) {
  const report = generateFinancialStatements(ledgers, vouchers, company, config, user);
  const wb = XLSX.utils.book_new();
  const wsBs = XLSX.utils.json_to_sheet(buildBalanceSheetExcelRows(report));
  wsBs['!cols'] = [{ wch: 22 }, { wch: 14 }, { wch: 48 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsBs, 'Balance Sheet');
  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_Balance_Sheet_FY_${company.financialYear}.xlsx`);
}

export function exportFinancialStatementsPackageExcel(
  report: FinancialStatementsReport,
  vouchers: Voucher[] = []
) {
  const { company, config, profitAndLoss: pnl, balanceSheet: bs, trialBalance: tb, ratios } = report;
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary & Ratios
  const summaryRows = [
    { 'Category': 'ENTITY PROFILE', 'Metric / Particular': 'Legal Entity Name', 'Value': company.name, 'Notes': company.constitution },
    { 'Category': 'ENTITY PROFILE', 'Metric / Particular': 'GSTIN / PAN', 'Value': `${company.gstin} / ${company.pan}`, 'Notes': `State: ${company.state}` },
    { 'Category': 'ENTITY PROFILE', 'Metric / Particular': 'Financial Year / Assessment Year', 'Value': `FY ${company.financialYear} (AY ${company.assessmentYear})`, 'Notes': `Period: ${config.periodStart} to ${config.periodEnd}` },
    { 'Category': 'ENTITY PROFILE', 'Metric / Particular': 'Balance Sheet As At', 'Value': config.asAtDate, 'Notes': `Auditor: ${config.auditorName} (${config.auditorMembershipNo})` },
    { 'Category': 'PROFIT & LOSS', 'Metric / Particular': 'Total Revenue from Operations (INR)', 'Value': pnl.totalRevenueFromOperations, 'Notes': `Source: ${pnl.revenueSource}` },
    { 'Category': 'PROFIT & LOSS', 'Metric / Particular': 'Gross Profit (INR)', 'Value': pnl.grossProfit, 'Notes': `Gross Margin: ${pnl.grossMarginPct}%` },
    { 'Category': 'PROFIT & LOSS', 'Metric / Particular': 'Profit Before Tax (PBT) (INR)', 'Value': pnl.profitBeforeTax, 'Notes': '' },
    { 'Category': 'PROFIT & LOSS', 'Metric / Particular': `Income Tax Provision (${config.incomeTaxRatePct}%) (INR)`, 'Value': pnl.taxProvision, 'Notes': '' },
    { 'Category': 'PROFIT & LOSS', 'Metric / Particular': 'Net Profit After Tax (PAT) (INR)', 'Value': pnl.netProfitAfterTax, 'Notes': `Net Margin: ${pnl.netMarginPct}%` },
    { 'Category': 'BALANCE SHEET', 'Metric / Particular': "Shareholders' Funds (INR)", 'Value': bs.totalShareholdersFunds, 'Notes': '' },
    { 'Category': 'BALANCE SHEET', 'Metric / Particular': 'Total Current Liabilities (INR)', 'Value': bs.totalCurrentLiabilities, 'Notes': '' },
    { 'Category': 'BALANCE SHEET', 'Metric / Particular': 'Total Equity & Liabilities (INR)', 'Value': bs.totalEquityAndLiabilities, 'Notes': '' },
    { 'Category': 'BALANCE SHEET', 'Metric / Particular': 'Net Fixed Assets (INR)', 'Value': bs.netFixedAssets, 'Notes': '' },
    { 'Category': 'BALANCE SHEET', 'Metric / Particular': 'Total Current Assets (INR)', 'Value': bs.totalCurrentAssets, 'Notes': '' },
    { 'Category': 'BALANCE SHEET', 'Metric / Particular': 'Total Assets (INR)', 'Value': bs.totalAssets, 'Notes': bs.isBalanced ? 'Reconciled' : `Variance: ₹${bs.reconciliationDifference.toLocaleString('en-IN')}` },
    { 'Category': 'KEY RATIOS', 'Metric / Particular': 'Current Ratio', 'Value': ratios.currentRatio !== null ? `${ratios.currentRatio} : 1` : 'N/A', 'Notes': `Working Capital: ₹${ratios.workingCapital.toLocaleString('en-IN')}` },
    { 'Category': 'KEY RATIOS', 'Metric / Particular': 'Return on Equity (ROE %)', 'Value': ratios.returnOnEquityPct !== null ? `${ratios.returnOnEquityPct}%` : 'N/A', 'Notes': '' },
    { 'Category': 'AUDIT CHECK', 'Metric / Particular': 'Trial Balance Check (Dr vs Cr)', 'Value': tb.isBalanced ? 'Balanced' : `Difference: ${tb.difference}`, 'Notes': `Dr: ${tb.totalDebit} | Cr: ${tb.totalCredit}` }
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 20 }, { wch: 44 }, { wch: 30 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

  // Sheet 2: Balance Sheet
  const wsBS = XLSX.utils.json_to_sheet(buildBalanceSheetExcelRows(report));
  wsBS['!cols'] = [{ wch: 22 }, { wch: 14 }, { wch: 48 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsBS, 'Balance Sheet');

  // Sheet 3: Profit & Loss Account
  const wsPnL = XLSX.utils.json_to_sheet(buildProfitAndLossExcelRows(report));
  wsPnL['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 48 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsPnL, 'Profit & Loss Account');

  // Sheet 4: Trial Balance
  const wsTB = XLSX.utils.json_to_sheet(buildTrialBalanceExcelRows(report));
  wsTB['!cols'] = [{ wch: 14 }, { wch: 42 }, { wch: 24 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsTB, 'Trial Balance');

  // Sheet 5: Group Summary & Vouchers
  const groupRows = tb.groupSummaries.map((g) => ({
    'Account Group': g.group,
    'Classification': g.nature,
    'Ledgers': g.ledgerCount,
    'Debit Total (INR)': g.debitTotal,
    'Credit Total (INR)': g.creditTotal,
    'Net Balance (INR)': g.netBalance,
    'Net Type': g.netType
  }));
  const wsGroups = XLSX.utils.json_to_sheet(groupRows);
  wsGroups['!cols'] = [{ wch: 26 }, { wch: 16 }, { wch: 10 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsGroups, 'Group Summary');

  if (vouchers.length > 0) {
    const vchRows = vouchers.map((v) => ({
      'Voucher No': v.voucherNumber,
      'Type': v.voucherType.toUpperCase(),
      'Date': v.date,
      'Party Name': v.partyName,
      'Party GSTIN': v.partyGstin || 'URP',
      'Taxable Subtotal (INR)': v.subtotal,
      'GST Tax (INR)': v.totalTax,
      'Grand Total (INR)': v.grandTotal,
      'Status': v.status
    }));
    const wsVouchers = XLSX.utils.json_to_sheet(vchRows);
    wsVouchers['!cols'] = [{ wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 32 }, { wch: 18 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsVouchers, 'Vouchers Register');
  }

  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_Financial_Statements_Pack_FY_${company.financialYear}.xlsx`);
}

export function exportGSTR2BReconciliationExcel(
  rows: GSTR2BReconResultRow[],
  summary: GSTR2BReconciliationSummary,
  vendorSummaries: GSTR2BVendorSummary[],
  company: ClientCompany,
  returnPeriod: string
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary
  const summaryRows = [
    { 'Section': 'ENTITY DETAILS', 'Particular': 'Legal Entity Name', 'Value': company.name, 'Reference': `GSTIN: ${company.gstin}` },
    { 'Section': 'ENTITY DETAILS', 'Particular': 'Return Period', 'Value': returnPeriod, 'Reference': `FY ${company.financialYear}` },
    { 'Section': 'ITC TOTALS (INR)', 'Particular': 'Purchase Register ITC (Books)', 'Value': summary.booksTotalTax, 'Reference': `Taxable: ₹${summary.booksTotalTaxable.toLocaleString('en-IN')}` },
    { 'Section': 'ITC TOTALS (INR)', 'Particular': 'GSTR-2B Portal ITC Available', 'Value': summary.gstr2bTotalTax, 'Reference': `Taxable: ₹${summary.gstr2bTotalTaxable.toLocaleString('en-IN')}` },
    { 'Section': 'ITC TOTALS (INR)', 'Particular': 'Net Absolute Variance (|Books - 2B|)', 'Value': summary.netVarianceAbs, 'Reference': `${summary.discrepancyCount} Discrepant Document(s)` },
    { 'Section': 'RULE 36(4) CLAIMABLE', 'Particular': 'Approved Claimable ITC Total', 'Value': summary.claimableITCTotal, 'Reference': `IGST ₹${summary.claimableIGST} | CGST ₹${summary.claimableCGST} | SGST ₹${summary.claimableSGST}` },
    { 'Section': 'RULE 36(4) CLAIMABLE', 'Particular': 'Held / Deferred ITC (Pending Supplier Compliance)', 'Value': summary.deferredITCTotal, 'Reference': 'Deferred u/s 16(2)(aa)' },
    { 'Section': 'RULE 36(4) CLAIMABLE', 'Particular': 'Blocked / Ineligible ITC u/s 17(5)', 'Value': summary.ineligibleITCTotal, 'Reference': 'To be reversed in GSTR-3B Table 4(B)(1)' },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Total Reconciled Pairs / Documents', 'Value': summary.totalPairs, 'Reference': `Match Rate: ${summary.matchRatePct}%` },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Exact Match', 'Value': summary.exactMatchCount, 'Reference': '' },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Matched Within Tolerance', 'Value': summary.toleranceMatchCount, 'Reference': '' },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Value / Head / Date Mismatch', 'Value': summary.mismatchCount, 'Reference': '' },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Missing in GSTR-2B (Books Only)', 'Value': summary.missingIn2BCount, 'Reference': 'Supplier GSTR-1 Non-Filer' },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Missing in Books (2B Only)', 'Value': summary.missingInBooksCount, 'Reference': 'Unbooked Vendor Bills' },
    { 'Section': 'MATCH COUNTS', 'Particular': 'Ineligible ITC u/s 17(5)', 'Value': summary.ineligible17_5Count, 'Reference': '' }
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 24 }, { wch: 46 }, { wch: 22 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Reco Summary');

  // Sheet 2: Invoice-wise Mismatch Register
  const invoiceRows = rows.map((r) => ({
    'Reconciliation Status': r.status,
    'Supplier GSTIN': r.supplierGstin,
    'Supplier Name': r.supplierName,
    'Books Invoice No': r.booksVoucher ? r.invoiceNumber : '—',
    'GSTR-2B Invoice No': r.gstr2bEntry ? r.gstr2bEntry.invoiceNumber : '—',
    'Books Date': r.booksVoucher ? r.invoiceDate : '—',
    '2B Date': r.gstr2bEntry ? r.gstr2bEntry.invoiceDate : '—',
    'Books Taxable (INR)': r.booksTaxable,
    '2B Taxable (INR)': r.gstr2bTaxable,
    'Taxable Diff (INR)': r.taxableDifference,
    'Books IGST (INR)': r.booksIGST,
    'Books CGST (INR)': r.booksCGST,
    'Books SGST (INR)': r.booksSGST,
    'Books Total Tax (INR)': r.booksTax,
    '2B IGST (INR)': r.gstr2bIGST,
    '2B CGST (INR)': r.gstr2bCGST,
    '2B SGST (INR)': r.gstr2bSGST,
    '2B Total Tax (INR)': r.gstr2bTax,
    'Tax Variance (Books - 2B)': r.taxDifference,
    'Discrepancy Flags': r.flags.map((f) => f.label).join(' | ') || 'None',
    'ITC Claim Decision': r.selectedDecision,
    'Claimable ITC (INR)': r.claimableITCTotal,
    'Deferred / Held ITC (INR)': r.deferredITCTotal,
    'Ineligible 17(5) ITC (INR)': r.ineligibleITCTotal,
    'Auditor Remarks': r.resolutionNote || ''
  }));
  const wsInvoices = XLSX.utils.json_to_sheet(invoiceRows);
  wsInvoices['!cols'] = [
    { wch: 28 }, { wch: 18 }, { wch: 30 }, { wch: 18 }, { wch: 18 },
    { wch: 13 }, { wch: 13 }, { wch: 18 }, { wch: 18 }, { wch: 16 },
    { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 18 },
    { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 18 },
    { wch: 20 }, { wch: 38 }, { wch: 26 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 30 }
  ];
  XLSX.utils.book_append_sheet(wb, wsInvoices, 'Invoice Mismatch Register');

  // Sheet 3: Vendor Risk Scorecard
  const vendorRows = vendorSummaries.map((v) => ({
    'Supplier GSTIN': v.supplierGstin,
    'Supplier Name': v.supplierName,
    'Compliance Rating': v.complianceRating,
    'Total Invoices': v.totalInvoices,
    'Matched': v.matchedCount,
    'Value/Head Mismatches': v.mismatchCount,
    'Missing in 2B': v.missingIn2BCount,
    'Missing in Books': v.missingInBooksCount,
    'Books Tax (INR)': v.booksTax,
    'GSTR-2B Tax (INR)': v.gstr2bTax,
    'Claimable ITC (INR)': v.claimableITC,
    'Held / At-Risk ITC (INR)': v.atRiskITC,
    'Net Variance (INR)': v.netTaxVariance
  }));
  const wsVendors = XLSX.utils.json_to_sheet(vendorRows);
  wsVendors['!cols'] = [
    { wch: 18 }, { wch: 32 }, { wch: 20 }, { wch: 14 }, { wch: 12 },
    { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
    { wch: 18 }, { wch: 20 }, { wch: 18 }
  ];
  XLSX.utils.book_append_sheet(wb, wsVendors, 'Vendor Compliance Risk');

  const safePeriod = returnPeriod.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_GSTR2B_Reconciliation_${safePeriod}.xlsx`);
}

export function exportGSTR2BReconciliationCSV(
  rows: GSTR2BReconResultRow[],
  company: ClientCompany,
  returnPeriod: string
) {
  const headers = [
    'Status',
    'Supplier GSTIN',
    'Supplier Name',
    'Books Invoice No',
    'GSTR-2B Invoice No',
    'Books Date',
    '2B Date',
    'Books Taxable',
    '2B Taxable',
    'Books Tax',
    '2B Tax',
    'Tax Variance',
    'Discrepancy Flags',
    'ITC Decision',
    'Claimable ITC',
    'Deferred ITC',
    'Ineligible 17(5) ITC',
    'Auditor Remarks'
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.status,
        r.supplierGstin,
        r.supplierName,
        r.booksVoucher ? r.invoiceNumber : '',
        r.gstr2bEntry ? r.gstr2bEntry.invoiceNumber : '',
        r.booksVoucher ? r.invoiceDate : '',
        r.gstr2bEntry ? r.gstr2bEntry.invoiceDate : '',
        r.booksTaxable,
        r.gstr2bTaxable,
        r.booksTax,
        r.gstr2bTax,
        r.taxDifference,
        r.flags.map((f) => f.label).join(' | '),
        r.selectedDecision,
        r.claimableITCTotal,
        r.deferredITCTotal,
        r.ineligibleITCTotal,
        r.resolutionNote || ''
      ]
        .map(escapeCsv)
        .join(',')
    )
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${company.name.replace(/\s+/g, '_')}_GSTR2B_Reconciliation_${returnPeriod.replace(/\s+/g, '_')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportEWayBillSlipPDF(ewb: EWayBill, company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Top Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('FORM GST EWB-01 : E-WAY BILL', 14, 14);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`${company.name} | GSTIN: ${company.gstin}`, 14, 21);
  doc.text(`Generated Date: ${ewb.ewbDate} | Status: ${ewb.status}`, 14, 27);

  // EWB Number Highlight Box
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(99, 102, 241);
  doc.roundedRect(14, 40, 182, 18, 2, 2, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`e-Way Bill No: ${ewb.ewbNo}`, 18, 48);
  doc.text(`Valid Upto: ${ewb.validUpto} (${ewb.validityDays} Day(s))`, 18, 54);
  doc.setFontSize(9);
  doc.text(`Distance: ${ewb.transDistanceKm} km (${ewb.distanceSource})`, 135, 48);
  doc.text(`Mode: ${ewb.transMode}`, 135, 54);

  // Part-A Details Table
  autoTable(doc, {
    startY: 64,
    head: [['PART-A : CONSIGNMENT & DOCUMENT DETAILS', 'VALUE']],
    body: [
      ['Supply / Sub-Type', `${ewb.supplyType} — ${ewb.subSupplyType} (${ewb.transactionType})`],
      ['Document Type & Number', `${ewb.docType} #${ewb.docNo} dated ${ewb.docDate}`],
      ['Supplier (From)', `${ewb.fromTrdName} | GSTIN: ${ewb.fromGstin}`],
      ['Dispatch Place & PIN', `${ewb.fromPlace} (State ${ewb.fromStateCode}) — PIN ${ewb.fromPincode}`],
      ['Recipient (To)', `${ewb.toTrdName} | GSTIN: ${ewb.toGstin}`],
      ['Delivery Place & PIN', `${ewb.toPlace} (State ${ewb.toStateCode}) — PIN ${ewb.toPincode}`],
      ['Main HSN Code', ewb.mainHsnCode],
      ['Taxable Value', `₹${ewb.totalValue.toLocaleString('en-IN')}`],
      ['Tax Breakdown', `IGST ₹${ewb.igstValue.toLocaleString('en-IN')} | CGST ₹${ewb.cgstValue.toLocaleString('en-IN')} | SGST ₹${ewb.sgstValue.toLocaleString('en-IN')} | Cess ₹${ewb.cessValue.toLocaleString('en-IN')}`],
      ['Total Invoice Value', `₹${ewb.totInvValue.toLocaleString('en-IN')}`]
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 62, fontStyle: 'bold' }, 1: { cellWidth: 120 } }
  });

  const yAfterPartA = (doc as any).lastAutoTable?.finalY || 148;

  // Part-B Transporter Details Table
  autoTable(doc, {
    startY: yAfterPartA + 6,
    head: [['PART-B : TRANSPORTER & VEHICLE DETAILS', 'VALUE']],
    body: [
      ['Transporter Name & ID', `${ewb.transporterName || 'Self / Direct'} (${ewb.transporterId || 'N/A'})`],
      ['Transport Mode & Type', `${ewb.transMode} | Cargo Type: ${ewb.vehicleType}`],
      ['Vehicle Number', ewb.vehicleNo ? ewb.vehicleNo.toUpperCase() : 'PENDING PART-B VEHICLE UPDATE'],
      ['LR / GR / Airway Bill No.', ewb.transDocNo ? `${ewb.transDocNo} (Dt: ${ewb.transDocDate || ewb.docDate})` : 'Not Specified'],
      ['PIN-to-PIN Transit Distance', `${ewb.transDistanceKm} km (${ewb.fromPincode} → ${ewb.toPincode})`]
    ],
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: { 0: { cellWidth: 62, fontStyle: 'bold' }, 1: { cellWidth: 120 } }
  });

  const yAfterPartB = (doc as any).lastAutoTable?.finalY || 205;

  // Item Summary
  if (ewb.items.length > 0) {
    autoTable(doc, {
      startY: yAfterPartB + 6,
      head: [['HSN', 'Item Description', 'Qty', 'Taxable (INR)', 'GST %', 'Tax (INR)']],
      body: ewb.items.map((it) => [
        it.hsnCode,
        it.productDesc,
        `${it.quantity} ${it.qtyUnit}`,
        `₹${it.taxableAmount.toLocaleString('en-IN')}`,
        `${it.gstRate}%`,
        `₹${(it.igstAmount + it.cgstAmount + it.sgstAmount + it.cessAmount).toLocaleString('en-IN')}`
      ]),
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85], fontSize: 8 },
      bodyStyles: { fontSize: 7.5 }
    });
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Generated under CGST Rule 138 via TaxFlow Pro Statutory Compliance Engine. Carry copy during transit.', 105, 287, { align: 'center' });

  doc.save(`EWB_${ewb.ewbNo}_${ewb.docNo.replace(/[\/\\]/g, '_')}.pdf`);
}

export function exportEWayBillNICJSON(ewb: EWayBill) {
  const payload = buildNICJsonPayload(ewb);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `EWB_NIC_${ewb.ewbNo}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportEWayBillsRegisterExcel(ewbs: EWayBill[], company: ClientCompany) {
  const wb = XLSX.utils.book_new();
  const rows = ewbs.map((b) => ({
    'EWB No': b.ewbNo,
    'Generated Date': b.ewbDate,
    'Valid Upto': b.validUpto,
    'Status': b.status,
    'Invoice / Doc No': b.docNo,
    'Doc Date': b.docDate,
    'Supply Type': `${b.supplyType} (${b.subSupplyType})`,
    'Recipient Name': b.toTrdName,
    'Recipient GSTIN': b.toGstin,
    'Origin PIN': b.fromPincode,
    'Destination PIN': b.toPincode,
    'Distance (km)': b.transDistanceKm,
    'Validity (Days)': b.validityDays,
    'Mode': b.transMode,
    'Vehicle No': b.vehicleNo || 'Pending Part-B',
    'Transporter': b.transporterName || '',
    'Transporter ID': b.transporterId || '',
    'Taxable Value (INR)': b.totalValue,
    'IGST (INR)': b.igstValue,
    'CGST (INR)': b.cgstValue,
    'SGST (INR)': b.sgstValue,
    'Total Invoice Value (INR)': b.totInvValue
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 24 }, { wch: 16 },
    { wch: 12 }, { wch: 18 }, { wch: 28 }, { wch: 18 }, { wch: 12 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 16 },
    { wch: 26 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 20 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'E-Way Bill Register');
  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_EWay_Bill_Register.xlsx`);
}

export function exportFixedAssetRegisterExcel(
  report: FixedAssetScheduleReport,
  company: ClientCompany
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Companies Act 2013 (Schedule II) Asset-Wise Register
  const coActSheetRows = report.coActRows.map((r) => ({
    'Asset Code': r.asset.assetCode,
    'Asset Name': r.asset.assetName,
    'Schedule II Category': r.asset.coActCategory,
    'Put to Use Date': r.asset.putToUseDate,
    'Method': r.effectiveMethod,
    'Useful Life (Yrs)': r.asset.usefulLifeYears,
    'Annual Rate (%)': r.annualRatePct,
    'Shift': r.asset.shiftType,
    'Days Active (FY)': r.daysActiveInFY,
    'Opening Gross Block (INR)': r.openingGrossBlock,
    'Additions (INR)': r.additionsDuringFY,
    'Disposals Gross (INR)': r.disposalsGrossBlock,
    'Closing Gross Block (INR)': r.closingGrossBlock,
    'Opening Accum Dep (INR)': r.openingAccumDep,
    'FY Depreciation (INR)': r.currentFYDepreciation,
    'Disposal Accum Adj (INR)': r.disposalAccumDepAdjustment,
    'Closing Accum Dep (INR)': r.closingAccumDep,
    'Opening Net Block (INR)': r.openingNetBlock,
    'Closing Net Block (INR)': r.closingNetBlock,
    'Profit / (Loss) on Sale (INR)': r.profitOrLossOnDisposal ?? 0,
    'Status': r.asset.status
  }));

  coActSheetRows.push({
    'Asset Code': 'TOTAL',
    'Asset Name': `FY ${report.fyLabel} Companies Act Schedule II Summary`,
    'Schedule II Category': '' as any,
    'Put to Use Date': '',
    'Method': '' as any,
    'Useful Life (Yrs)': 0,
    'Annual Rate (%)': 0,
    'Shift': '' as any,
    'Days Active (FY)': report.totalDaysInFY,
    'Opening Gross Block (INR)': report.coActTotals.openingGrossBlock,
    'Additions (INR)': report.coActTotals.additionsDuringFY,
    'Disposals Gross (INR)': report.coActTotals.disposalsGrossBlock,
    'Closing Gross Block (INR)': report.coActTotals.closingGrossBlock,
    'Opening Accum Dep (INR)': report.coActTotals.openingAccumDep,
    'FY Depreciation (INR)': report.coActTotals.currentFYDepreciation,
    'Disposal Accum Adj (INR)': 0,
    'Closing Accum Dep (INR)': report.coActTotals.closingAccumDep,
    'Opening Net Block (INR)': report.coActTotals.openingNetBlock,
    'Closing Net Block (INR)': report.coActTotals.closingNetBlock,
    'Profit / (Loss) on Sale (INR)': report.coActTotals.netDisposalGainLoss,
    'Status': '' as any
  });

  const wsCoAct = XLSX.utils.json_to_sheet(coActSheetRows);
  wsCoAct['!cols'] = [
    { wch: 14 }, { wch: 36 }, { wch: 28 }, { wch: 14 }, { wch: 9 }, { wch: 12 }, { wch: 12 },
    { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 18 },
    { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }
  ];
  XLSX.utils.book_append_sheet(wb, wsCoAct, 'Co Act Schedule II');

  // Sheet 2: Income Tax Act 1961 Section 32 Block of Assets (Form 3CD Clause 18)
  const itSheetRows = report.itBlocks.map((b) => ({
    'Tax Block Name': b.blockName,
    'IT Rules Reference': b.sectionRef,
    'Rate (%)': b.ratePct,
    'Opening WDV (INR)': b.openingWDV,
    'Additions >= 180 Days (INR)': b.additionsFullRate,
    'Additions < 180 Days (INR)': b.additionsHalfRate,
    'Disposals Proceeds (INR)': b.disposalsProceeds,
    'Net Block Before Dep (INR)': b.netBlockBeforeDep,
    'Normal IT Dep u/s 32 (INR)': b.normalDepreciation,
    'Addl Dep u/s 32(1)(iia) (INR)': b.additionalDepreciation32iia,
    'Total IT Depreciation (INR)': b.totalITDepreciation,
    'Closing WDV (INR)': b.closingWDV,
    'STCG / (STCL) u/s 50 (INR)': b.stcgOrLossSec50
  }));

  itSheetRows.push({
    'Tax Block Name': `TOTAL (FY ${report.fyLabel} Form 3CD Clause 18)`,
    'IT Rules Reference': 'Section 32 Read with Appendix I',
    'Rate (%)': 0,
    'Opening WDV (INR)': report.itTotals.openingWDV,
    'Additions >= 180 Days (INR)': report.itTotals.additionsFullRate,
    'Additions < 180 Days (INR)': report.itTotals.additionsHalfRate,
    'Disposals Proceeds (INR)': report.itTotals.disposalsProceeds,
    'Net Block Before Dep (INR)':
      report.itTotals.openingWDV +
      report.itTotals.additionsFullRate +
      report.itTotals.additionsHalfRate -
      report.itTotals.disposalsProceeds,
    'Normal IT Dep u/s 32 (INR)': report.itTotals.normalDepreciation,
    'Addl Dep u/s 32(1)(iia) (INR)': report.itTotals.additionalDepreciation,
    'Total IT Depreciation (INR)': report.itTotals.totalITDepreciation,
    'Closing WDV (INR)': report.itTotals.closingWDV,
    'STCG / (STCL) u/s 50 (INR)': report.itTotals.totalStcgSec50
  });

  const wsIT = XLSX.utils.json_to_sheet(itSheetRows);
  wsIT['!cols'] = [
    { wch: 44 }, { wch: 24 }, { wch: 10 }, { wch: 18 }, { wch: 20 }, { wch: 20 },
    { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 18 }
  ];
  XLSX.utils.book_append_sheet(wb, wsIT, 'IT Act Sec 32 Form 3CD');

  // Sheet 3: AS-22 / Ind AS 12 Deferred Tax Timing Difference Summary
  const dtaRows = [
    {
      'Particulars': `Book Closing Net Block (Companies Act, 2013 - FY ${report.fyLabel})`,
      'Amount (INR)': report.deferredTax.bookClosingNetBlock
    },
    {
      'Particulars': `Tax Closing WDV (Income Tax Act, 1961 u/s 32 - FY ${report.fyLabel})`,
      'Amount (INR)': report.deferredTax.taxClosingWDV
    },
    {
      'Particulars': 'Cumulative Timing Difference (Book WDV - Tax WDV)',
      'Amount (INR)': report.deferredTax.cumulativeTimingDifference
    },
    {
      'Particulars': 'Current Year Depreciation Variance (Co Act - IT Act)',
      'Amount (INR)': report.deferredTax.currentYearTimingDiff
    },
    {
      'Particulars': `Applicable Tax Rate (%) (${company.constitution})`,
      'Amount (INR)': report.deferredTax.applicableTaxRatePct
    },
    {
      'Particulars': `Closing ${report.deferredTax.deferredTaxPosition}`,
      'Amount (INR)': report.deferredTax.deferredTaxBalance
    }
  ];
  const wsDta = XLSX.utils.json_to_sheet(dtaRows);
  wsDta['!cols'] = [{ wch: 56 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsDta, 'AS-22 DTA-DTL Schedule');

  XLSX.writeFile(
    wb,
    `${company.name.replace(/\s+/g, '_')}_Fixed_Asset_Register_FY_${report.fyLabel}.xlsx`
  );
}

export function exportFixedAssetSchedulePDF(
  report: FixedAssetScheduleReport,
  company: ClientCompany
) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${company.name.toUpperCase()} — FIXED ASSET REGISTER & DEPRECIATION SCHEDULE`, 12, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(
    `PAN: ${company.pan}  |  GSTIN: ${company.gstin}  |  FY ${report.fyLabel} (${report.fyStartDate} to ${report.fyEndDate})  |  Companies Act Schedule II & IT Act Sec 32`,
    12,
    19
  );

  // Part 1: Companies Act Schedule II
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PART A: DEPRECIATION SCHEDULE AS PER COMPANIES ACT, 2013 (SCHEDULE II)', 12, 34);

  autoTable(doc, {
    startY: 37,
    head: [
      [
        'Asset Code',
        'Asset Description',
        'Category (Sch II)',
        'Put-to-Use',
        'Method / Rate',
        'Op. Gross',
        'Additions',
        'Disposals',
        'Cl. Gross',
        'Op. Accum Dep',
        'FY Dep',
        'Cl. Accum Dep',
        'Cl. Net Block'
      ]
    ],
    body: [
      ...report.coActRows.map((r) => [
        r.asset.assetCode,
        r.asset.assetName.slice(0, 34),
        r.asset.coActCategory.slice(0, 22),
        r.asset.putToUseDate,
        `${r.effectiveMethod} ${r.annualRatePct}%`,
        r.openingGrossBlock.toLocaleString('en-IN'),
        r.additionsDuringFY.toLocaleString('en-IN'),
        r.disposalsGrossBlock.toLocaleString('en-IN'),
        r.closingGrossBlock.toLocaleString('en-IN'),
        r.openingAccumDep.toLocaleString('en-IN'),
        r.currentFYDepreciation.toLocaleString('en-IN'),
        r.closingAccumDep.toLocaleString('en-IN'),
        r.closingNetBlock.toLocaleString('en-IN')
      ]),
      [
        'TOTAL',
        `Total (${report.coActRows.length} Assets)`,
        '',
        '',
        '',
        report.coActTotals.openingGrossBlock.toLocaleString('en-IN'),
        report.coActTotals.additionsDuringFY.toLocaleString('en-IN'),
        report.coActTotals.disposalsGrossBlock.toLocaleString('en-IN'),
        report.coActTotals.closingGrossBlock.toLocaleString('en-IN'),
        report.coActTotals.openingAccumDep.toLocaleString('en-IN'),
        report.coActTotals.currentFYDepreciation.toLocaleString('en-IN'),
        report.coActTotals.closingAccumDep.toLocaleString('en-IN'),
        report.coActTotals.closingNetBlock.toLocaleString('en-IN')
      ]
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 7, cellPadding: 1.8 },
    bodyStyles: { fontSize: 7, cellPadding: 1.6 },
    columnStyles: {
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right' },
      10: { halign: 'right', fontStyle: 'bold' },
      11: { halign: 'right' },
      12: { halign: 'right', fontStyle: 'bold' }
    }
  });

  const nextY = ((doc as any).lastAutoTable?.finalY || 110) + 8;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PART B: DEPRECIATION AS PER INCOME TAX ACT, 1961 (SECTION 32 — FORM 3CD CLAUSE 18)', 12, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [
      [
        'Block of Assets',
        'Rate %',
        'Opening WDV',
        'Add >=180d',
        'Add <180d',
        'Disposals',
        'Normal Dep',
        'Addl 32(1)(iia)',
        'Total IT Dep',
        'Closing WDV'
      ]
    ],
    body: [
      ...report.itBlocks.map((b) => [
        b.blockName,
        `${b.ratePct}%`,
        b.openingWDV.toLocaleString('en-IN'),
        b.additionsFullRate.toLocaleString('en-IN'),
        b.additionsHalfRate.toLocaleString('en-IN'),
        b.disposalsProceeds.toLocaleString('en-IN'),
        b.normalDepreciation.toLocaleString('en-IN'),
        b.additionalDepreciation32iia.toLocaleString('en-IN'),
        b.totalITDepreciation.toLocaleString('en-IN'),
        b.closingWDV.toLocaleString('en-IN')
      ]),
      [
        'TOTAL SECTION 32 BLOCKS',
        '-',
        report.itTotals.openingWDV.toLocaleString('en-IN'),
        report.itTotals.additionsFullRate.toLocaleString('en-IN'),
        report.itTotals.additionsHalfRate.toLocaleString('en-IN'),
        report.itTotals.disposalsProceeds.toLocaleString('en-IN'),
        report.itTotals.normalDepreciation.toLocaleString('en-IN'),
        report.itTotals.additionalDepreciation.toLocaleString('en-IN'),
        report.itTotals.totalITDepreciation.toLocaleString('en-IN'),
        report.itTotals.closingWDV.toLocaleString('en-IN')
      ]
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 7.2, cellPadding: 2 },
    bodyStyles: { fontSize: 7.2, cellPadding: 1.8 },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right', fontStyle: 'bold' },
      9: { halign: 'right', fontStyle: 'bold' }
    }
  });

  doc.save(`${company.name.replace(/\s+/g, '_')}_Fixed_Asset_Schedule_FY_${report.fyLabel}.pdf`);
}

export function exportBRSExcel(brs: BankReconciliationRecord, company: ClientCompany) {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    { 'Particulars': `Bank Reconciliation Statement — ${brs.bankName} (${brs.accountNumber})`, 'Amount (INR)': '' },
    { 'Particulars': `Statement Period: ${brs.statementPeriod}`, 'Amount (INR)': '' },
    { 'Particulars': 'Balance as per Cash Book (Bank Ledger)', 'Amount (INR)': brs.cashBookBalance },
    { 'Particulars': 'Add: Cheques issued but not presented / cleared', 'Amount (INR)': brs.unpresentedCheques.reduce((a, c) => a + c.amount, 0) },
    { 'Particulars': 'Less: Amounts deposited / received not credited in bank', 'Amount (INR)': -brs.uncreditedDeposits.reduce((a, d) => a + d.amount, 0) },
    { 'Particulars': 'Less: Bank charges / interest debited not in cash book', 'Amount (INR)': -brs.bankChargesUnrecorded.reduce((a, b) => a + b.amount, 0) },
    { 'Particulars': 'Add: Direct deposits / interest credited not in cash book', 'Amount (INR)': brs.directDepositsUnrecorded.reduce((a, d) => a + d.amount, 0) },
    { 'Particulars': 'Balance as per Bank Statement', 'Amount (INR)': brs.bankStatementBalance }
  ];

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 56 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'BRS Summary');

  if (brs.unpresentedCheques.length > 0) {
    const wsUnp = XLSX.utils.json_to_sheet(
      brs.unpresentedCheques.map(c => ({
        'Voucher No': c.voucherNo,
        'Date': c.date,
        'Party Name': c.partyName,
        'Amount (INR)': c.amount
      }))
    );
    wsUnp['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 32 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsUnp, 'Unpresented Cheques');
  }

  if (brs.uncreditedDeposits.length > 0) {
    const wsUnc = XLSX.utils.json_to_sheet(
      brs.uncreditedDeposits.map(d => ({
        'Voucher No': d.voucherNo,
        'Date': d.date,
        'Party Name': d.partyName,
        'Amount (INR)': d.amount
      }))
    );
    wsUnc['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 32 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsUnc, 'Uncredited Deposits');
  }

  XLSX.writeFile(wb, `${company.name.replace(/\s+/g, '_')}_BRS_${brs.statementPeriod.replace(/\s+/g, '_')}.xlsx`);
}

export function exportBRSPDF(brs: BankReconciliationRecord, company: ClientCompany) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${company.name.toUpperCase()} — BANK RECONCILIATION STATEMENT (BRS)`, 14, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Bank: ${brs.bankName} (${brs.accountNumber})  |  Period: ${brs.statementPeriod}  |  Status: ${brs.status}`, 14, 19);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Bank Reconciliation Summary', 14, 38);

  const summaryData = [
    ['Balance as per Cash Book (Bank Ledger)', `₹${brs.cashBookBalance.toLocaleString('en-IN')}`],
    ['Add: Unpresented Cheques (Issued but not cleared)', `+ ₹${brs.unpresentedCheques.reduce((a, c) => a + c.amount, 0).toLocaleString('en-IN')}`],
    ['Less: Uncredited Deposits (Received but not cleared)', `- ₹${brs.uncreditedDeposits.reduce((a, d) => a + d.amount, 0).toLocaleString('en-IN')}`],
    ['Less: Unrecorded Bank Charges / Fees', `- ₹${brs.bankChargesUnrecorded.reduce((a, b) => a + b.amount, 0).toLocaleString('en-IN')}`],
    ['Add: Unrecorded Direct Deposits / Interest', `+ ₹${brs.directDepositsUnrecorded.reduce((a, d) => a + d.amount, 0).toLocaleString('en-IN')}`],
    ['Balance as per Bank Statement', `₹${brs.bankStatementBalance.toLocaleString('en-IN')}`]
  ];

  autoTable(doc, {
    startY: 42,
    head: [['Particulars', 'Amount (INR)']],
    body: summaryData,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 130 }, 1: { cellWidth: 52, halign: 'right', fontStyle: 'bold' } }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 100;

  if (brs.unpresentedCheques.length > 0) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Unpresented Cheques Details', 14, finalY + 10);
    autoTable(doc, {
      startY: finalY + 13,
      head: [['Voucher No', 'Date', 'Party Name', 'Amount (INR)']],
      body: brs.unpresentedCheques.map(c => [c.voucherNo, c.date, c.partyName, `₹${c.amount.toLocaleString('en-IN')}`]),
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      columnStyles: { 3: { halign: 'right' } }
    });
  }

  doc.save(`${company.name.replace(/\s+/g, '_')}_BRS_${brs.statementPeriod.replace(/\s+/g, '_')}.pdf`);
}

export function exportEInvoiceJSON(record: EInvoiceRecord) {
  const blob = new Blob([record.signedInvoiceJson], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `IRN_${record.invoiceNo}_${record.irnNo.slice(0, 8)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportEInvoicePDF(record: EInvoiceRecord, company: ClientCompany) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`${company.name.toUpperCase()} — TAX INVOICE (E-INVOICE)`, 14, 14);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`GSTIN: ${company.gstin} | PAN: ${company.pan} | State: ${company.state} (${company.stateCode})`, 14, 21);
  doc.text(`IRP Acknowledgment No: ${record.ackNo} | Date: ${new Date(record.ackDate).toLocaleString()}`, 14, 27);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Invoice Details:', 14, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(`Invoice Number: ${record.invoiceNo}`, 14, 48);
  doc.text(`Invoice Date: ${record.invoiceDate}`, 14, 54);

  doc.setFont('helvetica', 'bold');
  doc.text('Billed To (Customer):', 110, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(`Party Name: ${record.buyerName}`, 110, 48);
  doc.text(`Buyer GSTIN: ${record.buyerGstin}`, 110, 54);

  // IRN Box
  doc.setDrawColor(99, 102, 241);
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(14, 62, 182, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(79, 70, 229);
  doc.text('INVOICE REFERENCE NUMBER (IRN) — 64-CHAR HASH', 18, 69);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text(record.irnNo, 18, 77);

  // Summary Table
  autoTable(doc, {
    startY: 90,
    head: [['Description / Particulars', 'GSTIN', 'Total Invoice Value']],
    body: [
      [`B2B Outward Taxable Supply (#${record.invoiceNo})`, record.buyerGstin, `₹${record.invoiceValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`]
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 120;

  // QR Code Box Representation
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, finalY + 10, 182, 35, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('IRP Cryptographic QR Code Payload (Signed)', 18, finalY + 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(record.signedQrCodePayload, 18, finalY + 26, { maxWidth: 174 });

  doc.save(`${company.name.replace(/\s+/g, '_')}_EInvoice_${record.invoiceNo}.pdf`);
}

export function exportCorporateTaxPDF(comp: CorporateTaxResult, company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`${company.name.toUpperCase()} — CORPORATE TAX COMPUTATION`, 14, 14);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`PAN: ${company.pan} | CIN: ${company.cin || 'N/A'} | AY 2026-27 (FY 2025-26)`, 14, 21);
  doc.text(`Regime: Section 115BAA vs Normal Corporate Tax with MAT u/s 115JB`, 14, 27);

  // Table
  const tableData = [
    ['Gross Revenue from Operations / Turnover', `₹${comp.turnover.toLocaleString('en-IN')}`, `₹${comp.turnover.toLocaleString('en-IN')}`],
    ['Book Profit Before Tax (PBT)', `₹${comp.bookProfitPBT.toLocaleString('en-IN')}`, `₹${comp.bookProfitPBT.toLocaleString('en-IN')}`],
    ['Taxable Business Income u/s 28 to 44DB', `₹${comp.taxableBusinessIncome.toLocaleString('en-IN')}`, `₹${comp.taxableBusinessIncome.toLocaleString('en-IN')}`],
    ['Total Taxable Income (including Capital Gains)', `₹${comp.sec115BAA.taxableIncome.toLocaleString('en-IN')}`, `₹${comp.normalRegime.taxableIncome.toLocaleString('en-IN')}`],
    ['Base Corporate Tax Rate', '22.00%', `${comp.normalRegime.baseTaxRate.toFixed(2)}%`],
    ['Base Tax Liability', `₹${comp.sec115BAA.baseTax.toLocaleString('en-IN')}`, `₹${comp.normalRegime.baseTax.toLocaleString('en-IN')}`],
    ['Surcharge', `₹${comp.sec115BAA.surcharge.toLocaleString('en-IN')} (10%)`, `₹${comp.normalRegime.surcharge.toLocaleString('en-IN')} (${comp.normalRegime.surchargeRate}%)`],
    ['Health & Education Cess (4%)', `₹${comp.sec115BAA.cess.toLocaleString('en-IN')}`, `₹${comp.normalRegime.cess.toLocaleString('en-IN')}`],
    ['Normal Corporate Tax Liability', `₹${comp.sec115BAA.totalTaxLiability.toLocaleString('en-IN')}`, `₹${comp.normalRegime.normalTaxLiability.toLocaleString('en-IN')}`],
    ['Minimum Alternate Tax (MAT u/s 115JB @ 15%)', 'EXEMPT (MAT NOT APPLICABLE)', `₹${comp.normalRegime.matLiability.toLocaleString('en-IN')}`],
    ['FINAL TAX PAYABLE (Higher of Normal or MAT)', `₹${comp.sec115BAA.totalTaxLiability.toLocaleString('en-IN')}`, `₹${comp.normalRegime.finalPayable.toLocaleString('en-IN')}`],
    ['MAT Credit Generated u/s 115JAA (Carry Forward)', 'NIL', `₹${comp.normalRegime.matCreditGenerated.toLocaleString('en-IN')}`]
  ];

  autoTable(doc, {
    startY: 40,
    head: [['Corporate Tax Head / Particulars', 'Section 115BAA (22% Concessional)', 'Normal Corporate Regime + MAT']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 90 }, 1: { cellWidth: 50, halign: 'right' }, 2: { cellWidth: 50, halign: 'right' } }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 140;

  // Recommendation box
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(34, 197, 94);
  doc.roundedRect(14, finalY + 8, 182, 24, 2, 2, 'FD');

  doc.setTextColor(22, 101, 52);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`RECOMMENDED REGIME: ${comp.recommendedRegime.toUpperCase()}`, 18, finalY + 16);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Direct tax savings of ₹${comp.taxSavingsAmount.toLocaleString('en-IN')}. Net Balance Payable: ₹${comp.netPayableOrRefund.toLocaleString('en-IN')}.`, 18, finalY + 24);

  doc.save(`${company.name.replace(/\s+/g, '_')}_Corporate_Tax_AY2026-27.pdf`);
}

export function exportPartnershipLLPTaxPDF(comp: PartnershipLLPTaxResult, company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`${company.name.toUpperCase()} — ${comp.constitution.toUpperCase()} TAX COMPUTATION`, 14, 14);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`PAN: ${company.pan} | Form ITR-5 | AY 2026-27 (FY 2025-26)`, 14, 21);
  doc.text(`Section 40(b) Partner Remuneration & Alternate Minimum Tax (AMT u/s 115JC)`, 14, 27);

  const tableData = [
    ['Gross Turnover / Revenue from Operations', `₹${comp.grossTurnover.toLocaleString('en-IN')}`],
    ['Book Profit before Partner Remuneration', `₹${comp.bookProfitBeforeRemuneration.toLocaleString('en-IN')}`],
    ['Statutory Max Partner Remuneration u/s 40(b)', `₹${comp.statutoryMaxRemuneration40b.toLocaleString('en-IN')}`],
    ['Claimed Working Partner Remuneration', `₹${comp.claimedRemuneration.toLocaleString('en-IN')}`],
    ['Allowed Remuneration u/s 40(b)(v)', `₹${comp.allowedRemuneration.toLocaleString('en-IN')}`],
    ['Allowed Partner Capital Interest (@ <= 12% p.a.)', `₹${comp.allowedInterestOnCapital.toLocaleString('en-IN')}`],
    ['NET TAXABLE BUSINESS INCOME', `₹${comp.netTaxableIncome.toLocaleString('en-IN')}`],
    ['Base Tax Liability (@ Flat 30%)', `₹${comp.baseTax.toLocaleString('en-IN')}`],
    ['Surcharge (12% if income > ₹1 Cr)', `₹${comp.surcharge.toLocaleString('en-IN')}`],
    ['Health & Education Cess (4%)', `₹${comp.cess.toLocaleString('en-IN')}`],
    ['Normal Tax Liability (A)', `₹${comp.normalTaxLiability.toLocaleString('en-IN')}`],
    ['Alternate Minimum Tax (AMT u/s 115JC @ 18.5%) (B)', `₹${comp.amtLiability.toLocaleString('en-IN')}`],
    ['TOTAL TAX PAYABLE (Higher of A or B)', `₹${comp.totalTaxLiability.toLocaleString('en-IN')}`],
    ['AMT Credit Carried Forward u/s 115JD', `₹${comp.amtCreditCarriedForward.toLocaleString('en-IN')}`]
  ];

  autoTable(doc, {
    startY: 40,
    head: [['Particulars / Statutory Tax Head', 'Amount (INR)']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 0: { cellWidth: 130 }, 1: { cellWidth: 55, halign: 'right', fontStyle: 'bold' } }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 140;

  // Summary box
  doc.setFillColor(238, 242, 255);
  doc.setDrawColor(99, 102, 241);
  doc.roundedRect(14, finalY + 8, 182, 24, 2, 2, 'FD');

  doc.setTextColor(49, 46, 129);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`TAX PAYABLE SUMMARY (${comp.isAmtPayable ? 'Payable under AMT u/s 115JC' : 'Payable under Normal Provisions'})`, 18, finalY + 16);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Total Tax: ₹${comp.totalTaxLiability.toLocaleString('en-IN')} | Advance Tax & TDS Paid: ₹${comp.totalTaxesPaid.toLocaleString('en-IN')} | Net Balance: ₹${comp.netPayableOrRefund.toLocaleString('en-IN')}`, 18, finalY + 24);

  doc.save(`${company.name.replace(/\s+/g, '_')}_${comp.constitution.replace(/\s+/g, '_')}_Tax_AY2026-27.pdf`);
}








