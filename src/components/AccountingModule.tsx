import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  FileDown, 
  Receipt, 
  Trash2, 
  Sparkles, 
  CheckCircle2, 
  FileText, 
  Layers, 
  BookOpen,
  ArrowRightLeft,
  X,
  CreditCard,
  Building,
  FileSpreadsheet,
  Pencil
} from 'lucide-react';
import { Voucher, VoucherType, InvoiceItem, ClientCompany, AccountLedger, UserProfile } from '../types';
import { calculateGST, calculateTDS } from '../services/taxCalculators';
import { 
  exportInvoicePDF, 
  exportFinancialsExcel,
  exportTrialBalancePDF,
  exportTrialBalanceExcel,
  exportTrialBalanceCSV,
  exportProfitAndLossPDF,
  exportProfitAndLossExcel,
  exportProfitAndLossCSV,
  exportBalanceSheetPDF,
  exportBalanceSheetExcel,
  exportBalanceSheetCSV,
  exportFinancialStatementsPackagePDF,
  exportFinancialStatementsPackageExcel,
  exportLedgersCSV,
  exportLedgersPDF,
  exportVouchersCSV
} from '../services/exportService';
import { generateFinancialStatements } from '../services/financialStatements';
import { FinancialStatementGenerator } from './FinancialStatementGenerator';

interface AccountingModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  ledgers: AccountLedger[];
  user: UserProfile;
  onSaveVoucher: (voucher: Voucher) => void;
  onDeleteVoucher: (id: string) => void;
  onSaveLedger: (ledger: AccountLedger) => void;
}

