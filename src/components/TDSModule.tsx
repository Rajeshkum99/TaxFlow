import React, { useState } from 'react';
import { 
  Scale, 
  Plus, 
  AlertTriangle, 
  CheckCircle2, 
  FileText, 
  X,
  FileSpreadsheet,
  FileDown,
  Receipt
} from 'lucide-react';
import { TDSRecord, TDSChallan281, ClientCompany, UserProfile } from '../types';
import { calculateTDS } from '../services/taxCalculators';
import {
  exportForm26QExcel,
  exportForm26QCSV,
  buildForm26QChallans,
  isTDSRecordDeposited
} from '../services/exportService';
import { storage } from '../services/storage';
import {
  detectMajorHeadFromPan,
  getChallanDueDate,
  getOltasCodeForSection,
  verifyChallan281BSRAndCIN
} from '../services/challan281';
import { Challan281Module } from './Challan281Module';

interface TDSModuleProps {
  company: ClientCompany;
  tdsRecords: TDSRecord[];
  challans281: TDSChallan281[];
  user: UserProfile;
  onSaveTDSRecord: (record: TDSRecord) => void;
  onSaveChallan281: (challan: TDSChallan281) => void;
}

export const TDSModule: React.FC<TDSModuleProps> = ({
  company,
  tdsRecords,
  challans281,
  user,
  onSaveTDSRecord,
  onSaveChallan281
}) => {
  const [activeTab, setActiveTab] = useState<'register' | 'form26q' | 'challan281'>('register');
  const [selectedQuarter, setSelectedQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4' | string>('Q2');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [challanModalRecord, setChallanModalRecord] = useState<TDSRecord | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Add TDS Form State
  const [deducteeName, setDeducteeName] = useState('');
  const [deducteePan, setDeducteePan] = useState('');
  const [section, setSection] = useState('194J');
  const [sectionCode, setSectionCode] = useState('94J');
  const [paymentAmount, setPaymentAmount] = useState<number>(100000);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

  // Challan 281 Payment Mapping Form State
  const [bsrCodeInput, setBsrCodeInput] = useState('0210088');
  const [challanNoInput, setChallanNoInput] = useState('');
  const [challanDateInput, setChallanDateInput] = useState(new Date().toISOString().split('T')[0]);
  const [minorHeadInput, setMinorHeadInput] = useState<'200' | '400'>('200');

  const showNotice = (message: string, type: 'success' | 'error' = 'success') => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  // Recalculate TDS live
  const tdsCalc = calculateTDS(paymentAmount, section, deducteePan);
  const isPanValid = !tdsCalc.isHighRateSection206AA;

  const handleSubmitTDS = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deducteeName.trim()) {
      showNotice('Please enter deductee name.', 'error');
      return;
    }

    const newRecord: TDSRecord = {
      id: 'tds-' + Date.now(),
      companyId: company.id,
      deducteeName: deducteeName.trim(),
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
      minorHead: '200',
      certificateIssued: false,
      isHighRateSection206AA: tdsCalc.isHighRateSection206AA,
      challanStatus: 'Unpaid'
    };

    onSaveTDSRecord(newRecord);
    setIsModalOpen(false);
    setDeducteeName('');
    setDeducteePan('');
    setPaymentAmount(50000);
    showNotice(`Saved TDS entry for ${newRecord.deducteeName} (${selectedQuarter}).`);
  };

  const openChallanModal = (record: TDSRecord) => {
    setChallanModalRecord(record);
    setBsrCodeInput(record.challanBSRCode || '0210088');
    setChallanNoInput(record.challanNo || String(Math.floor(10000 + Math.random() * 89999)));
    setChallanDateInput(record.challanDate || new Date().toISOString().split('T')[0]);
    setMinorHeadInput(record.minorHead || '200');
  };

  const handleSaveChallanDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challanModalRecord) return;

    const cleanBsr = bsrCodeInput.trim();
    const cleanSerial = challanNoInput.trim().toUpperCase();
    const dueDate = getChallanDueDate(challanModalRecord.paymentDate.slice(0, 7));
    const majorHead = detectMajorHeadFromPan(challanModalRecord.deducteePan);
    const { oltasCode, nature } = getOltasCodeForSection(challanModalRecord.section);
    const totalAmt = challanModalRecord.totalTdsDeducted ?? challanModalRecord.tdsAmount ?? 0;

    const check = verifyChallan281BSRAndCIN({
      bsrCode: cleanBsr,
      challanSerialNo: cleanSerial,
      depositDate: challanDateInput,
      dueDate,
      majorHead,
      minorHead: minorHeadInput,
      taxAmount: challanModalRecord.tdsAmount,
      totalAmount: totalAmt
    });

    if (!check.bsrResult.valid || !check.serialValid) {
      showNotice(
        !check.bsrResult.valid ? check.bsrResult.message : 'Challan Serial No. must be a valid 5-digit OLTAS serial or e-Pay CRN.',
        'error'
      );
      return;
    }

    const updated: TDSRecord = {
      ...challanModalRecord,
      challanBSRCode: cleanBsr,
      challanNo: cleanSerial,
      challanDate: challanDateInput,
      minorHead: minorHeadInput,
      challanStatus: 'Paid'
    };
    onSaveTDSRecord(updated);

    // Also create/update corresponding Challan ITNS 281 record
    const existingChallan = challans281.find(
      c => c.linkedRecordIds?.includes(updated.id) || (c.bsrCode === cleanBsr && c.challanSerialNo === cleanSerial)
    );
    const syncedChallan: TDSChallan281 = {
      id: existingChallan?.id || 'chln-281-' + Date.now(),
      companyId: company.id,
      challanRefNo: existingChallan?.challanRefNo || `ITNS281-${cleanSerial}`,
      deductorTan: company.tan,
      assessmentYear: company.assessmentYear,
      financialYear: company.financialYear,
      quarter: updated.quarter,
      deductionMonth: updated.paymentDate.slice(0, 7),
      natureType: nature,
      majorHead,
      minorHead: minorHeadInput,
      section: updated.section.replace(/_(Land|Machinery)$/i, ''),
      oltasSectionCode: oltasCode,
      taxAmount: updated.tdsAmount,
      surcharge: updated.surcharge || 0,
      educationCess: updated.cess || 0,
      interest: existingChallan?.interest || 0,
      penaltyOrFee: existingChallan?.penaltyOrFee || 0,
      totalAmount: totalAmt,
      paymentMode: existingChallan?.paymentMode || 'Net Banking (e-Pay Tax 2.0)',
      bankName: check.bsrResult.bankName,
      bsrCode: cleanBsr,
      challanSerialNo: cleanSerial,
      depositDate: challanDateInput,
      dueDate,
      cinComposite: check.cinComposite,
      verificationStatus: check.status,
      verifiedAt: new Date().toISOString(),
      verifiedBy: user.name,
      linkedRecordIds: Array.from(new Set([...(existingChallan?.linkedRecordIds || []), updated.id])),
      remarks: `Linked to ${updated.deducteeName} (${updated.deducteePan})`,
      createdAt: existingChallan?.createdAt || new Date().toISOString()
    };
    onSaveChallan281(syncedChallan);

    setChallanModalRecord(null);
    showNotice(`Verified & linked Challan 281 (${check.cinComposite} · ${check.bsrResult.bankName}) to ${updated.deducteeName}.`);
  };

  const filteredRecords = tdsRecords.filter(r => r.quarter === selectedQuarter);
  const totalTdsQtr = filteredRecords.reduce((acc, r) => acc + (r.totalTdsDeducted ?? r.tdsAmount ?? 0), 0);
  const depositedTdsQtr = filteredRecords
    .filter(isTDSRecordDeposited)
    .reduce((acc, r) => acc + (r.totalTdsDeducted ?? r.tdsAmount ?? 0), 0);
  const pendingTdsQtr = Math.max(0, totalTdsQtr - depositedTdsQtr);

  const { challans: form26QChallans } = buildForm26QChallans(filteredRecords);

  const handleExportForm26QExcel = () => {
    exportForm26QExcel(filteredRecords, company, selectedQuarter);
    storage.logStatutoryFiling(
      {
        form: 'Form 26Q (.xlsx)',
        period: `${selectedQuarter} FY ${company.financialYear}`,
        reference: `TAN-${company.tan}`,
        entityType: 'TDS Return',
        entityId: `26Q-${selectedQuarter}-${company.financialYear}`,
        companyId: company.id,
        action: `Exported Form 26Q Quarterly TDS Statement (${selectedQuarter})`,
        details: `Generated Form 26Q Excel workbook (${form26QChallans.length} challans, ${filteredRecords.length} deductees, ₹${totalTdsQtr.toLocaleString('en-IN')} TDS) for TAN ${company.tan}.`
      },
      user
    );
    showNotice(`Exported Form 26Q (${selectedQuarter}) Challan & Deductee workbook to Excel (.xlsx).`);
  };

  const handleExportForm26QCSV = () => {
    exportForm26QCSV(filteredRecords, company, selectedQuarter);
    storage.logStatutoryFiling(
      {
        form: 'Form 26Q (.csv)',
        period: `${selectedQuarter} FY ${company.financialYear}`,
        reference: `TAN-${company.tan}`,
        entityType: 'TDS Return',
        entityId: `26Q-CSV-${selectedQuarter}-${company.financialYear}`,
        companyId: company.id,
        action: `Exported Form 26Q Challan Details CSV (${selectedQuarter})`,
        details: `Exported Form 26Q CSV statement for ${selectedQuarter} (${filteredRecords.length} deductee rows, TAN ${company.tan}).`
      },
      user
    );
    showNotice(`Exported Form 26Q (${selectedQuarter}) Challan details to CSV.`);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Inline Notification Banner */}
      {notice && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-sm ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            )}
            <span>{notice.message}</span>
          </div>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tax Deducted at Source (TDS & TCS) Center</h2>
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              TAN: {company.tan}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Quarterly Form 26Q/24Q Returns, Section 206AA Penal Checks, Challan 281, and Form 16A.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            id="tds-export-26q-excel-btn"
            onClick={handleExportForm26QExcel}
            title={`Export ${selectedQuarter} Form 26Q Challan & Deductee details to Excel`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>26Q Excel (.xlsx)</span>
          </button>

          <button
            id="tds-export-26q-csv-btn"
            onClick={handleExportForm26QCSV}
            title={`Export ${selectedQuarter} Form 26Q Challan details to CSV`}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold shadow-xs transition"
          >
            <FileDown className="w-3.5 h-3.5 text-indigo-400" />
            <span>26Q CSV</span>
          </button>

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
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('register')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition whitespace-nowrap ${
            activeTab === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          TDS Deductions Register
        </button>
        <button
          onClick={() => setActiveTab('form26q')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition whitespace-nowrap ${
            activeTab === 'form26q' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Form 26Q Quarterly Return Summary
        </button>
        <button
          onClick={() => setActiveTab('challan281')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition whitespace-nowrap ${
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
                  <th className="py-3 px-4 text-center">Challan 281</th>
                  <th className="py-3 px-4 text-center">Form 16A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400 text-xs">
                      No TDS deductions recorded for {selectedQuarter}. Click "Add TDS Entry" to record one.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map(r => {
                    const deposited = isTDSRecordDeposited(r);
                    return (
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
                          ₹{(r.totalTdsDeducted ?? r.tdsAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {deposited ? (
                            <button
                              onClick={() => openChallanModal(r)}
                              title={`BSR: ${r.challanBSRCode || '0210088'} | Date: ${r.challanDate || r.paymentDate}`}
                              className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 hover:opacity-80"
                            >
                              Paid #{r.challanNo || '281'}
                            </button>
                          ) : (
                            <button
                              onClick={() => openChallanModal(r)}
                              className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900 transition"
                            >
                              Link Challan
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={handleExportForm26QCSV}
                            title="Export Form 26Q Schedule (CSV)"
                            className="p-1 rounded text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- TAB 2: FORM 26Q SUMMARY --- */}
      {activeTab === 'form26q' && (
        <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-750 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Form 26Q Quarterly Return Summary - {selectedQuarter}</h3>
              <p className="text-xs text-slate-500">Quarterly statement of TDS deducted on non-salary payments u/s 200(3) with Challan 281 schedule</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportForm26QExcel}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Form 26Q Excel</span>
              </button>
              <button
                onClick={handleExportForm26QCSV}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Form 26Q CSV</span>
              </button>
            </div>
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
                  <span className="text-slate-500">Total Challans (ITNS 281):</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{form26QChallans.length}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Form 26Q Challan Details Preview Table */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold uppercase text-slate-400 text-[11px]">
                Form 26Q — Challan 281 Schedule ({selectedQuarter})
              </h4>
              <span className="text-[11px] text-slate-500">
                Includes BSR Code, Challan No., Deposit Date, Minor Head &amp; Deductee Mapping
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase font-semibold text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Sl.</th>
                    <th className="py-2.5 px-3">BSR Code</th>
                    <th className="py-2.5 px-3">Challan No.</th>
                    <th className="py-2.5 px-3">Deposit Date</th>
                    <th className="py-2.5 px-3">Minor Head</th>
                    <th className="py-2.5 px-3">Sections</th>
                    <th className="py-2.5 px-3 text-center">Deductees</th>
                    <th className="py-2.5 px-3 text-right">Total Deposited</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {form26QChallans.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        No Form 26Q challan rows for {selectedQuarter}.
                      </td>
                    </tr>
                  ) : (
                    form26QChallans.map(c => (
                      <tr key={`${c.challanSlNo}-${c.challanNo}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-600 dark:text-slate-300">{c.challanSlNo}</td>
                        <td className="py-2.5 px-3 font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{c.bsrCode}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 dark:text-white">{c.challanNo}</td>
                        <td className="py-2.5 px-3 text-slate-500">{c.challanDate}</td>
                        <td className="py-2.5 px-3 font-mono">{c.minorHead}</td>
                        <td className="py-2.5 px-3">{c.sections}</td>
                        <td className="py-2.5 px-3 text-center font-semibold">{c.deducteeCount}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          ₹{c.totalDeposited.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              c.status === 'Deposited'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 3: DEDICATED CHALLAN ITNS 281 SUB-MODULE --- */}
      {activeTab === 'challan281' && (
        <Challan281Module
          company={company}
          challans={challans281}
          tdsRecords={tdsRecords}
          selectedQuarter={selectedQuarter}
          user={user}
          onSaveChallan={onSaveChallan281}
          onNotify={showNotice}
        />
      )}

      {/* --- LINK CHALLAN 281 MODAL --- */}
      {challanModalRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Link Challan 281 Details</h3>
              </div>
              <button
                onClick={() => setChallanModalRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveChallanDetails} className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="font-bold text-slate-900 dark:text-white">{challanModalRecord.deducteeName}</div>
                <div className="text-slate-500 mt-0.5">
                  Sec {challanModalRecord.section} • TDS: ₹{(challanModalRecord.totalTdsDeducted ?? challanModalRecord.tdsAmount).toLocaleString('en-IN')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">7-Digit BSR Code</label>
                  <input
                    type="text"
                    required
                    maxLength={7}
                    value={bsrCodeInput}
                    onChange={(e) => setBsrCodeInput(e.target.value)}
                    className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Challan Serial No.</label>
                  <input
                    type="text"
                    required
                    value={challanNoInput}
                    onChange={(e) => setChallanNoInput(e.target.value)}
                    className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Deposit Date</label>
                  <input
                    type="date"
                    required
                    value={challanDateInput}
                    onChange={(e) => setChallanDateInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Minor Head</label>
                  <select
                    value={minorHeadInput}
                    onChange={(e) => setMinorHeadInput(e.target.value as '200' | '400')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="200">200 - TDS Payable by Taxpayer</option>
                    <option value="400">400 - Regular Assessment</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setChallanModalRecord(null)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-xs"
                >
                  Save Challan 281
                </button>
              </div>
            </form>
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
