import React, { useState } from 'react';
import { Building2, X, CheckCircle2, ShieldCheck, Info, Users, FileText } from 'lucide-react';
import { ClientCompany, EntityConstitution } from '../types';
import { CanonicalConstitution, normalizeConstitution, validatePanForEntity, ENTITY_STATUTORY_PROFILES } from '../services/entityService';

interface AddCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCompany: (company: ClientCompany) => void;
}

export const AddCompanyModal: React.FC<AddCompanyModalProps> = ({
  isOpen,
  onClose,
  onAddCompany
}) => {
  const [name, setName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [tan, setTan] = useState('');
  const [constitution, setConstitution] = useState<CanonicalConstitution>('Domestic Company');
  const [turnover, setTurnover] = useState(25000000);
  const [state, setState] = useState('Maharashtra');
  const [stateCode, setStateCode] = useState('27');
  const [eInvoicingApplicable, setEInvoicingApplicable] = useState(true);

  // Entity Specific Fields
  const [cin, setCin] = useState('U72200MH2024PTC987654');
  const [isOpted115BAA, setIsOpted115BAA] = useState(true);
  const [llpin, setLlpin] = useState('AAB-9876');
  const [rofRegNo, setRofRegNo] = useState('ROF/MH/2024/1122');
  const [proprietorName, setProprietorName] = useState('');
  const [udyamRegNo, setUdyamRegNo] = useState('UDYAM-MH-01-0098765');
  const [partnerCount, setPartnerCount] = useState(2);

  if (!isOpen) return null;

  const panValidation = pan.length >= 4 ? validatePanForEntity(pan, constitution) : null;
  const profile = ENTITY_STATUTORY_PROFILES[constitution];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !gstin || !pan) return;

    const newCompany: ClientCompany = {
      id: 'cmp-' + Date.now(),
      name,
      tradeName: tradeName || name,
      gstin: gstin.toUpperCase(),
      pan: pan.toUpperCase(),
      tan: tan ? tan.toUpperCase() : `MUM${pan.slice(0, 4)}1`,
      constitution,
      turnoverLastFY: turnover,
      eInvoicingApplicable,
      state,
      stateCode,
      financialYear: '2025-26',
      assessmentYear: '2026-27',
      address: 'Corporate Headquarters, Technology Business Park',
      isCompositionScheme: false,
      cin: constitution === 'Domestic Company' ? cin.toUpperCase() : undefined,
      corporateTaxRegime: constitution === 'Domestic Company' ? (isOpted115BAA ? '115BAA_22' : 'Normal_25') : undefined,
      isOpted115BAA: constitution === 'Domestic Company' ? isOpted115BAA : undefined,
      llpin: constitution === 'LLP' ? llpin.toUpperCase() : undefined,
      rofRegNo: constitution === 'Partnership Firm' ? rofRegNo.toUpperCase() : undefined,
      proprietorName: constitution === 'Proprietorship' ? (proprietorName || name) : undefined,
      udyamRegNo: constitution === 'Proprietorship' ? udyamRegNo.toUpperCase() : undefined,
      partnerCount: constitution === 'Partnership Firm' || constitution === 'LLP' ? partnerCount : undefined
    };

    onAddCompany(newCompany);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-900 text-white rounded-t-2xl">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="font-bold text-sm">Add Client Entity Profile</h3>
              <p className="text-[10px] text-slate-400">Configure Indian Legal Constitution & Statutory Tax Regimes</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
          {/* Constitution Selector - First-Class 4 Indian Forms */}
          <div>
            <label className="block font-bold text-slate-900 dark:text-white mb-1.5">
              Select Legal Business Constitution
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'Domestic Company' as const, label: 'Domestic Company', sub: 'Pvt / Public Ltd', icon: '🏢' },
                { id: 'Partnership Firm' as const, label: 'Partnership Firm', sub: 'Act 1932 (ROF)', icon: '🤝' },
                { id: 'LLP' as const, label: 'LLP', sub: 'LLP Act 2008', icon: '📜' },
                { id: 'Proprietorship' as const, label: 'Proprietary Firm', sub: 'Sole Proprietor', icon: '👤' }
              ].map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setConstitution(item.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    constitution === item.id
                      ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-950 dark:text-indigo-200 font-semibold shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-base mb-1">{item.icon}</div>
                  <div className="text-[11px] font-bold leading-tight">{item.label}</div>
                  <div className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5">{item.sub}</div>
                </button>
              ))}
            </div>

            {/* Profile Info Card */}
            <div className="mt-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-300 font-semibold">
                <span>{profile.governingAct}</span>
                <span className="font-mono bg-indigo-100 dark:bg-indigo-950/80 px-2 py-0.5 rounded text-[10px]">
                  {profile.itrForm} • PAN 4th: '{profile.panFourthLetter}'
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 text-[10px] leading-relaxed">
                {profile.effectiveTaxRateDescription} • {profile.alternateTaxMechanism}
              </p>
            </div>
          </div>

          {/* Legal & Trade Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Entity Legal Name *</label>
              <input
                type="text"
                required
                placeholder={
                  constitution === 'Domestic Company' ? 'e.g. Apex Infotech Solutions Pvt Ltd' :
                  constitution === 'Partnership Firm' ? 'e.g. Kapadia & Singhania Associates' :
                  constitution === 'LLP' ? 'e.g. Vedic Naturals & Organics LLP' :
                  'e.g. Sharma Freight & Supply Chain Logistics'
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Trade / Brand Name</label>
              <input
                type="text"
                placeholder="e.g. Apex Cloud Solutions"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* GSTIN, PAN, TAN */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">GSTIN *</label>
              <input
                type="text"
                required
                placeholder="27AABCA1234F1Z8"
                value={gstin}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setGstin(val);
                  if (val.length >= 2) setStateCode(val.slice(0, 2));
                  if (val.length >= 12) setPan(val.slice(2, 12));
                }}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">PAN *</label>
                {panValidation && (
                  <span className={`text-[9px] font-bold ${panValidation.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {panValidation.valid ? '✓ Valid PAN' : '! Check PAN'}
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                placeholder="AABCA1234F"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">TAN</label>
              <input
                type="text"
                placeholder="PNEA12345B"
                value={tan}
                onChange={(e) => setTan(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Entity-Specific Form Fields */}
          {constitution === 'Domestic Company' && (
            <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
              <div className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Domestic Company Statutory Parameters (MCA)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Corporate Identification Number (CIN)</label>
                  <input
                    type="text"
                    value={cin}
                    onChange={(e) => setCin(e.target.value.toUpperCase())}
                    placeholder="U72200MH2021PTC123456"
                    className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={isOpted115BAA}
                      onChange={(e) => setIsOpted115BAA(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Opted for Sec 115BAA (22% Concessional Base Tax, No MAT)</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {constitution === 'LLP' && (
            <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 space-y-3">
              <div className="text-xs font-bold text-purple-950 dark:text-purple-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                LLP Statutory Parameters (LLP Act 2008 & MCA)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">LLP Identification Number (LLPIN)</label>
                  <input
                    type="text"
                    value={llpin}
                    onChange={(e) => setLlpin(e.target.value.toUpperCase())}
                    placeholder="AAB-5678"
                    className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Number of Designated Partners</label>
                  <input
                    type="number"
                    min="2"
                    value={partnerCount}
                    onChange={(e) => setPartnerCount(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {constitution === 'Partnership Firm' && (
            <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 space-y-3">
              <div className="text-xs font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Partnership Firm Parameters (Partnership Act 1932 & ROF)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Registrar of Firms (ROF) Reg No.</label>
                  <input
                    type="text"
                    value={rofRegNo}
                    onChange={(e) => setRofRegNo(e.target.value.toUpperCase())}
                    placeholder="ROF/MH/2018/4321"
                    className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Number of Partners</label>
                  <input
                    type="number"
                    min="2"
                    value={partnerCount}
                    onChange={(e) => setPartnerCount(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {constitution === 'Proprietorship' && (
            <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
              <div className="text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Sole Proprietorship Parameters (MSME & Commercial Taxes)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Proprietor / Owner Name</label>
                  <input
                    type="text"
                    value={proprietorName}
                    onChange={(e) => setProprietorName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">MSME Udyam Registration No.</label>
                  <input
                    type="text"
                    value={udyamRegNo}
                    onChange={(e) => setUdyamRegNo(e.target.value.toUpperCase())}
                    placeholder="UDYAM-MH-01-0098765"
                    className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* State & Turnover */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">State</label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">State Code</label>
              <input
                type="text"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Last FY Turnover (INR)</label>
              <input
                type="number"
                value={turnover}
                onChange={(e) => setTurnover(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="pt-1">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={eInvoicingApplicable}
                onChange={(e) => setEInvoicingApplicable(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span>e-Invoicing Applicable u/s Rule 48(4) (B2B IRN generation mandatory if turnover &gt; ₹5 Crores)</span>
            </label>
          </div>

          {/* Footer Controls */}
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-xs transition"
            >
              Add {constitution} Entity
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
