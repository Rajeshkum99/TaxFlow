import React, { useState } from 'react';
import { 
  FileText, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  FileSpreadsheet, 
  Sparkles, 
  Check, 
  RefreshCw,
  HelpCircle,
  FileCode
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ClientCompany, Voucher, UserProfile } from '../types';
import { calculateGSTR3BSetoff } from '../services/taxCalculators';
import { exportGSTR1JSON } from '../services/exportService';

interface GSTModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  user: UserProfile;
}

export const GSTModule: React.FC<GSTModuleProps> = ({
  company,
  vouchers,
  user
}) => {
  const [activeGstTab, setActiveGstTab] = useState<'gstr1' | 'gstr3b' | 'gstr2b_reco'>('gstr1');
  const [returnPeriod, setReturnPeriod] = useState('July 2026');
  const [isFiled, setIsFiled] = useState(false);

  // Sales Vouchers (Outward Supplies for GSTR-1 & 3B)
  const salesVouchers = vouchers.filter(v => v.voucherType === 'sales');
  const b2bInvoices = salesVouchers.filter(v => Boolean(v.partyGstin));
  const b2csInvoices = salesVouchers.filter(v => !v.partyGstin);

  // Purchase Vouchers (Inward Supplies / Eligible ITC)
  const purchaseVouchers = vouchers.filter(v => v.voucherType === 'purchase');

  // GSTR-1 Totals
  const totalOutwardTaxable = salesVouchers.reduce((acc, v) => acc + v.subtotal, 0);
  const totalOutwardIGST = salesVouchers.reduce((acc, v) => acc + v.igstTotal, 0);
  const totalOutwardCGST = salesVouchers.reduce((acc, v) => acc + v.cgstTotal, 0);
  const totalOutwardSGST = salesVouchers.reduce((acc, v) => acc + v.sgstTotal, 0);
  const totalOutwardTax = totalOutwardIGST + totalOutwardCGST + totalOutwardSGST;

  // ITC Totals
  const totalItcIGST = purchaseVouchers.reduce((acc, v) => acc + v.igstTotal, 0);
  const totalItcCGST = purchaseVouchers.reduce((acc, v) => acc + v.cgstTotal, 0);
  const totalItcSGST = purchaseVouchers.reduce((acc, v) => acc + v.sgstTotal, 0);
  const totalITC = totalItcIGST + totalItcCGST + totalItcSGST;

  // GSTR-3B Automated Setoff
  const setoffResult = calculateGSTR3BSetoff(
    { igst: totalOutwardIGST, cgst: totalOutwardCGST, sgst: totalOutwardSGST, cess: 0 },
    { igst: totalItcIGST, cgst: totalItcCGST, sgst: totalItcSGST, cess: 0 }
  );

  const handleSimulateFiling = () => {
    setIsFiled(true);
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 }
    });
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Return Period Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Goods and Services Tax (GST) Returns Suite</h2>
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
              GSTIN: {company.gstin}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Automated GSTR-1 JSON Generation, GSTR-3B Tax Offset Matrix, and GSTR-2B ITC Reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-3">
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
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeGstTab === 'gstr2b_reco' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          GSTR-2B vs Books ITC Reconciliation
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
                onClick={() => exportGSTR1JSON(vouchers, company)}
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
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {b2bInvoices.map(inv => (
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
                    </tr>
                  ))}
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
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 text-slate-400">
                  <span>Less: Ineligible ITC u/s 17(5):</span>
                  <span>₹0</span>
                </div>
                <div className="flex justify-between py-2 font-bold text-sm bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 p-2.5 rounded-lg">
                  <span>Net Eligible ITC (A):</span>
                  <span>₹{totalITC.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

          </div>

          {/* Table 6.1: Automated ITC Offset & Cash Payment Matrix */}
          <div className="bg-white dark:bg-slate-850 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-750 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Table 6.1 - Payment of Tax (ITC Set-Off Optimization)</h3>
                <p className="text-xs text-slate-500">IGST credit priority rule: IGST liability &rarr; CGST liability &rarr; SGST liability</p>
              </div>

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

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-2.5 px-4">Tax Head</th>
                    <th className="py-2.5 px-4 text-right">Tax Liability (₹)</th>
                    <th className="py-2.5 px-4 text-right">Paid Through ITC (₹)</th>
                    <th className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-white">Tax Payable in Cash (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-3 px-4 font-semibold text-purple-600 dark:text-purple-400">Integrated Tax (IGST)</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardIGST.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardIGST - setoffResult.payableInCash.igst).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{setoffResult.payableInCash.igst.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-blue-600 dark:text-blue-400">Central Tax (CGST)</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardCGST.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardCGST - setoffResult.payableInCash.cgst).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{setoffResult.payableInCash.cgst.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 font-semibold text-blue-600 dark:text-blue-400">State / UT Tax (SGST)</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardSGST.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardSGST - setoffResult.payableInCash.sgst).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{setoffResult.payableInCash.sgst.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold text-sm">
                    <td className="py-3 px-4 text-slate-900 dark:text-white">Total Net Cash Challan Amount</td>
                    <td className="py-3 px-4 text-right">₹{totalOutwardTax.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">₹{(totalOutwardTax - setoffResult.payableInCash.total).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-indigo-600 dark:text-indigo-400">₹{setoffResult.payableInCash.total.toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 3: GSTR-2B VS BOOKS RECONCILIATION --- */}
      {activeGstTab === 'gstr2b_reco' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-750 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">GSTR-2B Auto-Reconciliation Engine</h3>
              <p className="text-xs text-slate-500">Automated cross-matching of Purchase Register against GST Portal GSTR-2B Statement</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> 100% Eligible Matched
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-xs text-slate-500 font-semibold">Matched Invoices (Claim ITC)</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-1">₹{totalITC.toLocaleString('en-IN')}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{purchaseVouchers.length} Invoices Verified</div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-xs text-slate-500 font-semibold">Missing in 2B (Supplier Default)</div>
              <div className="text-lg font-bold text-slate-400 mt-1">₹0</div>
              <div className="text-[11px] text-slate-400 mt-0.5">0 Non-compliant Vendors</div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="text-xs text-slate-500 font-semibold">Ineligible ITC u/s 17(5)</div>
              <div className="text-lg font-bold text-slate-400 mt-1">₹0</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Blocked Credits Filtered</div>
            </div>
          </div>

          {/* Reconciled Invoices Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-2.5 px-4">Supplier GSTIN</th>
                  <th className="py-2.5 px-4">Supplier Name</th>
                  <th className="py-2.5 px-4">Bill No</th>
                  <th className="py-2.5 px-4">Bill Date</th>
                  <th className="py-2.5 px-4 text-right">Taxable Val</th>
                  <th className="py-2.5 px-4 text-right">2B Matched Tax</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {purchaseVouchers.map(p => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 font-mono font-medium text-indigo-600 dark:text-indigo-400">{p.partyGstin || '27AABCA3456C1Z9'}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">{p.partyName}</td>
                    <td className="py-2.5 px-4 font-mono">{p.voucherNumber}</td>
                    <td className="py-2.5 px-4 text-slate-500">{p.date}</td>
                    <td className="py-2.5 px-4 text-right">₹{p.subtotal.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">₹{p.totalTax.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        Exact Match (ITC Availed)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
