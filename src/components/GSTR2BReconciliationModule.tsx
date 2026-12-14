import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  Filter,
  GitCompare,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X
} from 'lucide-react';
import {
  ClientCompany,
  GSTR2BEntry,
  GSTR2BReconResultRow,
  GSTR2BVendorSummary,
  ITCClaimDecision,
  ReconciliationResolution,
  ReconciliationStatus,
  UserProfile,
  Voucher
} from '../types';
import {
  buildPurchaseVoucherFromGSTR2B,
  buildVendorFollowUpNotice,
  parseGSTR2BJsonPayload,
  reconcileGSTR2BWithPurchaseRegister
} from '../services/gstr2bReconciliation';
import {
  exportGSTR2BReconciliationCSV,
  exportGSTR2BReconciliationExcel
} from '../services/exportService';
import { storage } from '../services/storage';

interface GSTR2BReconciliationModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  gstr2bEntries: GSTR2BEntry[];
  resolutions: Record<string, ReconciliationResolution>;
  returnPeriod: string;
  user: UserProfile;
  onSaveVoucher: (voucher: Voucher) => void;
  onSaveGSTR2BEntry: (entry: GSTR2BEntry) => void;
  onImportGSTR2BEntries: (entries: GSTR2BEntry[], replacePeriod?: string) => void;
  onSaveResolution: (resolution: ReconciliationResolution) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

type StatusFilterOption =
  | 'all'
  | 'discrepancies'
  | 'matched'
  | 'mismatch'
  | 'missing_2b'
  | 'missing_books'
  | 'blocked_17_5';

