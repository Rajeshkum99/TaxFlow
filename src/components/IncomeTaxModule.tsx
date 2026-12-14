import React, { useState } from 'react';
import { 
  Calculator, 
  Sparkles, 
  Calendar, 
  CheckCircle2, 
  FileDown
} from 'lucide-react';
import { ClientCompany, IncomeTaxComputation, UserProfile } from '../types';
import { computeIncomeTax } from '../services/taxCalculators';
import { exportIncomeTaxComputationPDF } from '../services/exportService';

interface IncomeTaxModuleProps {
  company: ClientCompany;
  user: UserProfile;
}

export const IncomeTaxModule: React.FC<IncomeTaxModuleProps> = ({
  company
}) => {
  // Income Inputs
  const [salaryIncome, setSalaryIncome] = useState<number>(1800000);
  const [housePropertyIncome, setHousePropertyIncome] = useState<number>(-200000); // Home loan interest
  const [businessIncome, setBusinessIncome] = useState<number>(0);
  const [stcg, setStcg] = useState<number>(50000);
  const [ltcg, setLtcg] = useState<number>(150000);
  const [otherIncome, setOtherIncome] = useState<number>(65000);

  // Chapter VI-A Deductions (Old Regime)
  const [sec80C, setSec80C] = useState<number>(150000);
  const [sec80D, setSec80D] = useState<number>(35000);
  const [sec80CCD1B, setSec80CCD1B] = useState<number>(50000); // NPS
  const [sec80G, setSec80G] = useState<number>(10000);
  const [sec80TTA, setSec80TTA] = useState<number>(10000);

  // Advance Tax Paid
  const [advanceTaxPaid, setAdvanceTaxPaid] = useState<number>(120000);
  const [tdsCredit, setTdsCredit] = useState<number>(145000);

  // Compute Income Tax
  const result = computeIncomeTax({
    taxpayerCategory: 'Individual (<60)',
    salaryIncomeGross: salaryIncome,
    professionalTax: 2400,
    incomeFromHouseProperty: housePropertyIncome,
    profitsFromBusinessProfession: businessIncome,
    shortTermCapitalGains: stcg,
    longTermCapitalGains: ltcg,
    incomeFromOtherSources: otherIncome,
    deduction80C: sec80C,
    deduction80D: sec80D,
    deduction80CCD_1B: sec80CCD1B,
    deduction80G: sec80G,
    deduction80TTA: sec80TTA,
    otherDeductions: 0,
    tdsPaidTotal: tdsCredit,
    advanceTaxPaid,
    selfAssessmentTaxPaid: 0
  });

  const fullComputation: IncomeTaxComputation = {
    assessmentYear: '2026-27',
    financialYear: '2025-26',
    taxpayerName: company.name,
    pan: company.pan,
    taxpayerCategory: 'Individual (<60)',
    salaryIncomeGross: salaryIncome,
    professionalTax: 2400,
    incomeFromHouseProperty: housePropertyIncome,
    profitsFromBusinessProfession: businessIncome,
    shortTermCapitalGains: stcg,
    longTermCapitalGains: ltcg,
    incomeFromOtherSources: otherIncome,
    deduction80C: sec80C,
    deduction80D: sec80D,
    deduction80CCD_1B: sec80CCD1B,
    deduction80G: sec80G,
    deduction80TTA: sec80TTA,
    otherDeductions: 0,
    newRegime: result.newRegime,
    oldRegime: result.oldRegime,
    recommendedRegime: result.recommendedRegime,
    taxSavingsAmount: result.taxSavingsAmount,
    netPayableOrRefund: result.netPayableOrRefund,
    tdsPaidTotal: tdsCredit,
    advanceTaxPaid,
    selfAssessmentTaxPaid: 0
  };

  const newReg = result.newRegime;
  const oldReg = result.oldRegime;
  const isNewRegimeBetter = result.recommendedRegime.startsWith('New');

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Income Tax Computation & Regime Optimizer</h2>
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
              AY 2026-27 (FY 2025-26)
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Section 115BAC New Tax Regime vs Old Tax Regime with Advance Tax Schedule & Section 87A rebate.
          </p>
        </div>

        <button
          onClick={() => exportIncomeTaxComputationPDF(fullComputation, company)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>Download Tax Computation (PDF)</span>
        </button>
      </div>

      {/* Recommended Regime Highlight Banner */}
      <div className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
        isNewRegimeBetter 
          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200'
      }`}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-white dark:bg-slate-800 shadow-xs">
            <Sparkles className="w-5 h-5 text-indigo-500" />
          </div>
          <div>
            <div className="text-sm font-bold">
              {isNewRegimeBetter ? 'New Tax Regime (Section 115BAC) is Highly Recommended' : 'Old Tax Regime is Recommended'}
            </div>
            <div className="text-xs opacity-90">
              You will save <strong>₹{result.taxSavingsAmount.toLocaleString('en-IN')}</strong> in total tax liability by choosing the {isNewRegimeBetter ? 'New' : 'Old'} Regime.
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-xs opacity-80">Effective Tax Rate</div>
          <div className="text-lg font-bold">
            {(((isNewRegimeBetter ? newReg.totalTaxLiability : oldReg.totalTaxLiability) / (newReg.grossTotalIncome || 1)) * 100).toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Main Grid: Inputs vs Comparison Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left 5 Cols: Income & Deduction Inputs */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Income Heads */}
          <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-750 pb-2">
              Income Under Five Heads
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Gross Salary Income:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">₹{salaryIncome.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="5000000"
                  step="50000"
                  value={salaryIncome}
                  onChange={(e) => setSalaryIncome(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>House Property (Self-occupied Home Loan Int):</span>
                  <span className="font-mono text-slate-900 dark:text-white">₹{housePropertyIncome.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="range"
                  min="-200000"
                  max="500000"
                  step="10000"
                  value={housePropertyIncome}
                  onChange={(e) => setHousePropertyIncome(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <span className="text-[10px] text-slate-400">Allowed only in Old Regime (max ₹2 Lakhs)</span>
              </div>

              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Profits from Business / Profession (PGBP):</span>
                  <span className="font-mono text-slate-900 dark:text-white">₹{businessIncome.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="number"
                  value={businessIncome}
                  onChange={(e) => setBusinessIncome(Number(e.target.value))}
                  className="w-full px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">STCG (u/s 111A @ 20%)</label>
                  <input
                    type="number"
                    value={stcg}
                    onChange={(e) => setStcg(Number(e.target.value))}
                    className="w-full px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">LTCG (u/s 112A @ 12.5%)</label>
                  <input
                    type="number"
                    value={ltcg}
                    onChange={(e) => setLtcg(Number(e.target.value))}
                    className="w-full px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Other Sources (Interest, FD, Dividend):</span>
                  <span className="font-mono text-slate-900 dark:text-white">₹{otherIncome.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="number"
                  value={otherIncome}
                  onChange={(e) => setOtherIncome(Number(e.target.value))}
                  className="w-full px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Chapter VI-A Deductions (Old Regime) */}
          <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-750 pb-2">
              Deductions Under Chapter VI-A (Old Regime Only)
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Section 80C (EPF, PPF, ELSS, Insurance):</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">₹{sec80C.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="150000"
                  step="5000"
                  value={sec80C}
                  onChange={(e) => setSec80C(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Section 80D (Health Insurance / Mediclaim):</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">₹{sec80D.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="100000"
                  step="5000"
                  value={sec80D}
                  onChange={(e) => setSec80D(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <label className="flex justify-between font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Section 80CCD(1B) (NPS Extra ₹50,000):</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">₹{sec80CCD1B.toLocaleString('en-IN')}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="50000"
                  step="5000"
                  value={sec80CCD1B}
                  onChange={(e) => setSec80CCD1B(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Advance Tax & TDS Paid */}
          <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-750 pb-2">
              Taxes Paid / Credits (Form 26AS)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">TDS Credit (Form 26AS)</label>
                <input
                  type="number"
                  value={tdsCredit}
                  onChange={(e) => setTdsCredit(Number(e.target.value))}
                  className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Advance Tax Deposited</label>
                <input
                  type="number"
                  value={advanceTaxPaid}
                  onChange={(e) => setAdvanceTaxPaid(Number(e.target.value))}
                  className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Right 7 Cols: Side-by-Side Tax Comparison Sheet */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Comparison Table */}
          <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-750 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Detailed Comparative Tax Computation
              </h3>
              <span className="text-xs text-slate-500">AY 2026-27</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Particulars</th>
                    <th className="py-2.5 px-4 text-right bg-indigo-50/50 dark:bg-indigo-950/30 font-bold text-indigo-900 dark:text-indigo-300">
                      New Regime (115BAC)
                    </th>
                    <th className="py-2.5 px-4 text-right text-slate-700 dark:text-slate-300">
                      Old Tax Regime
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">Gross Total Income</td>
                    <td className="py-2.5 px-4 text-right font-mono bg-indigo-50/20 dark:bg-indigo-950/10">₹{newReg.grossTotalIncome.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono">₹{oldReg.grossTotalIncome.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">Less: Standard Deduction</td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 bg-indigo-50/20 dark:bg-indigo-950/10">- ₹{newReg.standardDeduction.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">- ₹{oldReg.standardDeduction.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">Less: Chapter VI-A Deductions</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-400 bg-indigo-50/20 dark:bg-indigo-950/10">N/A (Disallowed)</td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">- ₹{oldReg.chapterVIADeductions.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="font-semibold bg-slate-50/50 dark:bg-slate-800/40">
                    <td className="py-2.5 px-4 text-slate-900 dark:text-white">Net Taxable Income</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20">₹{newReg.taxableIncome.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">₹{oldReg.taxableIncome.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">Income Tax on Normal Slabs</td>
                    <td className="py-2.5 px-4 text-right font-mono bg-indigo-50/20 dark:bg-indigo-950/10">₹{newReg.taxOnSlabs.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono">₹{oldReg.taxOnSlabs.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">Less: Rebate u/s 87A</td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 bg-indigo-50/20 dark:bg-indigo-950/10">- ₹{newReg.rebate87A.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">- ₹{oldReg.rebate87A.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">Add: Health & Education Cess (4%)</td>
                    <td className="py-2.5 px-4 text-right font-mono bg-indigo-50/20 dark:bg-indigo-950/10">₹{newReg.cess.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono">₹{oldReg.cess.toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="font-bold text-sm bg-slate-100/70 dark:bg-slate-800">
                    <td className="py-3 px-4 text-slate-900 dark:text-white">Total Tax Liability</td>
                    <td className="py-3 px-4 text-right font-mono text-indigo-600 dark:text-indigo-400 bg-indigo-100/60 dark:bg-indigo-950/50">
                      ₹{newReg.totalTaxLiability.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white">
                      ₹{oldReg.totalTaxLiability.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">Less: TDS Credit + Advance Tax Paid</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300 bg-indigo-50/20 dark:bg-indigo-950/10">- ₹{(tdsCredit + advanceTaxPaid).toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300">- ₹{(tdsCredit + advanceTaxPaid).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="font-bold text-sm">
                    <td className="py-3 px-4 text-slate-900 dark:text-white">Net Tax Payable / (Refund Due)</td>
                    <td className={`py-3 px-4 text-right font-mono ${
                      result.netPayableOrRefund > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                    } bg-indigo-50/30 dark:bg-indigo-950/20`}>
                      {result.netPayableOrRefund > 0 ? `Pay: ₹${result.netPayableOrRefund.toLocaleString('en-IN')}` : `Refund: ₹${Math.abs(result.netPayableOrRefund).toLocaleString('en-IN')}`}
                    </td>
                    <td className={`py-3 px-4 text-right font-mono ${
                      (oldReg.totalTaxLiability - (tdsCredit + advanceTaxPaid)) > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {(oldReg.totalTaxLiability - (tdsCredit + advanceTaxPaid)) > 0 ? `Pay: ₹${(oldReg.totalTaxLiability - (tdsCredit + advanceTaxPaid)).toLocaleString('en-IN')}` : `Refund: ₹${Math.abs(oldReg.totalTaxLiability - (tdsCredit + advanceTaxPaid)).toLocaleString('en-IN')}`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Advance Tax Schedule Calendar */}
          <div className="bg-white dark:bg-slate-850 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span>Statutory Advance Tax Schedule (Section 208)</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-400">1st Installment (15%)</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">15 June 2025</div>
                <div className="text-indigo-600 dark:text-indigo-400 font-mono font-semibold mt-0.5">₹{(newReg.totalTaxLiability * 0.15).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-400">2nd Installment (45%)</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">15 Sept 2025</div>
                <div className="text-indigo-600 dark:text-indigo-400 font-mono font-semibold mt-0.5">₹{(newReg.totalTaxLiability * 0.45).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-400">3rd Installment (75%)</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">15 Dec 2025</div>
                <div className="text-indigo-600 dark:text-indigo-400 font-mono font-semibold mt-0.5">₹{(newReg.totalTaxLiability * 0.75).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-400">4th Installment (100%)</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">15 March 2026</div>
                <div className="text-indigo-600 dark:text-indigo-400 font-mono font-semibold mt-0.5">₹{(newReg.totalTaxLiability).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
