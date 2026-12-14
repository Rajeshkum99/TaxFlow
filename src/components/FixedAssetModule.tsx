import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  FileText,
  Landmark,
  Plus,
  Search,
  Tag,
  Trash2,
  TrendingDown,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AssetCategoryCoAct,
  AssetMethodCoAct,
  AssetShiftType,
  ClientCompany,
  FixedAsset,
  FixedAssetScheduleReport,
  ITAssetBlockId,
  UserProfile
} from '../types';
import {
  AVAILABLE_FINANCIAL_YEARS,
  CO_ACT_CATEGORY_PRESETS,
  IT_ACT_BLOCKS,
  computeCoActRates,
  diffDaysInclusive,
  generateFixedAssetSchedule,
  getFYLabelForDate,
  parseFYBounds
} from '../services/depreciationService';
import {
  exportFixedAssetRegisterExcel,
  exportFixedAssetSchedulePDF
} from '../services/exportService';
import { storage } from '../services/storage';

interface FixedAssetModuleProps {
  company: ClientCompany;
  fixedAssets: FixedAsset[];
  user: UserProfile;
  onSaveFixedAsset: (asset: FixedAsset) => void;
  onDeleteFixedAsset: (id: string) => void;
  onPostDepreciationVoucher: (report: FixedAssetScheduleReport) => void;
}

const fmtINR = (val: number) =>
  `₹${Math.round(val).toLocaleString('en-IN')}`;

