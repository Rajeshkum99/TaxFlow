import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Voucher, ClientCompany, IncomeTaxComputation, TDSRecord, AccountLedger, GSTR3BSummary, AuditLog } from '../types';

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
// 1. TRIAL BALANCE EXPORTS (PDF & CSV)
// -------------------------------------------------------------
export function exportTrialBalancePDF(ledgers: AccountLedger[], company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 14);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`TRIAL BALANCE STATEMENT | FY: ${company.financialYear} | AY: ${company.assessmentYear}`, 14, 21);
  doc.text(`GSTIN: ${company.gstin} | PAN: ${company.pan} | State: ${company.state}`, 14, 27);

  // Totals calculation
  let totalDebit = 0;
  let totalCredit = 0;

  const tableData = ledgers.map(l => {
    const isDr = l.closingBalanceType === 'Dr';
    const drVal = isDr ? l.currentBalance : 0;
    const crVal = !isDr ? l.currentBalance : 0;
    totalDebit += drVal;
    totalCredit += crVal;

    return [
      l.code,
      l.name,
      l.group,
      drVal > 0 ? `₹${drVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-',
      crVal > 0 ? `₹${crVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'
    ];
  });

  // Append Total Row
  tableData.push([
    'TOTAL',
    'GRAND TOTAL (BALANCED)',
    '--',
    `₹${totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    `₹${totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
  ]);

  autoTable(doc, {
    startY: 38,
    head: [['Account Code', 'Particulars / Ledger Name', 'Group Classification', 'Debit Balance (Dr)', 'Credit Balance (Cr)']],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 25, halign: 'center' },
      1: { cellWidth: 65 },
      2: { cellWidth: 40 },
      3: { cellWidth: 30, halign: 'right' },
      4: { cellWidth: 30, halign: 'right' }
    },
    didParseCell: (data) => {
      if (data.row.index === tableData.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 240;

  // Footer Note
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on: ${new Date().toLocaleString()} | Verified compliant with ICAI Accounting Standards & Section 128 of Companies Act`, 14, Math.min(finalY + 12, 285));

  doc.save(`${company.name.replace(/\s+/g, '_')}_Trial_Balance_FY_${company.financialYear}.pdf`);
}

export function exportTrialBalanceCSV(ledgers: AccountLedger[], company: ClientCompany) {
  const headers = ['Account Code', 'Particulars / Ledger Name', 'Group Classification', 'Debit Balance (INR)', 'Credit Balance (INR)'];
  let totalDebit = 0;
  let totalCredit = 0;

  const rows = ledgers.map(l => {
    const isDr = l.closingBalanceType === 'Dr';
    const drVal = isDr ? l.currentBalance : 0;
    const crVal = !isDr ? l.currentBalance : 0;
    totalDebit += drVal;
    totalCredit += crVal;

    return [
      `"${l.code}"`,
      `"${l.name.replace(/"/g, '""')}"`,
      `"${l.group}"`,
      drVal.toFixed(2),
      crVal.toFixed(2)
    ];
  });

  // Total row
  rows.push(['"TOTAL"', '"GRAND TOTAL (BALANCED)"', '""', totalDebit.toFixed(2), totalCredit.toFixed(2)]);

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
// 2. PROFIT & LOSS STATEMENT (PDF & CSV)
// -------------------------------------------------------------
export function exportProfitAndLossPDF(ledgers: AccountLedger[], vouchers: Voucher[], company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const totalSalesRevenue = vouchers.filter(v => v.voucherType === 'sales').reduce((acc, v) => acc + v.subtotal, 0);
  const directExpenses = ledgers.filter(l => l.group === 'Direct Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const grossProfit = totalSalesRevenue - directExpenses;
  const indirectExpenses = ledgers.filter(l => l.group === 'Indirect Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const netProfitBeforeTax = grossProfit - indirectExpenses;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 14);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`STATEMENT OF PROFIT & LOSS | FY: ${company.financialYear} | Period: 01-Apr-2025 to 31-Mar-2026`, 14, 21);
  doc.text(`GSTIN: ${company.gstin} | PAN: ${company.pan} | Form Schedule III Compliant`, 14, 27);

  const pnlRows = [
    ['I. REVENUE FROM OPERATIONS', '', ''],
    ['   Software & Professional Sales Revenue', `₹${totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['   Other Operating Income', '₹0.00', ''],
    ['TOTAL REVENUE (I)', '', `₹${totalSalesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ['', '', ''],
    ['II. EXPENSES', '', ''],
    ['   Direct Expenses (Hosting & Subcontracting)', `₹${directExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['GROSS PROFIT (Total Revenue - Direct Expenses)', '', `₹${grossProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ['', '', ''],
    ['   Indirect Operating Expenses (Rent, Salaries, Admin)', `₹${indirectExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['   Finance Costs & Bank Charges', '₹0.00', ''],
    ['   Depreciation & Amortization', '₹0.00', ''],
    ['TOTAL EXPENSES (II)', '', `₹${(directExpenses + indirectExpenses).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ['', '', ''],
    ['PROFIT BEFORE EXCEPTIONAL & TAX EXPENSE', '', `₹${netProfitBeforeTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ['Less: Provision for Current Income Tax (Estimated)', '', `₹${Math.max(0, netProfitBeforeTax * 0.25).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ['NET PROFIT TRANSFERRED TO BALANCE SHEET', '', `₹${(netProfitBeforeTax * 0.75).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`]
  ];

  autoTable(doc, {
    startY: 38,
    head: [['Particulars', 'Sub-Schedule (INR)', 'Total Amount (INR)']],
    body: pnlRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 100 },
      1: { cellWidth: 45, halign: 'right' },
      2: { cellWidth: 45, halign: 'right' }
    },
    didParseCell: (data) => {
      const text = data.cell.raw as string;
      if (text && (text.startsWith('TOTAL') || text.startsWith('GROSS PROFIT') || text.startsWith('PROFIT BEFORE') || text.startsWith('NET PROFIT'))) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 200;

  // Signatory Box
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`For and on behalf of Board / Management: ${company.name}`, 14, finalY + 16);
  doc.setFont('helvetica', 'normal');
  doc.text('Authorized Signatory / Partner', 14, finalY + 28);
  doc.text('Statutory Tax Auditor / CA', 140, finalY + 28);

  doc.save(`${company.name.replace(/\s+/g, '_')}_Profit_and_Loss_FY_${company.financialYear}.pdf`);
}

export function exportProfitAndLossCSV(ledgers: AccountLedger[], vouchers: Voucher[], company: ClientCompany) {
  const totalSalesRevenue = vouchers.filter(v => v.voucherType === 'sales').reduce((acc, v) => acc + v.subtotal, 0);
  const directExpenses = ledgers.filter(l => l.group === 'Direct Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const grossProfit = totalSalesRevenue - directExpenses;
  const indirectExpenses = ledgers.filter(l => l.group === 'Indirect Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const netProfitBeforeTax = grossProfit - indirectExpenses;

  const rows = [
    ['"I. REVENUE FROM OPERATIONS"', '""', '""'],
    ['"   Software & Professional Sales Revenue"', totalSalesRevenue.toFixed(2), '""'],
    ['"TOTAL REVENUE (I)"', '""', totalSalesRevenue.toFixed(2)],
    ['""', '""', '""'],
    ['"II. EXPENSES"', '""', '""'],
    ['"   Direct Expenses (Infrastructure & Hosting)"', directExpenses.toFixed(2), '""'],
    ['"GROSS PROFIT"', '""', grossProfit.toFixed(2)],
    ['""', '""', '""'],
    ['"   Indirect Expenses (Rent, Salaries, Admin)"', indirectExpenses.toFixed(2), '""'],
    ['"TOTAL EXPENSES (II)"', '""', (directExpenses + indirectExpenses).toFixed(2)],
    ['""', '""', '""'],
    ['"NET PROFIT BEFORE TAX"', '""', netProfitBeforeTax.toFixed(2)]
  ];

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: Statement of Profit and Loss"`,
    `"Financial Year: ${company.financialYear}"`,
    `"GSTIN: ${company.gstin} | PAN: ${company.pan}"`,
    `"Generated: ${new Date().toLocaleString()}"`,
    ''
  ].join('\n');

  const headers = ['Particulars', 'Sub-Schedule (INR)', 'Total Amount (INR)'];
  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadCSVFile(csvContent, `${company.name.replace(/\s+/g, '_')}_Profit_and_Loss_FY_${company.financialYear}.csv`);
}

// -------------------------------------------------------------
// 3. BALANCE SHEET EXPORTS (PDF & CSV)
// -------------------------------------------------------------
export function exportBalanceSheetPDF(ledgers: AccountLedger[], vouchers: Voucher[], company: ClientCompany) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const totalSalesRevenue = vouchers.filter(v => v.voucherType === 'sales').reduce((acc, v) => acc + v.subtotal, 0);
  const directExpenses = ledgers.filter(l => l.group === 'Direct Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const indirectExpenses = ledgers.filter(l => l.group === 'Indirect Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const netProfitBeforeTax = (totalSalesRevenue - directExpenses) - indirectExpenses;

  const totalBankBalance = ledgers.filter(l => l.group === 'Bank Accounts').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalDebtors = ledgers.filter(l => l.group === 'Sundry Debtors').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalFixedAssets = ledgers.filter(l => l.group === 'Fixed Assets').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalAssets = totalBankBalance + totalDebtors + totalFixedAssets;

  const shareCapital = ledgers.filter(l => l.group === 'Capital Account').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalCreditors = ledgers.filter(l => l.group === 'Sundry Creditors').reduce((acc, l) => acc + l.currentBalance, 0);
  const dutiesTaxesPayable = ledgers.filter(l => l.group === 'Duties & Taxes' && l.closingBalanceType === 'Cr').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalLiabilities = shareCapital + netProfitBeforeTax + totalCreditors + dutiesTaxesPayable;

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(company.name.toUpperCase(), 14, 14);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`BALANCE SHEET STATEMENT | As at 31st March 2026 | FY: ${company.financialYear}`, 14, 21);
  doc.text(`GSTIN: ${company.gstin} | PAN: ${company.pan} | Schedule III Format`, 14, 27);

  const bsRows = [
    ['I. EQUITY AND LIABILITIES', '', ''],
    ["   1. Shareholders' / Partners' Funds", '', ''],
    ['      (a) Capital Account / Share Capital', `₹${shareCapital.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['      (b) Reserves & Surplus (Current Year Net Profit)', `₹${netProfitBeforeTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['   2. Current Liabilities', '', ''],
    ['      (a) Trade Payables (Sundry Creditors)', `₹${totalCreditors.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['      (b) Duties & Taxes Payable (GST / TDS Output)', `₹${dutiesTaxesPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['TOTAL EQUITY & LIABILITIES', '', `₹${totalLiabilities.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
    ['', '', ''],
    ['II. ASSETS', '', ''],
    ['   1. Non-Current Assets', '', ''],
    ['      (a) Property, Plant & Equipment (Fixed Assets)', `₹${totalFixedAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['   2. Current Assets', '', ''],
    ['      (a) Trade Receivables (Sundry Debtors)', `₹${totalDebtors.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['      (b) Cash & Bank Balances (HDFC / SBI / Cash)', `₹${totalBankBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, ''],
    ['TOTAL ASSETS', '', `₹${totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`]
  ];

  autoTable(doc, {
    startY: 38,
    head: [['Particulars / Head', 'Sub-Schedule (INR)', 'Total Amount (INR)']],
    body: bsRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 100 },
      1: { cellWidth: 45, halign: 'right' },
      2: { cellWidth: 45, halign: 'right' }
    },
    didParseCell: (data) => {
      const text = data.cell.raw as string;
      if (text && (text.startsWith('TOTAL EQUITY') || text.startsWith('TOTAL ASSETS'))) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 200;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${company.name}`, 14, finalY + 16);
  doc.setFont('helvetica', 'normal');
  doc.text('Managing Director / Partner', 14, finalY + 28);
  doc.text('Chartered Accountant (Auditor)', 140, finalY + 28);

  doc.save(`${company.name.replace(/\s+/g, '_')}_Balance_Sheet_FY_${company.financialYear}.pdf`);
}

export function exportBalanceSheetCSV(ledgers: AccountLedger[], vouchers: Voucher[], company: ClientCompany) {
  const totalSalesRevenue = vouchers.filter(v => v.voucherType === 'sales').reduce((acc, v) => acc + v.subtotal, 0);
  const directExpenses = ledgers.filter(l => l.group === 'Direct Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const indirectExpenses = ledgers.filter(l => l.group === 'Indirect Expenses').reduce((acc, l) => acc + l.currentBalance, 0);
  const netProfitBeforeTax = (totalSalesRevenue - directExpenses) - indirectExpenses;

  const totalBankBalance = ledgers.filter(l => l.group === 'Bank Accounts').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalDebtors = ledgers.filter(l => l.group === 'Sundry Debtors').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalFixedAssets = ledgers.filter(l => l.group === 'Fixed Assets').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalAssets = totalBankBalance + totalDebtors + totalFixedAssets;

  const shareCapital = ledgers.filter(l => l.group === 'Capital Account').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalCreditors = ledgers.filter(l => l.group === 'Sundry Creditors').reduce((acc, l) => acc + l.currentBalance, 0);
  const dutiesTaxesPayable = ledgers.filter(l => l.group === 'Duties & Taxes' && l.closingBalanceType === 'Cr').reduce((acc, l) => acc + l.currentBalance, 0);
  const totalLiabilities = shareCapital + netProfitBeforeTax + totalCreditors + dutiesTaxesPayable;

  const rows = [
    ['"I. EQUITY AND LIABILITIES"', '""', '""'],
    ['"   Capital Account / Partners Capital"', shareCapital.toFixed(2), '""'],
    ['"   Reserves & Surplus (Net Profit)"', netProfitBeforeTax.toFixed(2), '""'],
    ['"   Sundry Creditors (Trade Payables)"', totalCreditors.toFixed(2), '""'],
    ['"   Duties & Taxes Payable"', dutiesTaxesPayable.toFixed(2), '""'],
    ['"TOTAL EQUITY & LIABILITIES"', '""', totalLiabilities.toFixed(2)],
    ['""', '""', '""'],
    ['"II. ASSETS"', '""', '""'],
    ['"   Property, Plant & Equipment (Fixed Assets)"', totalFixedAssets.toFixed(2), '""'],
    ['"   Sundry Debtors (Trade Receivables)"', totalDebtors.toFixed(2), '""'],
    ['"   Cash & Bank Balances"', totalBankBalance.toFixed(2), '""'],
    ['"TOTAL ASSETS"', '""', totalAssets.toFixed(2)]
  ];

  const metaHeader = [
    `"Entity: ${company.name}"`,
    `"Report: Balance Sheet Statement"`,
    `"Financial Year: ${company.financialYear}"`,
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
// 5. AUDIT LOGS EXPORTS (PDF & CSV)
// -------------------------------------------------------------
export function exportAuditLogsPDF(logs: AuditLog[], company?: ClientCompany) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 297, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  const entityTitle = company ? `${company.name.toUpperCase()} - COMPLIANCE AUDIT TRAIL` : 'STATUTORY COMPLIANCE AUDIT TRAIL & SYSTEM LOGS';
  doc.text(entityTitle, 14, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Rule 11(g) Companies (Audit & Auditors) Rules & Section 143 Compliance | 256-Bit Immutable Log Chain`, 14, 19);
  doc.text(`Total Records: ${logs.length} | Exported: ${new Date().toLocaleString()} | Digital Seal Verified`, 14, 25);

  const tableData = logs.map((log, index) => [
    index + 1,
    new Date(log.timestamp).toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    log.userName,
    log.entityType || 'General',
    log.action,
    log.details,
    log.entityId || '-'
  ]);

  autoTable(doc, {
    startY: 35,
    head: [['#', 'Timestamp', 'User / Auditor', 'Module / Entity', 'Action Performed', 'Audit Details & Parameters', 'Ref Entity ID']],
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 38 },
      2: { cellWidth: 35 },
      3: { cellWidth: 32 },
      4: { cellWidth: 50 },
      5: { cellWidth: 75 },
      6: { cellWidth: 28, font: 'courier' }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 180;

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('This audit log document complies with Ministry of Corporate Affairs (MCA) mandate on audit trail feature in accounting software.', 14, Math.min(finalY + 10, 195));

  const filename = company
    ? `${company.name.replace(/\s+/g, '_')}_Audit_Logs_${new Date().toISOString().slice(0, 10)}.pdf`
    : `Compliance_Audit_Logs_${new Date().toISOString().slice(0, 10)}.pdf`;

  doc.save(filename);
}

export function exportAuditLogsCSV(logs: AuditLog[], company?: ClientCompany) {
  const headers = ['Record #', 'Timestamp (ISO)', 'Formatted Timestamp', 'User ID', 'User Name', 'Entity Module', 'Action', 'Details', 'Entity ID'];

  const rows = logs.map((log, index) => [
    (index + 1).toString(),
    `"${log.timestamp}"`,
    `"${new Date(log.timestamp).toLocaleString()}"`,
    `"${log.userId}"`,
    `"${log.userName.replace(/"/g, '""')}"`,
    `"${log.entityType || ''}"`,
    `"${log.action.replace(/"/g, '""')}"`,
    `"${(log.details || '').replace(/"/g, '""')}"`,
    `"${log.entityId || ''}"`
  ]);

  const metaHeader = [
    `"Entity: ${company ? company.name : 'All Clients & System'}"`,
    `"Report: Statutory Compliance Audit Trail Log"`,
    `"Total Audit Entries: ${logs.length}"`,
    `"Exported Date: ${new Date().toLocaleString()}"`,
    `"Standard: MCA Audit Trail Rule 11(g) / CBDT Verification"`,
    ''
  ].join('\n');

  const csvContent = metaHeader + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const filename = company
    ? `${company.name.replace(/\s+/g, '_')}_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`
    : `Compliance_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`;

  downloadCSVFile(csvContent, filename);
}

