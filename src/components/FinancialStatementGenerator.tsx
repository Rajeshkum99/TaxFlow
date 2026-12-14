import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  SlidersHorizontal,
  RotateCcw,
  X,
  AlertTriangle
} from 'lucide-react';
import { AccountLedger, ClientCompany, UserProfile, Voucher } from '../types';
import {
  FinancialStatementConfig,
  generateFinancialStatements,
  getDefaultFinancialStatementConfig
} from '../services/financialStatements';
import {
  exportBalanceSheetCSV,
  exportBalanceSheetExcel,
  exportBalanceSheetPDF,
  exportFinancialStatementsPackageExcel,
  exportFinancialStatementsPackagePDF,
  exportProfitAndLossCSV,
  exportProfitAndLossExcel,
  exportProfitAndLossPDF,
  exportTrialBalanceCSV,
  exportTrialBalanceExcel,
  exportTrialBalancePDF
} from '../services/exportService';
import { storage } from '../services/storage';

interface FinancialStatementGeneratorProps {
  company: ClientCompany;
  ledgers: AccountLedger[];
  vouchers: Voucher[];
  user: UserProfile;
  initialView?: 'balancesheet' | 'pnl' | 'trialbalance';
}

const fmtINR = (val: number) =>
  `₹${Math.abs(val).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const FinancialStatementGenerator: React.FC<FinancialStatementGeneratorProps> = ({
  company,
  ledgers,
  vouchers,
  user,
  initialView = 'balancesheet'
}) => {
  const defaultConfig = useMemo(
    () => getDefaultFinancialStatementConfig(company, user),
    [company.id, company.financialYear, user.id]
  );

  const [config, setConfig] = useState<FinancialStatementConfig>(defaultConfig);
  const [activeStatement, setActiveStatement] = useState<'balancesheet' | 'pnl' | 'trialbalance'>(initialView);
  const [showParameters, setShowParameters] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);

  const report = useMemo(
    () => generateFinancialStatements(ledgers, vouchers, company, config, user),
    [ledgers, vouchers, company, config, user]
  );

  const { trialBalance: tb, profitAndLoss: pnl, balanceSheet: bs, ratios } = report;

  const updateField = <K extends keyof FinancialStatementConfig>(
    key: K,
    value: FinancialStatementConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetDefaults = () => {
    setConfig(getDefaultFinancialStatementConfig(company, user));
    setNotice('Reset statement generator parameters to FY defaults.');
  };

  const triggerExportNotice = (label: string) => {
    storage.logStatutoryFiling(
      {
        form: label,
        period: `FY ${company.financialYear}`,
        reference: `CIN-${company.cin || company.pan}`,
        entityType: 'Financial Statements',
        entityId: `FS-${company.id}-${company.financialYear}`,
        companyId: company.id,
        action: `Generated ${label}`,
        details: `Exported Schedule III statutory statements for ${company.name} (FY ${company.financialYear}). Signatory: ${config.caName} (${config.caMembershipNo}).`
      },
      user
    );
    setNotice(`Generated and downloaded ${label} for ${company.name} (FY ${company.financialYear}).`);
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{notice}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-600 dark:text-emerald-300"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Generator Header & Full Pack Exports */}
      <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Financial Statement Generator
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {company.name} · FY {company.financialYear} (AY {company.assessmentYear}) · Schedule III Balance Sheet, P&L Account & Trial Balance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowParameters((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showParameters ? 'Hide Assumptions' : 'Adjust Assumptions'}</span>
            </button>

            <button
              id="fs-export-pack-excel-btn"
              type="button"
              onClick={() => {
                exportFinancialStatementsPackageExcel(report, vouchers);
                triggerExportNotice('Complete Financial Statements Workbook (.xlsx)');
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Complete Pack (Excel)</span>
            </button>

            <button
              id="fs-export-pack-pdf-btn"
              type="button"
              onClick={() => {
                exportFinancialStatementsPackagePDF(report);
                triggerExportNotice('Complete Financial Statements Pack (.pdf)');
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export Complete Pack (PDF)</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Total Revenue</div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {fmtINR(pnl.totalRevenueFromOperations)}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Profit After Tax ({pnl.netMarginPct}%)</div>
            <div className={`text-sm font-bold font-mono tabular-nums mt-0.5 ${
              pnl.netProfitAfterTax >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}>
              {pnl.netProfitAfterTax < 0 ? '-' : ''}{fmtINR(pnl.netProfitAfterTax)}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Total Assets</div>
            <div className="text-sm font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
              {fmtINR(bs.totalAssets)}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Current Ratio / Working Cap.</div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {ratios.currentRatio !== null ? `${ratios.currentRatio.toFixed(2)}:1` : 'N/A'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
            <div className="text-[11px] text-slate-500">Trial Balance Audit</div>
            <div className={`text-sm font-bold font-mono tabular-nums mt-0.5 flex items-center gap-1 ${
              tb.isBalanced ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            }`}>
              {!tb.isBalanced && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
              <span>{tb.isBalanced ? 'Balanced (Dr = Cr)' : `Diff ${fmtINR(tb.difference)}`}</span>
            </div>
          </div>
        </div>

        {/* Configurable Statement Assumptions & Auditor Signatory Panel */}
        {showParameters && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Period Start
                </label>
                <input
                  type="date"
                  value={config.periodStart}
                  onChange={(e) => updateField('periodStart', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Period End / As At Date
                </label>
                <input
                  type="date"
                  value={config.asAtDate}
                  onChange={(e) => {
                    updateField('asAtDate', e.target.value);
                    updateField('periodEnd', e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Tax Provision Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  value={config.incomeTaxRatePct}
                  onChange={(e) => updateField('incomeTaxRatePct', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Depreciation Adj. (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={config.depreciationAdjustment}
                  onChange={(e) => updateField('depreciationAdjustment', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Closing Inventory (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={config.closingInventory}
                  onChange={(e) => updateField('closingInventory', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Auditor / ICAI M.No.
                </label>
                <input
                  type="text"
                  value={config.auditorMembershipNo}
                  onChange={(e) => updateField('auditorMembershipNo', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-5">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeItemizedSchedules}
                    onChange={(e) => updateField('includeItemizedSchedules', e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Show itemized ledger schedules in P&L & Balance Sheet</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.includeZeroBalances}
                    onChange={(e) => updateField('includeZeroBalances', e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Include zero-balance ledgers in Trial Balance</span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Statement Selector & Individual Export Toolbar */}
      <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setActiveStatement('balancesheet')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeStatement === 'balancesheet'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Balance Sheet
            </button>
            <button
              type="button"
              onClick={() => setActiveStatement('pnl')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeStatement === 'pnl'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Profit & Loss Account
            </button>
            <button
              type="button"
              onClick={() => setActiveStatement('trialbalance')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeStatement === 'trialbalance'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Trial Balance
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeStatement === 'balancesheet' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportBalanceSheetPDF(ledgers, vouchers, company, config, user);
                    triggerExportNotice('Balance Sheet (PDF)');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Balance Sheet PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportBalanceSheetExcel(ledgers, vouchers, company, config, user);
                    triggerExportNotice('Balance Sheet (Excel)');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Balance Sheet Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportBalanceSheetCSV(ledgers, vouchers, company, config, user);
                    triggerExportNotice('Balance Sheet (CSV)');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
                >
                  CSV
                </button>
              </>
            )}

            {activeStatement === 'pnl' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportProfitAndLossPDF(ledgers, vouchers, company, config, user);
                    triggerExportNotice('Profit & Loss Account (PDF)');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>P&L PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportProfitAndLossExcel(ledgers, vouchers, company, config, user);
                    triggerExportNotice('Profit & Loss Account (Excel)');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>P&L Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportProfitAndLossCSV(ledgers, vouchers, company, config, user);
                    triggerExportNotice('Profit & Loss Account (CSV)');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
                >
                  CSV
                </button>
              </>
            )}

            {activeStatement === 'trialbalance' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportTrialBalancePDF(ledgers, company, config, user);
                    triggerExportNotice('Trial Balance (PDF)');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Trial Balance PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportTrialBalanceExcel(ledgers, company, config, user);
                    triggerExportNotice('Trial Balance (Excel)');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Trial Balance Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportTrialBalanceCSV(ledgers, company);
                    triggerExportNotice('Trial Balance (CSV)');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
                >
                  CSV
                </button>
              </>
            )}
          </div>
        </div>

        {/* PREVIEW 1: BALANCE SHEET */}
        {activeStatement === 'balancesheet' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Balance Sheet (Schedule III Format)
                </h4>
                <p className="text-xs text-slate-500">As at {config.asAtDate}</p>
              </div>
              {!bs.isBalanced && (
                <div className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  Unadjusted Books Variance (Assets − Equity & Liabilities): {bs.reconciliationDifference < 0 ? '-' : ''}{fmtINR(bs.reconciliationDifference)}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-xs">
              {/* Equity & Liabilities */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-750 pb-2">
                  <span className="font-bold text-slate-900 dark:text-white">I. Equity & Liabilities</span>
                  <span className="font-mono text-slate-500">Amount (INR)</span>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">1. Shareholders&apos; / Partners&apos; Funds</div>
                  {config.includeItemizedSchedules ? (
                    bs.capitalItems.map((item, idx) => (
                      <div key={idx} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                        <span>{item.label}</span>
                        <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                      </div>
                    ))
                  ) : (
                    <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                      <span>Share / Partners&apos; Capital</span>
                      <span className="font-mono tabular-nums">{fmtINR(bs.shareCapital)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                    <span>Reserves & Surplus (Net Profit After Tax)</span>
                    <span className="font-mono tabular-nums">
                      {bs.reservesAndSurplus < 0 ? '-' : ''}{fmtINR(bs.reservesAndSurplus)}
                    </span>
                  </div>
                  <div className="flex justify-between pl-3 pt-1 font-semibold text-slate-800 dark:text-slate-200 border-t border-slate-100 dark:border-slate-800">
                    <span>Total Shareholders&apos; Funds</span>
                    <span className="font-mono tabular-nums">{fmtINR(bs.totalShareholdersFunds)}</span>
                  </div>

                  <div className="font-semibold text-slate-700 dark:text-slate-300 pt-3">2. Current Liabilities</div>
                  {config.includeItemizedSchedules ? (
                    <>
                      {bs.tradePayablesItems.map((item, idx) => (
                        <div key={`tp-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                          <span>Trade Payable · {item.label}</span>
                          <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                        </div>
                      ))}
                      {bs.dutiesTaxesPayableItems.map((item, idx) => (
                        <div key={`dt-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                          <span>Duties & Taxes · {item.label}</span>
                          <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                        </div>
                      ))}
                      {bs.otherCurrentLiabilityItems.map((item, idx) => (
                        <div key={`ocl-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                          <span>{item.label}</span>
                          <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                        </div>
                      ))}
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                        <span>Trade Payables (Sundry Creditors)</span>
                        <span className="font-mono tabular-nums">{fmtINR(bs.totalTradePayables)}</span>
                      </div>
                      <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                        <span>Duties & Taxes Payable (GST / TDS)</span>
                        <span className="font-mono tabular-nums">{fmtINR(bs.totalDutiesTaxesPayable)}</span>
                      </div>
                    </>
                  )}
                  {bs.shortTermTaxProvision > 0 && (
                    <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                      <span>Provision for Current Income Tax ({config.incomeTaxRatePct}%)</span>
                      <span className="font-mono tabular-nums">{fmtINR(bs.shortTermTaxProvision)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pl-3 pt-1 font-semibold text-slate-800 dark:text-slate-200 border-t border-slate-100 dark:border-slate-800">
                    <span>Total Current Liabilities</span>
                    <span className="font-mono tabular-nums">{fmtINR(bs.totalCurrentLiabilities)}</span>
                  </div>
                </div>

                <div className="flex justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800 font-bold text-sm text-slate-900 dark:text-white">
                  <span>Total Equity & Liabilities</span>
                  <span className="font-mono tabular-nums">{fmtINR(bs.totalEquityAndLiabilities)}</span>
                </div>
              </div>

              {/* Assets */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-750 pb-2">
                  <span className="font-bold text-slate-900 dark:text-white">II. Assets</span>
                  <span className="font-mono text-slate-500">Amount (INR)</span>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">1. Non-Current Assets</div>
                  {bs.fixedAssetItems.length === 0 && bs.accumulatedDepreciationAdj === 0 && (
                    <div className="flex justify-between pl-3 text-slate-500">
                      <span>Property, Plant & Equipment (Fixed Assets)</span>
                      <span className="font-mono tabular-nums">₹0</span>
                    </div>
                  )}
                  {bs.fixedAssetItems.map((item, idx) => (
                    <div key={`fa-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                      <span>{item.label}</span>
                      <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                    </div>
                  ))}
                  {bs.accumulatedDepreciationAdj > 0 && (
                    <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                      <span>Less: Depreciation Adjustment</span>
                      <span className="font-mono tabular-nums">-{fmtINR(bs.accumulatedDepreciationAdj)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pl-3 pt-1 font-semibold text-slate-800 dark:text-slate-200 border-t border-slate-100 dark:border-slate-800">
                    <span>Net Fixed Assets</span>
                    <span className="font-mono tabular-nums">
                      {bs.netFixedAssets < 0 ? '-' : ''}{fmtINR(bs.netFixedAssets)}
                    </span>
                  </div>

                  <div className="font-semibold text-slate-700 dark:text-slate-300 pt-3">2. Current Assets</div>
                  {bs.closingInventory > 0 && (
                    <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                      <span>Closing Inventory / WIP</span>
                      <span className="font-mono tabular-nums">{fmtINR(bs.closingInventory)}</span>
                    </div>
                  )}
                  {config.includeItemizedSchedules ? (
                    <>
                      {bs.tradeReceivableItems.map((item, idx) => (
                        <div key={`tr-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                          <span>Trade Receivable · {item.label}</span>
                          <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                        </div>
                      ))}
                      {bs.cashAndBankItems.map((item, idx) => (
                        <div key={`cb-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                          <span>Cash & Bank · {item.label}</span>
                          <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                        </div>
                      ))}
                      {bs.taxCreditAndCurrentAssetItems.map((item, idx) => (
                        <div key={`oca-${idx}`} className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                          <span>Input Credit / Asset · {item.label}</span>
                          <span className="font-mono tabular-nums">{fmtINR(item.amount)}</span>
                        </div>
                      ))}
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                        <span>Trade Receivables (Sundry Debtors)</span>
                        <span className="font-mono tabular-nums">{fmtINR(bs.totalTradeReceivables)}</span>
                      </div>
                      <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                        <span>Cash & Bank Balances</span>
                        <span className="font-mono tabular-nums">{fmtINR(bs.totalCashAndBank)}</span>
                      </div>
                      <div className="flex justify-between pl-3 text-slate-600 dark:text-slate-400">
                        <span>Input GST Credits & Other Current Assets</span>
                        <span className="font-mono tabular-nums">{fmtINR(bs.totalOtherCurrentAssets)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between pl-3 pt-1 font-semibold text-slate-800 dark:text-slate-200 border-t border-slate-100 dark:border-slate-800">
                    <span>Total Current Assets</span>
                    <span className="font-mono tabular-nums">{fmtINR(bs.totalCurrentAssets)}</span>
                  </div>
                </div>

                <div className="flex justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800 font-bold text-sm text-slate-900 dark:text-white">
                  <span>Total Assets</span>
                  <span className="font-mono tabular-nums">{fmtINR(bs.totalAssets)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PREVIEW 2: PROFIT & LOSS ACCOUNT */}
        {activeStatement === 'pnl' && (
          <div className="space-y-6">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Statement of Profit & Loss (Schedule III)
              </h4>
              <p className="text-xs text-slate-500">
                For the period {config.periodStart} to {config.periodEnd} · Revenue Source: {pnl.revenueSource === 'ledgers' ? 'Sales Accounts Ledgers' : 'Posted Sales Vouchers'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Particulars</th>
                    <th className="py-2.5 px-4 text-right">Sub-Schedule (INR)</th>
                    <th className="py-2.5 px-4 text-right">Total (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr className="font-semibold text-slate-800 dark:text-slate-200">
                    <td className="py-2.5 px-4">I. Revenue from Operations</td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono" />
                  </tr>
                  {(config.includeItemizedSchedules ? pnl.revenueItems : [{ label: 'Operating Sales & Service Revenue', amount: pnl.totalRevenueFromOperations }]).map((item, idx) => (
                    <tr key={`rev-${idx}`}>
                      <td className="py-2 px-4 pl-8 text-slate-600 dark:text-slate-400">
                        {item.code ? `${item.code} · ` : ''}{item.label}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtINR(item.amount)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono" />
                    </tr>
                  ))}
                  {pnl.otherIncomeItems.map((item, idx) => (
                    <tr key={`oi-${idx}`}>
                      <td className="py-2 px-4 pl-8 text-slate-600 dark:text-slate-400">{item.label}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtINR(item.amount)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono" />
                    </tr>
                  ))}
                  <tr className="font-bold bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white">
                    <td className="py-2.5 px-4">Total Income (I + II)</td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtINR(pnl.totalIncome)}</td>
                  </tr>

                  <tr className="font-semibold text-slate-800 dark:text-slate-200">
                    <td className="py-2.5 px-4">III. Direct Expenses & Cost of Services</td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono" />
                  </tr>
                  {(config.includeItemizedSchedules ? pnl.directExpenseItems : [{ label: 'Direct Operating Expenses', amount: pnl.totalDirectExpenses }]).map((item, idx) => (
                    <tr key={`de-${idx}`}>
                      <td className="py-2 px-4 pl-8 text-slate-600 dark:text-slate-400">
                        {item.code ? `${item.code} · ` : ''}{item.label}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtINR(item.amount)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono" />
                    </tr>
                  ))}
                  <tr className="font-bold bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white">
                    <td className="py-2.5 px-4">Gross Profit ({pnl.grossMarginPct}% Margin)</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                      Direct Exp: {fmtINR(pnl.totalDirectExpenses)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtINR(pnl.grossProfit)}</td>
                  </tr>

                  <tr className="font-semibold text-slate-800 dark:text-slate-200">
                    <td className="py-2.5 px-4">IV. Indirect & Operating Expenses</td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono" />
                  </tr>
                  {(config.includeItemizedSchedules ? pnl.indirectExpenseItems : [{ label: 'Indirect Operating Expenses', amount: pnl.totalIndirectExpenses }]).map((item, idx) => (
                    <tr key={`ie-${idx}`}>
                      <td className="py-2 px-4 pl-8 text-slate-600 dark:text-slate-400">
                        {item.code ? `${item.code} · ` : ''}{item.label}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtINR(item.amount)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono" />
                    </tr>
                  ))}
                  {pnl.depreciationExpense > 0 && (
                    <tr>
                      <td className="py-2 px-4 pl-8 text-slate-600 dark:text-slate-400">Depreciation & Amortization Adjustment</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtINR(pnl.depreciationExpense)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono" />
                    </tr>
                  )}
                  <tr className="font-semibold text-slate-900 dark:text-white">
                    <td className="py-2.5 px-4">Total Operating & Indirect Expenses</td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmtINR(pnl.totalOperatingAndOtherExpenses)}</td>
                  </tr>

                  <tr className="font-bold bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white">
                    <td className="py-2.5 px-4">V. Profit Before Tax (PBT)</td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {pnl.profitBeforeTax < 0 ? '-' : ''}{fmtINR(pnl.profitBeforeTax)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                      VI. Less: Provision for Current Income Tax ({config.incomeTaxRatePct}%)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono" />
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      -{fmtINR(pnl.taxProvision)}
                    </td>
                  </tr>
                  <tr className="font-bold text-sm bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-white">
                    <td className="py-3 px-4">VII. Net Profit After Tax (PAT · {pnl.netMarginPct}% Net Margin)</td>
                    <td className="py-3 px-4 text-right font-mono" />
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {pnl.netProfitAfterTax < 0 ? '-' : ''}{fmtINR(pnl.netProfitAfterTax)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PREVIEW 3: TRIAL BALANCE */}
        {activeStatement === 'trialbalance' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Trial Balance Statement
                </h4>
                <p className="text-xs text-slate-500">
                  As at {config.asAtDate} · {tb.lines.length} Ledger Accounts
                </p>
              </div>
              <div className={`text-xs font-semibold ${
                tb.isBalanced ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}>
                {tb.isBalanced
                  ? `Balanced (Total Dr = Total Cr = ${fmtINR(tb.totalDebit)})`
                  : `Books Difference: ${fmtINR(tb.difference)} (Dr ${fmtINR(tb.totalDebit)} vs Cr ${fmtINR(tb.totalCredit)})`}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">Particulars</th>
                    <th className="py-2.5 px-4">Group</th>
                    <th className="py-2.5 px-4 text-right">Opening</th>
                    <th className="py-2.5 px-4 text-right">Debit Balance (₹)</th>
                    <th className="py-2.5 px-4 text-right">Credit Balance (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tb.lines.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono text-slate-400">{l.code}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-200">{l.name}</td>
                      <td className="py-2.5 px-4 text-slate-500">{l.group}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                        {l.openingBalance > 0 ? `${fmtINR(l.openingBalance)} ${l.openingType}` : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {l.debitBalance > 0 ? fmtINR(l.debitBalance) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {l.creditBalance > 0 ? fmtINR(l.creditBalance) : '-'}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white">
                    <td className="py-3 px-4 font-mono">TOTAL</td>
                    <td className="py-3 px-4">Grand Total ({tb.lines.length} Ledgers)</td>
                    <td className="py-3 px-4 text-slate-500">All Groups</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">-</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{fmtINR(tb.totalDebit)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{fmtINR(tb.totalCredit)}</td>
                  </tr>
                  {!tb.isBalanced && (
                    <tr className="font-semibold bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300">
                      <td className="py-2.5 px-4 font-mono">DIFF</td>
                      <td className="py-2.5 px-4">Opening / Books Variance (Dr − Cr)</td>
                      <td className="py-2.5 px-4">Reconciliation</td>
                      <td className="py-2.5 px-4 text-right font-mono">-</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {tb.difference < 0 ? fmtINR(Math.abs(tb.difference)) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {tb.difference > 0 ? fmtINR(Math.abs(tb.difference)) : '-'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
