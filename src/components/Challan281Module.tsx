import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  FileDown,
  FileSpreadsheet,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Clock,
  X,
  Landmark,
  BadgeCheck,
  Printer
} from 'lucide-react';
import {
  ChallanMajorHead,
  ChallanMinorHead,
  ChallanNatureType,
  ClientCompany,
  TDSChallan281,
  TDSRecord,
  UserProfile
} from '../types';
import {
  BSR_BANK_DIRECTORY,
  CHALLAN_281_SECTIONS,
  buildChallanDraftFromPendingRecords,
  detectMajorHeadFromPan,
  getChallanDueDate,
  getOltasCodeForSection,
  verifyChallan281BSRAndCIN
} from '../services/challan281';
import {
  exportChallan281ReceiptPDF,
  exportChallans281CSV,
  exportChallans281Excel,
  isTDSRecordDeposited
} from '../services/exportService';

interface Challan281ModuleProps {
  company: ClientCompany;
  challans: TDSChallan281[];
  tdsRecords: TDSRecord[];
  selectedQuarter: string;
  user: UserProfile;
  onSaveChallan: (challan: TDSChallan281) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const fmtINR = (val: number) =>
  `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const Challan281Module: React.FC<Challan281ModuleProps> = ({
  company,
  challans,
  tdsRecords,
  selectedQuarter,
  user,
  onSaveChallan,
  onNotify
}) => {
  // Filters
  const [majorHeadFilter, setMajorHeadFilter] = useState<'all' | ChallanMajorHead>('all');
  const [natureFilter, setNatureFilter] = useState<'all' | ChallanNatureType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Verified' | 'Pending Deposit' | 'Format Warning'>('all');
  const [quarterOnly, setQuarterOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Generate Modal State
  const [isGenerateOpen, setIsGenerateOpen] = useState<boolean>(false);
  const [generationSource, setGenerationSource] = useState<'standalone' | 'from_register'>('standalone');
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [majorHead, setMajorHead] = useState<ChallanMajorHead>('0020');
  const [minorHead, setMinorHead] = useState<ChallanMinorHead>('200');
  const [natureType, setNatureType] = useState<ChallanNatureType>('TDS');
  const [section, setSection] = useState<string>('194J');
  const [quarter, setQuarter] = useState<string>(selectedQuarter);
  const [deductionMonth, setDeductionMonth] = useState<string>('2026-08');
  const [taxAmount, setTaxAmount] = useState<number>(25000);
  const [surcharge, setSurcharge] = useState<number>(0);
  const [educationCess, setEducationCess] = useState<number>(0);
  const [interest, setInterest] = useState<number>(0);
  const [penaltyOrFee, setPenaltyOrFee] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<TDSChallan281['paymentMode']>('Net Banking (e-Pay Tax 2.0)');
  const [remarks, setRemarks] = useState<string>('');
  const [includeImmediatePayment, setIncludeImmediatePayment] = useState<boolean>(false);
  const [genBsrCode, setGenBsrCode] = useState<string>('0210088');
  const [genSerialNo, setGenSerialNo] = useState<string>('');
  const [genDepositDate, setGenDepositDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // BSR & CIN Verification Modal State
  const [verifyingChallan, setVerifyingChallan] = useState<TDSChallan281 | null>(null);
  const [verifyBsr, setVerifyBsr] = useState<string>('');
  const [verifySerial, setVerifySerial] = useState<string>('');
  const [verifyDate, setVerifyDate] = useState<string>('');
  const [verifyInterest, setVerifyInterest] = useState<number>(0);

  const pendingTdsRecords = useMemo(
    () => tdsRecords.filter((r) => !isTDSRecordDeposited(r)),
    [tdsRecords]
  );

  // KPI Metrics
  const stats = useMemo(() => {
    const scope = quarterOnly ? challans.filter((c) => c.quarter === selectedQuarter) : challans;
    const corpChallans = scope.filter((c) => c.majorHead === '0020');
    const nonCorpChallans = scope.filter((c) => c.majorHead === '0021');
    const verifiedChallans = scope.filter((c) => c.verificationStatus === 'Verified');
    const pendingChallans = scope.filter((c) => c.verificationStatus !== 'Verified');

    return {
      totalCount: scope.length,
      corpTotal: corpChallans.reduce((s, c) => s + c.totalAmount, 0),
      corpCount: corpChallans.length,
      nonCorpTotal: nonCorpChallans.reduce((s, c) => s + c.totalAmount, 0),
      nonCorpCount: nonCorpChallans.length,
      verifiedCount: verifiedChallans.length,
      verifiedTotal: verifiedChallans.reduce((s, c) => s + c.totalAmount, 0),
      pendingCount: pendingChallans.length,
      pendingTotal: pendingChallans.reduce((s, c) => s + c.totalAmount, 0)
    };
  }, [challans, quarterOnly, selectedQuarter]);

  const filteredChallans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return challans.filter((c) => {
      if (quarterOnly && c.quarter !== selectedQuarter) return false;
      if (majorHeadFilter !== 'all' && c.majorHead !== majorHeadFilter) return false;
      if (natureFilter !== 'all' && c.natureType !== natureFilter) return false;
      if (statusFilter !== 'all' && c.verificationStatus !== statusFilter) return false;
      if (q) {
        const hay = [
          c.challanRefNo,
          c.section,
          c.oltasSectionCode,
          c.bsrCode || '',
          c.challanSerialNo || '',
          c.cinComposite || '',
          c.bankName || '',
          c.remarks || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [challans, quarterOnly, selectedQuarter, majorHeadFilter, natureFilter, statusFilter, searchQuery]);

  const openGenerateModal = (presetSource: 'standalone' | 'from_register' = 'standalone') => {
    setGenerationSource(presetSource);
    setQuarter(selectedQuarter);
    if (presetSource === 'from_register' && pendingTdsRecords.length > 0) {
      const first = pendingTdsRecords[0];
      setSelectedPendingIds([first.id]);
      const detectedHead = detectMajorHeadFromPan(first.deducteePan);
      setMajorHead(detectedHead);
      const sec = first.section.replace(/_(Land|Machinery)$/i, '');
      setSection(sec);
      setNatureType(getOltasCodeForSection(sec).nature);
      setTaxAmount(first.tdsAmount || 0);
      setSurcharge(first.surcharge || 0);
      setEducationCess(first.cess || 0);
      setInterest(0);
      setPenaltyOrFee(0);
      setDeductionMonth(first.paymentDate.slice(0, 7));
      setRemarks(`Linked to ${first.deducteeName} (${first.deducteePan})`);
    } else {
      setSelectedPendingIds([]);
      setMajorHead('0020');
      setMinorHead('200');
      setNatureType('TDS');
      setSection('194J');
      setDeductionMonth('2026-08');
      setTaxAmount(25000);
      setSurcharge(0);
      setEducationCess(0);
      setInterest(0);
      setPenaltyOrFee(0);
      setRemarks('');
    }
    setIncludeImmediatePayment(false);
    setGenBsrCode('0210088');
    setGenSerialNo(String(Math.floor(10000 + Math.random() * 89999)));
    setGenDepositDate(new Date().toISOString().slice(0, 10));
    setIsGenerateOpen(true);
  };

  const handleTogglePendingRecord = (rec: TDSRecord) => {
    const exists = selectedPendingIds.includes(rec.id);
    const nextIds = exists
      ? selectedPendingIds.filter((id) => id !== rec.id)
      : [...selectedPendingIds, rec.id];
    setSelectedPendingIds(nextIds);

    const picked = pendingTdsRecords.filter((r) => nextIds.includes(r.id));
    if (picked.length > 0) {
      const detectedHead = detectMajorHeadFromPan(picked[0].deducteePan);
      const draft = buildChallanDraftFromPendingRecords(
        picked,
        company.tan,
        company.id,
        company.financialYear,
        company.assessmentYear,
        detectedHead
      );
      setMajorHead(draft.majorHead);
      setMinorHead(draft.minorHead);
      setNatureType(draft.natureType);
      setSection(draft.section);
      setQuarter(draft.quarter);
      setDeductionMonth(draft.deductionMonth);
      setTaxAmount(draft.taxAmount);
      setSurcharge(draft.surcharge);
      setEducationCess(draft.educationCess);
      setRemarks(picked.map((p) => `${p.deducteeName} (${p.section})`).join(', '));
    }
  };

  const generatedTotal = taxAmount + surcharge + educationCess + interest + penaltyOrFee;
  const generatedDueDate = getChallanDueDate(deductionMonth);

  const handleCreateChallan = (e: React.FormEvent) => {
    e.preventDefault();
    if (generatedTotal <= 0) {
      onNotify('Challan total amount must be greater than ₹0.', 'error');
      return;
    }

    const { oltasCode, nature } = getOltasCodeForSection(section);
    const baseDraft: TDSChallan281 = {
      id: 'chln-281-' + Date.now(),
      companyId: company.id,
      challanRefNo: `ITNS281-${Date.now().toString().slice(-6)}`,
      deductorTan: company.tan,
      assessmentYear: company.assessmentYear,
      financialYear: company.financialYear,
      quarter,
      deductionMonth,
      natureType: natureType || nature,
      majorHead,
      minorHead,
      section,
      oltasSectionCode: oltasCode,
      taxAmount,
      surcharge,
      educationCess,
      interest,
      penaltyOrFee,
      totalAmount: generatedTotal,
      paymentMode,
      dueDate: generatedDueDate,
      bsrCode: includeImmediatePayment ? genBsrCode.trim() : undefined,
      challanSerialNo: includeImmediatePayment ? genSerialNo.trim().toUpperCase() : undefined,
      depositDate: includeImmediatePayment ? genDepositDate : undefined,
      verificationStatus: 'Pending Deposit',
      linkedRecordIds: generationSource === 'from_register' ? selectedPendingIds : undefined,
      remarks: remarks.trim() || `${majorHead === '0020' ? 'Corporate' : 'Non-Corporate'} ${natureType} u/s ${section}`,
      createdAt: new Date().toISOString()
    };

    const verification = verifyChallan281BSRAndCIN(baseDraft);
    const finalChallan: TDSChallan281 = {
      ...baseDraft,
      bankName: verification.bsrResult.valid ? verification.bsrResult.bankName : undefined,
      cinComposite: verification.cinComposite,
      verificationStatus: verification.status,
      verifiedAt: verification.status === 'Verified' ? new Date().toISOString() : undefined,
      verifiedBy: verification.status === 'Verified' ? user.name : undefined
    };

    onSaveChallan(finalChallan);
    setIsGenerateOpen(false);
    onNotify(
      `Generated Challan ITNS 281 (${finalChallan.challanRefNo}) for ${fmtINR(finalChallan.totalAmount)} [${finalChallan.majorHead === '0020' ? 'Corporate 0020' : 'Non-Corporate 0021'}].`
    );
  };

  const openVerifyModal = (challan: TDSChallan281) => {
    setVerifyingChallan(challan);
    setVerifyBsr(challan.bsrCode || '0210088');
    setVerifySerial(challan.challanSerialNo || String(Math.floor(10000 + Math.random() * 89999)));
    setVerifyDate(challan.depositDate || new Date().toISOString().slice(0, 10));
    setVerifyInterest(challan.interest || 0);
  };

  const liveVerificationPreview = useMemo(() => {
    if (!verifyingChallan) return null;
    const totalWithInterest =
      verifyingChallan.taxAmount +
      verifyingChallan.surcharge +
      verifyingChallan.educationCess +
      verifyInterest +
      verifyingChallan.penaltyOrFee;

    return verifyChallan281BSRAndCIN({
      bsrCode: verifyBsr,
      challanSerialNo: verifySerial,
      depositDate: verifyDate,
      dueDate: verifyingChallan.dueDate,
      majorHead: verifyingChallan.majorHead,
      minorHead: verifyingChallan.minorHead,
      taxAmount: verifyingChallan.taxAmount,
      totalAmount: totalWithInterest
    });
  }, [verifyingChallan, verifyBsr, verifySerial, verifyDate, verifyInterest]);

  const handleSaveVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingChallan || !liveVerificationPreview) return;

    const totalAmount =
      verifyingChallan.taxAmount +
      verifyingChallan.surcharge +
      verifyingChallan.educationCess +
      verifyInterest +
      verifyingChallan.penaltyOrFee;

    const updated: TDSChallan281 = {
      ...verifyingChallan,
      interest: verifyInterest,
      totalAmount,
      bsrCode: liveVerificationPreview.bsrResult.normalized || verifyBsr.trim(),
      bankName: liveVerificationPreview.bsrResult.valid
        ? liveVerificationPreview.bsrResult.bankName
        : verifyingChallan.bankName,
      challanSerialNo: verifySerial.trim().toUpperCase(),
      depositDate: verifyDate,
      cinComposite: liveVerificationPreview.cinComposite,
      verificationStatus: liveVerificationPreview.status,
      verifiedAt: liveVerificationPreview.status === 'Verified' ? new Date().toISOString() : undefined,
      verifiedBy: liveVerificationPreview.status === 'Verified' ? user.name : undefined
    };

    onSaveChallan(updated);
    setVerifyingChallan(null);
    onNotify(
      updated.verificationStatus === 'Verified'
        ? `CIN Verified & Deposited: ${updated.cinComposite} (${updated.bankName}).`
        : `Saved Challan ${updated.challanRefNo} with verification alert — please review BSR/CIN format.`,
      updated.verificationStatus === 'Verified' ? 'success' : 'error'
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-Module Header */}
      <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Landmark className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Challan ITNS 281 — Corporate &amp; Non-Corporate TDS / TCS Payment Hub
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Major Head 0020 / 0021 · OLTAS BSR &amp; CIN Verification
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Generate ITNS 281 challans for Company (0020) and Non-Company (0021) deductees, verify 7-digit bank BSR codes &amp; 20-char OLTAS CINs, and download counterfoil receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="challan281-generate-btn"
            type="button"
            onClick={() => openGenerateModal(pendingTdsRecords.length > 0 ? 'from_register' : 'standalone')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate Challan 281</span>
          </button>

          <button
            id="challan281-export-excel-btn"
            type="button"
            onClick={() => exportChallans281Excel(filteredChallans, company)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            id="challan281-export-csv-btn"
            type="button"
            onClick={() => exportChallans281CSV(filteredChallans, company)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold shadow-xs transition"
          >
            <FileDown className="w-3.5 h-3.5 text-indigo-400" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Strip: Corporate (0020) vs Non-Corporate (0021) + Verification Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>Corporate (Head 0020)</span>
            <Building2 className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {fmtINR(stats.corpTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.corpCount} Company Deductee Challan(s)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>Non-Corporate (Head 0021)</span>
            <Receipt className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {fmtINR(stats.nonCorpTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.nonCorpCount} Other than Company Challan(s)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>BSR &amp; CIN Verified</span>
            <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {fmtINR(stats.verifiedTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.verifiedCount} of {stats.totalCount} Challans OLTAS Verified
          </div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>Pending Bank Deposit</span>
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {fmtINR(stats.pendingTotal)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.pendingCount} Challan(s) · {pendingTdsRecords.length} Register Entry Pending
          </div>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs">
            {(
              [
                { id: 'all', label: 'All Heads' },
                { id: '0020', label: '0020 Corporate' },
                { id: '0021', label: '0021 Non-Corporate' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMajorHeadFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  majorHeadFilter === opt.id
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={natureFilter}
            onChange={(e) => setNatureFilter(e.target.value as 'all' | ChallanNatureType)}
            className="text-xs font-semibold py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
          >
            <option value="all">TDS &amp; TCS</option>
            <option value="TDS">TDS Only</option>
            <option value="TCS">TCS (Sec 206C)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="text-xs font-semibold py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Verification States</option>
            <option value="Verified">CIN Verified</option>
            <option value="Pending Deposit">Pending Deposit</option>
            <option value="Format Warning">Format Warning</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={quarterOnly}
              onChange={(e) => setQuarterOnly(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>{selectedQuarter} Only</span>
          </label>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search BSR, CIN, section, bank..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Challan ITNS 281 Register Table */}
      <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Challan Ref &amp; Period</th>
                <th className="py-3 px-4">Major / Minor Head</th>
                <th className="py-3 px-4">Section &amp; Nature</th>
                <th className="py-3 px-4 text-right">Tax Breakup &amp; Total</th>
                <th className="py-3 px-4">BSR Code &amp; Bank</th>
                <th className="py-3 px-4">Composite CIN &amp; Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredChallans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No Challan ITNS 281 entries match the current filters.
                  </td>
                </tr>
              ) : (
                filteredChallans.map((c) => {
                  const isCorp = c.majorHead === '0020';
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 align-top">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {c.challanRefNo}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {c.quarter} · FY {c.financialYear} · Due {c.dueDate}
                        </div>
                        {c.remarks && (
                          <div className="text-[10px] text-slate-400 mt-0.5 max-w-[220px] truncate">
                            {c.remarks}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div
                          className={`font-bold ${
                            isCorp
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {c.majorHead} · {isCorp ? 'Corporate' : 'Non-Corporate'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Minor {c.minorHead} ·{' '}
                          {c.minorHead === '200' ? 'Taxpayer Payable' : 'Reg. Assessment'}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {c.natureType} · Sec {c.section}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          OLTAS Code: {c.oltasSectionCode}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right align-top">
                        <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmtINR(c.totalAmount)}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-500 mt-0.5">
                          Tax {fmtINR(c.taxAmount)}
                          {c.interest > 0 ? ` + Int ${fmtINR(c.interest)}` : ''}
                          {c.penaltyOrFee > 0 ? ` + Fee ${fmtINR(c.penaltyOrFee)}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {c.bsrCode ? `BSR ${c.bsrCode}` : 'BSR PENDING'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {c.bankName || c.paymentMode}
                        </div>
                        {c.depositDate && (
                          <div className="text-[10px] font-mono text-slate-400">
                            Paid: {c.depositDate}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-1.5">
                          {c.verificationStatus === 'Verified' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : c.verificationStatus === 'Format Warning' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          )}
                          <span
                            className={`text-[11px] font-bold ${
                              c.verificationStatus === 'Verified'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : c.verificationStatus === 'Format Warning'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {c.verificationStatus}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                          {c.cinComposite || 'PENDING-CIN'}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center align-top">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openVerifyModal(c)}
                            title="Verify BSR Code & CIN Counterfoil"
                            className="px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-[11px] font-semibold border border-indigo-200 dark:border-indigo-800 transition"
                          >
                            {c.verificationStatus === 'Verified' ? 'Re-Verify CIN' : 'Verify BSR/CIN'}
                          </button>

                          <button
                            type="button"
                            onClick={() => exportChallan281ReceiptPDF(c, company)}
                            title="Download Challan ITNS 281 Counterfoil PDF"
                            className="p-1.5 rounded text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- MODAL 1: GENERATE CHALLAN ITNS 281 --- */}
      {isGenerateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-indigo-500" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Generate Challan No. / ITNS 281
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    TAN: {company.tan} · AY {company.assessmentYear} (FY {company.financialYear})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGenerateOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateChallan} className="p-6 space-y-5 text-xs">
              {/* Source Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setGenerationSource('from_register')}
                  className={`py-2 px-3 rounded-lg font-semibold transition ${
                    generationSource === 'from_register'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  From Pending TDS Register ({pendingTdsRecords.length})
                </button>
                <button
                  type="button"
                  onClick={() => setGenerationSource('standalone')}
                  className={`py-2 px-3 rounded-lg font-semibold transition ${
                    generationSource === 'standalone'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  New Standalone TDS / TCS Challan
                </button>
              </div>

              {/* Pending Register Selection */}
              {generationSource === 'from_register' && (
                <div className="space-y-2 border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50 dark:bg-slate-800/40">
                  <div className="font-bold text-slate-700 dark:text-slate-200">
                    Select Unpaid TDS Deductions to Bundle
                  </div>
                  {pendingTdsRecords.length === 0 ? (
                    <div className="text-slate-400 py-2">
                      All TDS register entries already have challan details linked. Use standalone entry for new TDS/TCS deposits.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {pendingTdsRecords.map((rec) => {
                        const panHead = detectMajorHeadFromPan(rec.deducteePan);
                        return (
                          <label
                            key={rec.id}
                            className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={selectedPendingIds.includes(rec.id)}
                                onChange={() => handleTogglePendingRecord(rec)}
                                className="rounded text-indigo-600"
                              />
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {rec.deducteeName}
                                </div>
                                <div className="text-[10px] font-mono text-slate-500">
                                  PAN {rec.deducteePan} · Head {panHead} ({panHead === '0020' ? 'Corp' : 'Non-Corp'}) · Sec {rec.section}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                              {fmtINR(rec.totalTdsDeducted ?? rec.tdsAmount)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Major Head & Minor Head */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tax Applicable (Major Head)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMajorHead('0020')}
                      className={`p-2.5 rounded-lg border text-left transition ${
                        majorHead === '0020'
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-mono font-bold">0020</div>
                      <div className="text-[11px]">Company Deductees (Corporate)</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMajorHead('0021')}
                      className={`p-2.5 rounded-lg border text-left transition ${
                        majorHead === '0021'
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-mono font-bold">0021</div>
                      <div className="text-[11px]">Non-Corporate Deductees</div>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Type of Payment (Minor Head)
                    </label>
                    <select
                      value={minorHead}
                      onChange={(e) => setMinorHead(e.target.value as ChallanMinorHead)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="200">(200) TDS / TCS Payable by Taxpayer</option>
                      <option value="400">(400) TDS / TCS Regular Assessment</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Tax Nature
                      </label>
                      <select
                        value={natureType}
                        onChange={(e) => {
                          const nextNature = e.target.value as ChallanNatureType;
                          setNatureType(nextNature);
                          if (nextNature === 'TCS' && !section.startsWith('206C')) {
                            setSection('206C(1H)');
                          } else if (nextNature === 'TDS' && section.startsWith('206C')) {
                            setSection('194J');
                          }
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="TDS">TDS</option>
                        <option value="TCS">TCS (206C)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Quarter
                      </label>
                      <select
                        value={quarter}
                        onChange={(e) => setQuarter(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="Q1">Q1 (Apr-Jun)</option>
                        <option value="Q2">Q2 (Jul-Sep)</option>
                        <option value="Q3">Q3 (Oct-Dec)</option>
                        <option value="Q4">Q4 (Jan-Mar)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section, Deduction Month, Payment Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nature of Payment / Section
                  </label>
                  <select
                    value={section}
                    onChange={(e) => {
                      setSection(e.target.value);
                      setNatureType(getOltasCodeForSection(e.target.value).nature);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {CHALLAN_281_SECTIONS.map((s) => (
                      <option key={s.section} value={s.section}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Deduction Month (Due: {generatedDueDate})
                  </label>
                  <input
                    type="month"
                    value={deductionMonth}
                    onChange={(e) => setDeductionMonth(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mode of Deposit
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as TDSChallan281['paymentMode'])}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Net Banking (e-Pay Tax 2.0)">Net Banking (e-Pay Tax 2.0)</option>
                    <option value="NEFT / RTGS">NEFT / RTGS</option>
                    <option value="UPI / Debit Card">UPI / Debit Card</option>
                    <option value="Over the Counter (Bank)">Over the Counter (Bank)</option>
                  </select>
                </div>
              </div>

              {/* Tax Component Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Base Tax (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Surcharge (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={surcharge}
                    onChange={(e) => setSurcharge(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Ed. Cess (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={educationCess}
                    onChange={(e) => setEducationCess(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Interest 201(1A)</label>
                  <input
                    type="number"
                    min="0"
                    value={interest}
                    onChange={(e) => setInterest(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Fee / Penalty</label>
                  <input
                    type="number"
                    min="0"
                    value={penaltyOrFee}
                    onChange={(e) => setPenaltyOrFee(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Remarks / Narration</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional deductee or vendor reference note"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              {/* Optional Immediate Bank Deposit & BSR/CIN Capture */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
                <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeImmediatePayment}
                    onChange={(e) => setIncludeImmediatePayment(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>Bank Deposit Already Completed (Enter 7-Digit BSR &amp; CIN Now)</span>
                </label>

                {includeImmediatePayment && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">7-Digit BSR Code</label>
                      <input
                        type="text"
                        maxLength={7}
                        value={genBsrCode}
                        onChange={(e) => setGenBsrCode(e.target.value)}
                        className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Challan Serial / CRN</label>
                      <input
                        type="text"
                        value={genSerialNo}
                        onChange={(e) => setGenSerialNo(e.target.value.toUpperCase())}
                        className="w-full px-2.5 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Deposit Date</label>
                      <input
                        type="date"
                        value={genDepositDate}
                        onChange={(e) => setGenDepositDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Total Strip */}
              <div className="p-3.5 rounded-xl bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-400">
                    Major Head {majorHead} ({majorHead === '0020' ? 'Corporate' : 'Non-Corporate'}) · Minor Head {minorHead}
                  </div>
                  <div className="font-semibold text-xs mt-0.5">Total Challan ITNS 281 Payable</div>
                </div>
                <div className="text-lg font-mono font-bold text-emerald-400">
                  {fmtINR(generatedTotal)}
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsGenerateOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  id="challan281-submit-generate-btn"
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-xs"
                >
                  {includeImmediatePayment ? 'Generate & Verify CIN' : 'Generate Challan ITNS 281'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 2: OLTAS BSR CODE & CIN VERIFICATION --- */}
      {verifyingChallan && liveVerificationPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    BSR Code &amp; CIN Verification — {verifyingChallan.challanRefNo}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {verifyingChallan.majorHead === '0020' ? 'Corporate (0020)' : 'Non-Corporate (0021)'} · Sec {verifyingChallan.section} · Due {verifyingChallan.dueDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVerifyingChallan(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVerification} className="p-6 space-y-4 text-xs">
              {/* Quick Bank BSR Directory Picker */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Authorized Collecting Bank Lookup (Quick Fill BSR)
                </label>
                <select
                  value={BSR_BANK_DIRECTORY[verifyBsr] ? verifyBsr : ''}
                  onChange={(e) => {
                    if (e.target.value) setVerifyBsr(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">Custom / Manual 7-Digit BSR Entry</option>
                  {Object.values(BSR_BANK_DIRECTORY).map((b) => (
                    <option key={b.bsrCode} value={b.bsrCode}>
                      {b.bsrCode} — {b.bankName} ({b.branchCity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    7-Digit BSR Code
                  </label>
                  <input
                    id="verify-bsr-input"
                    type="text"
                    required
                    maxLength={7}
                    value={verifyBsr}
                    onChange={(e) => setVerifyBsr(e.target.value)}
                    placeholder="0210088"
                    className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Challan Serial / CRN
                  </label>
                  <input
                    id="verify-serial-input"
                    type="text"
                    required
                    value={verifySerial}
                    onChange={(e) => setVerifySerial(e.target.value.toUpperCase())}
                    placeholder="88491"
                    className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Deposit Date (Tender)
                  </label>
                  <input
                    id="verify-date-input"
                    type="date"
                    required
                    value={verifyDate}
                    onChange={(e) => setVerifyDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Late Deposit Interest Alert */}
              {liveVerificationPreview.isLateDeposit && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-amber-800 dark:text-amber-200">
                      Late Deposit Detected ({liveVerificationPreview.monthsDelayed} month(s) past {verifyingChallan.dueDate})
                    </div>
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                      Interest u/s 201(1A) @ 1.5% p.m.: {fmtINR(liveVerificationPreview.estimatedInterest201_1A)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVerifyInterest(liveVerificationPreview.estimatedInterest201_1A)}
                    className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0"
                  >
                    Apply Interest
                  </button>
                </div>
              )}

              {/* Live 5-Point OLTAS / TIN 2.0 Verification Matrix */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 flex items-center justify-between">
                  <span className="font-bold uppercase text-[11px] text-slate-500">
                    Live OLTAS / TIN 2.0 CIN Diagnostic
                  </span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {liveVerificationPreview.cinComposite}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {liveVerificationPreview.checks.map((chk) => (
                    <div key={chk.id} className="px-3.5 py-2 flex items-start gap-2.5">
                      {chk.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{chk.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{chk.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setVerifyingChallan(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  id="verify-cin-submit-btn"
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-xs"
                >
                  Save &amp; Stamp CIN Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
