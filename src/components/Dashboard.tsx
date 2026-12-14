import React from 'react';
import { 
  TrendingUp, 
  Receipt, 
  Scale, 
  Calculator, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ArrowUpRight, 
  Sparkles, 
  FileText,
  ShieldCheck,
  ChevronRight,
  Plus,
  ArrowRight,
  AlertCircle,
  FileCheck2,
  FileDown,
  FileSpreadsheet,
  Mail
} from 'lucide-react';
import { ClientCompany, Voucher, TDSRecord, AccountLedger, ComplianceDeadline, AuditLog, UserProfile } from '../types';
import { exportAuditLogsPDF, exportAuditLogsCSV } from '../services/exportService';

interface DashboardProps {
  company: ClientCompany;
  vouchers: Voucher[];
  ledgers: AccountLedger[];
  tdsRecords: TDSRecord[];
  deadlines: ComplianceDeadline[];
  auditLogs: AuditLog[];
  user: UserProfile;
  onNavigate: (tab: string) => void;
  onCreateVoucher: () => void;
  onOpenAdvisor: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  company,
  vouchers,
  ledgers,
  tdsRecords,
  deadlines,
  auditLogs,
  user,
  onNavigate,
  onCreateVoucher,
  onOpenAdvisor
}) => {
  // Aggregate Calculations
  const salesVouchers = vouchers.filter(v => v.voucherType === 'sales');
  const purchaseVouchers = vouchers.filter(v => v.voucherType === 'purchase');
  
  const totalRevenue = salesVouchers.reduce((acc, v) => acc + v.subtotal, 0);
  const totalOutputGST = salesVouchers.reduce((acc, v) => acc + v.totalTax, 0);
  const totalInputITC = purchaseVouchers.reduce((acc, v) => acc + v.totalTax, 0);
  const netGstPayable = Math.max(0, totalOutputGST - totalInputITC);

  const totalTdsDeducted = tdsRecords.reduce((acc, t) => acc + t.totalTdsDeducted, 0);
  const unverifiedPanTdsCount = tdsRecords.filter(t => !t.isPanValid).length;

  const urgentDeadlines = deadlines.filter(d => d.status === 'due_soon' || d.status === 'upcoming').slice(0, 4);

  return (
    <div className="space-y-4 pb-8">
      {/* Top Banner / Entity Header Card */}
      <div className="bg-slate-900 text-white rounded p-4 border border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              {company.constitution}
            </span>
            <span className="text-[11px] text-slate-400 font-mono">GSTIN: {company.gstin}</span>
            <span className="text-[11px] text-slate-400 font-mono">PAN: {company.pan}</span>
            <span className="text-[11px] text-slate-400">• State: {company.stateCode} ({company.state})</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-white">{company.name}</h1>
            <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-emerald-950 border border-emerald-800 text-emerald-400">
              {company.eInvoicingApplicable ? 'e-Invoice Rule 48(4)' : 'Standard Filing'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            FY: <strong className="text-slate-200">{company.financialYear}</strong> | AY: <strong className="text-slate-200">{company.assessmentYear}</strong> | Default Regime: <strong className="text-indigo-300">Sec 115BAC (New)</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            id="dashboard-gmail-hub-btn"
            onClick={() => onNavigate('gmail')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-600/90 hover:bg-red-500 text-white font-semibold text-xs transition shadow-xs"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Gmail Hub</span>
          </button>
          <button
            id="dashboard-new-invoice-btn"
            onClick={onCreateVoucher}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Voucher</span>
          </button>
          <button
            id="dashboard-ai-copilot-btn"
            onClick={onOpenAdvisor}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Tax Advisory</span>
          </button>
        </div>
      </div>

      {/* High Density Metric Summary Cards (4-Grid Strip) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* Metric 1: GST Filing */}
        <div className="bg-white dark:bg-slate-850 p-3 border border-slate-200 dark:border-slate-800 rounded shadow-xs">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-tight">GST Filing (Month)</span>
            <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-[9px] px-1.5 py-0.2 rounded font-bold">
              94% Ready
            </span>
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            ₹{netGstPayable.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 flex justify-between mt-1">
            <span>Out: ₹{totalOutputGST.toLocaleString('en-IN')}</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">ITC: ₹{totalInputITC.toLocaleString('en-IN')}</span>
          </div>
          <div className="mt-2 w-full bg-slate-100 dark:bg-slate-750 h-1 rounded-full overflow-hidden">
            <div className="bg-emerald-500 h-full w-[94%]" />
          </div>
        </div>

        {/* Metric 2: TDS Liabilities */}
        <div className="bg-white dark:bg-slate-850 p-3 border border-slate-200 dark:border-slate-800 rounded shadow-xs">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-tight">TDS Liabilities (Q2)</span>
            <span className="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 text-[9px] px-1.5 py-0.2 rounded font-bold">
              Challan 281
            </span>
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            ₹{totalTdsDeducted.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 flex justify-between mt-1">
            <span>{tdsRecords.length} Deductions</span>
            <span className={unverifiedPanTdsCount > 0 ? 'text-amber-600 font-medium' : 'text-emerald-600 font-medium'}>
              {unverifiedPanTdsCount > 0 ? `${unverifiedPanTdsCount} 206AA Flag` : '100% Valid PAN'}
            </span>
          </div>
          <div className="mt-2 w-full bg-slate-100 dark:bg-slate-750 h-1 rounded-full overflow-hidden">
            <div className="bg-amber-400 h-full w-[65%]" />
          </div>
        </div>

        {/* Metric 3: Gross Turnover */}
        <div className="bg-white dark:bg-slate-850 p-3 border border-slate-200 dark:border-slate-800 rounded shadow-xs">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-tight">Gross Turnover (YTD)</span>
            <span className="text-indigo-600 dark:text-indigo-400 text-[10px] font-bold flex items-center">
              <TrendingUp className="w-3 h-3 mr-0.5" /> +12.4%
            </span>
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 flex justify-between mt-1">
            <span>{salesVouchers.length} Sales Invoices</span>
            <span>FY 2025-26</span>
          </div>
          <div className="mt-2 w-full bg-slate-100 dark:bg-slate-750 h-1 rounded-full overflow-hidden">
            <div className="bg-indigo-500 h-full w-[80%]" />
          </div>
        </div>

        {/* Metric 4: Upcoming Deadlines (Rose Accent Highlight) */}
        <div className="bg-white dark:bg-slate-850 p-3 border border-slate-200 dark:border-slate-800 border-l-4 border-l-rose-500 rounded shadow-xs">
          <div className="flex justify-between items-start">
            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-tight">Statutory Due Dates</span>
            <span className="bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-[9px] px-1.5 py-0.2 rounded font-bold">
              Urgent
            </span>
          </div>
          <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
            2 Due in 48h
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono truncate">
            GSTR-3B: 20th Oct • TDS: 7th
          </div>
          <div className="mt-2 w-full bg-slate-100 dark:bg-slate-750 h-1 rounded-full overflow-hidden">
            <div className="bg-rose-500 h-full w-full" />
          </div>
        </div>

      </div>

      {/* Main Grid: Left 2 Cols (Data & Filings) | Right 1 Col (Gazette Bulletin & Automation Logic) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Statutory Filing Progress Tracker */}
          <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded shadow-xs p-3">
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight">Client Statutory Filing Tracker</h3>
              </div>
              <span className="text-[10px] text-slate-400">Quarter: Q2 FY 2025-26</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[10px] font-bold text-slate-500 uppercase border-b border-slate-100 dark:border-slate-800">
                    <th className="pb-1.5">Form / Return</th>
                    <th className="pb-1.5">Authority</th>
                    <th className="pb-1.5">Due Date</th>
                    <th className="pb-1.5">Liability / Amount</th>
                    <th className="pb-1.5">Status</th>
                    <th className="pb-1.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-[11px]">
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 font-semibold text-slate-900 dark:text-slate-100">GSTR-1 (Outward Supplies)</td>
                    <td className="py-2 text-slate-500 font-mono text-[10px]">CBIC</td>
                    <td className="py-2 font-mono text-slate-600 dark:text-slate-300">11 Oct 2025</td>
                    <td className="py-2 font-mono text-slate-800 dark:text-slate-200">₹{totalOutputGST.toLocaleString('en-IN')}</td>
                    <td className="py-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60">
                        ● FILED
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <button onClick={() => onNavigate('gst')} className="text-indigo-600 hover:text-indigo-500 text-[10px] font-bold">View JSON</button>
                    </td>
                  </tr>

                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 font-semibold text-slate-900 dark:text-slate-100">GSTR-3B (Summary & Tax)</td>
                    <td className="py-2 text-slate-500 font-mono text-[10px]">CBIC</td>
                    <td className="py-2 font-mono text-rose-600 dark:text-rose-400 font-bold">20 Oct 2025</td>
                    <td className="py-2 font-mono text-slate-800 dark:text-slate-200">₹{netGstPayable.toLocaleString('en-IN')}</td>
                    <td className="py-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
                        ● PENDING
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <button onClick={() => onNavigate('gst')} className="text-indigo-600 hover:text-indigo-500 text-[10px] font-bold">Offset ITC</button>
                    </td>
                  </tr>

                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 font-semibold text-slate-900 dark:text-slate-100">TDS Challan 281 Deposit</td>
                    <td className="py-2 text-slate-500 font-mono text-[10px]">CBDT</td>
                    <td className="py-2 font-mono text-slate-600 dark:text-slate-300">07 Nov 2025</td>
                    <td className="py-2 font-mono text-slate-800 dark:text-slate-200">₹{totalTdsDeducted.toLocaleString('en-IN')}</td>
                    <td className="py-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/60">
                        ● PROCESSING
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <button onClick={() => onNavigate('tds')} className="text-indigo-600 hover:text-indigo-500 text-[10px] font-bold">Generate</button>
                    </td>
                  </tr>

                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 font-semibold text-slate-900 dark:text-slate-100">Form 26Q (Quarterly TDS)</td>
                    <td className="py-2 text-slate-500 font-mono text-[10px]">CBDT</td>
                    <td className="py-2 font-mono text-slate-600 dark:text-slate-300">31 Oct 2025</td>
                    <td className="py-2 font-mono text-slate-800 dark:text-slate-200">₹{totalTdsDeducted.toLocaleString('en-IN')}</td>
                    <td className="py-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                        ○ NOT STARTED
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <button onClick={() => onNavigate('tds')} className="text-indigo-600 hover:text-indigo-500 text-[10px] font-bold">Prepare FVU</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Filing & Operations Modules Navigation (Compact Strip) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <button
              onClick={() => onNavigate('accounting')}
              className="p-3 rounded bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition text-left group shadow-xs"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-6 h-6 rounded bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Receipt className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 group-hover:underline">Open →</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Books & Ledgers</div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Vouchers & Trial Balance</p>
            </button>

            <button
              onClick={() => onNavigate('payroll')}
              className="p-3 rounded bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition text-left group shadow-xs"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-6 h-6 rounded bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 group-hover:underline">Open →</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Payroll & Timeclock</div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">EPF, ESIC, PT & Live Punches</p>
            </button>

            <button
              onClick={() => onNavigate('gst')}
              className="p-3 rounded bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition text-left group shadow-xs"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-6 h-6 rounded bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 group-hover:underline">Open →</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">GSTR-1 & 3B Filing</div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Payload generation & ITC</p>
            </button>

            <button
              onClick={() => onNavigate('tds')}
              className="p-3 rounded bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition text-left group shadow-xs"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-6 h-6 rounded bg-amber-50 dark:bg-amber-950 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Scale className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 group-hover:underline">Open →</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Form 26Q / 24Q TDS</div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Challan 281 & Sec 206AA</p>
            </button>

            <button
              onClick={() => onNavigate('api')}
              className="p-3 rounded bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 transition text-left group shadow-xs"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-6 h-6 rounded bg-purple-50 dark:bg-purple-950 flex items-center justify-center text-purple-600 dark:text-purple-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 group-hover:underline">Open →</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">API & ERP Gateway</div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Tally, Biometric & Hooks</p>
            </button>
          </div>

          {/* Recent Vouchers High Density Table */}
          <div className="bg-white dark:bg-slate-850 rounded border border-slate-200 dark:border-slate-800 p-3 shadow-xs">
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight">Recent Financial Transactions</h3>
              <button
                onClick={() => onNavigate('accounting')}
                className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                All Vouchers <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase">
                    <th className="pb-1.5">Voucher #</th>
                    <th className="pb-1.5">Date</th>
                    <th className="pb-1.5">Party / Ledger</th>
                    <th className="pb-1.5">Type</th>
                    <th className="pb-1.5 text-right">Taxable Val</th>
                    <th className="pb-1.5 text-right">Grand Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-[11px]">
                  {vouchers.slice(0, 5).map(v => (
                    <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2 font-mono font-semibold text-slate-900 dark:text-slate-100">{v.voucherNumber}</td>
                      <td className="py-2 text-slate-500 font-mono text-[10px]">{v.date}</td>
                      <td className="py-2 font-medium text-slate-800 dark:text-slate-200 max-w-[160px] truncate">{v.partyName}</td>
                      <td className="py-2">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                          v.voucherType === 'sales' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                          v.voucherType === 'purchase' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                          'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {v.voucherType}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono text-slate-600 dark:text-slate-300">₹{v.subtotal.toLocaleString('en-IN')}</td>
                      <td className="py-2 text-right font-mono font-bold text-slate-900 dark:text-white">₹{v.grandTotal.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Right 1 Column: Dark Gazette Bulletin, Automated Reporting Logic, and Audit Log */}
        <div className="space-y-3.5">
          
          {/* High Density Dark Bulletin Card */}
          <div className="bg-indigo-900 text-white rounded p-3.5 shadow-xs border border-indigo-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-300">Latest Gazette Bulletin</span>
              <span className="bg-amber-500 text-white text-[8px] px-1.5 py-0.2 rounded font-bold uppercase">URGENT</span>
            </div>
            <h4 className="text-xs font-bold text-white leading-tight">
              CBIC Circular 214/08/2025: Section 16(4) Time-Limit Extension
            </h4>
            <p className="text-[10px] text-indigo-200 mt-1 leading-snug">
              Time limit for claiming ITC for previous FY relaxed up to 30th November. Direct impact on input tax reconciliation.
            </p>
            <div className="mt-2.5 pt-2 border-t border-indigo-800/80 flex items-center justify-between">
              <button
                onClick={() => onNavigate('govtreleases')}
                className="text-[10px] text-indigo-200 hover:text-white font-bold flex items-center gap-1"
              >
                <span>Read Circular</span>
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                onClick={onOpenAdvisor}
                className="px-2 py-1 bg-white text-indigo-900 hover:bg-indigo-50 rounded text-[10px] font-bold transition shadow-xs"
              >
                Analyze Impact
              </button>
            </div>
          </div>

          {/* Automated Reporting Logic Box */}
          <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight">Automated Reporting Engine</h4>
              </div>
              <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.2 rounded">
                LIVE
              </span>
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="flex items-start gap-2">
                <div className="w-4 h-4 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 rounded flex items-center justify-center text-[9px] font-bold mt-0.5 shrink-0">
                  ✓
                </div>
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">GSTR-1 JSON Auto-Compiler</div>
                  <div className="text-[9px] text-slate-400">Tables B2B, B2CL, B2CS & HSN Summary synchronized</div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <div className="w-4 h-4 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 rounded flex items-center justify-center text-[9px] font-bold mt-0.5 shrink-0">
                  ✓
                </div>
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">Rule 36(4) ITC Reconciliation</div>
                  <div className="text-[9px] text-slate-400">GSTR-2B vs Purchase Register 100% matched</div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <div className="w-4 h-4 bg-indigo-100 dark:bg-indigo-950 text-indigo-600 rounded flex items-center justify-center text-[9px] font-bold mt-0.5 shrink-0">
                  ⚡
                </div>
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">Section 115BAC Auto-Optimizer</div>
                  <div className="text-[9px] text-slate-400">Calculates ₹75k Standard Deduction vs 80C/80D slabs</div>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[9px] text-slate-500">
              <span>Cloud Sync Hub</span>
              <span className="text-emerald-600 font-bold">● Protected AES-256</span>
            </div>
          </div>

          {/* Cloud Audit Trail */}
          <div className="bg-white dark:bg-slate-850 rounded border border-slate-200 dark:border-slate-800 p-3 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight">Audit Trail & Team Activity</h4>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => exportAuditLogsPDF(auditLogs, company)}
                  title="Download Audit Log PDF"
                  className="flex items-center gap-1 px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 rounded text-[9px] font-bold transition border border-indigo-200 dark:border-indigo-850"
                >
                  <FileDown className="w-2.5 h-2.5" />
                  <span>PDF</span>
                </button>
                <button
                  onClick={() => exportAuditLogsCSV(auditLogs, company)}
                  title="Download Audit Log CSV"
                  className="flex items-center gap-1 px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 rounded text-[9px] font-bold transition border border-emerald-200 dark:border-emerald-850"
                >
                  <FileSpreadsheet className="w-2.5 h-2.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {auditLogs.slice(0, 4).map(log => (
                <div key={log.id} className="text-xs pb-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between text-slate-500 text-[10px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{log.userName}</span>
                    <span className="font-mono">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="text-[11px] text-slate-800 dark:text-slate-200 mt-0.5 truncate">{log.action}</div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

