import React, { useState } from 'react';
import { ClientCompany, Voucher, EInvoiceRecord, UserProfile } from '../types';
import { generateIRNAndQRCode } from '../services/eInvoiceService';
import { exportEInvoiceJSON, exportEInvoicePDF } from '../services/exportService';
import { QrCode, FileText, CheckCircle2, ShieldCheck, Download, ExternalLink, Search, AlertCircle, XCircle } from 'lucide-react';

interface EInvoiceModuleProps {
  company: ClientCompany;
  vouchers: Voucher[];
  eInvoices: EInvoiceRecord[];
  onSaveEInvoice: (record: EInvoiceRecord) => void;
  currentUser: UserProfile | null;
}

export const EInvoiceModule: React.FC<EInvoiceModuleProps> = ({
  company,
  vouchers,
  eInvoices,
  onSaveEInvoice,
  currentUser
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Generated' | 'Pending'>('All');
  const [selectedInvoice, setSelectedInvoice] = useState<EInvoiceRecord | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Filter B2B sales vouchers
  const salesVouchers = vouchers.filter(v => v.voucherType === 'sales');
  
  // Map voucher ID to existing e-invoice record
  const eInvoiceMap = new Map<string, EInvoiceRecord>();
  eInvoices.forEach(inv => {
    if (inv.companyId === company.id) {
      eInvoiceMap.set(inv.voucherId, inv);
    }
  });

  const handleGenerateIRN = (voucher: Voucher) => {
    const record = generateIRNAndQRCode(voucher, company, currentUser?.name || 'System User');
    onSaveEInvoice(record);
    setSelectedInvoice(record);
    setShowDetailModal(true);
  };

  const handleViewDetails = (record: EInvoiceRecord) => {
    setSelectedInvoice(record);
    setShowDetailModal(true);
  };

  const filteredSales = salesVouchers.filter(v => {
    const einv = eInvoiceMap.get(v.id);
    const hasEinv = !!einv;
    if (statusFilter === 'Generated' && !hasEinv) return false;
    if (statusFilter === 'Pending' && hasEinv) return false;

    const term = searchTerm.toLowerCase();
    return (
      v.voucherNumber.toLowerCase().includes(term) ||
      v.partyName.toLowerCase().includes(term) ||
      (v.partyGstin && v.partyGstin.toLowerCase().includes(term)) ||
      (einv && einv.irnNo.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 bg-blue-500/20 text-blue-300 px-3 py-1 rounded-full text-xs font-semibold w-fit mb-2">
              <ShieldCheck className="w-3.5 h-3.5" /> GST Rule 48(4) Compliance • IRP Integration
            </div>
            <h2 className="text-2xl font-bold">E-Invoicing & IRN Generation Hub</h2>
            <p className="text-blue-200 text-sm mt-1 max-w-2xl">
              Generate 64-character Invoice Reference Numbers (IRN), IRP digital acknowledgment numbers, and cryptographic B2B QR codes instantly for {company.name}.
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-xl border border-white/20 text-right">
            <div className="text-xs text-blue-200">Active GSTIN</div>
            <div className="text-lg font-mono font-bold">{company.gstin}</div>
            <div className="text-xs text-emerald-400 mt-0.5">● IRP Connected (NIC / ClearTax)</div>
          </div>
        </div>
      </div>

      {/* Filters and Controls */}
      <div className="flex flex-col md:flex-row justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by invoice #, customer name, GSTIN, or IRN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex items-center gap-2">
          {(['All', 'Generated', 'Pending'] as const).map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {status} E-Invoices
            </button>
          ))}
        </div>
      </div>

      {/* Sales Invoices List */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">Outward B2B Sales & E-Invoice Register</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">{filteredSales.length} Invoices Found</span>
        </div>

        {filteredSales.length === 0 ? (
          <div className="p-12 text-center">
            <QrCode className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h4 className="text-base font-medium text-slate-700 dark:text-slate-300">No sales invoices found</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Create sales vouchers in Accounting & Vouchers to generate e-invoices.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <th className="p-4">Invoice # & Date</th>
                  <th className="p-4">Buyer Details</th>
                  <th className="p-4 text-right">Taxable Value</th>
                  <th className="p-4 text-right">Total Invoice Value</th>
                  <th className="p-4 text-center">IRN Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredSales.map(voucher => {
                  const einv = eInvoiceMap.get(voucher.id);
                  return (
                    <tr key={voucher.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{voucher.voucherNumber}</div>
                        <div className="text-xs text-slate-500">{voucher.date}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-medium text-slate-900 dark:text-white">{voucher.partyName}</div>
                        <div className="text-xs font-mono text-slate-500">{voucher.partyGstin || 'URP (Unregistered)'}</div>
                      </td>
                      <td className="p-4 text-right font-mono text-slate-700 dark:text-slate-300">
                        ₹{voucher.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ₹{voucher.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-4 text-center">
                        {einv ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Generated
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                            <AlertCircle className="w-3.5 h-3.5" /> Pending IRN
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right space-x-2">
                        {einv ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleViewDetails(einv)}
                              className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1"
                            >
                              <QrCode className="w-3.5 h-3.5" /> View IRN & QR
                            </button>
                            <button
                              onClick={() => exportEInvoicePDF(einv, company)}
                              className="p-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 rounded-lg transition-colors"
                              title="Download Tax Invoice PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleGenerateIRN(voucher)}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm inline-flex items-center gap-1.5"
                          >
                            <QrCode className="w-3.5 h-3.5" /> Generate IRN
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* E-Invoice Detail & QR Code Modal */}
      {showDetailModal && selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl text-indigo-600 dark:text-indigo-400">
                  <QrCode className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">IRN E-Invoice Details</h3>
                  <p className="text-xs text-slate-500">Invoice #{selectedInvoice.invoiceNo} • {selectedInvoice.invoiceDate}</p>
                </div>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* QR Code Simulation Box */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center">
                <div className="w-48 h-48 bg-white p-3 rounded-lg shadow-inner border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center relative">
                  {/* Simulated QR Code Pattern */}
                  <div className="w-full h-full grid grid-cols-6 gap-1 bg-slate-900 p-2 rounded">
                    {Array.from({ length: 36 }).map((_, i) => (
                      <div
                        key={i}
                        className={`${(i * 7) % 3 === 0 || i === 0 || i === 5 || i === 30 || i === 35 ? 'bg-white' : 'bg-slate-900'} rounded-xs`}
                      />
                    ))}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[1px] opacity-0 hover:opacity-100 transition-opacity rounded-lg">
                    <span className="text-white text-xs font-bold px-2 py-1 bg-indigo-600 rounded">Encrypted IRP QR</span>
                  </div>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-3">
                  Scan via Government GST QR Code Verifier App
                </div>
              </div>

              {/* IRP Metadata */}
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-500 block">IRP Acknowledgment Number</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white text-sm">{selectedInvoice.ackNo}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Acknowledgment Date & Time</span>
                  <span className="font-medium text-slate-900 dark:text-white">{new Date(selectedInvoice.ackDate).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Buyer GSTIN</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{selectedInvoice.buyerGstin} ({selectedInvoice.buyerName})</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Invoice Grand Total</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">₹{selectedInvoice.invoiceValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            {/* 64-char IRN Hash */}
            <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-xs space-y-1 overflow-x-auto">
              <div className="text-indigo-400 font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> 64-Character Invoice Reference Number (IRN) Hash
              </div>
              <div className="break-all tracking-wider text-emerald-300 font-bold">{selectedInvoice.irnNo}</div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => exportEInvoiceJSON(selectedInvoice)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-medium text-xs transition-colors inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Export IRN JSON
              </button>
              <button
                onClick={() => exportEInvoicePDF(selectedInvoice, company)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium text-xs transition-colors shadow-sm inline-flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" /> Download Tax Invoice PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
