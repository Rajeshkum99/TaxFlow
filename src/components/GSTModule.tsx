import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  Truck,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  ClientCompany,
  EWayBill,
  GSTR2BEntry,
  ReconciliationResolution,
  UserProfile,
  Voucher
} from '../types';
import { calculateGSTR3BSetoff } from '../services/taxCalculators';
import { exportGSTR1JSON, exportGSTR3BExcel, exportGSTR3BCSV } from '../services/exportService';
import { storage } from '../services/storage';
import { reconcileGSTR2BWithPurchaseRegister } from '../services/gstr2bReconciliation';
import { GSTR2BReconciliationModule } from './GSTR2BReconciliationModule';

interface GSTModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  gstr2bEntries: GSTR2BEntry[];
  gstr2bResolutions: Record<string, ReconciliationResolution>;
  ewayBills?: EWayBill[];
  user: UserProfile;
  onSaveVoucher: (voucher: Voucher) => void;
  onSaveGSTR2BEntry: (entry: GSTR2BEntry) => void;
  onImportGSTR2BEntries: (entries: GSTR2BEntry[], replacePeriod?: string) => void;
  onSaveResolution: (resolution: ReconciliationResolution) => void;
  onGenerateEWayBill?: (voucherId: string) => void;
}

export const GSTModule: React.FC<GSTModuleProps> = ({
  company,
  vouchers,
  gstr2bEntries,
  gstr2bResolutions,
  ewayBills = [],
  user,
  onSaveVoucher,
  onSaveGSTR2BEntry,
  onImportGSTR2BEntries,
  onSaveResolution,
  onGenerateEWayBill
}) => {
  const [activeGstTab, setActiveGstTab] = useState<'gstr1' | 'gstr3b' | 'gstr2b_reco'>('gstr1');
  const [returnPeriod, setReturnPeriod] = useState('July 2026');
  const [isFiled, setIsFiled] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Sales Vouchers (Outward Supplies for GSTR-1 & 3B)
  const salesVouchers = vouchers.filter(v => v.voucherType === 'sales');
  const b2bInvoices = salesVouchers.filter(v => Boolean(v.partyGstin));
  const b2csInvoices = salesVouchers.filter(v => !v.partyGstin);

  // Purchase Vouchers (Inward Supplies / Eligible ITC)
  const purchaseVouchers = vouchers.filter(v => v.voucherType === 'purchase');

  // Automated GSTR-2B Reconciliation Summary for Rule 36(4) & Badge Counts
  const recoSnapshot = React.useMemo(
    () =>
      reconcileGSTR2BWithPurchaseRegister({
        vouchers,
        gstr2bEntries,
        resolutions: gstr2bResolutions,
        toleranceAmount: 10,
        returnPeriod
      }),
    [vouchers, gstr2bEntries, gstr2bResolutions, returnPeriod]
  );

  // GSTR-1 Totals
  const totalOutwardTaxable = salesVouchers.reduce((acc, v) => acc + v.subtotal, 0);
  const totalOutwardIGST = salesVouchers.reduce((acc, v) => acc + v.igstTotal, 0);
  const totalOutwardCGST = salesVouchers.reduce((acc, v) => acc + v.cgstTotal, 0);
  const totalOutwardSGST = salesVouchers.reduce((acc, v) => acc + v.sgstTotal, 0);
  const totalOutwardTax = totalOutwardIGST + totalOutwardCGST + totalOutwardSGST;

  // ITC Totals (reflecting Rule 36(4) / Sec 17(5) Eligible ITC when inward vouchers exist)
  const totalItcIGST = purchaseVouchers.reduce((acc, v) => acc + v.igstTotal, 0);
  const totalItcCGST = purchaseVouchers.reduce((acc, v) => acc + v.cgstTotal, 0);
  const totalItcSGST = purchaseVouchers.reduce((acc, v) => acc + v.sgstTotal, 0);
  const totalITC = totalItcIGST + totalItcCGST + totalItcSGST;
  const blocked17_5Total = recoSnapshot.summary.ineligibleITCTotal;

  // GSTR-3B Automated Setoff
  const setoffResult = calculateGSTR3BSetoff(
    { igst: totalOutwardIGST, cgst: totalOutwardCGST, sgst: totalOutwardSGST, cess: 0 },
    { igst: totalItcIGST, cgst: totalItcCGST, sgst: totalItcSGST, cess: 0 }
  );

  const handleSimulateFiling = () => {
    const arn = `AA${company.stateCode}${new Date().getFullYear().toString().slice(-2)}0${Math.floor(1000000 + Math.random() * 8999999)}K`;
    setIsFiled(true);
    storage.logStatutoryFiling(
      {
        form: 'GSTR-3B',
        period: returnPeriod,
        reference: `ARN ${arn}`,
        entityType: 'GST Return',
        entityId: `GSTR3B-${returnPeriod.replace(/\s+/g, '-')}`,
        companyId: company.id,
        action: `Filed GSTR-3B Monthly Return (${returnPeriod})`,
        details: `Self-assessed GSTR-3B submitted for ${company.gstin} (${returnPeriod}). Cash tax payable: ₹${setoffResult.payableInCash.total.toLocaleString('en-IN')}. ARN: ${arn}.`
      },
      user
    );
    setNotice(`GSTR-3B return filed for ${returnPeriod} (ARN: ${arn}). Timestamp sealed in Immutable Audit Trail.`);
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
  };

  const handleExportGSTR3BExcel = () => {
    exportGSTR3BExcel(vouchers, company, returnPeriod, isFiled);
    storage.logStatutoryFiling(
      {
        form: 'GSTR-3B Computation (.xlsx)',
        period: returnPeriod,
        reference: `GSTIN-${company.gstin}`,
        entityType: 'GST Return',
        entityId: `GSTR3B-XLSX-${returnPeriod.replace(/\s+/g, '-')}`,
        companyId: company.id,
        action: `Exported GSTR-3B Liability Workbook (${returnPeriod})`,
        details: `Downloaded GSTR-3B Excel summary for ${returnPeriod}. Net Cash Payable: ₹${setoffResult.payableInCash.total.toLocaleString('en-IN')}.`
      },
      user
    );
    setNotice(`Exported GSTR-3B summary & liability computation for ${returnPeriod} to Excel (.xlsx).`);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleExportGSTR3BCSV = () => {
    exportGSTR3BCSV(vouchers, company, returnPeriod, isFiled);
    storage.logStatutoryFiling(
      {
        form: 'GSTR-3B Summary (.csv)',
        period: returnPeriod,
        reference: `GSTIN-${company.gstin}`,
        entityType: 'GST Return',
        entityId: `GSTR3B-CSV-${returnPeriod.replace(/\s+/g, '-')}`,
        companyId: company.id,
        action: `Exported GSTR-3B Summary CSV (${returnPeriod})`,
        details: `Downloaded GSTR-3B CSV computation for ${returnPeriod}.`
      },
      user
    );
    setNotice(`Exported GSTR-3B summary & liability computation for ${returnPeriod} to CSV.`);
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="space-y-6 pb-12">
      {notice && (
        <div className="p-3 rounded-xl border bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between text-xs font-semibold shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header & Return Period Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Goods and Services Tax (GST) Returns Suite</h2>
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
              GSTIN: {company.gstin}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Automated GSTR-1 JSON Generation, GSTR-3B Tax Offset Matrix, and GSTR-2B ITC Reconciliation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Return Period:</div>
            <select
              value={returnPeriod}
              onChange={(e) => setReturnPeriod(e.target.value)}
              className="text-xs font-semibold py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="July 2026">July 2026 (Due Aug 11 / 20)</option>
              <option value="June 2026">June 2026</option>
              <option value="May 2026">May 2026</option>
              <option value="April 2026">April 2026</option>
            </select>
          </div>

          <button
            id="gst-export-3b-excel-btn"
            onClick={handleExportGSTR3BExcel}
            title={`Export ${returnPeriod} GSTR-3B Summary & Liability to Excel`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition self-end"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>GSTR-3B Excel (.xlsx)</span>
          </button>

          <button
            id="gst-export-3b-csv-btn"
            onClick={handleExportGSTR3BCSV}
            title={`Export ${returnPeriod} GSTR-3B Summary & Liability to CSV`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold shadow-xs transition self-end"
          >
            <FileDown className="w-3.5 h-3.5 text-indigo-400" />
            <span>GSTR-3B CSV</span>
          </button>
        </div>
      </div>

      {/* GST Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveGstTab('gstr1')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeGstTab === 'gstr1' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          GSTR-1 (Outward Supplies Return)
        </button>
        <button
          onClick={() => setActiveGstTab('gstr3b')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeGstTab === 'gstr3b' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          GSTR-3B (Summary & Tax Payment)
        </button>
        <button
          onClick={() => setActiveGstTab('gstr2b_reco')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition flex items-center gap-2 ${
            activeGstTab === 'gstr2b_reco' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <span>GSTR-2B vs Books ITC Reconciliation</span>
          {recoSnapshot.summary.discrepancyCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeGstTab === 'gstr2b_reco'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {recoSnapshot.summary.discrepancyCount} Alerts
            </span>
          )}
        </button>
      </div>

      {/* --- TAB 1: GSTR-1 RETURN GENERATOR --- */}
      {activeGstTab === 'gstr1' && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-xs text-slate-500 font-semibold uppercase">Total Outward Taxable</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">₹{totalOutwardTaxable.toLocaleString('en-IN')}</div>
              <div className="text-[11px] text-slate-400 mt-1">{salesVouchers.length} Total Invoices</div>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-xs text-slate-500 font-semibold uppercase">Total IGST (Inter-State)</div>
              <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">₹{totalOutwardIGST.toLocaleString('en-IN')}</div>
              <div className="text-[11px] text-slate-400 mt-1">Export / Other States</div>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="text-xs text-slate-500 font-semibold uppercase">CGST + SGST (Intra)</div>
              <div className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">₹{(totalOutwardCGST + totalOutwardSGST).toLocaleString('en-IN')}</div>
              <div className="text-[11px] text-slate-400 mt-1">State Code: {company.stateCode}</div>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 font-semibold uppercase">GSTR-1 JSON Status</div>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Ready for Upload
                </div>
              </div>
              <button
                onClick={() => {
                  exportGSTR1JSON(vouchers, company);
                  storage.logStatutoryFiling(
                    {
                      form: 'GSTR-1 JSON',
                      period: returnPeriod,
                      reference: `JSON-${company.gstin}-${returnPeriod.replace(/\s+/g, '')}`,
                      entityType: 'GST Return',
                      entityId: `GSTR1-${returnPeriod.replace(/\s+/g, '-')}`,
                      companyId: company.id,
                      action: `Generated GSTR-1 Portal JSON (${returnPeriod})`,
                      details: `Generated GSTN GSTR-1 JSON payload covering ${b2bInvoices.length} B2B and ${b2csInvoices.length} B2CS invoices (Taxable: ₹${totalOutwardTaxable.toLocaleString('en-IN')}).`
                    },
                    user
                  );
                }}
                className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Portal JSON</span>
              </button>
            </div>
          </div>

          {/* Table 4A: B2B Invoices Section */}
          <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-750 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Table 4A, 4B, 4C, 6B, 6C - B2B Taxable Outward Invoices
                </h3>
                <p className="text-xs text-slate-500">Invoices issued to GST Registered Entities</p>
              </div>
              <span className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                {b2bInvoices.length} Invoices
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-750 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Invoice #</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Recipient GSTIN</th>
                    <th className="py-2.5 px-4">Receiver Name</th>
                    <th className="py-2.5 px-4">POS</th>
                    <th className="py-2.5 px-4 text-right">Taxable Value</th>
                    <th className="py-2.5 px-4 text-right">IGST</th>
                    <th className="py-2.5 px-4 text-right">CGST</th>
                    <th className="py-2.5 px-4 text-right">SGST</th>
                    <th className="py-2.5 px-4 text-right">Invoice Value</th>
                    <th className="py-2.5 px-4 text-right">E-Way Bill</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {b2bInvoices.map(inv => {
                    const linkedEwb =
                      ewayBills.find(e => e.sourceVoucherId === inv.id && e.status !== 'Cancelled') ||
                      ewayBills.find(e => e.sourceVoucherId === inv.id);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-slate-100">{inv.voucherNumber}</td>
                        <td className="py-2.5 px-4 text-slate-500">{inv.date}</td>
                        <td className="py-2.5 px-4 font-mono text-indigo-600 dark:text-indigo-400 font-medium">{inv.partyGstin}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{inv.partyName}</td>
                        <td className="py-2.5 px-4 font-mono">{inv.partyStateCode || company.stateCode}</td>
                        <td className="py-2.5 px-4 text-right">₹{inv.subtotal.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right text-purple-600 dark:text-purple-400 font-medium">₹{inv.igstTotal.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right">₹{inv.cgstTotal.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right">₹{inv.sgstTotal.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-white">₹{inv.grandTotal.toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {linkedEwb && linkedEwb.status !== 'Cancelled' ? (
                            <button
                              type="button"
                              onClick={() => onGenerateEWayBill?.(inv.id)}
                              title={`EWB #${linkedEwb.ewbNo} (${linkedEwb.status})`}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition ${
                                linkedEwb.status === 'Part-A Slip (Pending Part-B)'
                                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                              }`}
                            >
                              <Truck className="w-3 h-3" />
                              <span className="font-mono">#{linkedEwb.ewbNo.slice(-6)}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onGenerateEWayBill?.(inv.id)}
                              title="Auto-fill Form GST EWB-01 Part-A & Part-B from this GSTR-1 invoice"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold transition"
                            >
                              <Truck className="w-3 h-3" />
                              <span>+ Generate EWB</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 12: HSN Summary Section */}
          <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-750">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Table 12 - HSN/SAC Summary of Outward Supplies</h3>
              <p className="text-xs text-slate-500">6-Digit HSN code breakdown with rate-wise tax segregation</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-750 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-2.5 px-4">HSN / SAC</th>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4">UQC</th>
                    <th className="py-2.5 px-4 text-right">Total Qty</th>
                    <th className="py-2.5 px-4 text-right">Total Value</th>
                    <th className="py-2.5 px-4 text-right">Taxable Value</th>
                    <th className="py-2.5 px-4 text-center">Rate</th>
                    <th className="py-2.5 px-4 text-right">IGST</th>
                    <th className="py-2.5 px-4 text-right">CGST+SGST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {salesVouchers.flatMap(v => v.items).map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-slate-100">{item.hsnSac}</td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-300">{item.description}</td>
                      <td className="py-2.5 px-4 text-slate-500">{item.unit || 'OTH'}</td>
                      <td className="py-2.5 px-4 text-right">{item.quantity}</td>
                      <td className="py-2.5 px-4 text-right font-medium">₹{item.totalAmount.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4 text-right">₹{item.taxableValue.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4 text-center">{item.gstRate}%</td>
                      <td className="py-2.5 px-4 text-right text-purple-600 dark:text-purple-400">₹{item.igstAmount.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4 text-right">₹{(item.cgstAmount + item.sgstAmount).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: GSTR-3B COMPUTATION & TAX SETOFF --- */}
      {activeGstTab === 'gstr3b' && (
        <div className="space-y-6">
          
          {/* Table 3.1 & Table 4 Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Table 3.1: Outward Supplies */}
            <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-750 pb-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Table 3.1 - Details of Outward Supplies & Tax Liability</h3>
                <p className="text-xs text-slate-500">Gross tax liability created from sales invoices</p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Total Taxable Value (a):</span>
                  <span className="font-semibold text-slate-900 dark:text-white">₹{totalOutwardTaxable.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Integrated Tax (IGST):</span>
                  <span className="font-semibold text-purple-600 dark:text-purple-400">₹{totalOutwardIGST.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Central Tax (CGST):</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">₹{totalOutwardCGST.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">State / UT Tax (SGST):</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">₹{totalOutwardSGST.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2 font-bold text-sm bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg text-slate-900 dark:text-white">
                  <span>Total Tax Liability:</span>
                  <span>₹{totalOutwardTax.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Table 4: Eligible ITC */}
            <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-750 pb-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Table 4 - Eligible Input Tax Credit (ITC Available)</h3>
                <p className="text-xs text-slate-500">ITC auto-populated from purchase bills & 2B</p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">ITC on All other Inward Supplies (IGST):</span>
                  <span className="font-semibold text-purple-600 dark:text-purple-400">₹{totalItcIGST.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">ITC on Central Tax (CGST):</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">₹{totalItcCGST.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">ITC on State / UT Tax (SGST):</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">₹{totalItcSGST.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 text-amber-600 dark:text-amber-400">
                  <span>Less: Ineligible ITC u/s 17(5) / Deferred:</span>
                  <span>₹{(blocked17_5Total + recoSnapshot.summary.deferredITCTotal).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2 font-bold text-sm bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 p-2.5 rounded-lg">
                  <span>Net Eligible ITC (Books / 2B Compliant):</span>
                  <span>₹{Math.max(0, totalITC - blocked17_5Total).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

          </div>

          {/* Table 6.1: Automated ITC Offset & Cash Payment Matrix */}
          <div className="bg-white dark:bg-slate-850 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-750 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Table 6.1 - Payment of Tax (ITC Set-Off Optimization)</h3>
                <p className="text-xs text-slate-500">IGST credit priority rule: IGST liability &rarr; CGST liability &rarr; SGST liability ({returnPeriod})</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleExportGSTR3BExcel}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel</span>
                </button>
                <button
                  onClick={handleExportGSTR3BCSV}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold shadow-xs transition"
                >
                  <FileDown className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Export CSV</span>
                </button>
                {isFiled ? (
                  <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1.5">
                    <Check className="w-4 h-4" /> GSTR-3B Filed Successfully
                  </span>
                ) : (
                  <button
                    onClick={handleSimulateFiling}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
                  >
                    Generate PMT-06 & File GSTR-3B
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Tax Head</th>
                    <th className="py-2.5 px-4 text-right">Tax Liability (₹)</th>
                    <th className="py-2.5 px-4 text-right">Paid Through ITC (₹)</th>
                    <th className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-white">Tax Payable in Cash (₹)</th>
                    <th className="py-2.5 px-4 text-right">Closing ITC Balance (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-3 px-4 font-semibold text-purple-600 dark:text-purple-400">Integrated Tax (IGST)</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardIGST.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardIGST - setoffResult.payableInCash.igst).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{setoffResult.payableInCash.igst.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-slate-500">₹{setoffResult.closingITCBalance.igst.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-blue-600 dark:text-blue-400">Central Tax (CGST)</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardCGST.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardCGST - setoffResult.payableInCash.cgst).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{setoffResult.payableInCash.cgst.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-slate-500">₹{setoffResult.closingITCBalance.cgst.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-blue-600 dark:text-blue-400">State / UT Tax (SGST)</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardSGST.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardSGST - setoffResult.payableInCash.sgst).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{setoffResult.payableInCash.sgst.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-slate-500">₹{setoffResult.closingITCBalance.sgst.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold text-sm">
                    <td className="py-3 px-4 text-slate-900 dark:text-white">Total Net Cash Challan Amount</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardTax.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardTax - setoffResult.payableInCash.total).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-indigo-600 dark:text-indigo-400">₹{setoffResult.payableInCash.total.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{setoffResult.closingITCBalance.total.toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 3: GSTR-2B VS BOOKS RECONCILIATION --- */}
      {activeGstTab === 'gstr2b_reco' && (
        <GSTR2BReconciliationModule
          company={company}
          vouchers={vouchers}
          gstr2bEntries={gstr2bEntries}
          resolutions={gstr2bResolutions}
          returnPeriod={returnPeriod}
          user={user}
          onSaveVoucher={onSaveVoucher}
          onSaveGSTR2BEntry={onSaveGSTR2BEntry}
          onImportGSTR2BEntries={onImportGSTR2BEntries}
          onSaveResolution={onSaveResolution}
          onNotify={(msg) => {
            setNotice(msg);
            setTimeout(() => setNotice(null), 5000);
          }}
        />
      )}
    </div>
  );
};
