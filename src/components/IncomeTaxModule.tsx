import React, { useState, useEffect } from 'react';
import { 
  Calculator, 
  Sparkles, 
  Calendar, 
  CheckCircle2, 
  FileDown,
  FileSpreadsheet,
  X,
  Building2,
  Users,
  ShieldCheck,
  FileText,
  AlertCircle,
  HelpCircle,
  TrendingDown,
  ArrowRight
} from 'lucide-react';
import { ClientCompany, IncomeTaxComputation, UserProfile } from '../types';
import { 
  computeIncomeTax, 
  computeCorporateTax, 
  computePartnershipAndLLPTax,
  CorporateTaxResult,
  PartnershipLLPTaxResult
} from '../services/taxCalculators';
import { 
  exportIncomeTaxComputationPDF, 
  exportIncomeTaxComputationExcel,
  exportCorporateTaxPDF,
  exportPartnershipLLPTaxPDF
} from '../services/exportService';
import { storage } from '../services/storage';
import { 
  CanonicalConstitution, 
  normalizeConstitution, 
  ENTITY_STATUTORY_PROFILES 
} from '../services/entityService';

interface IncomeTaxModuleProps {
  company: ClientCompany;
  user: UserProfile;
}

export const IncomeTaxModule: React.FC<IncomeTaxModuleProps> = ({
  company,
  user
}) => {
  const [notice, setNotice] = useState<string | null>(null);

  // Active constitution tab (defaults to current company's constitution)
  const [activeConstitution, setActiveConstitution] = useState<CanonicalConstitution>(() => 
    normalizeConstitution(company.constitution)
  );

  // Sync tab if user switches active entity
  useEffect(() => {
    setActiveConstitution(normalizeConstitution(company.constitution));
  }, [company.id, company.constitution]);

  // -------------------------------------------------------------
  // 1. PROPRIETARY FIRM / INDIVIDUAL STATE
  // -------------------------------------------------------------
  const [propBusinessTurnover, setPropBusinessTurnover] = useState<number>(3600000);
  const [propIsPresumptive44AD, setPropIsPresumptive44AD] = useState<boolean>(true);
  const [salaryIncome, setSalaryIncome] = useState<number>(0);
  const [housePropertyIncome, setHousePropertyIncome] = useState<number>(-150000); // Home loan interest
  const [businessIncome, setBusinessIncome] = useState<number>(320000);
  const [stcg, setStcg] = useState<number>(50000);
  const [ltcg, setLtcg] = useState<number>(150000);
  const [otherIncome, setOtherIncome] = useState<number>(65000);
  const [sec80C, setSec80C] = useState<number>(150000);
  const [sec80D, setSec80D] = useState<number>(35000);
  const [sec80CCD1B, setSec80CCD1B] = useState<number>(50000);
  const [sec80G, setSec80G] = useState<number>(10000);
  const [sec80TTA, setSec80TTA] = useState<number>(10000);
  const [propAdvanceTax, setPropAdvanceTax] = useState<number>(25000);
  const [propTdsCredit, setPropTdsCredit] = useState<number>(35000);

  // Compute effective business profit if presumptive 44AD (6% on digital turnover)
  const effectivePropBusinessIncome = propIsPresumptive44AD
    ? Math.round(propBusinessTurnover * 0.06)
    : businessIncome;

  const propTaxResult = computeIncomeTax({
    taxpayerCategory: 'Individual (<60)',
    salaryIncomeGross: salaryIncome,
    professionalTax: salaryIncome > 0 ? 2400 : 0,
    incomeFromHouseProperty: housePropertyIncome,
    profitsFromBusinessProfession: effectivePropBusinessIncome,
    shortTermCapitalGains: stcg,
    longTermCapitalGains: ltcg,
    incomeFromOtherSources: otherIncome,
    deduction80C: sec80C,
    deduction80D: sec80D,
    deduction80CCD_1B: sec80CCD1B,
    deduction80G: sec80G,
    deduction80TTA: sec80TTA,
    otherDeductions: 0,
    tdsPaidTotal: propTdsCredit,
    advanceTaxPaid: propAdvanceTax,
    selfAssessmentTaxPaid: 0
  });

  // -------------------------------------------------------------
  // 2. DOMESTIC COMPANY STATE
  // -------------------------------------------------------------
  const [corpTurnover, setCorpTurnover] = useState<number>(company.turnoverLastFY || 86400000);
  const [corpBookPBT, setCorpBookPBT] = useState<number>(12500000);
  const [corpBookDep, setCorpBookDep] = useState<number>(1850000);
  const [corpItDep, setCorpItDep] = useState<number>(2400000);
  const [corpDisallowances43B, setCorpDisallowances43B] = useState<number>(350000);
  const [corpStcg, setCorpStcg] = useState<number>(120000);
  const [corpLtcg, setCorpLtcg] = useState<number>(280000);
  const [corpOtherIncome, setCorpOtherIncome] = useState<number>(450000);
  const [corpAdvanceTax, setCorpAdvanceTax] = useState<number>(1800000);
  const [corpTdsCredit, setCorpTdsCredit] = useState<number>(650000);
  const [corpTurnoverExceeds400Cr, setCorpTurnoverExceeds400Cr] = useState<boolean>(false);

  const corpTaxResult = computeCorporateTax({
    turnover: corpTurnover,
    bookProfitPBT: corpBookPBT,
    bookDepreciation: corpBookDep,
    itActSec32Depreciation: corpItDep,
    disallowances43B: corpDisallowances43B,
    shortTermCapitalGains: corpStcg,
    longTermCapitalGains: corpLtcg,
    otherIncome: corpOtherIncome,
    tdsPaidTotal: corpTdsCredit,
    advanceTaxPaid: corpAdvanceTax,
    turnoverExceeds400Cr: corpTurnoverExceeds400Cr
  });

  // -------------------------------------------------------------
  // 3. PARTNERSHIP FIRM & LLP STATE
  // -------------------------------------------------------------
  const [firmTurnover, setFirmTurnover] = useState<number>(company.turnoverLastFY || 28500000);
  const [firmBookProfitBeforeRemun, setFirmBookProfitBeforeRemun] = useState<number>(4500000);
  const [firmClaimedRemuneration, setFirmClaimedRemuneration] = useState<number>(2500000);
  const [firmPartnerCapital, setFirmPartnerCapital] = useState<number>(5000000);
  const [firmClaimedCapitalInterest, setFirmClaimedCapitalInterest] = useState<number>(600000); // 12% on 50L = 6L
  const [firmOtherIncome, setFirmOtherIncome] = useState<number>(120000);
  const [firmChapterVIA, setFirmChapterVIA] = useState<number>(0);
  const [firmAdvanceTax, setFirmAdvanceTax] = useState<number>(400000);
  const [firmTdsCredit, setFirmTdsCredit] = useState<number>(250000);

  const firmTaxResult = computePartnershipAndLLPTax({
    constitution: activeConstitution === 'LLP' ? 'LLP' : 'Partnership Firm',
    grossTurnover: firmTurnover,
    bookProfitBeforeRemuneration: firmBookProfitBeforeRemun,
    claimedPartnerRemuneration: firmClaimedRemuneration,
    claimedPartnerCapitalInterest: firmClaimedCapitalInterest,
    partnerCapitalBalance: firmPartnerCapital,
    otherIncome: firmOtherIncome,
    deductionsChapterVIA: firmChapterVIA,
    tdsPaidTotal: firmTdsCredit,
    advanceTaxPaid: firmAdvanceTax
  });

  // Current profile for selected tab
  const activeProfile = ENTITY_STATUTORY_PROFILES[activeConstitution];

  // Export Handlers
  const handleExportPDF = () => {
    if (activeConstitution === 'Domestic Company') {
      exportCorporateTaxPDF(corpTaxResult, company);
      setNotice('Downloaded Corporate Tax Computation Statement (PDF).');
    } else if (activeConstitution === 'Partnership Firm' || activeConstitution === 'LLP') {
      exportPartnershipLLPTaxPDF(firmTaxResult, company);
      setNotice(`Downloaded ${activeConstitution} Tax & Sec 40(b) Remuneration Statement (PDF).`);
    } else {
      const fullComputation: IncomeTaxComputation = {
        assessmentYear: '2026-27',
        financialYear: '2025-26',
        taxpayerName: company.proprietorName ? `${company.proprietorName} (${company.name})` : company.name,
        pan: company.pan,
        taxpayerCategory: 'Individual (<60)',
        salaryIncomeGross: salaryIncome,
        professionalTax: salaryIncome > 0 ? 2400 : 0,
        incomeFromHouseProperty: housePropertyIncome,
        profitsFromBusinessProfession: effectivePropBusinessIncome,
        shortTermCapitalGains: stcg,
        longTermCapitalGains: ltcg,
        incomeFromOtherSources: otherIncome,
        deduction80C: sec80C,
        deduction80D: sec80D,
        deduction80CCD_1B: sec80CCD1B,
        deduction80G: sec80G,
        deduction80TTA: sec80TTA,
        otherDeductions: 0,
        newRegime: propTaxResult.newRegime,
        oldRegime: propTaxResult.oldRegime,
        recommendedRegime: propTaxResult.recommendedRegime,
        taxSavingsAmount: propTaxResult.taxSavingsAmount,
        netPayableOrRefund: propTaxResult.netPayableOrRefund,
        tdsPaidTotal: propTdsCredit,
        advanceTaxPaid: propAdvanceTax,
        selfAssessmentTaxPaid: 0
      };
      exportIncomeTaxComputationPDF(fullComputation, company);
      setNotice('Downloaded Proprietary Firm / Individual Income Tax Statement (PDF).');
    }

    storage.logStatutoryFiling(
      {
        form: activeProfile.itrForm,
        period: 'AY 2026-27 (FY 2025-26)',
        reference: `PAN-${company.pan}`,
        entityType: 'Tax Computation',
        entityId: `ITR-${company.pan}-AY2627`,
        companyId: company.id,
        action: `Exported ${activeConstitution} Tax Computation (PDF)`,
        details: `Generated statutory tax computation statement for ${company.name} under ${activeProfile.governingAct}.`
      },
      user
    );
  };

  const handleExportExcel = () => {
    const fullComputation: IncomeTaxComputation = {
      assessmentYear: '2026-27',
      financialYear: '2025-26',
      taxpayerName: company.name,
      pan: company.pan,
      taxpayerCategory: activeConstitution === 'Domestic Company' ? 'Domestic Company' : activeConstitution === 'Partnership Firm' || activeConstitution === 'LLP' ? 'Firm/LLP' : 'Individual (<60)',
      salaryIncomeGross: salaryIncome,
      professionalTax: 2400,
      incomeFromHouseProperty: housePropertyIncome,
      profitsFromBusinessProfession: activeConstitution === 'Domestic Company' ? corpTaxResult.taxableBusinessIncome : activeConstitution === 'Partnership Firm' || activeConstitution === 'LLP' ? firmTaxResult.netTaxableIncome : effectivePropBusinessIncome,
      shortTermCapitalGains: stcg,
      longTermCapitalGains: ltcg,
      incomeFromOtherSources: otherIncome,
      deduction80C: sec80C,
      deduction80D: sec80D,
      deduction80CCD_1B: sec80CCD1B,
      deduction80G: sec80G,
      deduction80TTA: sec80TTA,
      otherDeductions: 0,
      newRegime: propTaxResult.newRegime,
      oldRegime: propTaxResult.oldRegime,
      recommendedRegime: propTaxResult.recommendedRegime,
      taxSavingsAmount: propTaxResult.taxSavingsAmount,
      netPayableOrRefund: propTaxResult.netPayableOrRefund,
      tdsPaidTotal: propTdsCredit,
      advanceTaxPaid: propAdvanceTax,
      selfAssessmentTaxPaid: 0
    };
    exportIncomeTaxComputationExcel(fullComputation, company);
    setNotice(`Exported ${activeConstitution} Tax Calculation Workbook to Excel (.xlsx).`);
  };

  return (
    <div className="space-y-6 pb-12">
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

      {/* Top Banner with Entity Constitution Switcher */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Income &amp; Corporate Tax Engine</h2>
              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                AY 2026-27 (FY 2025-26)
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-mono">
                {activeProfile.itrForm}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Active Client: <strong className="text-slate-800 dark:text-slate-200">{company.name}</strong> ({company.constitution}) • PAN: <span className="font-mono">{company.pan}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={handleExportPDF}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Download Tax Statement (PDF)</span>
            </button>
          </div>
        </div>

        {/* 4 Constitution Tabs */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Select Legal Business Constitution to Compute &amp; Optimize Tax:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'Domestic Company' as const, label: 'Domestic Company', sub: 'Sec 115BAA (22%) vs Normal + MAT', icon: '🏢' },
              { id: 'Partnership Firm' as const, label: 'Partnership Firm', sub: 'Sec 40(b) Remuneration & 30% / AMT', icon: '🤝' },
              { id: 'LLP' as const, label: 'Limited Liability Partnership', sub: 'LLP Act 2008 & 30% / AMT', icon: '📜' },
              { id: 'Proprietorship' as const, label: 'Proprietary Firm', sub: 'Sec 115BAC Slabs vs Old Regime', icon: '👤' }
            ].map((tab) => {
              const isSelected = activeConstitution === tab.id;
              const isCurrentCompanyType = normalizeConstitution(company.constitution) === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveConstitution(tab.id)}
                  className={`p-3 rounded-xl border text-left transition-all relative ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-500/20'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isCurrentCompanyType && (
                    <span className={`absolute top-2 right-2 text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider ${
                      isSelected ? 'bg-indigo-800 text-indigo-100' : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                    }`}>
                      Current Entity
                    </span>
                  )}
                  <div className="text-lg mb-1">{tab.icon}</div>
                  <div className="text-xs font-bold leading-tight">{tab.label}</div>
                  <div className={`text-[10px] mt-0.5 truncate ${isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {tab.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. DOMESTIC COMPANY VIEW */}
      {/* ========================================================= */}
      {activeConstitution === 'Domestic Company' && (
        <div className="space-y-6">
          {/* Recommendation Banner */}
          <div className="p-4 rounded-xl border bg-gradient-to-r from-indigo-900 to-slate-900 text-white border-indigo-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white/10 backdrop-blur-xs text-indigo-300">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <div className="text-sm font-bold flex items-center gap-2">
                  <span>{corpTaxResult.recommendedRegime} is Highly Recommended</span>
                  <span className="text-[10px] bg-emerald-500/30 text-emerald-300 px-2 py-0.5 rounded-full font-mono">
                    Save ₹{corpTaxResult.taxSavingsAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="text-xs text-indigo-200 mt-0.5">
                  Section 115BAA provides a concessional base tax rate of 22% (effective 25.168% with 10% surcharge &amp; 4% cess) and exempts the company completely from Minimum Alternate Tax (MAT u/s 115JB).
                </div>
              </div>
            </div>
            <div className="text-right shrink-0 bg-white/10 backdrop-blur-xs px-4 py-2 rounded-xl border border-white/10">
              <div className="text-[10px] text-indigo-200 uppercase font-semibold">Effective Corporate Rate</div>
              <div className="text-xl font-bold font-mono text-emerald-400">25.17%</div>
              <div className="text-[10px] text-indigo-200">vs Normal MAT {corpTaxResult.normalRegime.matBaseRate}%</div>
            </div>
          </div>

          {/* Grid: Inputs vs Comparison Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 5 Cols: Financial & Accounting Inputs */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2 flex items-center justify-between">
                  <span>Corporate Financial Inputs (INR)</span>
                  <span className="text-[10px] text-slate-400 font-normal">Companies Act Sch III</span>
                </h3>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Turnover / Revenue from Operations:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">₹{corpTurnover.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={corpTurnover}
                      onChange={(e) => setCorpTurnover(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Profit Before Tax (Book PBT):</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">₹{corpBookPBT.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={corpBookPBT}
                      onChange={(e) => setCorpBookPBT(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Book Depreciation</label>
                      <input
                        type="number"
                        value={corpBookDep}
                        onChange={(e) => setCorpBookDep(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">IT Act Sec 32 Dep</label>
                      <input
                        type="number"
                        value={corpItDep}
                        onChange={(e) => setCorpItDep(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Disallowances u/s 43B (Unpaid taxes, bonus):</span>
                      <span className="font-mono text-slate-900 dark:text-white">₹{corpDisallowances43B.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={corpDisallowances43B}
                      onChange={(e) => setCorpDisallowances43B(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">STCG (20%)</label>
                      <input
                        type="number"
                        value={corpStcg}
                        onChange={(e) => setCorpStcg(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">LTCG (12.5%)</label>
                      <input
                        type="number"
                        value={corpLtcg}
                        onChange={(e) => setCorpLtcg(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Other Treasury / Non-Operating Income:</span>
                      <span className="font-mono text-slate-900 dark:text-white">₹{corpOtherIncome.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={corpOtherIncome}
                      onChange={(e) => setCorpOtherIncome(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Turnover exceeds ₹400 Crores?</span>
                    <input
                      type="checkbox"
                      checked={corpTurnoverExceeds400Cr}
                      onChange={(e) => setCorpTurnoverExceeds400Cr(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Advance Tax Paid</label>
                      <input
                        type="number"
                        value={corpAdvanceTax}
                        onChange={(e) => setCorpAdvanceTax(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">TDS Credit (Form 26AS)</label>
                      <input
                        type="number"
                        value={corpTdsCredit}
                        onChange={(e) => setCorpTdsCredit(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Section 115BAA vs Normal + MAT Comparison */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">Corporate Tax Regime Comparison</h3>
                    <p className="text-[11px] text-slate-500">Section 115BAA (22% Concessional) vs Normal Corporate (with Section 115JB MAT)</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 rounded-lg font-semibold border border-indigo-200 dark:border-indigo-800">
                    ITR-6 Schedule
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold">
                        <th className="p-2.5">Corporate Tax Particulars</th>
                        <th className="p-2.5 text-right bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 font-bold">
                          Sec 115BAA (22%)
                        </th>
                        <th className="p-2.5 text-right">Normal Regime + MAT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Book Profit Before Tax (PBT)</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10">₹{corpTaxResult.bookProfitPBT.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{corpTaxResult.bookProfitPBT.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Taxable Business Income (PGBP)</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10">₹{corpTaxResult.taxableBusinessIncome.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{corpTaxResult.taxableBusinessIncome.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Total Taxable Income</td>
                        <td className="p-2.5 text-right font-bold bg-indigo-50/30 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-300">
                          ₹{corpTaxResult.sec115BAA.taxableIncome.toLocaleString('en-IN')}
                        </td>
                        <td className="p-2.5 text-right font-bold text-slate-800 dark:text-slate-200">
                          ₹{corpTaxResult.normalRegime.taxableIncome.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Base Corporate Tax Rate</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10 text-emerald-600 font-bold">22.00%</td>
                        <td className="p-2.5 text-right">{corpTaxResult.normalRegime.baseTaxRate.toFixed(2)}%</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Base Tax Amount</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10">₹{corpTaxResult.sec115BAA.baseTax.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{corpTaxResult.normalRegime.baseTax.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Surcharge</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10">₹{corpTaxResult.sec115BAA.surcharge.toLocaleString('en-IN')} (10%)</td>
                        <td className="p-2.5 text-right">₹{corpTaxResult.normalRegime.surcharge.toLocaleString('en-IN')} ({corpTaxResult.normalRegime.surchargeRate}%)</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Health &amp; Education Cess (4%)</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10">₹{corpTaxResult.sec115BAA.cess.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{corpTaxResult.normalRegime.cess.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="border-t border-slate-200 dark:border-slate-700 font-bold">
                        <td className="p-2.5 font-sans text-slate-900 dark:text-white">Normal Corporate Tax Liability</td>
                        <td className="p-2.5 text-right bg-indigo-100/60 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 text-sm">
                          ₹{corpTaxResult.sec115BAA.totalTaxLiability.toLocaleString('en-IN')}
                        </td>
                        <td className="p-2.5 text-right text-slate-800 dark:text-slate-200 text-sm">
                          ₹{corpTaxResult.normalRegime.normalTaxLiability.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="bg-amber-50/50 dark:bg-amber-950/20">
                        <td className="p-2.5 font-sans text-amber-900 dark:text-amber-200">Minimum Alternate Tax (MAT u/s 115JB @ 15%)</td>
                        <td className="p-2.5 text-right text-emerald-600 dark:text-emerald-400 font-bold">EXEMPT (NIL)</td>
                        <td className="p-2.5 text-right font-bold text-amber-700 dark:text-amber-300">
                          ₹{corpTaxResult.normalRegime.matLiability.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr className="bg-slate-100 dark:bg-slate-800 font-bold text-sm">
                        <td className="p-2.5 font-sans text-slate-900 dark:text-white">FINAL TAX PAYABLE (Higher of Normal or MAT)</td>
                        <td className="p-2.5 text-right text-emerald-600 dark:text-emerald-400">
                          ₹{corpTaxResult.sec115BAA.totalTaxLiability.toLocaleString('en-IN')}
                        </td>
                        <td className="p-2.5 text-right text-slate-900 dark:text-white">
                          ₹{corpTaxResult.normalRegime.finalPayable.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-600 dark:text-slate-400">MAT Credit Generated u/s 115JAA</td>
                        <td className="p-2.5 text-right bg-indigo-50/20 dark:bg-indigo-950/10 text-slate-400">N/A</td>
                        <td className="p-2.5 text-right text-indigo-600 font-semibold">
                          ₹{corpTaxResult.normalRegime.matCreditGenerated.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Net Tax Position Box */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Taxes Pre-Paid (Advance Tax + TDS):</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white ml-2">₹{corpTaxResult.totalTaxesPaid.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Net Balance {corpTaxResult.netPayableOrRefund >= 0 ? 'Payable' : 'Refund'}:</span>
                    <span className={`font-mono font-bold text-sm ml-2 ${corpTaxResult.netPayableOrRefund >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      ₹{Math.abs(corpTaxResult.netPayableOrRefund).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. PARTNERSHIP FIRM & LLP VIEW */}
      {/* ========================================================= */}
      {(activeConstitution === 'Partnership Firm' || activeConstitution === 'LLP') && (
        <div className="space-y-6">
          {/* Header Info */}
          <div className="p-4 rounded-xl border bg-gradient-to-r from-amber-900 via-amber-950 to-slate-900 text-white border-amber-800/60 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white/10 backdrop-blur-xs text-amber-300">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <div className="text-sm font-bold flex items-center gap-2">
                  <span>{activeConstitution} Tax Computation (Form ITR-5)</span>
                  <span className="text-[10px] bg-amber-500/30 text-amber-300 px-2 py-0.5 rounded-full font-mono">
                    Flat 30% Base Tax Rate
                  </span>
                </div>
                <div className="text-xs text-amber-200 mt-0.5">
                  Section 40(b) limits working partner remuneration. Alternate Minimum Tax (AMT u/s 115JC @ 18.5%) applies on Adjusted Total Income.
                </div>
              </div>
            </div>
            <div className="text-right shrink-0 bg-white/10 backdrop-blur-xs px-4 py-2 rounded-xl border border-white/10">
              <div className="text-[10px] text-amber-200 uppercase font-semibold">Base Tax + Cess</div>
              <div className="text-xl font-bold font-mono text-amber-300">31.20%</div>
              <div className="text-[10px] text-amber-200">AMT @ 18.5% (Effective 19.24%)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 5 Cols: Firm Inputs & Section 40(b) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                  {activeConstitution} Financial Details
                </h3>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Gross Business Turnover:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">₹{firmTurnover.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={firmTurnover}
                      onChange={(e) => setFirmTurnover(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>Book Profit (Before Partner Remuneration):</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">₹{firmBookProfitBeforeRemun.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={firmBookProfitBeforeRemun}
                      onChange={(e) => setFirmBookProfitBeforeRemun(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  {/* Section 40(b) Working Partner Remuneration */}
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                    <div className="flex items-center justify-between text-amber-950 dark:text-amber-200 font-bold">
                      <span>Claimed Partner Remuneration:</span>
                      <span className="font-mono">₹{firmClaimedRemuneration.toLocaleString('en-IN')}</span>
                    </div>
                    <input
                      type="number"
                      value={firmClaimedRemuneration}
                      onChange={(e) => setFirmClaimedRemuneration(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono"
                    />
                    <div className="text-[10px] text-amber-800 dark:text-amber-300 flex justify-between pt-1">
                      <span>Statutory Max Limit u/s 40(b):</span>
                      <strong className="font-mono font-bold">₹{firmTaxResult.statutoryMaxRemuneration40b.toLocaleString('en-IN')}</strong>
                    </div>
                    {firmTaxResult.disallowedRemuneration > 0 && (
                      <div className="text-[10px] text-red-600 dark:text-red-400 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Disallowance: ₹{firmTaxResult.disallowedRemuneration.toLocaleString('en-IN')} added back!
                      </div>
                    )}
                  </div>

                  {/* Partner Capital & Interest @ 12% */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Partner Capital Balance</label>
                      <input
                        type="number"
                        value={firmPartnerCapital}
                        onChange={(e) => setFirmPartnerCapital(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Claimed Interest on Capital</label>
                      <input
                        type="number"
                        value={firmClaimedCapitalInterest}
                        onChange={(e) => setFirmClaimedCapitalInterest(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Advance Tax Paid</label>
                      <input
                        type="number"
                        value={firmAdvanceTax}
                        onChange={(e) => setFirmAdvanceTax(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">TDS Credit (Form 26AS)</label>
                      <input
                        type="number"
                        value={firmTdsCredit}
                        onChange={(e) => setFirmTdsCredit(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Tax Computation & AMT Table */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{activeConstitution} Tax &amp; AMT Summary</h3>
                    <p className="text-[11px] text-slate-500">Normal 30% Tax vs Alternate Minimum Tax (AMT u/s 115JC @ 18.5%)</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 rounded-lg font-semibold border border-amber-200 dark:border-amber-800">
                    ITR-5 Filing
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Book Profit before Remuneration</td>
                        <td className="p-2.5 text-right font-bold text-slate-900 dark:text-white">₹{firmTaxResult.bookProfitBeforeRemuneration.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Less: Allowed Partner Remuneration u/s 40(b)</td>
                        <td className="p-2.5 text-right text-emerald-600 font-semibold">- ₹{firmTaxResult.allowedRemuneration.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Less: Allowed Partner Capital Interest (&lt;= 12%)</td>
                        <td className="p-2.5 text-right text-emerald-600 font-semibold">- ₹{firmTaxResult.allowedInterestOnCapital.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 font-bold">
                        <td className="p-2.5 font-sans text-slate-900 dark:text-white">NET TAXABLE TOTAL INCOME</td>
                        <td className="p-2.5 text-right text-indigo-700 dark:text-indigo-300 text-sm">
                          ₹{firmTaxResult.netTaxableIncome.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Base Tax Liability (@ Flat 30%)</td>
                        <td className="p-2.5 text-right">₹{firmTaxResult.baseTax.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Surcharge (12% if income &gt; ₹1 Crore)</td>
                        <td className="p-2.5 text-right">₹{firmTaxResult.surcharge.toLocaleString('en-IN')} ({firmTaxResult.surchargeRate}%)</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Health &amp; Education Cess (4%)</td>
                        <td className="p-2.5 text-right">₹{firmTaxResult.cess.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="border-t border-slate-200 dark:border-slate-700 font-semibold">
                        <td className="p-2.5 font-sans text-slate-800 dark:text-slate-200">Normal Tax Liability (A)</td>
                        <td className="p-2.5 text-right text-slate-900 dark:text-white">₹{firmTaxResult.normalTaxLiability.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="bg-amber-50/40 dark:bg-amber-950/20 font-semibold">
                        <td className="p-2.5 font-sans text-amber-900 dark:text-amber-200">Alternate Minimum Tax (AMT u/s 115JC @ 18.5%) (B)</td>
                        <td className="p-2.5 text-right text-amber-700 dark:text-amber-300">₹{firmTaxResult.amtLiability.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="bg-slate-100 dark:bg-slate-800 font-bold text-sm">
                        <td className="p-2.5 font-sans text-slate-900 dark:text-white">TOTAL TAX PAYABLE (Higher of A or B)</td>
                        <td className="p-2.5 text-right text-indigo-700 dark:text-indigo-300">
                          ₹{firmTaxResult.totalTaxLiability.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-600 dark:text-slate-400">AMT Credit Generated u/s 115JD (Carry Forward)</td>
                        <td className="p-2.5 text-right text-emerald-600 font-semibold">₹{firmTaxResult.amtCreditCarriedForward.toLocaleString('en-IN')}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Taxes Pre-Paid (Advance Tax + TDS):</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white ml-2">₹{firmTaxResult.totalTaxesPaid.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Net Balance {firmTaxResult.netPayableOrRefund >= 0 ? 'Payable' : 'Refund'}:</span>
                    <span className={`font-mono font-bold text-sm ml-2 ${firmTaxResult.netPayableOrRefund >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      ₹{Math.abs(firmTaxResult.netPayableOrRefund).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. PROPRIETARY FIRM VIEW */}
      {/* ========================================================= */}
      {activeConstitution === 'Proprietorship' && (
        <div className="space-y-6">
          {/* Recommendation Banner */}
          <div className="p-4 rounded-xl border bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-white dark:bg-slate-800 shadow-xs text-indigo-600">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {propTaxResult.recommendedRegime.startsWith('New') ? 'New Tax Regime (Section 115BAC) is Highly Recommended' : 'Old Tax Regime is Recommended'}
                </div>
                <div className="text-xs opacity-90 mt-0.5">
                  Save <strong>₹{propTaxResult.taxSavingsAmount.toLocaleString('en-IN')}</strong> in total tax liability. 100% tax rebate u/s 87A available up to ₹7,00,000 taxable income in New Regime.
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] opacity-80 uppercase font-semibold">Effective Rate</div>
              <div className="text-lg font-bold font-mono">
                {(((propTaxResult.recommendedRegime.startsWith('New') ? propTaxResult.newRegime.totalTaxLiability : propTaxResult.oldRegime.totalTaxLiability) / (propTaxResult.newRegime.grossTotalIncome || 1)) * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 5 Cols: Business & Personal Income */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">
                  Proprietary Business &amp; Personal Heads
                </h3>

                <div className="space-y-3 text-xs">
                  {/* Presumptive 44AD Switch */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Presumptive Taxation u/s 44AD</span>
                      <input
                        type="checkbox"
                        checked={propIsPresumptive44AD}
                        onChange={(e) => setPropIsPresumptive44AD(e.target.checked)}
                        className="rounded text-indigo-600"
                      />
                    </div>
                    {propIsPresumptive44AD ? (
                      <div>
                        <label className="block text-slate-500 text-[11px] mb-1">Gross Business Turnover (6% digital profit):</label>
                        <input
                          type="number"
                          value={propBusinessTurnover}
                          onChange={(e) => setPropBusinessTurnover(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                        />
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">
                          Declared Deemed Net Profit @ 6%: <strong>₹{effectivePropBusinessIncome.toLocaleString('en-IN')}</strong> (No books audit required)
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-slate-500 text-[11px] mb-1">Audited Net Profit from Business:</label>
                        <input
                          type="number"
                          value={businessIncome}
                          onChange={(e) => setBusinessIncome(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      <span>House Property Income (Interest Loss):</span>
                      <span className="font-mono text-slate-900 dark:text-white">₹{housePropertyIncome.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      value={housePropertyIncome}
                      onChange={(e) => setHousePropertyIncome(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">STCG (20%)</label>
                      <input
                        type="number"
                        value={stcg}
                        onChange={(e) => setStcg(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">LTCG (12.5%)</label>
                      <input
                        type="number"
                        value={ltcg}
                        onChange={(e) => setLtcg(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Chapter VI-A Deductions */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="font-bold text-slate-900 dark:text-white text-[11px]">
                      Chapter VI-A Deductions (Old Regime Only)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 text-[10px] mb-0.5">80C (PPF/ELSS, max 1.5L)</label>
                        <input
                          type="number"
                          value={sec80C}
                          onChange={(e) => setSec80C(Number(e.target.value))}
                          className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 dark:text-slate-400 text-[10px] mb-0.5">80D (Health Insurance)</label>
                        <input
                          type="number"
                          value={sec80D}
                          onChange={(e) => setSec80D(Number(e.target.value))}
                          className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Advance Tax Paid</label>
                      <input
                        type="number"
                        value={propAdvanceTax}
                        onChange={(e) => setPropAdvanceTax(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">TDS Credit (Form 26AS)</label>
                      <input
                        type="number"
                        value={propTdsCredit}
                        onChange={(e) => setPropTdsCredit(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Slabs Comparison Table */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">New Regime (115BAC) vs Old Regime</h3>
                    <p className="text-[11px] text-slate-500">Graduated Income Slabs &amp; Chapter VI-A Comparison</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 rounded-lg font-semibold border border-emerald-200 dark:border-emerald-800">
                    ITR-3 / ITR-4
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold">
                        <th className="p-2.5">Head of Income / Deduction</th>
                        <th className="p-2.5 text-right bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-bold">
                          New Regime (115BAC)
                        </th>
                        <th className="p-2.5 text-right">Old Regime</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Gross Business &amp; Other Income</td>
                        <td className="p-2.5 text-right bg-emerald-50/20 dark:bg-emerald-950/10">₹{propTaxResult.newRegime.grossTotalIncome.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{propTaxResult.oldRegime.grossTotalIncome.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Chapter VI-A Deductions</td>
                        <td className="p-2.5 text-right text-slate-400">NIL</td>
                        <td className="p-2.5 text-right text-emerald-600 font-semibold">₹{propTaxResult.oldRegime.chapterVIADeductions.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 font-bold">
                        <td className="p-2.5 font-sans text-slate-900 dark:text-white">TOTAL TAXABLE INCOME</td>
                        <td className="p-2.5 text-right text-emerald-700 dark:text-emerald-300">₹{propTaxResult.newRegime.taxableIncome.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right text-slate-800 dark:text-slate-200">₹{propTaxResult.oldRegime.taxableIncome.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Tax on Slab Rates</td>
                        <td className="p-2.5 text-right bg-emerald-50/20 dark:bg-emerald-950/10">₹{propTaxResult.newRegime.taxOnSlabs.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{propTaxResult.oldRegime.taxOnSlabs.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Less: Rebate u/s 87A</td>
                        <td className="p-2.5 text-right text-emerald-600 font-semibold">- ₹{propTaxResult.newRegime.rebate87A.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right text-emerald-600 font-semibold">- ₹{propTaxResult.oldRegime.rebate87A.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-sans text-slate-700 dark:text-slate-300">Health &amp; Education Cess (4%)</td>
                        <td className="p-2.5 text-right bg-emerald-50/20 dark:bg-emerald-950/10">₹{propTaxResult.newRegime.cess.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right">₹{propTaxResult.oldRegime.cess.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="bg-slate-100 dark:bg-slate-800 font-bold text-sm">
                        <td className="p-2.5 font-sans text-slate-900 dark:text-white">TOTAL TAX LIABILITY</td>
                        <td className="p-2.5 text-right text-emerald-600 dark:text-emerald-400">
                          ₹{propTaxResult.newRegime.totalTaxLiability.toLocaleString('en-IN')}
                        </td>
                        <td className="p-2.5 text-right text-slate-900 dark:text-white">
                          ₹{propTaxResult.oldRegime.totalTaxLiability.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Taxes Pre-Paid (Advance Tax + TDS):</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white ml-2">₹{(propTdsCredit + propAdvanceTax).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Net Balance {propTaxResult.netPayableOrRefund >= 0 ? 'Payable' : 'Refund'}:</span>
                    <span className={`font-mono font-bold text-sm ml-2 ${propTaxResult.netPayableOrRefund >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      ₹{Math.abs(propTaxResult.netPayableOrRefund).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
