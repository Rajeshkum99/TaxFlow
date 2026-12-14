import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Calculator,
  CheckCircle2,
  Compass,
  FileCode2,
  FileSpreadsheet,
  FileText,
  MapPin,
  Navigation,
  Plus,
  Printer,
  Route,
  Search,
  Sparkles,
  Truck,
  X
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  ClientCompany,
  EWayBill,
  EWayBillDocType,
  EWayBillItem,
  EWayBillStatus,
  EWayBillSubSupplyType,
  EWayBillSupplyType,
  EWayBillTransactionType,
  EWayBillTransportMode,
  EWayBillVehicleType,
  UserProfile,
  Voucher
} from '../types';
import {
  EWB_CANCEL_REASONS,
  STATE_DEFAULT_PIN,
  TRANSPORTER_DIRECTORY,
  calculatePinToPinDistance,
  calculateRule138Validity,
  generateNIC12DigitEwbNo,
  isValidGstinOrTransin,
  isValidIndianPincode,
  isValidVehicleNo,
  mapGSTR1InvoiceToEWayBillDraft
} from '../services/ewayBillService';
import {
  exportEWayBillNICJSON,
  exportEWayBillSlipPDF,
  exportEWayBillsRegisterExcel
} from '../services/exportService';

interface EWayBillModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  ewayBills: EWayBill[];
  user: UserProfile;
  preselectedVoucherId?: string | null;
  onClearPreselectedVoucher?: () => void;
  onSaveEWayBill: (ewb: EWayBill) => void;
}

