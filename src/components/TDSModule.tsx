import React, { useState } from 'react';
import { 
  Scale, 
  Plus, 
  Search, 
  Download, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  Building2, 
  X,
  CreditCard,
  Receipt
} from 'lucide-react';
import { TDSRecord, ClientCompany, UserProfile } from '../types';
import { calculateTDS } from '../services/taxCalculators';

interface TDSModuleProps {
  company: ClientCompany;
  tdsRecords: TDSRecord[];
  user: UserProfile;
  onSaveTDSRecord: (record: TDSRecord) => void;
}

export const TDSModule: React.FC<TDSModuleProps> = ({
  company,
  tdsRecords,
  onSaveTDSRecord
}) => {
  const [activeTab, setActiveTab] = useState<'register' | 'form26q' | 'challan281'>('register');
  const [selectedQuarter, setSelectedQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4' | string>('Q2');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [deducteeName, setDeducteeName] = useState('');
  const [deducteePan, setDeducteePan] = useState('');
  const [section, setSection] = useState('194J');
  const [sectionCode, setSectionCode] = useState('94J');
  const [paymentAmount, setPaymentAmount] = useState<number>(100000);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

  // Recalculate TDS live
  const tdsCalc = calculateTDS(paymentAmount, section, deducteePan);
  const isPanValid = !tdsCalc.isHighRateSection206AA;

  const handleSubmitTDS = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deducteeName) {
      alert('Please enter deductee name');
      return;
    }

    const newRecord: TDSRecord = {
      id: 'tds-' + Date.now(),
      companyId: company.id,
      deducteeName,
      deducteePan: deducteePan.toUpperCase(),
      isPanValid,
      section,
      sectionCode,
      quarter: selectedQuarter,
      amountPaid: paymentAmount,
      tdsRate: tdsCalc.tdsRate,
      tdsAmount: tdsCalc.tdsAmount,
      totalTdsDeducted: tdsCalc.tdsAmount,
      paymentDate,
      formType: '26Q',
      certificateIssued: false,
      isHighRateSection206AA: tdsCalc.isHighRateSection206AA,
      challanStatus: 'Unpaid'
    };

    onSaveTDSRecord(newRecord);
    setIsModalOpen(false);
    setDeducteeName('');
    setDeducteePan('');
    setPaymentAmount(50000);
  };

  const filteredRecords = tdsRecords.filter(r => r.quarter === selectedQuarter);
  const totalTdsQtr = filteredRecords.reduce((acc, r) => acc + (r.totalTdsDeducted || r.tdsAmount || 0), 0);
  const depositedTdsQtr = filteredRecords.filter(r => r.challanStatus === 'Paid').reduce((acc, r) => acc + (r.totalTdsDeducted || r.tdsAmount || 0), 0);
  const pendingTdsQtr = totalTdsQtr - depositedTdsQtr;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tax Deducted at Source (TDS & TCS) Center</h2>
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              TAN: {company.tan}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quarterly Form 26Q/24Q Returns, Section 206AA Penal Checks, Challan 281, and Form 16A.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            {['Q1', 'Q2', 'Q3', 'Q4'].map(q => (
              <button
                key={q}
                onClick={() => setSelectedQuarter(q)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition ${
                  selectedQuarter === q ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add TDS Entry</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 font-semibold uppercase">Total TDS Deducted ({selectedQuarter})</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">₹{totalTdsQtr.toLocaleString('en-IN')}</div>
          <div className="text-[11px] text-slate-400 mt-1">{filteredRecords.length} Deductees in Register</div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 font-semibold uppercase">Deposited via Challan 281</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">₹{depositedTdsQtr.toLocaleString('en-IN')}</div>
          <div className="text-[11px] text-slate-400 mt-1">CIN & BSR Verified</div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-xs text-slate-500 font-semibold uppercase">Pending Govt Deposit</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">₹{pendingTdsQtr.toLocaleString('en-IN')}</div>
          <div className="text-[11px] text-slate-400 mt-1">Due by 7th of next month</div>
        </div>
      </div>

      {/* TDS Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('register')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeTab === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          TDS Deductions Register
        </button>
        <button
          onClick={() => setActiveTab('form26q')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeTab === 'form26q' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Form 26Q Quarterly Return Summary
        </button>
        <button
          onClick={() => setActiveTab('challan281')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition ${
            activeTab === 'challan281' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Challan 281 ITNS Payment Hub
        </button>
      </div>

      {/* --- TAB 1: TDS REGISTER --- */}
      {activeTab === 'register' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">Deductee Name</th>
                  <th className="py-3 px-4">PAN</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Payment Amount</th>
                  <th className="py-3 px-4 text-center">Rate</th>
                  <th className="py-3 px-4 text-right">TDS Deducted</th>
                  <th className="py-3 px-4 text-center">Challan Status</th>
                  <th className="py-3 px-4 text-center">Form 16A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecords.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{r.deducteeName}</td>
                    <td className="py-3 px-4 font-mono">
                      <span className={r.isPanValid ? 'text-slate-800 dark:text-slate-200' : 'text-red-600 dark:text-red-400 font-bold'}>
                        {r.deducteePan}
                      </span>
                      {!r.isPanValid && (
                        <span className="ml-1 text-[10px] text-red-500" title="20% Penal Rate u/s 206AA">(206AA)</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {r.section}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{r.paymentDate}</td>
                    <td className="py-3 px-4 text-right font-medium">₹{r.amountPaid.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-center font-bold">{r.tdsRate}%</td>
                    <td className="py-3 px-4 text-right font-bold text-amber-600 dark:text-amber-400">
                      ₹{(r.totalTdsDeducted || r.tdsAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        r.challanStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {r.challanStatus || 'Pending'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        title="Download Form 16A Certificate"
                        className="p-1 rounded text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- TAB 2: FORM 26Q SUMMARY --- */}
      {activeTab === 'form26q' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-750 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Form 26Q Quarterly Return Summary - {selectedQuarter}</h3>
              <p className="text-xs text-slate-500">Quarterly return for tax deducted at source in respect of all non-salary payments</p>
            </div>
            <button
              onClick={() => alert(`Generated Form 26Q FVU file for TAN ${company.tan} (${selectedQuarter})`)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
            >
              Export NSDL / FVU Return File
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-3">
              <h4 className="font-bold uppercase text-slate-400 text-[11px]">Deductor / Taxpayer Profile</h4>
              <div className="space-y-1.5">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Deductor TAN:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{company.tan}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Deductor PAN:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{company.pan}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Name of Deductor:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{company.name}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-bold uppercase text-slate-400 text-[11px]">Return Filing Statistics</h4>
              <div className="space-y-1.5">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Total Deductee Records:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{filteredRecords.length}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Total Tax Deducted:</span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400">₹{totalTdsQtr.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Statutory Return Due Date:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">31 October 2025</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 3: CHALLAN 281 HUB --- */}
      {activeTab === 'challan281' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-750 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Challan ITNS 281 Deposit Management</h3>
            <p className="text-xs text-slate-500">Payment of Tax Deducted at Source to Central Government Account</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <span className="text-slate-400">Major Head:</span>
                <div className="font-bold text-slate-900 dark:text-white mt-0.5">0020 (Company Deductees)</div>
              </div>
              <div>
                <span className="text-slate-400">Minor Head:</span>
                <div className="font-bold text-slate-900 dark:text-white mt-0.5">200 (TDS Payable by Taxpayer)</div>
              </div>
              <div>
                <span className="text-slate-400">BSR Code:</span>
                <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">0510304</div>
              </div>
              <div>
                <span className="text-slate-400">Challan CIN:</span>
                <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">05103042707202500124</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- ADD TDS MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-lg">
            
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Record New TDS Deduction</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTDS} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Deductee / Vendor Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Skyline Architecture Studio"
                  value={deducteeName}
                  onChange={(e) => setDeducteeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Deductee PAN</label>
                  <input
                    type="text"
                    required
                    placeholder="ABCDE1234F"
                    value={deducteePan}
                    onChange={(e) => setDeducteePan(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">TDS Section</label>
                  <select
                    value={section}
                    onChange={(e) => {
                      setSection(e.target.value);
                      if (e.target.value === '194J') setSectionCode('94J');
                      if (e.target.value === '194C') setSectionCode('94C');
                      if (e.target.value.startsWith('194I')) setSectionCode('94I');
                      if (e.target.value === '194H') setSectionCode('94H');
                      if (e.target.value === '194Q') setSectionCode('94Q');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="194J">194J - Professional / Tech (10%)</option>
                    <option value="194C">194C - Contractor (1% / 2%)</option>
                    <option value="194I_Land">194I - Rent on Land/Building (10%)</option>
                    <option value="194I_Machinery">194I - Rent on Machinery (2%)</option>
                    <option value="194H">194H - Commission / Brokerage (2%)</option>
                    <option value="194Q">194Q - Purchase of Goods (0.1%)</option>
                  </select>
                </div>
              </div>

              {/* 206AA Warning if PAN invalid */}
              {!isPanValid && deducteePan.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Section 206AA Penal Rate Applied (20%):</span>
                    <p className="mt-0.5">Deductee PAN format is invalid or inoperative. TDS must be deducted at higher rate of 20%.</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Gross Payment Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Deduction Date</label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Deduction Summary */}
              <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-1.5">
                <div className="flex justify-between text-slate-400">
                  <span>Applicable TDS Rate:</span>
                  <span className="font-bold text-white">{tdsCalc.tdsRate}%</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>TDS to be Deducted:</span>
                  <span className="font-mono font-bold text-amber-400">₹{tdsCalc.tdsAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-slate-400 pt-1 border-t border-slate-800">
                  <span>Net Amount to Party:</span>
                  <span className="font-mono font-bold text-emerald-400">₹{(paymentAmount - tdsCalc.tdsAmount).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-sm"
                >
                  Save TDS Record
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
};