const fmtINR = (val: number) =>
  `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const STATUS_BADGE_MAP: Record<ReconciliationStatus, string> = {
  'Exact Match': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'Matched (Within Tolerance)': 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  'Value / Tax Mismatch': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'Tax Head Mismatch (IGST vs CGST/SGST)': 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'Date / Invoice # Mismatch': 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  'Missing in GSTR-2B (Books Only)': 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border-red-200 dark:border-red-800',
  'Missing in Books (2B Only)': 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  'Ineligible ITC u/s 17(5)': 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
};

export const GSTR2BReconciliationModule: React.FC<GSTR2BReconciliationModuleProps> = ({
  company,
  vouchers,
  gstr2bEntries,
  resolutions,
  returnPeriod,
  user,
  onSaveVoucher,
  onSaveGSTR2BEntry,
  onImportGSTR2BEntries,
  onSaveResolution,
  onNotify
}) => {
  const [toleranceAmount, setToleranceAmount] = useState<number>(10);
  const [activeView, setActiveView] = useState<'invoices' | 'vendors'>('invoices');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lastScanTimestamp, setLastScanTimestamp] = useState<string>(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );

  // Inspector & ITC Decision Modal
  const [inspectRow, setInspectRow] = useState<GSTR2BReconResultRow | null>(null);
  const [modalDecision, setModalDecision] = useState<ITCClaimDecision>('Claim as per 2B (Lower)');
  const [modalNote, setModalNote] = useState<string>('');

  // Vendor Follow-up Notice Modal
  const [noticeVendor, setNoticeVendor] = useState<GSTR2BVendorSummary | null>(null);
  const [noticeText, setNoticeText] = useState<string>('');

  // Import JSON / Manual 2B Entry Modal
  const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
  const [importTab, setImportTab] = useState<'json' | 'manual'>('json');
  const [jsonText, setJsonText] = useState<string>('');
  const [replaceExistingPeriod, setReplaceExistingPeriod] = useState<boolean>(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  // Manual 2B Entry Form State
  const [mGstin, setMGstin] = useState<string>('27AABCR1718E1Z2');
  const [mName, setMName] = useState<string>('');
  const [mInvNo, setMInvNo] = useState<string>('');
  const [mInvDate, setMInvDate] = useState<string>('2026-07-29');
  const [mTaxable, setMTaxable] = useState<number>(50000);
  const [mSupplyType, setMSupplyType] = useState<'intra' | 'inter'>('intra');
  const [mRate, setMRate] = useState<number>(18);
  const [mItcAvl, setMItcAvl] = useState<'Available' | 'Not Available'>('Available');

  const { rows, summary, vendorSummaries } = useMemo(
    () =>
      reconcileGSTR2BWithPurchaseRegister({
        vouchers,
        gstr2bEntries,
        resolutions,
        toleranceAmount,
        returnPeriod
      }),
    [vouchers, gstr2bEntries, resolutions, toleranceAmount, returnPeriod]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter === 'discrepancies') {
        if (r.status === 'Exact Match' || r.status === 'Matched (Within Tolerance)') return false;
      } else if (statusFilter === 'matched') {
        if (r.status !== 'Exact Match' && r.status !== 'Matched (Within Tolerance)') return false;
      } else if (statusFilter === 'mismatch') {
        if (
          r.status !== 'Value / Tax Mismatch' &&
          r.status !== 'Tax Head Mismatch (IGST vs CGST/SGST)' &&
          r.status !== 'Date / Invoice # Mismatch'
        ) {
          return false;
        }
      } else if (statusFilter === 'missing_2b') {
        if (r.status !== 'Missing in GSTR-2B (Books Only)') return false;
      } else if (statusFilter === 'missing_books') {
        if (r.status !== 'Missing in Books (2B Only)') return false;
      } else if (statusFilter === 'blocked_17_5') {
        if (r.status !== 'Ineligible ITC u/s 17(5)') return false;
      }

      if (q) {
        const hay = [
          r.supplierGstin,
          r.supplierName,
          r.invoiceNumber,
          r.gstr2bInvoiceNumber || '',
          r.status,
          ...r.flags.map((f) => f.label)
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, statusFilter, searchQuery]);

  const handleRunAutoReconcile = () => {
    setLastScanTimestamp(
      new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
    storage.logStatutoryFiling(
      {
        form: 'GSTR-2B Reconciliation',
        period: returnPeriod,
        reference: `RECO-${company.gstin}-${returnPeriod.replace(/\s+/g, '')}`,
        entityType: 'GST Return',
        entityId: `GSTR2B-RECO-${company.id}`,
        companyId: company.id,
        action: `Ran GSTR-2B Auto-Reconciliation (${returnPeriod})`,
        details: `Reconciled ${summary.totalPairs} inward documents (Tolerance ±₹${toleranceAmount}). Match Rate: ${summary.matchRatePct}%. Discrepancies Flagged: ${summary.discrepancyCount}. Claimable ITC: ${fmtINR(summary.claimableITCTotal)}, Held ITC: ${fmtINR(summary.deferredITCTotal)}.`
      },
      user
    );
    onNotify(
      `Auto-reconciliation complete: ${summary.exactMatchCount + summary.toleranceMatchCount} matched, ${summary.discrepancyCount} discrepancy alert(s) flagged. Claimable ITC: ${fmtINR(summary.claimableITCTotal)}.`
    );
  };

  const openInspector = (row: GSTR2BReconResultRow) => {
    setInspectRow(row);
    setModalDecision(row.selectedDecision);
    setModalNote(row.resolutionNote || '');
  };

  const handleSaveInspectorDecision = () => {
    if (!inspectRow) return;

    if (
      modalDecision === 'Accept & Book in Register' &&
      !inspectRow.booksVoucher &&
      inspectRow.gstr2bEntry
    ) {
      const voucher = buildPurchaseVoucherFromGSTR2B(
        inspectRow.gstr2bEntry,
        company,
        user.name
      );
      onSaveVoucher(voucher);
      onNotify(
        `Booked GSTR-2B invoice #${inspectRow.gstr2bEntry.invoiceNumber} (${inspectRow.supplierName}) into Purchase Register & reconciled.`
      );
      setInspectRow(null);
      return;
    }

    onSaveResolution({
      pairKey: inspectRow.pairKey,
      companyId: company.id,
      decision: modalDecision,
      remarks: modalNote.trim() || undefined,
      resolvedBy: user.name,
      resolvedAt: new Date().toISOString()
    });
    onNotify(`Updated ITC claim decision for #${inspectRow.invoiceNumber} to "${modalDecision}".`);
    setInspectRow(null);
  };

  const handleQuickBookFrom2B = (row: GSTR2BReconResultRow) => {
    if (!row.gstr2bEntry || row.booksVoucher) return;
    const voucher = buildPurchaseVoucherFromGSTR2B(row.gstr2bEntry, company, user.name);
    onSaveVoucher(voucher);
    onNotify(
      `Posted Purchase Voucher #${voucher.voucherNumber} (${fmtINR(voucher.totalTax)} ITC) to Books & matched against GSTR-2B.`
    );
  };

  const handleQuickHoldMissing2B = (row: GSTR2BReconResultRow) => {
    onSaveResolution({
      pairKey: row.pairKey,
      companyId: company.id,
      decision: 'Hold / Defer ITC (Rule 36(4))',
      remarks: 'Held under Sec 16(2)(aa) / Rule 36(4) — awaiting supplier GSTR-1 filing',
      resolvedBy: user.name,
      resolvedAt: new Date().toISOString()
    });
    onNotify(`Placed ITC on Hold (Rule 36(4)) for #${row.invoiceNumber}.`);
  };

  const handleOpenVendorNotice = (vendor: GSTR2BVendorSummary) => {
    const discrepantRows = rows.filter(
      (r) =>
        r.supplierGstin === vendor.supplierGstin &&
        r.status !== 'Exact Match' &&
        r.status !== 'Matched (Within Tolerance)'
    );
    const body = buildVendorFollowUpNotice(
      vendor,
      discrepantRows,
      company.name,
      company.gstin,
      returnPeriod
    );
    setNoticeVendor(vendor);
    setNoticeText(body);
  };

  const handleCopyNotice = async () => {
    try {
      await navigator.clipboard.writeText(noticeText);
      onNotify(`Copied GST discrepancy follow-up notice for ${noticeVendor?.supplierName} to clipboard.`);
    } catch {
      onNotify('Select the notice text and press Ctrl+C to copy.', 'error');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonText(String(reader.result || ''));
      setImportErrors([]);
    };
    reader.readAsText(file);
  };

  const handleLoadSampleGstnJson = () => {
    const sample = {
      data: {
        rtnprd: returnPeriod,
        docdata: {
          b2b: [
            {
              ctin: '27AAKCA8812L1Z4',
              trdnm: 'Apex Office Interiors & Modular Systems',
              supfildt: '2026-08-12',
              inv: [
                {
                  inum: 'PUR/2026/048',
                  dt: '22-07-2026',
                  val: 295000,
                  pos: company.stateCode || '27',
                  rev: 'N',
                  itcavl: 'Y',
                  items: [{ txval: 250000, igst: 0, cgst: 22500, sgst: 22500, cess: 0 }]
                }
              ]
            }
          ]
        }
      }
    };
    setJsonText(JSON.stringify(sample, null, 2));
    setImportErrors([]);
  };

  const handleImportJsonSubmit = () => {
    const { entries, warnings } = parseGSTR2BJsonPayload(jsonText, company.id, returnPeriod);
    if (entries.length === 0) {
      setImportErrors(warnings.length > 0 ? warnings : ['No valid GSTR-2B invoices detected.']);
      return;
    }
    onImportGSTR2BEntries(entries, replaceExistingPeriod ? returnPeriod : undefined);
    setIsImportOpen(false);
    setJsonText('');
    setImportErrors([]);
    onNotify(`Imported ${entries.length} GSTR-2B portal invoice(s) into ${returnPeriod} reconciliation.`);
  };

  const handleManualEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const gstin = mGstin.trim().toUpperCase();
    if (!gstin || !mInvNo.trim() || mTaxable <= 0) {
      setImportErrors(['Supplier GSTIN, Invoice Number, and positive Taxable Value are required.']);
      return;
    }
    const taxTotal = Math.round(mTaxable * (mRate / 100));
    const igstAmount = mSupplyType === 'inter' ? taxTotal : 0;
    const cgstAmount = mSupplyType === 'intra' ? Math.round((taxTotal / 2) * 100) / 100 : 0;
    const sgstAmount = mSupplyType === 'intra' ? Math.round((taxTotal - cgstAmount) * 100) / 100 : 0;

    const newEntry: GSTR2BEntry = {
      id: `2b-man-${Date.now()}`,
      companyId: company.id,
      returnPeriod,
      supplierGstin: gstin,
      supplierName: mName.trim() || `Supplier (${gstin})`,
      invoiceNumber: mInvNo.trim(),
      invoiceDate: mInvDate,
      invoiceType: 'B2B',
      placeOfSupply: company.stateCode || '27',
      reverseCharge: 'N',
      taxableValue: mTaxable,
      igstAmount,
      cgstAmount,
      sgstAmount,
      cessAmount: 0,
      totalTax: taxTotal,
      invoiceValue: mTaxable + taxTotal,
      itcAvailability: mItcAvl,
      gstr1FilingStatus: 'Filed',
      gstr1FilingDate: new Date().toISOString().slice(0, 10),
      source: 'Manual Entry'
    };

    onSaveGSTR2BEntry(newEntry);
    setIsImportOpen(false);
    setImportErrors([]);
    onNotify(`Added GSTR-2B entry #${newEntry.invoiceNumber} and re-ran discrepancy scan.`);
  };

  const handleExportExcel = () => {
    exportGSTR2BReconciliationExcel(rows, summary, vendorSummaries, company, returnPeriod);
    storage.logStatutoryFiling(
      {
        form: 'GSTR-2B Mismatch Register (.xlsx)',
        period: returnPeriod,
        reference: `2B-RECO-${company.gstin}`,
        entityType: 'GST Return',
        entityId: `GSTR2B-XLSX-${company.id}`,
        companyId: company.id,
        action: `Exported GSTR-2B Reconciliation Workbook (${returnPeriod})`,
        details: `Exported GSTR-2B vs Purchase Register mismatch workbook (${summary.totalPairs} docs, ${summary.discrepancyCount} discrepancies, Claimable ITC ${fmtINR(summary.claimableITCTotal)}).`
      },
      user
    );
    onNotify(`Exported GSTR-2B vs Purchase Register Reconciliation (.xlsx) for ${returnPeriod}.`);
  };

  const handleExportCSV = () => {
    exportGSTR2BReconciliationCSV(rows, company, returnPeriod);
    onNotify(`Exported GSTR-2B Mismatch Register (.csv) for ${returnPeriod}.`);
  };

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <GitCompare className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    GSTR-2B vs Purchase Register Auto-Reconciliation
                  </h3>
                  {summary.discrepancyCount > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {summary.discrepancyCount} Discrepancies Flagged
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> 100% Reconciled
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rule 36(4) &amp; Sec 16(2)(aa) multi-pass matching (GSTIN + Fuzzy Invoice # + Head &amp; Tolerance Engine) &middot; Last scan: {lastScanTimestamp}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-500 font-medium">Tolerance:</span>
              <select
                value={toleranceAmount}
                onChange={(e) => setToleranceAmount(Number(e.target.value))}
                className="bg-transparent font-bold text-slate-900 dark:text-white focus:outline-none"
              >
                <option value={0}>₹0 (Strict)</option>
                <option value={10}>±₹10 (Standard)</option>
                <option value={50}>±₹50</option>
                <option value={100}>±₹100</option>
              </select>
            </div>

            <button
              id="gstr2b-run-reco-btn"
              onClick={handleRunAutoReconcile}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Run Auto-Reconcile</span>
            </button>

            <button
              id="gstr2b-import-btn"
              onClick={() => {
                setImportErrors([]);
                setIsImportOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-500" />
              <span>Import 2B JSON / Add</span>
            </button>

            <button
              id="gstr2b-export-excel-btn"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>

            <button
              id="gstr2b-export-csv-btn"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold transition"
            >
              <Download className="w-3.5 h-3.5 text-indigo-400" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* 6 High-Density ITC & Discrepancy KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Purchase Register ITC</div>
            <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">{fmtINR(summary.booksTotalTax)}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Taxable: {fmtINR(summary.booksTotalTaxable)}</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-semibold uppercase text-slate-500">GSTR-2B Portal ITC</div>
            <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-1">{fmtINR(summary.gstr2bTotalTax)}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Match Rate: {summary.matchRatePct}% ({summary.exactMatchCount + summary.toleranceMatchCount}/{summary.totalPairs})</div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
            <div className="text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">Rule 36(4) Claimable ITC</div>
            <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-1">{fmtINR(summary.claimableITCTotal)}</div>
            <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
              I:{fmtINR(summary.claimableIGST)} &middot; C/S:{fmtINR(summary.claimableCGST + summary.claimableSGST)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70">
            <div className="text-[11px] font-semibold uppercase text-rose-700 dark:text-rose-400">Held / Deferred ITC</div>
            <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-1">{fmtINR(summary.deferredITCTotal)}</div>
            <div className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-0.5">
              {summary.missingIn2BCount} Missing 2B &middot; {summary.mismatchCount} Mismatch
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70">
            <div className="text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-400">Blocked u/s 17(5)</div>
            <div className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-1">{fmtINR(summary.ineligibleITCTotal)}</div>
            <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
              {summary.ineligible17_5Count} Blocked Credit Doc(s)
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/70">
            <div className="text-[11px] font-semibold uppercase text-purple-700 dark:text-purple-400">Unbooked (2B Only)</div>
            <div className="text-lg font-bold text-purple-700 dark:text-purple-300 mt-1">
              {summary.missingInBooksCount} Doc(s)
            </div>
            <div className="text-[11px] text-purple-600/80 dark:text-purple-400/80 mt-0.5">
              Abs Variance: {fmtINR(summary.netVarianceAbs)}
            </div>
          </div>
        </div>
      </div>

      {/* View Switcher, Search, and Status Filters */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveView('invoices')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                activeView === 'invoices'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Invoice Reconciliation Matrix ({rows.length})</span>
            </button>
            <button
              onClick={() => setActiveView('vendors')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                activeView === 'vendors'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Vendor Compliance Scorecard ({vendorSummaries.length})</span>
            </button>
          </div>

          {activeView === 'invoices' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search GSTIN, vendor, invoice #..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-56 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {[
                  { id: 'all', label: `All (${rows.length})` },
                  { id: 'discrepancies', label: `Discrepancies (${summary.discrepancyCount})` },
                  { id: 'mismatch', label: `Value/Head Diff (${summary.mismatchCount})` },
                  { id: 'missing_2b', label: `Missing 2B (${summary.missingIn2BCount})` },
                  { id: 'missing_books', label: `Missing Books (${summary.missingInBooksCount})` },
                  { id: 'blocked_17_5', label: `17(5) Blocked (${summary.ineligible17_5Count})` },
                  { id: 'matched', label: `Matched (${summary.exactMatchCount + summary.toleranceMatchCount})` }
                ].map((pill) => (
                  <button
                    key={pill.id}
                    onClick={() => setStatusFilter(pill.id as StatusFilterOption)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      statusFilter === pill.id
                        ? 'bg-slate-900 text-white dark:bg-indigo-500'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* VIEW 1: INVOICE RECONCILIATION MATRIX */}
        {activeView === 'invoices' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-semibold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-3.5">Supplier &amp; GSTIN</th>
                  <th className="py-3 px-3">Invoice # &amp; Date (Books vs 2B)</th>
                  <th className="py-3 px-3 text-right">Books Tax (₹)</th>
                  <th className="py-3 px-3 text-right">GSTR-2B Tax (₹)</th>
                  <th className="py-3 px-3 text-right">Variance</th>
                  <th className="py-3 px-3">Status &amp; Discrepancy Flags</th>
                  <th className="py-3 px-3">ITC Decision / Claimable</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                      No invoices match the current filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr
                      key={row.pairKey}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition ${
                        row.hasCriticalFlag
                          ? 'bg-rose-50/25 dark:bg-rose-950/10'
                          : row.hasWarningFlag
                          ? 'bg-amber-50/25 dark:bg-amber-950/10'
                          : ''
                      }`}
                    >
                      <td className="py-3 px-3.5 align-top">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{row.supplierName}</div>
                        <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5">{row.supplierGstin}</div>
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {row.booksVoucher ? row.invoiceNumber : <span className="text-slate-400 italic">Not in Books</span>}
                        </div>
                        {row.gstr2bEntry && row.gstr2bEntry.invoiceNumber !== row.invoiceNumber && (
                          <div className="font-mono text-[10px] text-sky-600 dark:text-sky-400">
                            2B: {row.gstr2bEntry.invoiceNumber}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {row.booksVoucher ? row.invoiceDate : row.gstr2bInvoiceDate}
                          {row.gstr2bInvoiceDate && row.booksVoucher && row.gstr2bInvoiceDate !== row.invoiceDate && (
                            <span className="text-amber-600 dark:text-amber-400 ml-1">(2B: {row.gstr2bInvoiceDate})</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right align-top">
                        <div className="font-bold text-slate-900 dark:text-white">{fmtINR(row.booksTax)}</div>
                        <div className="text-[10px] text-slate-400">Taxable {fmtINR(row.booksTaxable)}</div>
                      </td>

                      <td className="py-3 px-3 text-right align-top">
                        <div className="font-bold text-indigo-600 dark:text-indigo-400">{fmtINR(row.gstr2bTax)}</div>
                        <div className="text-[10px] text-slate-400">Taxable {fmtINR(row.gstr2bTaxable)}</div>
                      </td>

                      <td className="py-3 px-3 text-right align-top">
                        {row.taxDifference === 0 ? (
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">₹0</span>
                        ) : (
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                              row.taxDifference > 0
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {row.taxDifference > 0 ? '+' : ''}
                            {fmtINR(row.taxDifference)}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top max-w-[260px]">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_BADGE_MAP[row.status]}`}
                        >
                          {row.status}
                        </span>
                        {row.flags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {row.flags.map((flag) => (
                              <span
                                key={flag.code}
                                title={flag.description}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  flag.severity === 'critical'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
                                    : flag.severity === 'warning'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {flag.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <span>{row.selectedDecision}</span>
                          {row.isOverridden && (
                            <span className="px-1 py-0.2 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 text-[9px]">
                              Manual
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] mt-0.5">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            Claim: {fmtINR(row.claimableITCTotal)}
                          </span>
                          {row.deferredITCTotal > 0 && (
                            <span className="text-rose-500 ml-1.5">
                              &middot; Held: {fmtINR(row.deferredITCTotal)}
                            </span>
                          )}
                          {row.ineligibleITCTotal > 0 && (
                            <span className="text-amber-600 ml-1.5">
                              &middot; Rev: {fmtINR(row.ineligibleITCTotal)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 text-right align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          {row.status === 'Missing in Books (2B Only)' && row.gstr2bEntry && (
                            <button
                              onClick={() => handleQuickBookFrom2B(row)}
                              className="px-2 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold transition"
                              title="Create Purchase Voucher in Books and Reconcile"
                            >
                              + Book Bill
                            </button>
                          )}
                          {row.status === 'Missing in GSTR-2B (Books Only)' &&
                            row.selectedDecision !== 'Hold / Defer ITC (Rule 36(4))' && (
                              <button
                                onClick={() => handleQuickHoldMissing2B(row)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold transition"
                              >
                                Hold ITC
                              </button>
                            )}
                          <button
                            onClick={() => openInspector(row)}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition"
                          >
                            Inspect / Flag
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: VENDOR COMPLIANCE SCORECARD */}
        {activeView === 'vendors' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-semibold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Supplier Name &amp; GSTIN</th>
                  <th className="py-3 px-3 text-center">Invoices</th>
                  <th className="py-3 px-3 text-center">Matched</th>
                  <th className="py-3 px-3 text-center">Mismatches</th>
                  <th className="py-3 px-3 text-center">Missing in 2B</th>
                  <th className="py-3 px-3 text-right">Books Tax</th>
                  <th className="py-3 px-3 text-right">2B Tax</th>
                  <th className="py-3 px-3 text-right">At-Risk / Held ITC</th>
                  <th className="py-3 px-3 text-center">Compliance Rating</th>
                  <th className="py-3 px-4 text-right">Vendor Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {vendorSummaries.map((v) => (
                  <tr key={v.supplierGstin} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{v.supplierName}</div>
                      <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">{v.supplierGstin}</div>
                    </td>
                    <td className="py-3 px-3 text-center font-semibold">{v.totalInvoices}</td>
                    <td className="py-3 px-3 text-center text-emerald-600 font-bold">{v.matchedCount}</td>
                    <td className="py-3 px-3 text-center text-amber-600 font-bold">{v.mismatchCount}</td>
                    <td className="py-3 px-3 text-center text-rose-600 font-bold">{v.missingIn2BCount}</td>
                    <td className="py-3 px-3 text-right font-medium">{fmtINR(v.booksTax)}</td>
                    <td className="py-3 px-3 text-right font-medium text-indigo-600 dark:text-indigo-400">{fmtINR(v.gstr2bTax)}</td>
                    <td className="py-3 px-3 text-right font-bold text-rose-600 dark:text-rose-400">
                      {fmtINR(v.atRiskITC)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          v.complianceRating === 'Compliant'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : v.complianceRating === 'Attention Needed'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {v.complianceRating}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {v.complianceRating !== 'Compliant' ? (
                        <button
                          onClick={() => handleOpenVendorNotice(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Vendor Notice</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center justify-end gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Clean
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* DISCREPANCY INSPECTOR & ITC DECISION MODAL */}
      {inspectRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <GitCompare className="w-4 h-4 text-indigo-500" />
                  <span>Discrepancy Inspector &amp; ITC Claim Decision</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {inspectRow.supplierName} &middot; GSTIN: <span className="font-mono">{inspectRow.supplierGstin}</span>
                </p>
              </div>
              <button
                onClick={() => setInspectRow(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              {/* Side-by-Side Comparison */}
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Attribute</th>
                      <th className="py-2.5 px-3">Purchase Register (Books)</th>
                      <th className="py-2.5 px-3">GST Portal (GSTR-2B)</th>
                      <th className="py-2.5 px-3 text-right">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr>
                      <td className="py-2 px-3 font-semibold text-slate-500">Invoice No.</td>
                      <td className="py-2 px-3 font-mono font-bold">{inspectRow.booksVoucher?.voucherNumber || 'Missing'}</td>
                      <td className="py-2 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">{inspectRow.gstr2bEntry?.invoiceNumber || 'Missing in 2B'}</td>
                      <td className="py-2 px-3 text-right">
                        {inspectRow.booksVoucher?.voucherNumber === inspectRow.gstr2bEntry?.invoiceNumber ? 'Match' : 'Check Format'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold text-slate-500">Invoice Date</td>
                      <td className="py-2 px-3">{inspectRow.booksVoucher?.date || '—'}</td>
                      <td className="py-2 px-3">{inspectRow.gstr2bEntry?.invoiceDate || '—'}</td>
                      <td className="py-2 px-3 text-right">
                        {inspectRow.booksVoucher && inspectRow.gstr2bEntry
                          ? inspectRow.booksVoucher.date === inspectRow.gstr2bEntry.invoiceDate
                            ? 'Exact'
                            : 'Date Diff'
                          : 'N/A'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold text-slate-500">Taxable Value</td>
                      <td className="py-2 px-3 font-semibold">{fmtINR(inspectRow.booksTaxable)}</td>
                      <td className="py-2 px-3 font-semibold">{fmtINR(inspectRow.gstr2bTaxable)}</td>
                      <td className="py-2 px-3 text-right font-mono">{fmtINR(inspectRow.taxableDifference)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold text-slate-500">IGST</td>
                      <td className="py-2 px-3">{fmtINR(inspectRow.booksIGST)}</td>
                      <td className="py-2 px-3">{fmtINR(inspectRow.gstr2bIGST)}</td>
                      <td className="py-2 px-3 text-right font-mono">{fmtINR(inspectRow.booksIGST - inspectRow.gstr2bIGST)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-semibold text-slate-500">CGST + SGST</td>
                      <td className="py-2 px-3">{fmtINR(inspectRow.booksCGST + inspectRow.booksSGST)}</td>
                      <td className="py-2 px-3">{fmtINR(inspectRow.gstr2bCGST + inspectRow.gstr2bSGST)}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {fmtINR(inspectRow.booksCGST + inspectRow.booksSGST - (inspectRow.gstr2bCGST + inspectRow.gstr2bSGST))}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 font-bold">
                      <td className="py-2.5 px-3">Total Tax / ITC</td>
                      <td className="py-2.5 px-3">{fmtINR(inspectRow.booksTax)}</td>
                      <td className="py-2.5 px-3 text-indigo-600 dark:text-indigo-400">{fmtINR(inspectRow.gstr2bTax)}</td>
                      <td className="py-2.5 px-3 text-right text-rose-600 dark:text-rose-400">{fmtINR(inspectRow.taxDifference)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Automated Discrepancy Flags */}
              <div className="space-y-2">
                <div className="font-bold text-slate-800 dark:text-slate-200 uppercase text-[10px]">
                  Automated Discrepancy Diagnostics
                </div>
                {inspectRow.flags.length === 0 ? (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Zero discrepancies detected. All fields match GSTR-2B statement cleanly.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {inspectRow.flags.map((flag) => (
                      <div
                        key={flag.code}
                        className={`p-3 rounded-xl border ${
                          flag.severity === 'critical'
                            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                            : flag.severity === 'warning'
                            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="font-bold">{flag.label}</div>
                        <div className="text-[11px] mt-0.5 opacity-90">{flag.description}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ITC Claim Action Selection */}
              <div className="space-y-2.5">
                <div className="font-bold text-slate-800 dark:text-slate-200 uppercase text-[10px]">
                  ITC Claim Action (Recommended: {inspectRow.recommendedDecision})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      'Claim Full ITC',
                      'Claim as per 2B (Lower)',
                      'Hold / Defer ITC (Rule 36(4))',
                      'Ineligible / Reverse ITC',
                      ...(inspectRow.status === 'Missing in Books (2B Only)'
                        ? ['Accept & Book in Register' as ITCClaimDecision]
                        : [])
                    ] as ITCClaimDecision[]
                  ).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setModalDecision(option)}
                      className={`p-2.5 rounded-xl border text-left font-semibold transition flex items-center justify-between ${
                        modalDecision === option
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{option}</span>
                      {modalDecision === option && <CheckCircle2 className="w-4 h-4 text-indigo-500" />}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Auditor Remarks / Working Paper Note
                  </label>
                  <input
                    type="text"
                    value={modalNote}
                    onChange={(e) => setModalNote(e.target.value)}
                    placeholder="e.g. Vendor contacted for credit note / Deferred till GSTR-1 reflects..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-900/80">
              <button
                onClick={() => setInspectRow(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveInspectorDecision}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition"
              >
                {modalDecision === 'Accept & Book in Register' && !inspectRow.booksVoucher
                  ? 'Accept & Create Purchase Voucher'
                  : 'Save ITC Decision'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VENDOR FOLLOW-UP NOTICE MODAL */}
      {noticeVendor && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Supplier GST Discrepancy Notice — {noticeVendor.supplierName}
                </h4>
                <p className="text-[11px] text-slate-500 font-mono">{noticeVendor.supplierGstin}</p>
              </div>
              <button
                onClick={() => setNoticeVendor(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <textarea
                rows={12}
                value={noticeText}
                onChange={(e) => setNoticeText(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setNoticeVendor(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  onClick={handleCopyNotice}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Discrepancy Notice</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT GSTR-2B JSON OR MANUAL ENTRY MODAL */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Import GST Portal GSTR-2B Statement ({returnPeriod})
                </h4>
                <p className="text-[11px] text-slate-500">
                  Upload official GSTN GSTR-2B JSON payload or add a 2B B2B invoice entry manually
                </p>
              </div>
              <button
                onClick={() => setIsImportOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  onClick={() => {
                    setImportTab('json');
                    setImportErrors([]);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 ${
                    importTab === 'json'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Import GSTR-2B JSON</span>
                </button>
                <button
                  onClick={() => {
                    setImportTab('manual');
                    setImportErrors([]);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 ${
                    importTab === 'manual'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Single 2B Entry</span>
                </button>
              </div>

              {importErrors.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                  {importErrors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              )}

              {importTab === 'json' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer font-semibold hover:bg-slate-100 dark:hover:bg-slate-700">
                      <Upload className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Choose .json File</span>
                      <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={handleLoadSampleGstnJson}
                      className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                    >
                      Load Sample GSTN 2B B2B Patch
                    </button>
                  </div>

                  <textarea
                    rows={9}
                    value={jsonText}
                    onChange={(e) => setJsonText(e.target.value)}
                    placeholder='Paste GSTN GSTR-2B JSON ({"data":{"docdata":{"b2b":[...]}}}) or an array of GSTR-2B entries...'
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                  />

                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={replaceExistingPeriod}
                      onChange={(e) => setReplaceExistingPeriod(e.target.checked)}
                    />
                    <span>Replace existing GSTR-2B entries for {returnPeriod} (uncheck to merge)</span>
                  </label>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setIsImportOpen(false)}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleImportJsonSubmit}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                    >
                      Parse &amp; Reconcile 2B JSON
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleManualEntrySubmit} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Supplier GSTIN *</label>
                      <input
                        type="text"
                        required
                        value={mGstin}
                        onChange={(e) => setMGstin(e.target.value.toUpperCase())}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Supplier Trade Name</label>
                      <input
                        type="text"
                        value={mName}
                        onChange={(e) => setMName(e.target.value)}
                        placeholder="e.g. Tata Communications Ltd"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Invoice Number *</label>
                      <input
                        type="text"
                        required
                        value={mInvNo}
                        onChange={(e) => setMInvNo(e.target.value)}
                        placeholder="e.g. TCL/26/9012"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Invoice Date</label>
                      <input
                        type="date"
                        value={mInvDate}
                        onChange={(e) => setMInvDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Taxable Value (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={mTaxable}
                        onChange={(e) => setMTaxable(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">GST Rate</label>
                        <select
                          value={mRate}
                          onChange={(e) => setMRate(Number(e.target.value))}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value={5}>5%</option>
                          <option value={12}>12%</option>
                          <option value={18}>18%</option>
                          <option value={28}>28%</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Supply Head</label>
                        <select
                          value={mSupplyType}
                          onChange={(e) => setMSupplyType(e.target.value as 'intra' | 'inter')}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                        >
                          <option value="intra">CGST + SGST</option>
                          <option value="inter">IGST</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">2B Portal ITC Availability</label>
                    <select
                      value={mItcAvl}
                      onChange={(e) => setMItcAvl(e.target.value as 'Available' | 'Not Available')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="Available">Available (Eligible B2B)</option>
                      <option value="Not Available">Not Available (Blocked / POS Mismatch)</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsImportOpen(false)}
                      className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                    >
                      Add to GSTR-2B &amp; Reconcile
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