const fmtINR = (val: number) =>
  `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const STATUS_BADGES: Record<EWayBillStatus, string> = {
  'Active (Valid)': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'Part-A Slip (Pending Part-B)': 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'Expiring Soon': 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  'Expired': 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'Cancelled': 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400 border-slate-300 dark:border-slate-700'
};

export const EWayBillModule: React.FC<EWayBillModuleProps> = ({
  company,
  vouchers,
  ewayBills,
  user,
  preselectedVoucherId,
  onClearPreselectedVoucher,
  onSaveEWayBill
}) => {
  const [activeTab, setActiveTab] = useState<'generator' | 'register'>('generator');
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  // GSTR-1 Outward Sales Invoices
  const gstr1OutwardInvoices = useMemo(
    () => vouchers.filter((v) => v.voucherType === 'sales' && v.status !== 'cancelled'),
    [vouchers]
  );

  // Generator Form State (Part-A & Part-B)
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>('');
  const [supplyType, setSupplyType] = useState<EWayBillSupplyType>('Outward');
  const [subSupplyType, setSubSupplyType] = useState<EWayBillSubSupplyType>('Supply');
  const [docType, setDocType] = useState<EWayBillDocType>('Tax Invoice');
  const [docNo, setDocNo] = useState<string>('');
  const [docDate, setDocDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [transactionType, setTransactionType] = useState<EWayBillTransactionType>('Regular');

  const [fromGstin, setFromGstin] = useState<string>(company.gstin);
  const [fromTrdName, setFromTrdName] = useState<string>(company.tradeName || company.name);
  const [fromAddr1, setFromAddr1] = useState<string>(company.address || company.state);
  const [fromPlace, setFromPlace] = useState<string>(STATE_DEFAULT_PIN[company.stateCode]?.place || company.state);
  const [fromPincode, setFromPincode] = useState<string>(STATE_DEFAULT_PIN[company.stateCode]?.pincode || '411057');
  const [fromStateCode, setFromStateCode] = useState<string>(company.stateCode);

  const [toGstin, setToGstin] = useState<string>('');
  const [toTrdName, setToTrdName] = useState<string>('');
  const [toAddr1, setToAddr1] = useState<string>('');
  const [toPlace, setToPlace] = useState<string>('');
  const [toPincode, setToPincode] = useState<string>('560100');
  const [toStateCode, setToStateCode] = useState<string>('29');

  const [totalValue, setTotalValue] = useState<number>(0);
  const [cgstValue, setCgstValue] = useState<number>(0);
  const [sgstValue, setSgstValue] = useState<number>(0);
  const [igstValue, setIgstValue] = useState<number>(0);
  const [cessValue, setCessValue] = useState<number>(0);
  const [mainHsnCode, setMainHsnCode] = useState<string>('998313');
  const [items, setItems] = useState<EWayBillItem[]>([]);

  // Part-B Transporter & Distance
  const [transporterId, setTransporterId] = useState<string>(TRANSPORTER_DIRECTORY[0].transporterId);
  const [transporterName, setTransporterName] = useState<string>(TRANSPORTER_DIRECTORY[0].transporterName);
  const [transMode, setTransMode] = useState<EWayBillTransportMode>('1 - Road');
  const [vehicleType, setVehicleType] = useState<EWayBillVehicleType>('Regular');
  const [vehicleNo, setVehicleNo] = useState<string>('MH12TR8841');
  const [transDocNo, setTransDocNo] = useState<string>('');
  const [transDocDate, setTransDocDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [distanceSource, setDistanceSource] = useState<'PIN-to-PIN Auto' | 'Manual Override'>('PIN-to-PIN Auto');
  const [manualDistanceKm, setManualDistanceKm] = useState<number>(150);

  // Register Filter State
  const [statusFilter, setStatusFilter] = useState<'all' | EWayBillStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Part-B Update Modal
  const [editingPartB, setEditingPartB] = useState<EWayBill | null>(null);
  const [partBVehicleNo, setPartBVehicleNo] = useState<string>('');
  const [partBMode, setPartBMode] = useState<EWayBillTransportMode>('1 - Road');
  const [partBTransId, setPartBTransId] = useState<string>('');
  const [partBTransName, setPartBTransName] = useState<string>('');
  const [partBDocNo, setPartBDocNo] = useState<string>('');

  // Cancel EWB Modal
  const [cancellingEwb, setCancellingEwb] = useState<EWayBill | null>(null);
  const [cancelReason, setCancelReason] = useState<string>(EWB_CANCEL_REASONS[0]);

  const showNotice = (text: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ text, tone });
    setTimeout(() => setNotice(null), 5000);
  };

  const applyGSTR1Invoice = (invoice: Voucher) => {
    const draft = mapGSTR1InvoiceToEWayBillDraft(invoice, company);
    setSelectedVoucherId(invoice.id);
    setSupplyType(draft.supplyType);
    setSubSupplyType(draft.subSupplyType);
    setDocType(draft.docType);
    setDocNo(draft.docNo);
    setDocDate(draft.docDate);
    setTransactionType(draft.transactionType);
    setFromGstin(draft.fromGstin);
    setFromTrdName(draft.fromTrdName);
    setFromAddr1(draft.fromAddr1);
    setFromPlace(draft.fromPlace);
    setFromPincode(draft.fromPincode);
    setFromStateCode(draft.fromStateCode);
    setToGstin(draft.toGstin);
    setToTrdName(draft.toTrdName);
    setToAddr1(draft.toAddr1);
    setToPlace(draft.toPlace);
    setToPincode(draft.toPincode);
    setToStateCode(draft.toStateCode);
    setTotalValue(draft.totalValue);
    setCgstValue(draft.cgstValue);
    setSgstValue(draft.sgstValue);
    setIgstValue(draft.igstValue);
    setCessValue(draft.cessValue);
    setMainHsnCode(draft.mainHsnCode);
    setItems(draft.items);
    setTransporterId(draft.transporterId || '');
    setTransporterName(draft.transporterName || '');
    setTransMode(draft.transMode);
    setVehicleType(draft.vehicleType);
    setTransDocDate(draft.transDocDate || invoice.date);
    setDistanceSource('PIN-to-PIN Auto');
    setManualDistanceKm(draft.transDistanceKm);
    setActiveTab('generator');
  };

  // Load preselected GSTR-1 invoice or first outward invoice on mount / company switch
  useEffect(() => {
    if (preselectedVoucherId) {
      const target = gstr1OutwardInvoices.find((v) => v.id === preselectedVoucherId);
      if (target) {
        applyGSTR1Invoice(target);
        onClearPreselectedVoucher?.();
        showNotice(`Auto-filled Part-A & distance from GSTR-1 Invoice #${target.voucherNumber}.`);
        return;
      }
    }
    if (gstr1OutwardInvoices.length > 0) {
      applyGSTR1Invoice(gstr1OutwardInvoices[0]);
    } else {
      setSelectedVoucherId('');
      setFromGstin(company.gstin);
      setFromTrdName(company.tradeName || company.name);
      setFromAddr1(company.address || company.state);
      setFromStateCode(company.stateCode);
      setFromPincode(STATE_DEFAULT_PIN[company.stateCode]?.pincode || '411057');
      setFromPlace(STATE_DEFAULT_PIN[company.stateCode]?.place || company.state);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company.id, preselectedVoucherId]);

  // Live PIN-to-PIN Distance & Rule 138(10) Validity Calculation
  const pinDistance = useMemo(
    () => calculatePinToPinDistance(fromPincode, toPincode),
    [fromPincode, toPincode]
  );

  const effectiveDistanceKm =
    distanceSource === 'PIN-to-PIN Auto' ? pinDistance.distanceKm : manualDistanceKm;

  const validityPreview = useMemo(
    () =>
      calculateRule138Validity({
        distanceKm: effectiveDistanceKm,
        vehicleType,
        transMode,
        generatedDateStr: docDate || new Date().toISOString().slice(0, 10)
      }),
    [effectiveDistanceKm, vehicleType, transMode, docDate]
  );

  const totInvValue = useMemo(
    () => Math.round((totalValue + cgstValue + sgstValue + igstValue + cessValue) * 100) / 100,
    [totalValue, cgstValue, sgstValue, igstValue, cessValue]
  );

  // KPIs
  const stats = useMemo(() => {
    const active = ewayBills.filter((e) => e.status === 'Active (Valid)');
    const pendingPartB = ewayBills.filter((e) => e.status === 'Part-A Slip (Pending Part-B)');
    const totalCovered = ewayBills
      .filter((e) => e.status !== 'Cancelled')
      .reduce((s, e) => s + e.totInvValue, 0);
    const avgDist =
      ewayBills.length > 0
        ? Math.round(ewayBills.reduce((s, e) => s + e.transDistanceKm, 0) / ewayBills.length)
        : 0;
    return {
      activeCount: active.length,
      pendingPartBCount: pendingPartB.length,
      totalCovered,
      avgDist,
      totalCount: ewayBills.length
    };
  }, [ewayBills]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ewayBills.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (q) {
        const hay = [
          b.ewbNo,
          b.docNo,
          b.toTrdName,
          b.toGstin,
          b.vehicleNo || '',
          b.transporterName || '',
          b.fromPincode,
          b.toPincode
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ewayBills, statusFilter, searchQuery]);

  const handleGenerateEWB = (partBMode: 'full' | 'part_a_only') => {
    if (!docNo.trim() || !toTrdName.trim()) {
      showNotice('Document Number and Recipient Name are required in Part-A.', 'error');
      return;
    }
    if (!isValidIndianPincode(fromPincode) || !isValidIndianPincode(toPincode)) {
      showNotice('Both Origin and Destination PIN codes must be valid 6-digit Indian postal codes.', 'error');
      return;
    }
    if (effectiveDistanceKm <= 0) {
      showNotice('Transit distance (km) must be greater than zero.', 'error');
      return;
    }
    if (partBMode === 'full') {
      if (transMode === '1 - Road' && !isValidVehicleNo(vehicleNo) && !transDocNo.trim()) {
        showNotice('For Road Part-B generation, enter a valid Vehicle No (e.g. MH12AB1234) or Transporter LR Doc No.', 'error');
        return;
      }
      if (transMode !== '1 - Road' && !transDocNo.trim()) {
        showNotice('LR / RR / Airway / Bill of Lading Number is mandatory for Rail, Air, or Ship.', 'error');
        return;
      }
    }
    if (transporterId.trim() && !isValidGstinOrTransin(transporterId)) {
      showNotice('Transporter ID must be a valid 15-character GSTIN or TRANSIN.', 'error');
      return;
    }

    const now = new Date();
    const ewbNo = generateNIC12DigitEwbNo();
    const ewbDate = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
    const status: EWayBillStatus =
      partBMode === 'part_a_only' ? 'Part-A Slip (Pending Part-B)' : 'Active (Valid)';

    const fallbackItems: EWayBillItem[] =
      items.length > 0
        ? items
        : [
            {
              id: `ewb-item-${Date.now()}`,
              productName: `Supply under ${docNo}`,
              productDesc: `Taxable Goods / Services (${docNo})`,
              hsnCode: mainHsnCode || '9983',
              quantity: 1,
              qtyUnit: 'NOS',
              taxableAmount: totalValue,
              gstRate: totalValue > 0 ? Math.round(((igstValue + cgstValue + sgstValue) / totalValue) * 100) : 18,
              cgstAmount: cgstValue,
              sgstAmount: sgstValue,
              igstAmount: igstValue,
              cessAmount: cessValue
            }
          ];

    const newEwb: EWayBill = {
      id: `ewb-${Date.now()}`,
      companyId: company.id,
      ewbNo,
      ewbDate,
      validUpto: validityPreview.validUpto,
      status,
      sourceVoucherId: selectedVoucherId || undefined,
      supplyType,
      subSupplyType,
      docType,
      docNo: docNo.trim(),
      docDate,
      transactionType,
      fromGstin: fromGstin.trim().toUpperCase(),
      fromTrdName: fromTrdName.trim(),
      fromAddr1: fromAddr1.trim(),
      fromPlace: fromPlace.trim(),
      fromPincode: fromPincode.trim(),
      fromStateCode: fromStateCode.trim(),
      actFromStateCode: fromStateCode.trim(),
      toGstin: toGstin.trim().toUpperCase() || 'URP',
      toTrdName: toTrdName.trim(),
      toAddr1: toAddr1.trim() || toPlace.trim(),
      toPlace: toPlace.trim() || STATE_DEFAULT_PIN[toStateCode]?.place || 'Destination',
      toPincode: toPincode.trim(),
      toStateCode: toStateCode.trim(),
      actToStateCode: toStateCode.trim(),
      totalValue,
      cgstValue,
      sgstValue,
      igstValue,
      cessValue,
      totInvValue,
      mainHsnCode: mainHsnCode.trim() || '9983',
      items: fallbackItems,
      transporterId: transporterId.trim().toUpperCase() || undefined,
      transporterName: transporterName.trim() || undefined,
      transMode,
      transDistanceKm: effectiveDistanceKm,
      distanceSource,
      transDocNo: partBMode === 'full' ? transDocNo.trim() : undefined,
      transDocDate: partBMode === 'full' ? transDocDate : undefined,
      vehicleNo: partBMode === 'full' ? vehicleNo.replace(/[\s-]/g, '').toUpperCase() : undefined,
      vehicleType,
      validityDays: validityPreview.validityDays,
      thresholdEligible: totInvValue > 50000,
      createdBy: user.name,
      createdAt: now.toISOString()
    };

    onSaveEWayBill(newEwb);
    setActiveTab('register');
    showNotice(
      `Generated ${partBMode === 'part_a_only' ? 'Part-A Slip' : 'E-Way Bill'} #${ewbNo} for ${docNo} (${effectiveDistanceKm} km · Valid ${validityPreview.validityDays}d until ${validityPreview.validUpto}).`
    );
    if (partBMode === 'full') {
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
    }
  };

  const openPartBModal = (ewb: EWayBill) => {
    setEditingPartB(ewb);
    setPartBVehicleNo(ewb.vehicleNo || '');
    setPartBMode(ewb.transMode);
    setPartBTransId(ewb.transporterId || '');
    setPartBTransName(ewb.transporterName || '');
    setPartBDocNo(ewb.transDocNo || '');
  };

  const handleSavePartBUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPartB) return;
    if (partBMode === '1 - Road' && !isValidVehicleNo(partBVehicleNo)) {
      showNotice('Enter a valid Indian RTO Vehicle Number (e.g. MH12AB1234).', 'error');
      return;
    }
    const updated: EWayBill = {
      ...editingPartB,
      transMode: partBMode,
      vehicleNo: partBVehicleNo.replace(/[\s-]/g, '').toUpperCase(),
      transporterId: partBTransId.trim().toUpperCase() || editingPartB.transporterId,
      transporterName: partBTransName.trim() || editingPartB.transporterName,
      transDocNo: partBDocNo.trim() || editingPartB.transDocNo,
      status: editingPartB.status === 'Cancelled' ? 'Cancelled' : 'Active (Valid)'
    };
    onSaveEWayBill(updated);
    setEditingPartB(null);
    showNotice(`Updated Part-B Vehicle #${updated.vehicleNo} on E-Way Bill #${updated.ewbNo}.`);
  };

  const handleConfirmCancel = () => {
    if (!cancellingEwb) return;
    const cancelled: EWayBill = {
      ...cancellingEwb,
      status: 'Cancelled',
      cancelReason,
      cancelledAt: new Date().toISOString()
    };
    onSaveEWayBill(cancelled);
    setCancellingEwb(null);
    showNotice(`Cancelled E-Way Bill #${cancelled.ewbNo} (${cancelReason}).`);
  };

  const vehicleValid = !vehicleNo.trim() || isValidVehicleNo(vehicleNo);

  return (
    <div className="space-y-5 pb-12">
      {notice && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-sm ${
            notice.tone === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Module Header */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                E-Way Bill (Form GST EWB-01) Hub
              </h2>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                GSTIN: {company.gstin}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                CGST Rule 138 Compliant
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Auto-fill Part-A from GSTR-1 outward invoices, compute PIN-to-PIN transporter distance &amp; Rule 138(10) validity, update Part-B vehicles, and export NIC JSON / PDF.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('generator')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'generator'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate EWB (Part-A &amp; B)</span>
          </button>
          <button
            onClick={() => setActiveTab('register')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'register'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>E-Way Bill Register ({ewayBills.length})</span>
          </button>
          <button
            onClick={() => exportEWayBillsRegisterExcel(ewayBills, company)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Active Transit EWBs</div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats.activeCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Part-A + Part-B Verified</div>
        </div>
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Pending Part-B Slips</div>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">{stats.pendingPartBCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Awaiting Vehicle / LR Entry</div>
        </div>
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Consignment Value Covered</div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">{fmtINR(stats.totalCovered)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{stats.totalCount} Total EWB Records</div>
        </div>
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Avg PIN-to-PIN Distance</div>
          <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{stats.avgDist} km</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Rule 138(10): 200 km / Day</div>
        </div>
      </div>

      {/* TAB 1: GENERATOR (GSTR-1 AUTO-FILL + PART-A + PART-B + DISTANCE CALCULATOR) */}
      {activeTab === 'generator' && (
        <div className="space-y-5">
          {/* GSTR-1 Outward Invoices Auto-Fill Picker */}
          <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Auto-Fill Part-A from GSTR-1 Outward Invoices
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Click any outward tax invoice to populate GSTINs, HSN items, values, and calculate origin-to-destination distance
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Rule 138(1) Threshold: &gt; ₹50,000
              </span>
            </div>

            {gstr1OutwardInvoices.length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500">
                No outward GSTR-1 sales invoices recorded for {company.name}. Fill Part-A manually below or create a Sales Voucher.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {gstr1OutwardInvoices.map((inv) => {
                  const isSelected = selectedVoucherId === inv.id;
                  const existingEwb = ewayBills.find(
                    (b) => b.sourceVoucherId === inv.id && b.status !== 'Cancelled'
                  );
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => applyGSTR1Invoice(inv)}
                      className={`text-left p-3 rounded-xl border transition ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/50 ring-1 ring-indigo-500/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 hover:border-indigo-300 dark:hover:border-indigo-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {inv.voucherNumber}
                        </span>
                        {existingEwb ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            EWB #{existingEwb.ewbNo.slice(-4)}
                          </span>
                        ) : inv.grandTotal > 50000 ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            EWB Mandatory
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                            Optional
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate mt-1">
                        {inv.partyName}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                        <span className="font-mono">{inv.partyGstin || 'URP'}</span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {fmtINR(inv.grandTotal)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Two-Column Part-A and Part-B Builder */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* LEFT: PART-A FORM (7 cols) */}
            <div className="xl:col-span-7 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Part-A : Transaction, Consignor &amp; Consignee Details
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Document details, dispatch/delivery PIN codes, and HSN tax summary
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    totInvValue > 50000
                      ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {totInvValue > 50000 ? 'Consignment > ₹50,000 (Mandatory)' : 'Value ≤ ₹50,000'}
                </span>
              </div>

              {/* Supply & Document Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Supply Type</label>
                  <select
                    value={supplyType}
                    onChange={(e) => setSupplyType(e.target.value as EWayBillSupplyType)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="Outward">Outward</option>
                    <option value="Inward">Inward</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sub-Supply Type</label>
                  <select
                    value={subSupplyType}
                    onChange={(e) => setSubSupplyType(e.target.value as EWayBillSubSupplyType)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Supply">Supply</option>
                    <option value="Export">Export</option>
                    <option value="Job Work">Job Work</option>
                    <option value="SKD/CKD/Lots">SKD/CKD/Lots</option>
                    <option value="For Own Use">For Own Use</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transaction Type</label>
                  <select
                    value={transactionType}
                    onChange={(e) => setTransactionType(e.target.value as EWayBillTransactionType)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Regular">Regular</option>
                    <option value="Bill To - Ship To">Bill To - Ship To</option>
                    <option value="Bill From - Dispatch From">Bill From - Dispatch From</option>
                    <option value="Combination of 2 and 3">Combination of 2 &amp; 3</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Document Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as EWayBillDocType)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Tax Invoice">Tax Invoice</option>
                    <option value="Bill of Supply">Bill of Supply</option>
                    <option value="Delivery Challan">Delivery Challan</option>
                    <option value="Bill of Entry">Bill of Entry</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Document No *</label>
                  <input
                    type="text"
                    value={docNo}
                    onChange={(e) => setDocNo(e.target.value)}
                    placeholder="INV/2026/090"
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Document Date *</label>
                  <input
                    type="date"
                    value={docDate}
                    onChange={(e) => setDocDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* From (Dispatch) vs To (Ship To) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Dispatch From (Supplier)
                  </div>
                  <input
                    type="text"
                    value={fromTrdName}
                    onChange={(e) => setFromTrdName(e.target.value)}
                    placeholder="Supplier Trade Name"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={fromGstin}
                      onChange={(e) => setFromGstin(e.target.value.toUpperCase())}
                      placeholder="From GSTIN"
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                    />
                    <input
                      type="text"
                      maxLength={6}
                      value={fromPincode}
                      onChange={(e) => {
                        setFromPincode(e.target.value.replace(/\D/g, ''));
                        setDistanceSource('PIN-to-PIN Auto');
                      }}
                      placeholder="Origin PIN (6-digit)"
                      className={`px-2.5 py-1.5 rounded border bg-white dark:bg-slate-900 font-mono font-bold ${
                        isValidIndianPincode(fromPincode)
                          ? 'border-emerald-300 dark:border-emerald-700'
                          : 'border-rose-400'
                      }`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={fromPlace}
                      onChange={(e) => setFromPlace(e.target.value)}
                      placeholder="City / Place"
                      className="col-span-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                    <input
                      type="text"
                      value={fromStateCode}
                      onChange={(e) => setFromStateCode(e.target.value)}
                      placeholder="State"
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5" /> Ship To (Recipient)
                  </div>
                  <input
                    type="text"
                    value={toTrdName}
                    onChange={(e) => setToTrdName(e.target.value)}
                    placeholder="Recipient Trade Name *"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={toGstin}
                      onChange={(e) => setToGstin(e.target.value.toUpperCase())}
                      placeholder="To GSTIN / URP"
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                    />
                    <input
                      type="text"
                      maxLength={6}
                      value={toPincode}
                      onChange={(e) => {
                        setToPincode(e.target.value.replace(/\D/g, ''));
                        setDistanceSource('PIN-to-PIN Auto');
                      }}
                      placeholder="Dest PIN (6-digit)"
                      className={`px-2.5 py-1.5 rounded border bg-white dark:bg-slate-900 font-mono font-bold ${
                        isValidIndianPincode(toPincode)
                          ? 'border-emerald-300 dark:border-emerald-700'
                          : 'border-rose-400'
                      }`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={toPlace}
                      onChange={(e) => setToPlace(e.target.value)}
                      placeholder="Delivery City"
                      className="col-span-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                    <input
                      type="text"
                      value={toStateCode}
                      onChange={(e) => setToStateCode(e.target.value)}
                      placeholder="State"
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Consignment Values & HSN */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-1">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">Main HSN</label>
                  <input
                    type="text"
                    value={mainHsnCode}
                    onChange={(e) => setMainHsnCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">Taxable Value (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={totalValue}
                    onChange={(e) => setTotalValue(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">IGST (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={igstValue}
                    onChange={(e) => setIgstValue(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">CGST (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={cgstValue}
                    onChange={(e) => setCgstValue(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">SGST (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={sgstValue}
                    onChange={(e) => setSgstValue(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">Total Value (₹)</label>
                  <div className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 font-bold text-indigo-700 dark:text-indigo-300">
                    {fmtINR(totInvValue)}
                  </div>
                </div>
              </div>

              {items.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-500">
                    Auto-Filled Line Items from Invoice ({items.length})
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-32 overflow-y-auto">
                    {items.map((it) => (
                      <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 mr-2">HSN {it.hsnCode}</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{it.productName}</span>
                        </div>
                        <div className="shrink-0 font-semibold text-slate-700 dark:text-slate-300">
                          {it.quantity} {it.qtyUnit} &middot; {fmtINR(it.taxableAmount)} ({it.gstRate}%)
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: PART-B & TRANSPORTER DISTANCE ENGINE (5 cols) */}
            <div className="xl:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Part-B : Transporter &amp; PIN-to-PIN Distance Engine
                </h3>
                <p className="text-[11px] text-slate-500">
                  Automatic highway corridor distance calculation &amp; CGST Rule 138(10) validity
                </p>
              </div>

              {/* Distance & Validity Calculator Card */}
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-indigo-800 dark:text-indigo-300">
                    <Route className="w-4 h-4" />
                    <span>{pinDistance.routeLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDistanceSource('PIN-to-PIN Auto');
                      setManualDistanceKm(pinDistance.distanceKm);
                    }}
                    className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition flex items-center gap-1"
                  >
                    <Compass className="w-3 h-3" />
                    Auto-Calc PIN
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                      Transit Distance (km)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={4000}
                        value={effectiveDistanceKm}
                        onChange={(e) => {
                          setDistanceSource('Manual Override');
                          setManualDistanceKm(Number(e.target.value));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 font-bold text-sm text-slate-900 dark:text-white"
                      />
                      <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">km</span>
                    </div>
                    <div className="text-[10px] text-indigo-600/80 dark:text-indigo-300/80 mt-1">
                      Source: {distanceSource}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-indigo-200 dark:border-indigo-800">
                    <div className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                      <Calculator className="w-3 h-3 text-indigo-500" />
                      Rule 138(10) Validity
                    </div>
                    <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {validityPreview.validityDays} Day(s)
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      Exp: {validityPreview.validUpto}
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-indigo-700 dark:text-indigo-300 font-medium">
                  {validityPreview.ruleNote}
                </div>
              </div>

              {/* Transporter Directory Quick-Fill */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Quick-Select Registered Transporter (TRANSIN / GSTIN)
                </label>
                <select
                  value={transporterId}
                  onChange={(e) => {
                    const match = TRANSPORTER_DIRECTORY.find((t) => t.transporterId === e.target.value);
                    if (match) {
                      setTransporterId(match.transporterId);
                      setTransporterName(match.transporterName);
                      setTransMode(match.defaultMode);
                    } else {
                      setTransporterId(e.target.value);
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {TRANSPORTER_DIRECTORY.map((t) => (
                    <option key={t.transporterId} value={t.transporterId}>
                      {t.transporterName} ({t.transporterId})
                    </option>
                  ))}
                  <option value="">Custom / Self-Owned Fleet</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transporter GSTIN / ID</label>
                  <input
                    type="text"
                    value={transporterId}
                    onChange={(e) => setTransporterId(e.target.value.toUpperCase())}
                    placeholder="15-char TRANSIN"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transporter Name</label>
                  <input
                    type="text"
                    value={transporterName}
                    onChange={(e) => setTransporterName(e.target.value)}
                    placeholder="Logistics Carrier"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transport Mode</label>
                  <select
                    value={transMode}
                    onChange={(e) => setTransMode(e.target.value as EWayBillTransportMode)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="1 - Road">1 - Road</option>
                    <option value="2 - Rail">2 - Rail</option>
                    <option value="3 - Air">3 - Air</option>
                    <option value="4 - Ship">4 - Ship</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Vehicle / Cargo Type</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as EWayBillVehicleType)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="Regular">Regular (200 km/day)</option>
                    <option value="Over Dimensional Cargo (ODC)">Over Dimensional Cargo (ODC · 20 km/day)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Vehicle Number (RTO)</label>
                  <input
                    type="text"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                    placeholder="MH12AB1234"
                    className={`w-full px-2.5 py-1.5 rounded-lg border bg-slate-50 dark:bg-slate-800 font-mono font-bold ${
                      vehicleValid
                        ? 'border-slate-200 dark:border-slate-700'
                        : 'border-rose-400 text-rose-600'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">LR / GR / Airway Doc No</label>
                  <input
                    type="text"
                    value={transDocNo}
                    onChange={(e) => setTransDocNo(e.target.value)}
                    placeholder="Optional for Road"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  id="ewb-generate-parta-btn"
                  onClick={() => handleGenerateEWB('part_a_only')}
                  className="py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold transition"
                >
                  Generate Part-A Slip Only
                </button>
                <button
                  type="button"
                  id="ewb-generate-full-btn"
                  onClick={() => handleGenerateEWB('full')}
                  className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-sm transition flex items-center justify-center gap-1.5"
                >
                  <Truck className="w-4 h-4" />
                  <span>Generate E-Way Bill (A+B)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: E-WAY BILL REGISTER & PART-B TRACKING */}
      {activeTab === 'register' && (
        <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  'all',
                  'Active (Valid)',
                  'Part-A Slip (Pending Part-B)',
                  'Cancelled'
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    statusFilter === st
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {st === 'all' ? `All EWBs (${ewayBills.length})` : st}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search EWB #, Invoice #, Vehicle, PIN..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">EWB No &amp; Date</th>
                  <th className="py-3 px-3">Invoice / Consignee</th>
                  <th className="py-3 px-3">Route &amp; Distance</th>
                  <th className="py-3 px-3">Part-B (Vehicle / Carrier)</th>
                  <th className="py-3 px-3 text-right">Consignment Value</th>
                  <th className="py-3 px-3">Validity &amp; Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBills.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No E-Way Bills found for current filters.
                    </td>
                  </tr>
                ) : (
                  filteredBills.map((ewb) => (
                    <tr key={ewb.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 align-top">
                        <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{ewb.ewbNo}</div>
                        <div className="text-[11px] text-slate-500">{ewb.ewbDate}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">{ewb.docNo}</div>
                        <div className="text-xs font-medium text-slate-700 dark:text-slate-300">{ewb.toTrdName}</div>
                        <div className="font-mono text-[10px] text-slate-400">{ewb.toGstin}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {ewb.fromPincode} &rarr; {ewb.toPincode}
                        </div>
                        <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                          {ewb.transDistanceKm} km ({ewb.validityDays}d)
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        {ewb.vehicleNo ? (
                          <div className="font-mono font-bold text-slate-900 dark:text-white">{ewb.vehicleNo}</div>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            Pending Part-B
                          </span>
                        )}
                        <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                          {ewb.transporterName || ewb.transMode}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right align-top">
                        <div className="font-bold text-slate-900 dark:text-white">{fmtINR(ewb.totInvValue)}</div>
                        <div className="text-[10px] text-slate-400">HSN {ewb.mainHsnCode}</div>
                      </td>
                      <td className="py-3 px-3 align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_BADGES[ewb.status]}`}
                        >
                          {ewb.status}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-1 font-mono">Valid: {ewb.validUpto}</div>
                      </td>
                      <td className="py-3 px-4 text-right align-top">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {ewb.status !== 'Cancelled' && (
                            <button
                              onClick={() => openPartBModal(ewb)}
                              className="px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200 dark:border-indigo-800 transition"
                            >
                              Update Part-B
                            </button>
                          )}
                          <button
                            onClick={() => exportEWayBillSlipPDF(ewb, company)}
                            title="Print Form GST EWB-01 Slip PDF"
                            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => exportEWayBillNICJSON(ewb)}
                            title="Download NIC EWB JSON"
                            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400"
                          >
                            <FileCode2 className="w-3.5 h-3.5" />
                          </button>
                          {ewb.status !== 'Cancelled' && (
                            <button
                              onClick={() => setCancellingEwb(ewb)}
                              title="Cancel E-Way Bill"
                              className="p-1.5 rounded border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PART-B UPDATE MODAL */}
      {editingPartB && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePartBUpdate}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl overflow-hidden text-xs"
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Update Part-B Vehicle / Transporter
                </h4>
                <p className="text-[11px] text-slate-500 font-mono">EWB #{editingPartB.ewbNo} &middot; {editingPartB.docNo}</p>
              </div>
              <button type="button" onClick={() => setEditingPartB(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transport Mode</label>
                <select
                  value={partBMode}
                  onChange={(e) => setPartBMode(e.target.value as EWayBillTransportMode)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="1 - Road">1 - Road</option>
                  <option value="2 - Rail">2 - Rail</option>
                  <option value="3 - Air">3 - Air</option>
                  <option value="4 - Ship">4 - Ship</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Vehicle Number *</label>
                <input
                  type="text"
                  required
                  value={partBVehicleNo}
                  onChange={(e) => setPartBVehicleNo(e.target.value.toUpperCase())}
                  placeholder="MH12AB1234"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transporter ID</label>
                  <input
                    type="text"
                    value={partBTransId}
                    onChange={(e) => setPartBTransId(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">LR / Consignment Doc</label>
                  <input
                    type="text"
                    value={partBDocNo}
                    onChange={(e) => setPartBDocNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Transporter Name</label>
                <input
                  type="text"
                  value={partBTransName}
                  onChange={(e) => setPartBTransName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900/80">
              <button type="button" onClick={() => setEditingPartB(null)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
                Save Part-B &amp; Activate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CANCEL EWB MODAL */}
      {cancellingEwb && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h4 className="text-sm font-bold text-rose-600 dark:text-rose-400">
                Cancel E-Way Bill #{cancellingEwb.ewbNo}
              </h4>
              <button onClick={() => setCancellingEwb(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-slate-500">
                Select statutory cancellation reason for Invoice <strong>{cancellingEwb.docNo}</strong> ({cancellingEwb.toTrdName}):
              </p>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {EWB_CANCEL_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button onClick={() => setCancellingEwb(null)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">
                Keep Active
              </button>
              <button onClick={handleConfirmCancel} className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold">
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