export const AccountingModule: React.FC<AccountingModuleProps> = ({
  company,
  vouchers,
  ledgers,
  user,
  onSaveVoucher,
  onDeleteVoucher,
  onSaveLedger
}) => {
  const [subTab, setSubTab] = useState<'vouchers' | 'ledgers' | 'statements' | 'trialbalance' | 'pnl' | 'balancesheet'>('vouchers');
  const [statementPreviewTab, setStatementPreviewTab] = useState<'balancesheet' | 'pnl' | 'trialbalance'>('balancesheet');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  
  // Voucher Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isClassifyingAI, setIsClassifyingAI] = useState(false);
  
  // Voucher Form State
  const [voucherType, setVoucherType] = useState<VoucherType>('sales');
  const [voucherNumber, setVoucherNumber] = useState(`INV/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`);
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().split('T')[0]);
  const [partyName, setPartyName] = useState('');
  const [partyGstin, setPartyGstin] = useState('');
  const [partyPan, setPartyPan] = useState('');
  const [partyState, setPartyState] = useState(company.state);
  const [partyStateCode, setPartyStateCode] = useState(company.stateCode);
  const [narration, setNarration] = useState('');
  const [debitAccount, setDebitAccount] = useState('Sundry Debtors');
  const [creditAccount, setCreditAccount] = useState('Software Development & SaaS Revenue');

  // TDS on Voucher
  const [tdsApplicable, setTdsApplicable] = useState(false);
  const [tdsSection, setTdsSection] = useState('194J');

  // Line items
  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: 'item-1',
      description: 'Cloud Consulting & Architecture Services',
      hsnSac: '998314',
      quantity: 1,
      unit: 'Month',
      rate: 150000,
      discount: 0,
      taxableValue: 150000,
      gstRate: 18,
      cgstAmount: 13500,
      sgstAmount: 13500,
      igstAmount: 0,
      cessAmount: 0,
      totalAmount: 177000
    }
  ]);

  const isInterState = partyStateCode !== company.stateCode;

  const handleRecalculateItem = (index: number, updatedFields: Partial<InvoiceItem>) => {
    const updated = [...items];
    const current = { ...updated[index], ...updatedFields };
    
    const gstRes = calculateGST(
      current.gstRate,
      current.quantity,
      current.rate,
      current.discount,
      isInterState
    );

    updated[index] = {
      ...current,
      taxableValue: gstRes.taxableValue,
      cgstAmount: gstRes.cgstAmount,
      sgstAmount: gstRes.sgstAmount,
      igstAmount: gstRes.igstAmount,
      totalAmount: gstRes.grandTotal
    };

    setItems(updated);
  };

  const handleAddItem = () => {
    const newItem: InvoiceItem = {
      id: 'item-' + Date.now(),
      description: '',
      hsnSac: '998313',
      quantity: 1,
      unit: 'Unit',
      rate: 10000,
      discount: 0,
      taxableValue: 10000,
      gstRate: 18,
      cgstAmount: isInterState ? 0 : 900,
      sgstAmount: isInterState ? 0 : 900,
      igstAmount: isInterState ? 1800 : 0,
      cessAmount: 0,
      totalAmount: 11800
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, idx) => idx !== index));
    }
  };

  // AI Classification Trigger
  const handleAIClassifyFirstItem = async () => {
    const firstItem = items[0];
    if (!firstItem || !firstItem.description) return;
    
    setIsClassifyingAI(true);
    try {
      const res = await fetch('/api/gemini/classify-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: firstItem.description,
          amount: firstItem.rate,
          isInterState
        })
      });
      const data = await res.json();
      if (data.hsnSac) {
        handleRecalculateItem(0, {
          hsnSac: data.hsnSac,
          gstRate: data.gstRate || 18
        });
        if (data.tdsSection && data.tdsSection !== 'None') {
          setTdsApplicable(true);
          setTdsSection(data.tdsSection);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsClassifyingAI(false);
    }
  };

  // Totals calculations
  const subtotal = items.reduce((acc, itm) => acc + itm.taxableValue, 0);
  const cgstTotal = items.reduce((acc, itm) => acc + itm.cgstAmount, 0);
  const sgstTotal = items.reduce((acc, itm) => acc + itm.sgstAmount, 0);
  const igstTotal = items.reduce((acc, itm) => acc + itm.igstAmount, 0);
  const totalTax = cgstTotal + sgstTotal + igstTotal;
  const grandTotal = subtotal + totalTax;

  let tdsAmount = 0;
  let tdsRate = 0;
  if (tdsApplicable) {
    const tdsRes = calculateTDS(subtotal, tdsSection, partyPan || 'AABCA1234F');
    tdsAmount = tdsRes.tdsAmount;
    tdsRate = tdsRes.tdsRate;
  }
  const netPayableReceivable = grandTotal - tdsAmount;

  const openNewVoucherModal = () => {
    setEditingVoucher(null);
    setFormError(null);
    setVoucherType('sales');
    setVoucherNumber(`INV/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`);
    setVoucherDate(new Date().toISOString().split('T')[0]);
    setPartyName('');
    setPartyGstin('');
    setPartyPan('');
    setPartyState(company.state);
    setPartyStateCode(company.stateCode);
    setNarration('');
    setDebitAccount('Sundry Debtors');
    setCreditAccount('Software Development & SaaS Revenue');
    setTdsApplicable(false);
    setTdsSection('194J');
    setItems([
      {
        id: 'item-1',
        description: 'Cloud Consulting & Architecture Services',
        hsnSac: '998314',
        quantity: 1,
        unit: 'Month',
        rate: 150000,
        discount: 0,
        taxableValue: 150000,
        gstRate: 18,
        cgstAmount: 13500,
        sgstAmount: 13500,
        igstAmount: 0,
        cessAmount: 0,
        totalAmount: 177000
      }
    ]);
    setIsModalOpen(true);
  };

  const openEditVoucherModal = (v: Voucher) => {
    setEditingVoucher(v);
    setFormError(null);
    setVoucherType(v.voucherType);
    setVoucherNumber(v.voucherNumber);
    setVoucherDate(v.date);
    setPartyName(v.partyName);
    setPartyGstin(v.partyGstin || '');
    setPartyPan(v.partyPan || '');
    setPartyState(v.partyState || company.state);
    setPartyStateCode(v.partyStateCode || company.stateCode);
    setNarration(v.narration || '');
    setDebitAccount(v.debitAccount);
    setCreditAccount(v.creditAccount);
    setTdsApplicable(Boolean(v.tdsApplicable));
    setTdsSection(v.tdsSection || '194J');
    setItems(v.items && v.items.length > 0 ? v.items.map(i => ({ ...i })) : items);
    setIsModalOpen(true);
  };

  const handleSubmitVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim()) {
      setFormError('Please enter party / customer name.');
      return;
    }

    const voucherPayload: Voucher = {
      id: editingVoucher ? editingVoucher.id : 'vch-' + Date.now(),
      companyId: company.id,
      voucherNumber,
      voucherType,
      date: voucherDate,
      partyName: partyName.trim(),
      partyGstin,
      partyPan,
      partyState,
      partyStateCode,
      isInterState,
      items,
      subtotal,
      totalTax,
      cgstTotal,
      sgstTotal,
      igstTotal,
      cessTotal: 0,
      grandTotal,
      tdsApplicable,
      tdsSection: tdsApplicable ? tdsSection : undefined,
      tdsRate: tdsApplicable ? tdsRate : undefined,
      tdsAmount: tdsApplicable ? tdsAmount : undefined,
      netPayableReceivable,
      debitAccount,
      creditAccount,
      narration: narration || `${voucherType.toUpperCase()} voucher for ${partyName.trim()}`,
      status: editingVoucher?.status || 'posted',
      itcEligibility: voucherType === 'purchase' ? (editingVoucher?.itcEligibility || 'eligible') : undefined,
      createdAt: editingVoucher ? editingVoucher.createdAt : new Date().toISOString(),
      createdBy: editingVoucher ? editingVoucher.createdBy : user.name
    };

    onSaveVoucher(voucherPayload);
    setIsModalOpen(false);
    setEditingVoucher(null);
    setFormError(null);

    // Reset form
    setVoucherNumber(`INV/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}`);
    setPartyName('');
    setPartyGstin('');
    setPartyPan('');
    setNarration('');
  };

  // Filtered vouchers
  const filteredVouchers = vouchers.filter(v => {
    const matchType = filterType === 'all' || v.voucherType === filterType;
    const matchSearch = v.partyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        v.voucherNumber.toLowerCase().includes(searchQuery.toLowerCase());
    return matchType && matchSearch;
  });

  // Unified Financial Statements Report (single source of truth across tabs & exports)
  const financialReport = generateFinancialStatements(ledgers, vouchers, company, undefined, user);
  const { trialBalance: tbReport, profitAndLoss: pnlReport, balanceSheet: bsReport } = financialReport;

  return (
    <div className="space-y-6 pb-12">
      {/* Sub-Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            onClick={() => setSubTab('vouchers')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              subTab === 'vouchers' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            Vouchers & Invoices
          </button>
          <button
            onClick={() => setSubTab('ledgers')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              subTab === 'ledgers' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            Chart of Accounts & Ledgers
          </button>
          <button
            id="accounting-statements-generator-tab"
            onClick={() => setSubTab('statements')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              subTab === 'statements' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            Statement Generator
          </button>
          <button
            onClick={() => setSubTab('trialbalance')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              subTab === 'trialbalance' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            Trial Balance
          </button>
          <button
            onClick={() => setSubTab('pnl')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              subTab === 'pnl' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            Profit & Loss (P&L)
          </button>
          <button
            onClick={() => setSubTab('balancesheet')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              subTab === 'balancesheet' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            Balance Sheet
          </button>
        </div>

        <div className="flex items-center gap-2 relative">
          {/* Versatile Export Reports Hub */}
          <div className="relative">
            <button
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition shadow-xs"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export Reports</span>
            </button>

            {isExportMenuOpen && (
              <div 
                className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-2 text-xs divide-y divide-slate-100 dark:divide-slate-800"
                onClick={() => setIsExportMenuOpen(false)}
              >
                <div className="pb-2">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">Financial Statements</div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-2 py-1.5 rounded bg-slate-50 dark:bg-slate-800/70">
                      <span className="font-semibold text-slate-900 dark:text-white">Full 3-Statement Pack</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportFinancialStatementsPackagePDF(financialReport); }}
                          className="px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded text-[10px] font-bold hover:bg-indigo-200"
                        >
                          PDF
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportFinancialStatementsPackageExcel(financialReport, vouchers); }}
                          className="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded text-[10px] font-bold hover:bg-emerald-200"
                        >
                          XLSX
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span className="font-medium text-slate-800 dark:text-slate-200">Trial Balance</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportTrialBalancePDF(ledgers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded text-[10px] font-bold hover:bg-indigo-100"
                        >
                          PDF
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportTrialBalanceExcel(ledgers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 rounded text-[10px] font-bold hover:bg-teal-100"
                        >
                          XLSX
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportTrialBalanceCSV(ledgers, company); }}
                          className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded text-[10px] font-bold hover:bg-emerald-100"
                        >
                          CSV
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span className="font-medium text-slate-800 dark:text-slate-200">Profit & Loss</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportProfitAndLossPDF(ledgers, vouchers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded text-[10px] font-bold hover:bg-indigo-100"
                        >
                          PDF
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportProfitAndLossExcel(ledgers, vouchers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 rounded text-[10px] font-bold hover:bg-teal-100"
                        >
                          XLSX
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportProfitAndLossCSV(ledgers, vouchers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded text-[10px] font-bold hover:bg-emerald-100"
                        >
                          CSV
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span className="font-medium text-slate-800 dark:text-slate-200">Balance Sheet</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportBalanceSheetPDF(ledgers, vouchers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded text-[10px] font-bold hover:bg-indigo-100"
                        >
                          PDF
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportBalanceSheetExcel(ledgers, vouchers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 rounded text-[10px] font-bold hover:bg-teal-100"
                        >
                          XLSX
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportBalanceSheetCSV(ledgers, vouchers, company, undefined, user); }}
                          className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded text-[10px] font-bold hover:bg-emerald-100"
                        >
                          CSV
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">Registers & Ledgers</div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span className="font-medium text-slate-800 dark:text-slate-200">General Ledgers</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportLedgersPDF(ledgers, company); }}
                          className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded text-[10px] font-bold hover:bg-indigo-100"
                        >
                          PDF
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportLedgersCSV(ledgers, company); }}
                          className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded text-[10px] font-bold hover:bg-emerald-100"
                        >
                          CSV
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span className="font-medium text-slate-800 dark:text-slate-200">Vouchers Register</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportVouchersCSV(vouchers, company); }}
                          className="px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded text-[10px] font-bold hover:bg-emerald-100"
                        >
                          CSV
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsExportMenuOpen(false); exportFinancialsExcel(ledgers, vouchers, company); }}
                          className="px-1.5 py-0.5 bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 rounded text-[10px] font-bold hover:bg-teal-100"
                        >
                          XLSX
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={openNewVoucherModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Voucher / Invoice</span>
          </button>
        </div>
      </div>

      {/* --- TAB 1: VOUCHERS LIST --- */}
      {subTab === 'vouchers' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by party, invoice #..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <span className="text-xs text-slate-500">Filter Type:</span>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 py-1.5 px-2.5"
              >
                <option value="all">All Types</option>
                <option value="sales">Sales Invoices</option>
                <option value="purchase">Purchase Bills</option>
                <option value="payment">Payment Vouchers</option>
                <option value="receipt">Receipt Vouchers</option>
                <option value="journal">Journal Vouchers</option>
              </select>
            </div>
          </div>

          {/* Vouchers Table */}
          <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-750 text-slate-500 dark:text-slate-400 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Voucher No</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Party / Customer Name</th>
                    <th className="py-3 px-4">GSTIN / State</th>
                    <th className="py-3 px-4 text-right">Taxable Val</th>
                    <th className="py-3 px-4 text-right">GST Tax</th>
                    <th className="py-3 px-4 text-right">TDS Ded.</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredVouchers.map(v => (
                    <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-slate-100">{v.voucherNumber}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          v.voucherType === 'sales' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                          v.voucherType === 'purchase' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                          'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {v.voucherType}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{v.date}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[200px] truncate">{v.partyName}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {v.partyGstin || 'URP'} <span className="text-slate-400">({v.partyStateCode || company.stateCode})</span>
                      </td>
                      <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">₹{v.subtotal.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 text-right text-indigo-600 dark:text-indigo-400 font-medium">₹{v.totalTax.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 text-right text-amber-600 dark:text-amber-400">
                        {v.tdsAmount ? `₹${v.tdsAmount.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{v.grandTotal.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => openEditVoucherModal(v)}
                            title="Edit Voucher (Logged in Audit Trail)"
                            className="p-1.5 rounded text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => exportInvoicePDF(v, company)}
                            title="Download PDF Invoice"
                            className="p-1.5 rounded text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteVoucher(v.id)}
                            title="Delete Voucher"
                            className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: CHART OF ACCOUNTS & LEDGERS --- */}
      {subTab === 'ledgers' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">General Ledger Accounts & Balances</h3>
              <p className="text-xs text-slate-500">{ledgers.length} Ledgers Active in Chart of Accounts</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportLedgersPDF(ledgers, company)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
              <button
                onClick={() => exportLedgersCSV(ledgers, company)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Account Ledger Name</th>
                  <th className="py-3 px-4">Group Classification</th>
                  <th className="py-3 px-4 text-right">Opening Balance</th>
                  <th className="py-3 px-4 text-right">Current Balance</th>
                  <th className="py-3 px-4 text-center">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ledgers.map(l => (
                  <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-medium text-slate-500">{l.code}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{l.name}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{l.group}</td>
                    <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">₹{l.openingBalance.toLocaleString('en-IN')} {l.balanceType}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">₹{l.currentBalance.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        l.closingBalanceType === 'Dr' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}>
                        {l.closingBalanceType}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- TAB 2B: FINANCIAL STATEMENT GENERATOR --- */}
      {subTab === 'statements' && (
        <FinancialStatementGenerator
          key={`${company.id}-${statementPreviewTab}`}
          company={company}
          ledgers={ledgers}
          vouchers={vouchers}
          user={user}
          initialView={statementPreviewTab}
        />
      )}

      {/* --- TAB 3: TRIAL BALANCE --- */}
      {subTab === 'trialbalance' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Trial Balance Statement</h3>
              <p className="text-xs text-slate-500">
                For Period ending FY {company.financialYear} · {tbReport.isBalanced ? 'Balanced (Dr = Cr)' : `Books Variance: ₹${Math.abs(tbReport.difference).toLocaleString('en-IN')}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setStatementPreviewTab('trialbalance');
                  setSubTab('statements');
                }}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
              >
                Open Statement Generator
              </button>
              <button
                onClick={() => exportTrialBalancePDF(ledgers, company, undefined, user)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
              <button
                onClick={() => exportTrialBalanceExcel(ledgers, company, undefined, user)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 hover:bg-teal-100 border border-teal-200 dark:border-teal-800 text-xs font-semibold transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => exportTrialBalanceCSV(ledgers, company)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Account Code</th>
                  <th className="py-2.5 px-4">Particulars</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4 text-right">Debit Balance (₹)</th>
                  <th className="py-2.5 px-4 text-right">Credit Balance (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tbReport.lines.map(l => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-400">{l.code}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-200">{l.name}</td>
                    <td className="py-2.5 px-4 text-slate-500">{l.group}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {l.debitBalance > 0 ? `₹${l.debitBalance.toLocaleString('en-IN')}` : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {l.creditBalance > 0 ? `₹${l.creditBalance.toLocaleString('en-IN')}` : '-'}
                    </td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white">
                  <td className="py-3 px-4 font-mono">TOTAL</td>
                  <td className="py-3 px-4">Grand Total ({tbReport.lines.length} Ledgers)</td>
                  <td className="py-3 px-4 text-slate-500">--</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">₹{tbReport.totalDebit.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">₹{tbReport.totalCredit.toLocaleString('en-IN')}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- TAB 4: PROFIT & LOSS --- */}
      {subTab === 'pnl' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Statement of Profit and Loss</h3>
              <p className="text-xs text-slate-500">For the period {financialReport.config.periodStart} to {financialReport.config.periodEnd}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-400">Net Profit Before Tax</div>
                <div className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  ₹{pnlReport.profitBeforeTax.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setStatementPreviewTab('pnl');
                    setSubTab('statements');
                  }}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
                >
                  Open Statement Generator
                </button>
                <button
                  onClick={() => exportProfitAndLossPDF(ledgers, vouchers, company, undefined, user)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export PDF</span>
                </button>
                <button
                  onClick={() => exportProfitAndLossExcel(ledgers, vouchers, company, undefined, user)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 hover:bg-teal-100 border border-teal-200 dark:border-teal-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel</span>
                </button>
                <button
                  onClick={() => exportProfitAndLossCSV(ledgers, vouchers, company, undefined, user)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Income Side */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-200 dark:border-slate-750">
                I. Revenue from Operations
              </h4>
              <div className="space-y-2 text-xs">
                {pnlReport.revenueItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">₹{item.amount.toLocaleString('en-IN')}</span>
                  </div>
                ))}
                <div className="flex justify-between py-1 font-bold text-sm bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                  <span>Total Revenue (A)</span>
                  <span className="font-mono tabular-nums">₹{pnlReport.totalRevenueFromOperations.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Expenses Side */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-200 dark:border-slate-750">
                II. Expenses
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-700 dark:text-slate-300">Direct Infrastructure & Subcontracting</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">₹{pnlReport.totalDirectExpenses.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-700 dark:text-slate-300">Indirect Operating, Rent & Salaries</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">₹{pnlReport.totalIndirectExpenses.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1 font-bold text-sm bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                  <span>Total Expenses (B)</span>
                  <span className="font-mono tabular-nums">₹{pnlReport.totalExpenses.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 5: BALANCE SHEET --- */}
      {subTab === 'balancesheet' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Balance Sheet</h3>
              <p className="text-xs text-slate-500">As at {financialReport.config.asAtDate} (Schedule III Format)</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-400">Total Assets</div>
                <div className="text-lg font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                  ₹{bsReport.totalAssets.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setStatementPreviewTab('balancesheet');
                    setSubTab('statements');
                  }}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
                >
                  Open Statement Generator
                </button>
                <button
                  onClick={() => exportBalanceSheetPDF(ledgers, vouchers, company, undefined, user)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export PDF</span>
                </button>
                <button
                  onClick={() => exportBalanceSheetExcel(ledgers, vouchers, company, undefined, user)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 hover:bg-teal-100 border border-teal-200 dark:border-teal-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel</span>
                </button>
                <button
                  onClick={() => exportBalanceSheetCSV(ledgers, vouchers, company, undefined, user)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* Liabilities Side */}
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-750 pb-2">
                EQUITY & LIABILITIES
              </h4>
              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">1. Shareholders Funds</div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Equity Share Capital</span>
                  <span className="font-mono tabular-nums">₹{bsReport.shareCapital.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Retained Earnings / Current Net Profit (After Tax)</span>
                  <span className="font-mono tabular-nums">₹{bsReport.reservesAndSurplus.toLocaleString('en-IN')}</span>
                </div>

                <div className="font-semibold text-slate-700 dark:text-slate-300 pt-2">2. Current Liabilities</div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Trade Payables / Sundry Creditors</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalTradePayables.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Duties & Taxes Payable (GST + TDS)</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalDutiesTaxesPayable.toLocaleString('en-IN')}</span>
                </div>
                {bsReport.shortTermTaxProvision > 0 && (
                  <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                    <span>Provision for Current Income Tax</span>
                    <span className="font-mono tabular-nums">₹{bsReport.shortTermTaxProvision.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-750 font-bold text-slate-900 dark:text-white">
                  <span>Total Equity & Liabilities</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalEquityAndLiabilities.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Assets Side */}
            <div className="space-y-4">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-750 pb-2">
                ASSETS
              </h4>
              <div className="space-y-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">1. Non-Current Assets</div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Property, Plant & Equipment (Fixed Assets)</span>
                  <span className="font-mono tabular-nums">₹{bsReport.netFixedAssets.toLocaleString('en-IN')}</span>
                </div>
                <div className="font-semibold text-slate-700 dark:text-slate-300 pt-2">2. Current Assets</div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Cash & Bank Balances</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalCashAndBank.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Trade Receivables / Sundry Debtors</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalTradeReceivables.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                  <span>Input GST Credits & Other Current Assets</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalOtherCurrentAssets.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-750 font-bold text-slate-900 dark:text-white">
                  <span>Total Assets</span>
                  <span className="font-mono tabular-nums">₹{bsReport.totalAssets.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- CREATE VOUCHER MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingVoucher ? `Edit ${voucherType.toUpperCase()} Voucher (${editingVoucher.voucherNumber})` : `Create New ${voucherType.toUpperCase()} Voucher`}
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingVoucher(null);
                  setFormError(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitVoucher} className="p-6 space-y-6">
              {formError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {formError}
                </div>
              )}
              
              {/* Type, Voucher #, Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Voucher Type</label>
                  <select
                    value={voucherType}
                    onChange={(e) => setVoucherType(e.target.value as VoucherType)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="sales">Sales Tax Invoice</option>
                    <option value="purchase">Purchase Bill (with ITC)</option>
                    <option value="payment">Payment Voucher</option>
                    <option value="receipt">Receipt Voucher</option>
                    <option value="journal">Journal Entry</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Voucher / Invoice Number</label>
                  <input
                    type="text"
                    required
                    value={voucherNumber}
                    onChange={(e) => setVoucherNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Party Details */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-850/60 border border-slate-200 dark:border-slate-800">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Party / Customer Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Tata Consultancy Services Ltd"
                    required
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Party GSTIN</label>
                  <input
                    type="text"
                    placeholder="27AABCT2727Q1ZT"
                    value={partyGstin}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setPartyGstin(val);
                      if (val.length >= 2) {
                        const code = val.slice(0, 2);
                        setPartyStateCode(code);
                      }
                      if (val.length >= 12) {
                        setPartyPan(val.slice(2, 12));
                      }
                    }}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Party State Code</label>
                  <input
                    type="text"
                    placeholder="27"
                    value={partyStateCode}
                    onChange={(e) => setPartyStateCode(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Supply Type Pill */}
              <div className="flex items-center justify-between text-xs px-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Tax Type:</span>
                  <span className={`px-2 py-0.5 rounded font-semibold ${
                    isInterState ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                  }`}>
                    {isInterState ? 'Inter-State (IGST 100%)' : 'Intra-State (CGST 50% + SGST 50%)'}
                  </span>
                </div>
                
                <button
                  type="button"
                  onClick={handleAIClassifyFirstItem}
                  disabled={isClassifyingAI}
                  className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isClassifyingAI ? 'AI Classifying...' : 'AI Auto-Suggest HSN & Tax'}</span>
                </button>
              </div>

              {/* Line Items Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Item & Service Details</span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Item Line
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-750 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Item / Service Description</label>
                          <input
                            type="text"
                            required
                            placeholder="Description..."
                            value={item.description}
                            onChange={(e) => handleRecalculateItem(idx, { description: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">HSN / SAC</label>
                          <input
                            type="text"
                            value={item.hsnSac}
                            onChange={(e) => handleRecalculateItem(idx, { hsnSac: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Qty & Unit</label>
                          <div className="flex gap-1">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleRecalculateItem(idx, { quantity: Number(e.target.value) || 1 })}
                              className="w-16 px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                            <input
                              type="text"
                              value={item.unit}
                              onChange={(e) => handleRecalculateItem(idx, { unit: e.target.value })}
                              className="w-16 px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Unit Rate (₹)</label>
                          <input
                            type="number"
                            value={item.rate}
                            onChange={(e) => handleRecalculateItem(idx, { rate: Number(e.target.value) || 0 })}
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-right"
                          />
                        </div>

                        <div className="sm:col-span-1 flex items-end justify-center">
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="p-2 text-slate-400 hover:text-red-500"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Item GST Breakdown */}
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200 dark:border-slate-700 text-slate-500">
                        <div className="flex items-center gap-3">
                          <span>GST Rate:</span>
                          <select
                            value={item.gstRate}
                            onChange={(e) => handleRecalculateItem(idx, { gstRate: Number(e.target.value) })}
                            className="text-xs py-0.5 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                          >
                            <option value={0}>0%</option>
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                            <option value={28}>28%</option>
                          </select>
                          <span>Taxable: <strong className="text-slate-800 dark:text-slate-200">₹{item.taxableValue.toLocaleString('en-IN')}</strong></span>
                        </div>
                        <div>
                          <span>Tax: <strong className="text-indigo-600 dark:text-indigo-400">₹{(item.cgstAmount + item.sgstAmount + item.igstAmount).toLocaleString('en-IN')}</strong> | Line Total: <strong className="text-slate-900 dark:text-white">₹{item.totalAmount.toLocaleString('en-IN')}</strong></span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* TDS Section Option */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850/40">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tdsApplicable}
                      onChange={(e) => setTdsApplicable(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Apply Tax Deducted at Source (TDS) on this Voucher</span>
                  </label>

                  {tdsApplicable && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">TDS Section:</span>
                      <select
                        value={tdsSection}
                        onChange={(e) => setTdsSection(e.target.value)}
                        className="text-xs rounded border border-slate-300 dark:border-slate-700 py-1 px-2 bg-white dark:bg-slate-800"
                      >
                        <option value="194J">194J - Professional / Tech (10%)</option>
                        <option value="194C">194C - Contractor (1% / 2%)</option>
                        <option value="194I_Land">194I - Rent on Property (10%)</option>
                        <option value="194I_Machinery">194I - Rent on Machinery (2%)</option>
                        <option value="194H">194H - Brokerage / Commission (2%)</option>
                        <option value="194Q">194Q - Purchase of Goods (0.1%)</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Voucher Summary Box */}
              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Taxable Subtotal:</span>
                  <span className="font-mono text-white">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {isInterState ? (
                  <div className="flex justify-between text-slate-400">
                    <span>IGST Total:</span>
                    <span className="font-mono text-white">₹{igstTotal.toLocaleString('en-IN')}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-slate-400">
                      <span>CGST Total:</span>
                      <span className="font-mono text-white">₹{cgstTotal.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>SGST Total:</span>
                      <span className="font-mono text-white">₹{sgstTotal.toLocaleString('en-IN')}</span>
                    </div>
                  </>
                )}
                {tdsApplicable && (
                  <div className="flex justify-between text-amber-400">
                    <span>Less: TDS Deducted ({tdsRate}% u/s {tdsSection}):</span>
                    <span className="font-mono">- ₹{tdsAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-800 text-white">
                  <span>Grand Total / Net Payable:</span>
                  <span className="text-emerald-400 font-mono">₹{netPayableReceivable.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-sm transition"
                >
                  {editingVoucher ? 'Save Changes & Seal Audit Log' : 'Post Voucher & Update Ledger'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
};
