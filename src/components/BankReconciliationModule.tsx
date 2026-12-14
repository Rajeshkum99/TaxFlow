import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  FileText,
  Landmark,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AccountLedger,
  BankStatementEntry,
  ClientCompany,
  UserProfile,
  Voucher
} from '../types';
import { computeBankReconciliation } from '../services/brsService';
import { exportBRSExcel, exportBRSPDF } from '../services/exportService';
import { storage } from '../services/storage';

interface BankReconciliationModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  ledgers: AccountLedger[];
  bankEntries: BankStatementEntry[];
  user: UserProfile;
  onSaveBankEntry: (entry: BankStatementEntry) => void;
  onImportBankEntries: (entries: BankStatementEntry[]) => void;
}

const fmtINR = (val: number) =>
  `₹${Math.round(val).toLocaleString('en-IN')}`;

export const BankReconciliationModule: React.FC<BankReconciliationModuleProps> = ({
  company,
  vouchers,
  ledgers,
  bankEntries,
  user,
  onSaveBankEntry,
  onImportBankEntries
}) => {
  // Bank Ledgers available in company accounts
  const bankLedgers = useMemo(
    () =>
      ledgers.filter(
        (l) =>
          l.companyId === company.id &&
          (l.groupName.toLowerCase().includes('bank') ||
            l.ledgerName.toLowerCase().includes('bank') ||
            l.ledgerName.toLowerCase().includes('hdfc') ||
            l.ledgerName.toLowerCase().includes('icici') ||
            l.ledgerName.toLowerCase().includes('sbi'))
      ),
    [ledgers, company.id]
  );

  const [selectedBankLedgerId, setSelectedBankLedgerId] = useState<string>(
    bankLedgers[0]?.id || ''
  );
  const [statementPeriod, setStatementPeriod] = useState<string>('July 2026');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'Matched' | 'Unmatched'>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  // Manual Add Bank Fee / Interest Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [entryDate, setEntryDate] = useState('2026-07-25');
  const [description, setDescription] = useState('Bank Charges & GST');
  const [amount, setAmount] = useState(350);
  const [entryType, setEntryType] = useState<'credit' | 'debit'>('debit');

  const activeBankLedger = bankLedgers.find((l) => l.id === selectedBankLedgerId) || bankLedgers[0];
  const bankName = activeBankLedger ? activeBankLedger.ledgerName : 'HDFC Bank Corporate A/c';
  const accountNumber = activeBankLedger?.accountNumber || '50200019284910';

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  // Compute BRS Summary Report for Selected Bank Ledger
  const brsRecord = useMemo(
    () =>
      computeBankReconciliation({
        company,
        vouchers,
        bankEntries,
        statementPeriod,
        bankName,
        accountNumber,
        bankLedgerId: selectedBankLedgerId
      }),
    [company, vouchers, bankEntries, statementPeriod, bankName, accountNumber, selectedBankLedgerId]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bankEntries.filter((e) => {
      const matchesLedger = !selectedBankLedgerId || e.bankLedgerId === selectedBankLedgerId || !e.bankLedgerId;
      const matchesStatus = filterStatus === 'ALL' || e.status === filterStatus;
      const matchesSearch =
        !q ||
        e.description.toLowerCase().includes(q) ||
        (e.refNo || '').toLowerCase().includes(q) ||
        e.date.includes(q);
      return matchesLedger && matchesStatus && matchesSearch;
    });
  }, [bankEntries, selectedBankLedgerId, searchQuery, filterStatus]);

  const handleMatchToggle = (entry: BankStatementEntry) => {
    const newStatus = entry.status === 'Matched' ? 'Unmatched' : 'Matched';
    const updated: BankStatementEntry = {
      ...entry,
      bankLedgerId: selectedBankLedgerId || entry.bankLedgerId,
      status: newStatus,
      matchedAt: newStatus === 'Matched' ? new Date().toISOString() : undefined
    };
    onSaveBankEntry(updated);
    showNotice(
      `Marked bank entry "${entry.description}" as ${newStatus} for ${bankName}.`
    );
  };

  const handleAddAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const signedAmount = entryType === 'debit' ? -Math.abs(amount) : Math.abs(amount);
    const newEntry: BankStatementEntry = {
      id: `bs-adj-${Date.now()}`,
      companyId: company.id,
      bankLedgerId: selectedBankLedgerId,
      date: entryDate,
      description: description.trim() || 'Bank Adjustment',
      refNo: `ADJ-${Math.floor(1000 + Math.random() * 9000)}`,
      amount: signedAmount,
      type: entryType,
      status: 'Unmatched'
    };
    onSaveBankEntry(newEntry);
    setIsAddModalOpen(false);
    setDescription('Bank Charges & GST');
    setAmount(350);
    showNotice(`Added bank adjustment of ${fmtINR(signedAmount)} to ${bankName}. BRS updated.`);
  };

  const handleExportExcel = () => {
    exportBRSExcel(brsRecord, company);
    storage.logStatutoryFiling(
      {
        form: 'Bank Reconciliation Statement (.xlsx)',
        period: `${statementPeriod} - ${bankName}`,
        reference: `BRS-${company.pan}-${statementPeriod.replace(/\s+/g, '')}`,
        entityType: 'Bank Reconciliation',
        entityId: `BRS-XLSX-${statementPeriod.replace(/\s+/g, '-')}`,
        companyId: company.id,
        action: `Exported Multi-Bank BRS Workbook (${bankName}, ${statementPeriod})`,
        details: `Downloaded BRS Excel workbook for ${bankName} (${statementPeriod}). Cash Book: ${fmtINR(brsRecord.cashBookBalance)}, Bank Statement: ${fmtINR(brsRecord.bankStatementBalance)}.`
      },
      user
    );
    showNotice(`Exported BRS report for ${bankName} (${statementPeriod}) to Excel (.xlsx).`);
  };

  const handleExportPDF = () => {
    exportBRSPDF(brsRecord, company);
    storage.logStatutoryFiling(
      {
        form: 'Bank Reconciliation Statement PDF',
        period: `${statementPeriod} - ${bankName}`,
        reference: `BRS-PDF-${statementPeriod.replace(/\s+/g, '')}`,
        entityType: 'Bank Reconciliation',
        entityId: `BRS-PDF-${statementPeriod.replace(/\s+/g, '-')}`,
        companyId: company.id,
        action: `Exported Multi-Bank BRS Schedule PDF (${bankName}, ${statementPeriod})`,
        details: `Generated BRS statement PDF for ${company.name} — ${bankName} (${statementPeriod}).`
      },
      user
    );
    showNotice(`Downloaded BRS Schedule PDF for ${bankName} (${statementPeriod}).`);
  };

  return (
    <div className="space-y-6 pb-12">
      {notice && (
        <div className="p-3 rounded-xl border bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between text-xs font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header & Multi-Bank Ledger Selector Bar */}
      <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Multi-Bank Reconciliation &amp; Account Balancing (BRS)
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span>Linked Account: <strong className="text-slate-900 dark:text-white">{bankName}</strong></span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">A/c: {accountNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{bankLedgers.length} Bank Ledger(s) Configured</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="text-right">
            <div className="text-[10px] text-slate-400">Select Bank Ledger:</div>
            <select
              value={selectedBankLedgerId}
              onChange={(e) => setSelectedBankLedgerId(e.target.value)}
              className="text-xs font-semibold py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              {bankLedgers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.ledgerName} ({l.groupName})
                </option>
              ))}
            </select>
          </div>

          <div className="text-right">
            <div className="text-[10px] text-slate-400">Statement Period:</div>
            <select
              value={statementPeriod}
              onChange={(e) => setStatementPeriod(e.target.value)}
              className="text-xs font-semibold py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="July 2026">July 2026</option>
              <option value="June 2026">June 2026</option>
              <option value="May 2026">May 2026</option>
              <option value="April 2026">April 2026</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition self-end"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold transition self-end"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            <span>PDF Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition self-end"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Bank Adjustment</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cash Book Balance ({bankName})
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
            {fmtINR(brsRecord.cashBookBalance)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Linked Bank Ledger Vouchers
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Bank Statement Balance
          </div>
          <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1 font-mono tabular-nums">
            {fmtINR(brsRecord.bankStatementBalance)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Uploaded Statement Feed Total
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Unpresented Cheques &amp; Deposits
          </div>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1 font-mono tabular-nums">
            {fmtINR(
              brsRecord.unpresentedCheques.reduce((a, c) => a + c.amount, 0) +
                brsRecord.uncreditedDeposits.reduce((a, d) => a + d.amount, 0)
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {brsRecord.unpresentedCheques.length} Cheques · {brsRecord.uncreditedDeposits.length} Deposits
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Multi-Bank BRS Status
          </div>
          <div
            className={`text-xl font-bold mt-1 ${
              brsRecord.status === 'Reconciled'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {brsRecord.status}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
            Difference: {fmtINR(brsRecord.reconciledDifference)}
          </div>
        </div>
      </div>

      {/* Main Grid: BRS Statement Schedule & Bank Feed Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        
        {/* Left 2 Cols: Detailed BRS Reconciliation Schedule */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Bank Reconciliation Statement — {bankName} ({statementPeriod})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automated multi-bank balancing schedule linking general ledger accounts
              </p>
            </div>
            <span
              className={`px-2.5 py-1 text-xs font-bold rounded-full ${
                brsRecord.status === 'Reconciled'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {brsRecord.status}
            </span>
          </div>

          <div className="space-y-2.5 text-xs font-medium">
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300">Balance as per Cash Book ({bankName})</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {fmtINR(brsRecord.cashBookBalance)}
              </span>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 pl-3">
                + Add: Cheques issued but not presented / cleared ({brsRecord.unpresentedCheques.length})
              </span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                + {fmtINR(brsRecord.unpresentedCheques.reduce((a, c) => a + c.amount, 0))}
              </span>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 pl-3">
                − Less: Amounts deposited / received not credited in bank ({brsRecord.uncreditedDeposits.length})
              </span>
              <span className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                − {fmtINR(brsRecord.uncreditedDeposits.reduce((a, d) => a + d.amount, 0))}
              </span>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 pl-3">
                − Less: Bank charges / interest debited not in cash book ({brsRecord.bankChargesUnrecorded.length})
              </span>
              <span className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                − {fmtINR(brsRecord.bankChargesUnrecorded.reduce((a, b) => a + b.amount, 0))}
              </span>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400 pl-3">
                + Add: Direct deposits / interest credited not in cash book ({brsRecord.directDepositsUnrecorded.length})
              </span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                + {fmtINR(brsRecord.directDepositsUnrecorded.reduce((a, d) => a + d.amount, 0))}
              </span>
            </div>

            <div className="flex justify-between py-3 bg-slate-50 dark:bg-slate-800/80 px-3 rounded-lg text-sm font-bold text-slate-900 dark:text-white">
              <span>Balance as per Bank Statement</span>
              <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                {fmtINR(brsRecord.bankStatementBalance)}
              </span>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Linked Bank Feed Matcher */}
        <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4 flex flex-col justify-between">
          <div>
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-indigo-500" />
                Linked Bank Feed Matcher
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Statement entries mapped to {bankName}
              </p>
            </div>

            <div className="mt-3 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search statement particulars..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilterStatus('ALL')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                    filterStatus === 'ALL'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  All ({filteredEntries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('Matched')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                    filterStatus === 'Matched'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Matched
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('Unmatched')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                    filterStatus === 'Unmatched'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Unmatched
                </button>
              </div>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {filteredEntries.map((e) => (
              <div
                key={e.id}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">
                    {e.description}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {e.date} · Ref: {e.refNo || 'N/A'}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-mono font-bold tabular-nums ${
                      e.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {e.amount >= 0 ? `+${fmtINR(e.amount)}` : fmtINR(e.amount)}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMatchToggle(e)}
                    className={`mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold transition ${
                      e.status === 'Matched'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {e.status}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* ADD BANK ADJUSTMENT MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Add Bank Adjustment / Fee for {bankName}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddAdjustmentSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Transaction Date *
                </label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Particulars / Description *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Entry Type
                  </label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as 'credit' | 'debit')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="debit">Debit (Bank Charge / Fee)</option>
                    <option value="credit">Credit (Interest / Direct Deposit)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
