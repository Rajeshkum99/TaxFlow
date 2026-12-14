import React, { useState } from 'react';
import { 
  Newspaper, 
  Search, 
  Filter, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Clock,
  Building,
  FileText,
  Calculator,
  Percent,
  Users,
  ShieldCheck,
  Scale,
  Sparkles,
  ArrowRight,
  Download,
  DollarSign,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Info,
  Sliders,
  ExternalLink
} from 'lucide-react';
import { 
  GovtCircular, 
  ComplianceDeadline, 
  ClientCompany, 
  TaxPeriodConfig,
  SalaryBreakupInput,
  TDSMasterRate
} from '../types';
import { 
  calculateSalaryBreakup, 
  TDS_MASTER_RATES, 
  LATEST_STATUTORY_UPDATES,
  StatutoryUpdateItem
} from '../services/statutoryMasterService';

interface StatutoryMasterHubProps {
  circulars: GovtCircular[];
  deadlines: ComplianceDeadline[];
  company: ClientCompany;
  activePeriod: TaxPeriodConfig;
  onSelectPeriod: (period: TaxPeriodConfig) => void;
  onAskAIAboutCircular?: (circular: GovtCircular | StatutoryUpdateItem) => void;
}

export const StatutoryMasterHub: React.FC<StatutoryMasterHubProps> = ({
  circulars,
  deadlines,
  company,
  activePeriod,
  onSelectPeriod,
  onAskAIAboutCircular
}) => {
  const [activeMainTab, setActiveMainTab] = useState<
    'overview' | 'it' | 'tds' | 'gst' | 'roc' | 'esic_epf' | 'salary_breakup' | 'calendar'
  >('overview');

  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUpdateId, setExpandedUpdateId] = useState<string | null>(LATEST_STATUTORY_UPDATES[0]?.id || null);

  // -------------------------------------------------------------
  // SALARY BREAKUP CALCULATOR STATE
  // -------------------------------------------------------------
  const [salaryInput, setSalaryInput] = useState<SalaryBreakupInput>({
    annualCTC: 1200000, // ₹12 LPA default
    basicPercentage: 50,
    hraPercentage: 50,
    isMetro: true,
    isEpwCappedAt15k: true,
    isEsicApplicable: true,
    gratuityApplicable: true,
    professionalTaxMonthly: 200
  });

  const salaryResult = calculateSalaryBreakup(salaryInput);

  const ctcPresets = [
    { label: '₹3.6 LPA', ctc: 360000 },
    { label: '₹6.0 LPA', ctc: 600000 },
    { label: '₹9.0 LPA', ctc: 900000 },
    { label: '₹12.0 LPA', ctc: 1200000 },
    { label: '₹18.0 LPA', ctc: 1800000 },
    { label: '₹24.0 LPA', ctc: 2400000 }
  ];

  // TDS Master Search Filter
  const [tdsSearch, setTdsSearch] = useState('');
  const filteredTdsRates = TDS_MASTER_RATES.filter(r => 
    r.section.toLowerCase().includes(tdsSearch.toLowerCase()) ||
    r.natureOfPayment.toLowerCase().includes(tdsSearch.toLowerCase()) ||
    r.oltasCode.toLowerCase().includes(tdsSearch.toLowerCase())
  );

  // Statutory Updates Filter
  const filteredUpdates = LATEST_STATUTORY_UPDATES.filter(u => {
    if (activeMainTab === 'it' && u.category !== 'IT') return false;
    if (activeMainTab === 'tds' && u.category !== 'TDS') return false;
    if (activeMainTab === 'gst' && u.category !== 'GST') return false;
    if (activeMainTab === 'roc' && u.category !== 'ROC') return false;
    if (activeMainTab === 'esic_epf' && u.category !== 'ESIC & EPF') return false;

    if (!searchQuery) return true;
    const term = searchQuery.toLowerCase();
    return (
      u.title.toLowerCase().includes(term) ||
      u.summary.toLowerCase().includes(term) ||
      u.circularNo.toLowerCase().includes(term) ||
      u.authority.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner with AY / FY / TY Indicators */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white border border-slate-800 shadow-xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Official Statutory Master &amp; Regulatory Hub
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                AY: {activePeriod.ay} • FY: {activePeriod.fy} • {activePeriod.ty}
              </span>
            </div>
            <h2 className="text-2xl font-bold">Latest Statutory Updates &amp; Rate Masters</h2>
            <p className="text-slate-300 text-xs mt-1 max-w-3xl">
              Centralized compliance repository covering Income Tax (IT), TDS/TCS, GST Council decisions, MCA/ROC corporate mandates, ESIC &amp; EPF labor laws, and interactive CTC Salary Breakup structuring.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-xl border border-white/20 text-right shrink-0">
            <div className="text-[10px] text-indigo-200 uppercase font-semibold">Active Assessment Period</div>
            <div className="text-lg font-bold font-mono text-emerald-300">{activePeriod.ay}</div>
            <div className="text-[11px] text-slate-300">Financial Year: {activePeriod.fy} ({activePeriod.status})</div>
          </div>
        </div>

        {/* Category Sub-Tabs Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-5 mt-4 border-t border-slate-800/80 no-scrollbar">
          {[
            { id: 'overview' as const, label: 'Executive Summary', icon: Newspaper },
            { id: 'it' as const, label: 'Income Tax (IT)', icon: Calculator },
            { id: 'tds' as const, label: 'TDS & TCS Master', icon: Scale },
            { id: 'gst' as const, label: 'GST Council & e-Inv', icon: FileText },
            { id: 'roc' as const, label: 'ROC & MCA', icon: Building },
            { id: 'esic_epf' as const, label: 'ESIC & EPF', icon: Users },
            { id: 'salary_breakup' as const, label: 'Salary Breakup (CTC)', icon: Briefcase },
            { id: 'calendar' as const, label: 'Compliance Calendar', icon: Calendar }
          ].map(tab => {
            const Icon = tab.icon;
            const isSelected = activeMainTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveMainTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. EXECUTIVE SUMMARY & OVERVIEW */}
      {/* ========================================================= */}
      {activeMainTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'IT Standard Ded', value: '₹75,000', sub: 'Sec 16(ia) Salaried', color: 'text-indigo-600 dark:text-indigo-400' },
              { label: 'Sec 87A Rebate', value: 'Up to ₹7 Lakhs', sub: '100% Tax Free in New', color: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Capital Gains Tax', value: '20% STCG / 12.5% LTCG', sub: 'Exemption ₹1.25L', color: 'text-amber-600 dark:text-amber-400' },
              { label: 'Corp Tax 115BAA', value: '22% Base', sub: '25.17% Eff • No MAT', color: 'text-blue-600 dark:text-blue-400' },
              { label: 'B2B e-Invoicing', value: 'AATO > ₹5 Cr', sub: 'Rule 48(4) Mandatory', color: 'text-purple-600 dark:text-purple-400' },
              { label: 'EPF & ESIC Ceiling', value: '₹15k / ₹21k', sub: 'Statutory wage caps', color: 'text-rose-600 dark:text-rose-400' }
            ].map((kpi, idx) => (
              <div key={idx} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">{kpi.label}</div>
                <div className={`text-base font-bold font-mono mt-1 ${kpi.color}`}>{kpi.value}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{kpi.sub}</div>
              </div>
            ))}
          </div>

          {/* Search Bar */}
          <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search latest statutory notifications, sections, circular numbers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="text-xs text-slate-500 font-medium">
              Showing {filteredUpdates.length} Verified Statutory Releases
            </div>
          </div>

          {/* Updates Feed */}
          <div className="space-y-3">
            {filteredUpdates.map((item) => {
              const isExpanded = expandedUpdateId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden transition-all"
                >
                  <div
                    onClick={() => setExpandedUpdateId(isExpanded ? null : item.id)}
                    className="p-4 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/30 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          item.category === 'IT' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300' :
                          item.category === 'TDS' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                          item.category === 'GST' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' :
                          item.category === 'ROC' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}>
                          {item.category}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">{item.circularNo}</span>
                        <span className="text-[10px] text-slate-400">• Effective: {item.effectiveFrom}</span>
                        {item.impactScore === 'Critical' && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400">
                            Critical Action Required
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white pt-1">{item.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{item.summary}</p>
                    </div>

                    <button className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-3 text-xs">
                      <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                        <span className="font-bold text-slate-900 dark:text-white block mb-1">
                          Full Statutory Impact Analysis:
                        </span>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.summary}</p>
                      </div>

                      <div className="space-y-1.5">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          Mandatory Compliance &amp; Accounting Action Items:
                        </span>
                        <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                          {item.actionableSteps.map((step, sIdx) => (
                            <li key={sIdx} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {onAskAIAboutCircular && (
                        <div className="pt-2 flex justify-end">
                          <button
                            onClick={() => onAskAIAboutCircular(item)}
                            className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> Consult AI Tax Advisor on this Circular
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. TDS & TCS MASTER RATES TABLE */}
      {/* ========================================================= */}
      {activeMainTab === 'tds' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">TDS &amp; TCS Master Rates Table (AY 2026-27 / FY 2025-26)</h3>
                <p className="text-xs text-slate-500 mt-0.5">Comprehensive schedule of deduction thresholds, entity-wise rates, and Section 206AA penal rates.</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter by section (194C, 194J, etc.)..."
                  value={tdsSearch}
                  onChange={(e) => setTdsSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold">
                    <th className="p-3">Section</th>
                    <th className="p-3">Nature of Payment</th>
                    <th className="p-3">Statutory Threshold</th>
                    <th className="p-3 text-center">Indiv / HUF</th>
                    <th className="p-3 text-center">Company / Firm / LLP</th>
                    <th className="p-3 text-center">Sec 206AA (No PAN)</th>
                    <th className="p-3">Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTdsRates.map(rate => (
                    <tr key={rate.section} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {rate.section}
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{rate.natureOfPayment}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{rate.notes}</div>
                      </td>
                      <td className="p-3 font-mono text-slate-700 dark:text-slate-300">
                        {rate.thresholdDescription}
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-slate-900 dark:text-white bg-indigo-50/20 dark:bg-indigo-950/20">
                        {rate.rateIndividualHUF}%
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-slate-900 dark:text-white bg-indigo-50/20 dark:bg-indigo-950/20">
                        {rate.rateCompanyFirmLLP}%
                      </td>
                      <td className="p-3 text-center font-mono text-red-600 dark:text-red-400 font-bold">
                        {rate.penalty206AA}%
                      </td>
                      <td className="p-3 font-mono font-semibold text-slate-600 dark:text-slate-300">
                        {rate.applicableForm}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. SALARY BREAKUP & CTC STRUCTURING CALCULATOR */}
      {/* ========================================================= */}
      {activeMainTab === 'salary_breakup' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">CTC Salary Breakup &amp; In-Hand Pay Calculator</h3>
                <p className="text-xs text-slate-500 mt-0.5">Compliant with EPF (12%), ESIC (3.25%/0.75%), Gratuity (4.81%), PT, and Section 115BAC New Tax Slabs.</p>
              </div>

              {/* Quick Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-slate-400 font-semibold mr-1">CTC Presets:</span>
                {ctcPresets.map(preset => (
                  <button
                    key={preset.ctc}
                    onClick={() => setSalaryInput(prev => ({ ...prev, annualCTC: preset.ctc }))}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold transition ${
                      salaryInput.annualCTC === preset.ctc
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 5 Cols: Salary Structure Inputs */}
              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-3 text-xs bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="flex justify-between font-bold text-slate-900 dark:text-white mb-1">
                      <span>Annual Cost to Company (CTC):</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">₹{salaryInput.annualCTC.toLocaleString('en-IN')}</span>
                    </label>
                    <input
                      type="number"
                      step="50000"
                      value={salaryInput.annualCTC}
                      onChange={(e) => setSalaryInput(prev => ({ ...prev, annualCTC: Number(e.target.value) }))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Basic Salary % of CTC:
                      </label>
                      <select
                        value={salaryInput.basicPercentage}
                        onChange={(e) => setSalaryInput(prev => ({ ...prev, basicPercentage: Number(e.target.value) }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono"
                      >
                        <option value="40">40% of CTC</option>
                        <option value="45">45% of CTC</option>
                        <option value="50">50% of CTC (Recommended)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        HRA % of Basic:
                      </label>
                      <select
                        value={salaryInput.hraPercentage}
                        onChange={(e) => setSalaryInput(prev => ({ ...prev, hraPercentage: Number(e.target.value) }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-mono"
                      >
                        <option value="50">50% (Metro Cities)</option>
                        <option value="40">40% (Non-Metro)</option>
                      </select>
                    </div>
                  </div>

                  {/* Statutory Toggles */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">Cap EPF at ₹15,000 Wage Ceiling (₹1,800/mo)</span>
                      <input
                        type="checkbox"
                        checked={salaryInput.isEpwCappedAt15k}
                        onChange={(e) => setSalaryInput(prev => ({ ...prev, isEpwCappedAt15k: e.target.checked }))}
                        className="rounded text-indigo-600"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">ESIC Applicability Check (Gross &lt;= ₹21,000/mo)</span>
                      <input
                        type="checkbox"
                        checked={salaryInput.isEsicApplicable}
                        onChange={(e) => setSalaryInput(prev => ({ ...prev, isEsicApplicable: e.target.checked }))}
                        className="rounded text-indigo-600"
                      />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">Include Gratuity Provision (4.81% of Basic)</span>
                      <input
                        type="checkbox"
                        checked={salaryInput.gratuityApplicable}
                        onChange={(e) => setSalaryInput(prev => ({ ...prev, gratuityApplicable: e.target.checked }))}
                        className="rounded text-indigo-600"
                      />
                    </label>
                  </div>
                </div>

                {/* Take Home Highlight */}
                <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-900 to-slate-900 text-white border border-emerald-800 shadow-md">
                  <div className="text-[10px] text-emerald-300 uppercase font-semibold">Net In-Hand / Take-Home Pay</div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                    ₹{salaryResult.monthlyTakeHome.toLocaleString('en-IN')}<span className="text-xs text-emerald-200 font-normal"> / month</span>
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    Annual Net: <strong className="text-white font-mono">₹{salaryResult.annualTakeHome.toLocaleString('en-IN')}</strong> ({salaryResult.takeHomePercentageOfCTC}% of CTC)
                  </div>
                </div>
              </div>

              {/* Right 7 Cols: Full Breakdown Table */}
              <div className="lg:col-span-7">
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold">
                        <th className="p-2.5">Salary Component</th>
                        <th className="p-2.5 text-right">Monthly (INR)</th>
                        <th className="p-2.5 text-right">Annual (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                      {/* A. Earnings */}
                      <tr className="bg-indigo-50/40 dark:bg-indigo-950/20 font-bold font-sans text-indigo-950 dark:text-indigo-200">
                        <td colSpan={3} className="p-2">A. Gross Earnings / Cash Remuneration</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Basic Salary ({salaryInput.basicPercentage}% of CTC)</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlyBasic.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualBasic.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">House Rent Allowance (HRA)</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlyHRA.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualHRA.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Special Allowance / Flexible Benefits</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlySpecialAllowance.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualSpecialAllowance.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="font-bold bg-slate-50 dark:bg-slate-800/50">
                        <td className="p-2 pl-4 font-sans text-slate-900 dark:text-white">Gross Salary (A)</td>
                        <td className="p-2 text-right text-slate-900 dark:text-white">₹{salaryResult.monthlyGrossSalary.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right text-slate-900 dark:text-white">₹{salaryResult.annualGrossSalary.toLocaleString('en-IN')}</td>
                      </tr>

                      {/* B. Employer Retirals */}
                      <tr className="bg-amber-50/40 dark:bg-amber-950/20 font-bold font-sans text-amber-950 dark:text-amber-200">
                        <td colSpan={3} className="p-2">B. Employer Contributions (Retirals &amp; Benefits)</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Employer EPF (12% of Basic)</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlyEmployerEPF.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualEmployerEPF.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Employer ESIC (3.25% if eligible)</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlyEmployerESIC.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualEmployerESIC.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Gratuity Provision (4.81% of Basic)</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlyGratuityProvision.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualGratuityProvision.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="font-bold bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300">
                        <td className="p-2 font-sans">TOTAL COST TO COMPANY (CTC = A + B)</td>
                        <td className="p-2 text-right">₹{salaryResult.monthlyCTC.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right">₹{salaryResult.annualCTC.toLocaleString('en-IN')}</td>
                      </tr>

                      {/* C. Deductions */}
                      <tr className="bg-rose-50/40 dark:bg-rose-950/20 font-bold font-sans text-rose-950 dark:text-rose-200">
                        <td colSpan={3} className="p-2">C. Employee Deductions (from Gross Salary)</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Employee EPF (12%)</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.monthlyEmployeeEPF.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.annualEmployeeEPF.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Employee ESIC (0.75%)</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.monthlyEmployeeESIC.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.annualEmployeeESIC.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Professional Tax (PT)</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.monthlyProfessionalTax.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.annualProfessionalTax.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="p-2 pl-4 font-sans text-slate-700 dark:text-slate-300">Estimated Income Tax (TDS u/s 115BAC)</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.monthlyEstimatedTDS.toLocaleString('en-IN')}</td>
                        <td className="p-2 text-right text-red-600">- ₹{salaryResult.annualEstimatedTDS.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="bg-emerald-50 dark:bg-emerald-950/40 font-bold text-sm text-emerald-800 dark:text-emerald-300">
                        <td className="p-2.5 font-sans">NET IN-HAND TAKE HOME SALARY (A - C)</td>
                        <td className="p-2.5 text-right font-mono">₹{salaryResult.monthlyTakeHome.toLocaleString('en-IN')}</td>
                        <td className="p-2.5 text-right font-mono">₹{salaryResult.annualTakeHome.toLocaleString('en-IN')}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. OTHER TABS (IT, GST, ROC, ESIC/EPF) */}
      {/* ========================================================= */}
      {activeMainTab !== 'overview' && activeMainTab !== 'tds' && activeMainTab !== 'salary_breakup' && activeMainTab !== 'calendar' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white uppercase tracking-wider">
                {activeMainTab === 'it' ? 'Income Tax (CBDT) Statutory Updates' :
                 activeMainTab === 'gst' ? 'GST Council Recommendations & E-Way / E-Invoice Updates' :
                 activeMainTab === 'roc' ? 'Ministry of Corporate Affairs (MCA) & Companies Act Circulars' :
                 'EPFO & ESIC Labor Law Statutory Revisions'}
              </h3>
            </div>

            <div className="space-y-3">
              {filteredUpdates.map(item => (
                <div key={item.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-3 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">{item.circularNo}</span>
                      <span className="text-slate-400">• {item.authority}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Effective: {item.effectiveFrom}</span>
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">{item.title}</h4>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.summary}</p>
                  <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-slate-900 dark:text-white block mb-1">Required Actionable Steps:</span>
                    <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                      {item.actionableSteps.map((step, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. STATUTORY COMPLIANCE CALENDAR */}
      {/* ========================================================= */}
      {activeMainTab === 'calendar' && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Statutory Compliance Calendar &amp; Deadlines</h3>
              <p className="text-xs text-slate-500 mt-0.5">Track upcoming due dates for GSTR-1, GSTR-3B, TDS Chln 281, PF/ESI, and Advance Tax.</p>
            </div>
            <span className="text-xs font-mono bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 rounded-lg font-bold border border-indigo-200 dark:border-indigo-800">
              AY 2026-27
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {deadlines.map(dl => (
              <div
                key={dl.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{dl.form}</span>
                    <span className="text-[10px] text-slate-400">• {dl.category.toUpperCase()}</span>
                  </div>
                  <h4 className="font-semibold text-slate-900 dark:text-white">{dl.title}</h4>
                  <p className="text-[11px] text-slate-500">{dl.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    dl.status === 'due_soon' ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' :
                    dl.status === 'upcoming' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}>
                    Due {dl.dueDate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