export const FixedAssetModule: React.FC<FixedAssetModuleProps> = ({
  company,
  fixedAssets,
  user,
  onSaveFixedAsset,
  onDeleteFixedAsset,
  onPostDepreciationVoucher
}) => {
  const [selectedFY, setSelectedFY] = useState<string>('2025-26');
  const [methodOverride, setMethodOverride] = useState<AssetMethodCoAct | 'ASSET_DEFAULT'>('ASSET_DEFAULT');
  const [activeSubTab, setActiveSubTab] = useState<'coact' | 'itact' | 'deferred_tax'>('coact');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Disposed / Sold'>('ALL');
  const [expandedBlocks, setExpandedBlocks] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Add / Edit Modal State
  const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [formState, setFormState] = useState<{
    assetCode: string;
    assetName: string;
    description: string;
    location: string;
    department: string;
    serialOrRegNo: string;
    vendorName: string;
    invoiceRef: string;
    acquisitionDate: string;
    putToUseDate: string;
    purchaseCost: number;
    gstItcClaimed: number;
    coActCategory: AssetCategoryCoAct;
    coActMethod: AssetMethodCoAct;
    usefulLifeYears: number;
    residualValue: number;
    shiftType: AssetShiftType;
    itBlockId: ITAssetBlockId;
    eligibleForAddlDep32iia: boolean;
  }>({
    assetCode: '',
    assetName: '',
    description: '',
    location: company.state,
    department: 'Operations',
    serialOrRegNo: '',
    vendorName: '',
    invoiceRef: '',
    acquisitionDate: '2025-07-01',
    putToUseDate: '2025-07-05',
    purchaseCost: 250000,
    gstItcClaimed: 45000,
    coActCategory: 'Computers & End-User Devices',
    coActMethod: 'WDV',
    usefulLifeYears: 3,
    residualValue: 12500,
    shiftType: 'Single Shift',
    itBlockId: 'IT_B6_COMPUTERS_40',
    eligibleForAddlDep32iia: false
  });

  // Dispose Modal State
  const [disposingAsset, setDisposingAsset] = useState<FixedAsset | null>(null);
  const [disposalDate, setDisposalDate] = useState<string>('2026-01-15');
  const [saleProceeds, setSaleProceeds] = useState<number>(0);
  const [disposalReason, setDisposalReason] = useState<string>('Sold / Scrapped in normal course');

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  // Compute Full Dual-Act Schedule
  const scheduleReport = useMemo(
    () =>
      generateFixedAssetSchedule({
        assets: fixedAssets,
        fyLabel: selectedFY,
        company,
        coActMethodOverride: methodOverride
      }),
    [fixedAssets, selectedFY, company, methodOverride]
  );

  // Filtered Companies Act rows
  const filteredCoActRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scheduleReport.coActRows.filter((row) => {
      const matchesCategory =
        categoryFilter === 'ALL' || row.asset.coActCategory === categoryFilter;
      const matchesStatus =
        statusFilter === 'ALL' || row.asset.status === statusFilter;
      const matchesSearch =
        !q ||
        row.asset.assetCode.toLowerCase().includes(q) ||
        row.asset.assetName.toLowerCase().includes(q) ||
        row.asset.location.toLowerCase().includes(q) ||
        (row.asset.serialOrRegNo || '').toLowerCase().includes(q);
      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [scheduleReport.coActRows, searchQuery, categoryFilter, statusFilter]);

  const openAddAssetModal = () => {
    const nextNum = fixedAssets.length + 1;
    const defaultCat: AssetCategoryCoAct = 'Computers & End-User Devices';
    const preset = CO_ACT_CATEGORY_PRESETS[defaultCat];
    const defaultCost = 250000;
    setEditingAssetId(null);
    setFormState({
      assetCode: `FA-${selectedFY.slice(0, 4)}-${String(nextNum).padStart(3, '0')}`,
      assetName: '',
      description: '',
      location: company.address.split(',').slice(-1)[0]?.trim() || company.state,
      department: 'Operations',
      serialOrRegNo: '',
      vendorName: '',
      invoiceRef: '',
      acquisitionDate: `${parseFYBounds(selectedFY).startYear}-07-01`,
      putToUseDate: `${parseFYBounds(selectedFY).startYear}-07-05`,
      purchaseCost: defaultCost,
      gstItcClaimed: Math.round(defaultCost * 0.18),
      coActCategory: defaultCat,
      coActMethod: preset.defaultMethod,
      usefulLifeYears: preset.usefulLifeYears,
      residualValue: Math.round(defaultCost * 0.05),
      shiftType: 'Single Shift',
      itBlockId: preset.defaultITBlockId,
      eligibleForAddlDep32iia: false
    });
    setIsAssetModalOpen(true);
  };

  const openEditAssetModal = (asset: FixedAsset) => {
    setEditingAssetId(asset.id);
    setFormState({
      assetCode: asset.assetCode,
      assetName: asset.assetName,
      description: asset.description || '',
      location: asset.location,
      department: asset.department || '',
      serialOrRegNo: asset.serialOrRegNo || '',
      vendorName: asset.vendorName || '',
      invoiceRef: asset.invoiceRef || '',
      acquisitionDate: asset.acquisitionDate,
      putToUseDate: asset.putToUseDate,
      purchaseCost: asset.purchaseCost,
      gstItcClaimed: asset.gstItcClaimed,
      coActCategory: asset.coActCategory,
      coActMethod: asset.coActMethod,
      usefulLifeYears: asset.usefulLifeYears,
      residualValue: asset.residualValue,
      shiftType: asset.shiftType,
      itBlockId: asset.itBlockId,
      eligibleForAddlDep32iia: asset.eligibleForAddlDep32iia
    });
    setIsAssetModalOpen(true);
  };

  const handleCategoryChange = (cat: AssetCategoryCoAct) => {
    const preset = CO_ACT_CATEGORY_PRESETS[cat];
    const residual =
      cat === 'Freehold Land' || cat === 'Intangible Assets (Software & Licenses)'
        ? 0
        : Math.round((formState.purchaseCost || 0) * 0.05);
    setFormState((prev) => ({
      ...prev,
      coActCategory: cat,
      coActMethod: preset.defaultMethod,
      usefulLifeYears: preset.usefulLifeYears,
      residualValue: residual,
      itBlockId: preset.defaultITBlockId,
      eligibleForAddlDep32iia:
        preset.defaultITBlockId === 'IT_B4_PM_15' ? prev.eligibleForAddlDep32iia : false
    }));
  };

  const handleSaveAssetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.assetName.trim() || !formState.assetCode.trim()) return;
    const existing = editingAssetId ? fixedAssets.find((a) => a.id === editingAssetId) : undefined;

    const payload: FixedAsset = {
      id: editingAssetId || `fa-${Date.now()}`,
      companyId: company.id,
      assetCode: formState.assetCode.trim().toUpperCase(),
      assetName: formState.assetName.trim(),
      description: formState.description.trim() || undefined,
      location: formState.location.trim() || company.state,
      department: formState.department.trim() || undefined,
      serialOrRegNo: formState.serialOrRegNo.trim() || undefined,
      vendorName: formState.vendorName.trim() || undefined,
      invoiceRef: formState.invoiceRef.trim() || undefined,
      acquisitionDate: formState.acquisitionDate,
      putToUseDate: formState.putToUseDate,
      purchaseCost: Math.max(0, Number(formState.purchaseCost) || 0),
      gstItcClaimed: Math.max(0, Number(formState.gstItcClaimed) || 0),
      coActCategory: formState.coActCategory,
      coActMethod: formState.coActMethod,
      usefulLifeYears: Math.max(0, Number(formState.usefulLifeYears) || 0),
      residualValue: Math.max(0, Number(formState.residualValue) || 0),
      shiftType: formState.shiftType,
      itBlockId: formState.itBlockId,
      eligibleForAddlDep32iia: formState.eligibleForAddlDep32iia,
      status: existing?.status || 'Active',
      disposalDate: existing?.disposalDate,
      saleProceeds: existing?.saleProceeds,
      disposalReason: existing?.disposalReason,
      createdBy: existing?.createdBy || user.name,
      createdAt: existing?.createdAt || new Date().toISOString()
    };

    onSaveFixedAsset(payload);
    setIsAssetModalOpen(false);
    showNotice(
      `${editingAssetId ? 'Updated' : 'Capitalized'} fixed asset ${payload.assetCode} (${payload.assetName}). Schedule II & Section 32 blocks recalculated.`
    );
  };

  const handleConfirmDisposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!disposingAsset) return;
    const updated: FixedAsset = {
      ...disposingAsset,
      status: 'Disposed / Sold',
      disposalDate,
      saleProceeds: Math.max(0, Number(saleProceeds) || 0),
      disposalReason: disposalReason.trim() || 'Sold / Scrapped'
    };
    onSaveFixedAsset(updated);
    setDisposingAsset(null);
    showNotice(
      `Recorded disposal of ${updated.assetCode} on ${disposalDate} for ${fmtINR(updated.saleProceeds || 0)}. Profit/Loss & IT Block WDV updated.`
    );
  };

  const handleExportExcel = () => {
    exportFixedAssetRegisterExcel(scheduleReport, company);
    storage.logStatutoryFiling(
      {
        form: 'FAR Schedule II & Form 3CD (.xlsx)',
        period: `FY ${selectedFY}`,
        reference: `FAR-${company.pan}-${selectedFY}`,
        entityType: 'Fixed Asset Register',
        entityId: `FAR-XLSX-${selectedFY}`,
        companyId: company.id,
        action: `Exported Fixed Asset Register Workbook (FY ${selectedFY})`,
        details: `Downloaded multi-sheet Fixed Asset Register (.xlsx) covering Companies Act Schedule II (Dep: ${fmtINR(scheduleReport.coActTotals.currentFYDepreciation)}), IT Act Sec 32 (Dep: ${fmtINR(scheduleReport.itTotals.totalITDepreciation)}), and AS-22 Deferred Tax schedule.`
      },
      user
    );
    showNotice(`Exported FY ${selectedFY} Fixed Asset Register workbook (.xlsx).`);
  };

  const handleExportPDF = () => {
    exportFixedAssetSchedulePDF(scheduleReport, company);
    storage.logStatutoryFiling(
      {
        form: 'Fixed Asset Schedule PDF',
        period: `FY ${selectedFY}`,
        reference: `FAR-PDF-${selectedFY}`,
        entityType: 'Fixed Asset Register',
        entityId: `FAR-PDF-${selectedFY}`,
        companyId: company.id,
        action: `Exported Fixed Asset Schedule PDF (FY ${selectedFY})`,
        details: `Generated statutory audit Fixed Asset Schedule PDF for ${company.name} (FY ${selectedFY}).`
      },
      user
    );
    showNotice(`Downloaded FY ${selectedFY} Fixed Asset Schedule PDF.`);
  };

  const handlePostDepreciationJV = () => {
    onPostDepreciationVoucher(scheduleReport);
    confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
    showNotice(
      `Posted Depreciation Journal Voucher for FY ${selectedFY} (${fmtINR(scheduleReport.coActTotals.currentFYDepreciation)}) to General Ledger.`
    );
  };

  // Live modal preview rates
  const previewRates = computeCoActRates({
    purchaseCost: formState.purchaseCost,
    residualValue: formState.residualValue,
    usefulLifeYears: formState.usefulLifeYears
  });
  const previewPutFYBounds = parseFYBounds(getFYLabelForDate(formState.putToUseDate));
  const previewDaysInFY = diffDaysInclusive(formState.putToUseDate, previewPutFYBounds.endDate);
  const previewIsFull180 = previewDaysInFY >= 180;
  const previewITRate = IT_ACT_BLOCKS[formState.itBlockId].ratePct;

  const toggleBlockExpand = (blockId: string) => {
    setExpandedBlocks((prev) => ({ ...prev, [blockId]: !prev[blockId] }));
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

      {/* Header & Controls Bar */}
      <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Fixed Asset Register &amp; Statutory Depreciation Engine
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span>{company.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">PAN: {company.pan}</span>
            <span aria-hidden="true">·</span>
            <span>Companies Act, 2013 (Schedule II) &amp; Income Tax Act, 1961 (Sec 32)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <label htmlFor="far-fy-select" className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              FY:
            </label>
            <select
              id="far-fy-select"
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              className="text-xs font-semibold py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              {AVAILABLE_FINANCIAL_YEARS.map((y) => (
                <option key={y.fyLabel} value={y.fyLabel}>
                  FY {y.fyLabel} ({y.ayLabel})
                </option>
              ))}
            </select>
          </div>

          <select
            id="far-method-override"
            value={methodOverride}
            onChange={(e) => setMethodOverride(e.target.value as AssetMethodCoAct | 'ASSET_DEFAULT')}
            title="Compare Companies Act Depreciation across WDV vs SLM"
            className="text-xs font-semibold py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          >
            <option value="ASSET_DEFAULT">Book Method: Asset Default</option>
            <option value="WDV">Simulate All: WDV (Schedule II)</option>
            <option value="SLM">Simulate All: SLM (Schedule II)</option>
          </select>

          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel Register</span>
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold transition whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            <span>Schedule PDF</span>
          </button>

          <button
            type="button"
            onClick={handlePostDepreciationJV}
            disabled={scheduleReport.coActTotals.currentFYDepreciation <= 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 text-xs font-semibold transition whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            <span>Post Dep JV</span>
          </button>

          <button
            type="button"
            onClick={openAddAssetModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Asset</span>
          </button>
        </div>
      </div>

      {/* 4 Single-Elevation KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Closing Gross Block (FY {selectedFY})
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
            {fmtINR(scheduleReport.coActTotals.closingGrossBlock)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            Op: {fmtINR(scheduleReport.coActTotals.openingGrossBlock)} · Add: {fmtINR(scheduleReport.coActTotals.additionsDuringFY)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Companies Act Dep (Schedule II)
          </div>
          <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1 font-mono tabular-nums">
            {fmtINR(scheduleReport.coActTotals.currentFYDepreciation)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            {scheduleReport.coActRows.length} Active Assets · Cl. Net Block: {fmtINR(scheduleReport.coActTotals.closingNetBlock)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Income Tax Dep (Sec 32)
          </div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 font-mono tabular-nums">
            {fmtINR(scheduleReport.itTotals.totalITDepreciation)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            Normal: {fmtINR(scheduleReport.itTotals.normalDepreciation)} · Addl 32(1)(iia): {fmtINR(scheduleReport.itTotals.additionalDepreciation)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            AS-22 {scheduleReport.deferredTax.deferredTaxPosition}
          </div>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1 font-mono tabular-nums">
            {fmtINR(scheduleReport.deferredTax.deferredTaxBalance)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            Book − Tax Diff: {fmtINR(scheduleReport.deferredTax.cumulativeTimingDifference)} @ {scheduleReport.deferredTax.applicableTaxRatePct}%
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        <button
          type="button"
          onClick={() => setActiveSubTab('coact')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
            activeSubTab === 'coact'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Companies Act Schedule II ({scheduleReport.coActRows.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('itact')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
            activeSubTab === 'itact'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Income Tax Sec 32 Blocks ({scheduleReport.itBlocks.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('deferred_tax')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
            activeSubTab === 'deferred_tax'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Book vs Tax &amp; Deferred Tax (AS-22)
        </button>
      </div>

      {/* TAB 1: COMPANIES ACT 2013 (SCHEDULE II) REGISTER */}
      {activeSubTab === 'coact' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Unit-Wise Fixed Asset Register — Schedule II (Companies Act, 2013)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Exact day-wise pro-rata WDV / SLM computation with 5% residual value floor and shift multipliers
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tag, name, serial..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-48"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="py-1.5 px-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="ALL">All Categories</option>
                {Object.keys(CO_ACT_CATEGORY_PRESETS).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'Active' | 'Disposed / Sold')}
                className="py-1.5 px-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="ALL">All Status</option>
                <option value="Active">Active Assets</option>
                <option value="Disposed / Sold">Disposed / Sold</option>
              </select>
            </div>
          </div>

          {filteredCoActRows.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Landmark className="w-9 h-9 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No Fixed Assets match the selected FY {selectedFY} filters
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Add a capitalized asset with a Put-to-Use date on or before {scheduleReport.fyEndDate} to automatically generate Schedule II and Section 32 schedules.
              </p>
              <button
                type="button"
                onClick={openAddAssetModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Capitalize Fixed Asset</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-750 text-slate-500 dark:text-slate-400 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Asset Code &amp; Description</th>
                    <th className="py-2.5 px-3">Schedule II Spec</th>
                    <th className="py-2.5 px-3 text-right">Op. Gross Block</th>
                    <th className="py-2.5 px-3 text-right">Additions</th>
                    <th className="py-2.5 px-3 text-right">Disposals</th>
                    <th className="py-2.5 px-3 text-right">Cl. Gross Block</th>
                    <th className="py-2.5 px-3 text-right">Op. Accum Dep</th>
                    <th className="py-2.5 px-3 text-right">FY {selectedFY} Dep</th>
                    <th className="py-2.5 px-3 text-right">Cl. Net Block</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCoActRows.map((row) => {
                    const a = row.asset;
                    const isDisposed = row.profitOrLossOnDisposal !== null;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 max-w-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              {a.assetCode}
                            </span>
                            {a.status === 'Disposed / Sold' && (
                              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                Disposed ({a.disposalDate})
                              </span>
                            )}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {a.assetName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {a.coActCategory} · Put to Use: {a.putToUseDate}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {row.effectiveMethod} {row.annualRatePct}% ({a.usefulLifeYears}y)
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {row.daysActiveInFY}/{row.totalDaysInFY}d
                            {row.shiftMultiplier > 1 ? ` · ${row.shiftMultiplier}x Shift` : ''}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {fmtINR(row.openingGrossBlock)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          {row.additionsDuringFY > 0 ? `+${fmtINR(row.additionsDuringFY)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {row.disposalsGrossBlock > 0 ? `-${fmtINR(row.disposalsGrossBlock)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {fmtINR(row.closingGrossBlock)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {fmtINR(row.openingAccumDep)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
                          {fmtINR(row.currentFYDepreciation)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {fmtINR(row.closingNetBlock)}
                          </div>
                          {isDisposed && row.profitOrLossOnDisposal !== null && (
                            <div
                              className={`text-[10px] font-semibold ${
                                row.profitOrLossOnDisposal >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              Sale {row.profitOrLossOnDisposal >= 0 ? 'Gain' : 'Loss'}:{' '}
                              {fmtINR(Math.abs(row.profitOrLossOnDisposal))}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditAssetModal(a)}
                              title="Edit Fixed Asset"
                              className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {a.status !== 'Disposed / Sold' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDisposingAsset(a);
                                  setDisposalDate(`${parseFYBounds(selectedFY).endYear}-01-15`);
                                  setSaleProceeds(Math.round(row.closingNetBlock * 0.85));
                                  setDisposalReason('Sold / Retired from service');
                                }}
                                title="Dispose / Sell Asset"
                                className="p-1.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/60 text-amber-600 dark:text-amber-400 transition"
                              >
                                <Tag className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteFixedAsset(a.id);
                                showNotice(`Removed asset ${a.assetCode} from Fixed Asset Register.`);
                              }}
                              title="Delete Asset Entry"
                              className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-700">
                    <td className="py-3 px-3" colSpan={2}>
                      Total Schedule II Block ({filteredCoActRows.length} Assets)
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {fmtINR(scheduleReport.coActTotals.openingGrossBlock)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {fmtINR(scheduleReport.coActTotals.additionsDuringFY)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {fmtINR(scheduleReport.coActTotals.disposalsGrossBlock)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {fmtINR(scheduleReport.coActTotals.closingGrossBlock)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {fmtINR(scheduleReport.coActTotals.openingAccumDep)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                      {fmtINR(scheduleReport.coActTotals.currentFYDepreciation)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {fmtINR(scheduleReport.coActTotals.closingNetBlock)}
                    </td>
                    <td className="py-3 px-3" />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INCOME TAX ACT 1961 SECTION 32 BLOCK OF ASSETS */}
      {activeSubTab === 'itact' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Section 32 Block of Assets Schedule — Form 3CD Clause 18 (FY {selectedFY})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatically applies the 180-Day Put-to-Use Proviso (50% rate on post-Oct 3 additions), Section 50 STCG/STCL, and Additional Dep u/s 32(1)(iia).
              </p>
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              180-Day Cutoff: {parseFYBounds(selectedFY).startYear}-10-03
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-750 text-slate-500 dark:text-slate-400 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Block of Assets (Appendix I)</th>
                  <th className="py-2.5 px-3 text-center">Rate</th>
                  <th className="py-2.5 px-3 text-right">Opening WDV</th>
                  <th className="py-2.5 px-3 text-right">Add ≥ 180d</th>
                  <th className="py-2.5 px-3 text-right">Add &lt; 180d</th>
                  <th className="py-2.5 px-3 text-right">Disposals</th>
                  <th className="py-2.5 px-3 text-right">Normal Dep</th>
                  <th className="py-2.5 px-3 text-right">Addl 32(1)(iia)</th>
                  <th className="py-2.5 px-3 text-right">Total IT Dep</th>
                  <th className="py-2.5 px-3 text-right">Closing WDV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scheduleReport.itBlocks.map((block) => {
                  const isOpen = Boolean(expandedBlocks[block.blockId]);
                  return (
                    <React.Fragment key={block.blockId}>
                      <tr
                        onClick={() => toggleBlockExpand(block.blockId)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                      >
                        <td className="py-2.5 px-3">
                          <div className="flex items-start gap-2">
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {block.blockName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {block.sectionRef} · {block.assetBreakdowns.length} asset item(s)
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                          {block.ratePct}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {fmtINR(block.openingWDV)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          {block.additionsFullRate > 0 ? `+${fmtINR(block.additionsFullRate)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          {block.additionsHalfRate > 0 ? `+${fmtINR(block.additionsHalfRate)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {block.disposalsProceeds > 0 ? `-${fmtINR(block.disposalsProceeds)}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {fmtINR(block.normalDepreciation)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-purple-600 dark:text-purple-400">
                          {block.additionalDepreciation32iia > 0
                            ? fmtINR(block.additionalDepreciation32iia)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {fmtINR(block.totalITDepreciation)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          <div>{fmtINR(block.closingWDV)}</div>
                          {block.stcgOrLossSec50 !== 0 && (
                            <div
                              className={`text-[10px] font-semibold ${
                                block.stcgOrLossSec50 > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {block.stcgOrLossSec50 > 0
                                ? `STCG u/s 50: ${fmtINR(block.stcgOrLossSec50)}`
                                : `STCL u/s 50(2): ${fmtINR(Math.abs(block.stcgOrLossSec50))}`}
                            </div>
                          )}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-slate-50/70 dark:bg-slate-900/50">
                          <td colSpan={10} className="px-8 py-3">
                            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-2">
                              Asset Constituents in Block ({block.blockName}) — Full-Rate Base: {fmtINR(block.fullRateBase)} · Half-Rate Base: {fmtINR(block.halfRateBase)}
                            </div>
                            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-850">
                              {block.assetBreakdowns.map((item, idx) => (
                                <div
                                  key={`${item.assetId}-${idx}`}
                                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                      {item.assetCode}
                                    </span>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">
                                      {item.assetName}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    <span>Put to Use: {item.putToUseDate}</span>
                                    <span
                                      className={
                                        item.classification === 'Addition (< 180 Days)'
                                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                          : item.classification === 'Addition (>= 180 Days)'
                                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                          : item.classification === 'Disposed During FY'
                                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                          : ''
                                      }
                                    >
                                      {item.classification}
                                      {item.daysPutToUseInFY > 0 ? ` (${item.daysPutToUseInFY}d)` : ''}
                                    </span>
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                      {fmtINR(item.costOrProceeds)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

                <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-700">
                  <td className="py-3 px-3" colSpan={2}>
                    Total Section 32 Block Summary
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {fmtINR(scheduleReport.itTotals.openingWDV)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmtINR(scheduleReport.itTotals.additionsFullRate)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {fmtINR(scheduleReport.itTotals.additionsHalfRate)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    {fmtINR(scheduleReport.itTotals.disposalsProceeds)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {fmtINR(scheduleReport.itTotals.normalDepreciation)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-purple-600 dark:text-purple-400">
                    {fmtINR(scheduleReport.itTotals.additionalDepreciation)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmtINR(scheduleReport.itTotals.totalITDepreciation)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {fmtINR(scheduleReport.itTotals.closingWDV)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: BOOK VS TAX RECONCILIATION (AS-22 / IND AS 12 DEFERRED TAX) */}
      {activeSubTab === 'deferred_tax' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calculator className="w-4 h-4 text-indigo-500" />
                AS-22 / Ind AS 12 Timing Difference Computation (FY {selectedFY})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Automated Book WDV (Schedule II) vs Income Tax WDV (Section 32) Deferred Tax impact
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="flex justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-400">
                  Book Depreciation (Companies Act Schedule II)
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {fmtINR(scheduleReport.coActTotals.currentFYDepreciation)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-400">
                  Tax Depreciation Claimable u/s 32 (Income Tax Act)
                </span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {fmtINR(scheduleReport.itTotals.totalITDepreciation)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-400">
                  Current Year Timing Difference (Book Dep − Tax Dep)
                </span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {scheduleReport.deferredTax.currentYearTimingDiff >= 0 ? '+' : ''}
                  {fmtINR(scheduleReport.deferredTax.currentYearTimingDiff)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-400">
                  Closing Book Net Carrying Block (Schedule II)
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {fmtINR(scheduleReport.deferredTax.bookClosingNetBlock)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-slate-600 dark:text-slate-400">
                  Closing Tax WDV Pool (Section 32)
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                  {fmtINR(scheduleReport.deferredTax.taxClosingWDV)}
                </span>
              </div>
              <div className="flex justify-between py-3 bg-slate-50 dark:bg-slate-800/70 px-3 rounded-lg mt-2">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    Closing {scheduleReport.deferredTax.deferredTaxPosition}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Computed @ {scheduleReport.deferredTax.applicableTaxRatePct}% ({company.constitution})
                  </div>
                </div>
                <span className="font-mono text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {fmtINR(scheduleReport.deferredTax.deferredTaxBalance)}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-500" />
                Statutory Compliance Notes (ICAI &amp; Income Tax Rules)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Key statutory rules automatically enforced by TaxFlow Pro
              </p>
            </div>

            <ul className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <li className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white">
                  1. Schedule II Useful Life &amp; 5% Residual Floor:
                </span>{' '}
                Companies Act WDV rates are derived directly from{' '}
                <span className="font-mono">r = 1 - (Residual / Cost)^(1/Life)</span> so Net Carrying Amount never drops below the stipulated residual value.
              </li>
              <li className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white">
                  2. Proviso to Section 32(1) (180-Day Rule):
                </span>{' '}
                Assets put to use for less than 180 days in a Financial Year (after October 3) automatically receive 50% of the normal IT Act Block rate.
              </li>
              <li className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-900 dark:text-white">
                  3. Additional Depreciation u/s 32(1)(iia):
                </span>{' '}
                Eligible new manufacturing Plant &amp; Machinery earns 20% additional depreciation (or 10% in year 1 + 10% balance carried automatically to year 2 when used &lt; 180 days).
              </li>
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">
                  4. Section 50 Short-Term Capital Gain / Loss:
                </span>{' '}
                When asset disposal proceeds exceed the entire Block Value or the Block ceases to exist physically, STCG or Terminal STCL u/s 50 is flagged instead of WDV depreciation.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* ADD / EDIT FIXED ASSET MODAL */}
      {isAssetModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingAssetId ? 'Edit Fixed Asset Details' : 'Capitalize New Fixed Asset'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto-configures Companies Act Schedule II life/rate and Income Tax Section 32 block
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAssetModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssetSubmit} className="p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Asset Tag / Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.assetCode}
                    onChange={(e) => setFormState({ ...formState, assetCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Asset Name &amp; Specification *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Apple MacBook Pro M3 Fleet / CNC Machine"
                    value={formState.assetName}
                    onChange={(e) => setFormState({ ...formState, assetName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Schedule II Asset Class *
                  </label>
                  <select
                    value={formState.coActCategory}
                    onChange={(e) => handleCategoryChange(e.target.value as AssetCategoryCoAct)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {Object.keys(CO_ACT_CATEGORY_PRESETS).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Income Tax Block (Sec 32) *
                  </label>
                  <select
                    value={formState.itBlockId}
                    onChange={(e) =>
                      setFormState({ ...formState, itBlockId: e.target.value as ITAssetBlockId })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {(Object.keys(IT_ACT_BLOCKS) as ITAssetBlockId[]).map((bid) => (
                      <option key={bid} value={bid}>
                        {IT_ACT_BLOCKS[bid].blockName} ({IT_ACT_BLOCKS[bid].ratePct}%)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Location / Department
                  </label>
                  <input
                    type="text"
                    value={formState.location}
                    onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Acquisition Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.acquisitionDate}
                    onChange={(e) => setFormState({ ...formState, acquisitionDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Put-to-Use Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.putToUseDate}
                    onChange={(e) => setFormState({ ...formState, putToUseDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Capitalized Cost (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formState.purchaseCost}
                    onChange={(e) => {
                      const cost = Number(e.target.value) || 0;
                      const res =
                        formState.coActCategory === 'Freehold Land' ||
                        formState.coActCategory === 'Intangible Assets (Software & Licenses)'
                          ? 0
                          : Math.round(cost * 0.05);
                      setFormState({ ...formState, purchaseCost: cost, residualValue: res });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Residual Value (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formState.residualValue}
                    onChange={(e) =>
                      setFormState({ ...formState, residualValue: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Co. Act Method
                  </label>
                  <select
                    value={formState.coActMethod}
                    onChange={(e) =>
                      setFormState({ ...formState, coActMethod: e.target.value as AssetMethodCoAct })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="WDV">WDV (Written Down Value)</option>
                    <option value="SLM">SLM (Straight Line Method)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Useful Life (Years)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formState.usefulLifeYears}
                    onChange={(e) =>
                      setFormState({ ...formState, usefulLifeYears: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Shift Utilization (Sch II)
                  </label>
                  <select
                    value={formState.shiftType}
                    onChange={(e) =>
                      setFormState({ ...formState, shiftType: e.target.value as AssetShiftType })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Single Shift">Single Shift (1.0x)</option>
                    <option value="Double Shift (+50%)">Double Shift (+50% on P&amp;M)</option>
                    <option value="Triple Shift (+100%)">Triple Shift (+100% on P&amp;M)</option>
                  </select>
                </div>
              </div>

              {formState.itBlockId === 'IT_B4_PM_15' && (
                <label className="flex items-center gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.eligibleForAddlDep32iia}
                    onChange={(e) =>
                      setFormState({ ...formState, eligibleForAddlDep32iia: e.target.checked })
                    }
                    className="rounded border-slate-400 text-indigo-600"
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    Eligible for Additional Depreciation u/s 32(1)(iia) (20% full / 10% half-year on new manufacturing Plant &amp; Machinery)
                  </span>
                </label>
              )}

              {/* Live Computation Preview Strip */}
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-750 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <TrendingDown className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>
                    Co. Act Rate:{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {formState.coActMethod === 'WDV'
                        ? `${previewRates.wdvRatePct}% WDV`
                        : `${previewRates.slmRatePct}% SLM`}
                    </strong>
                  </span>
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  IT Sec 32 Rule:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {previewITRate}% Block ·{' '}
                    {previewIsFull180
                      ? `Full Rate (${previewDaysInFY}d ≥ 180d)`
                      : `Half Rate 50% (${previewDaysInFY}d < 180d)`}
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAssetModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition"
                >
                  {editingAssetId ? 'Save Asset Changes' : 'Capitalize Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISPOSE / SELL ASSET MODAL */}
      {disposingAsset && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Dispose / Sell {disposingAsset.assetCode}
              </h3>
              <button
                type="button"
                onClick={() => setDisposingAsset(null)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDisposal} className="p-5 space-y-4 text-xs">
              <div className="text-slate-600 dark:text-slate-300">
                Recording sale or discard removes Gross Block and Accumulated Depreciation under Companies Act Schedule II and deducts sale proceeds from the Income Tax Block u/s 32.
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date of Disposal / Sale *
                </label>
                <input
                  type="date"
                  required
                  value={disposalDate}
                  onChange={(e) => setDisposalDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Net Sale / Scrap Proceeds (₹) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={saleProceeds}
                  onChange={(e) => setSaleProceeds(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Remarks / Buyer Details
                </label>
                <input
                  type="text"
                  value={disposalReason}
                  onChange={(e) => setDisposalReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDisposingAsset(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold"
                >
                  Confirm Disposal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
