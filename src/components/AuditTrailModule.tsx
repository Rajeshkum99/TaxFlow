import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  KeyRound,
  FileEdit,
  FileCheck2,
  Search,
  FileDown,
  FileSpreadsheet,
  RefreshCw,
  Calendar,
  UserCheck,
  CheckCircle2,
  ArrowRight,
  Layers
} from 'lucide-react';
import { AuditCategory, AuditLog, ClientCompany, UserProfile } from '../types';
import { inferAuditCategory, verifyAuditTrailChain } from '../services/auditTrail';
import {
  exportAuditLogsCSV,
  exportAuditLogsExcel,
  exportAuditLogsPDF
} from '../services/exportService';

interface AuditTrailModuleProps {
  company: ClientCompany;
  auditLogs: AuditLog[];
  users: UserProfile[];
  activeUser: UserProfile;
}

type CategoryFilter = 'all' | 'login_session' | 'voucher_edit' | 'statutory_filing' | 'other';

const CATEGORY_LABELS: Record<AuditCategory, string> = {
  login_session: 'Login Session',
  voucher_edit: 'Voucher Edit',
  statutory_filing: 'Statutory Filing',
  ledger_config: 'Ledger / Config',
  payroll_compliance: 'Payroll',
  system_sync: 'System Sync'
};

function formatTimestampParts(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { date: iso, timeLocal: '', timeUtc: '' };
  }
  return {
    date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    timeLocal: d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }),
    timeUtc: d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
  };
}

function formatSnapshotVal(val: string | number | boolean | null | undefined): string {
  if (val === undefined || val === null || val === '') return '—';
  if (typeof val === 'number') return val.toLocaleString('en-IN');
  return String(val);
}

export const AuditTrailModule: React.FC<AuditTrailModuleProps> = ({
  company,
  auditLogs,
  users
}) => {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [scopeCompanyOnly, setScopeCompanyOnly] = useState<boolean>(false);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(auditLogs[0]?.id || null);
  const [manualVerifiedAt, setManualVerifiedAt] = useState<string | null>(null);

  const verification = useMemo(() => verifyAuditTrailChain(auditLogs), [auditLogs, manualVerifiedAt]);

  const counts = useMemo(() => {
    let login = 0;
    let voucher = 0;
    let filing = 0;
    for (const l of auditLogs) {
      const cat = inferAuditCategory(l);
      if (cat === 'login_session') login++;
      else if (cat === 'voucher_edit') voucher++;
      else if (cat === 'statutory_filing') filing++;
    }
    return { total: auditLogs.length, login, voucher, filing };
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const cat = inferAuditCategory(log);
      if (categoryFilter === 'login_session' && cat !== 'login_session') return false;
      if (categoryFilter === 'voucher_edit' && cat !== 'voucher_edit') return false;
      if (categoryFilter === 'statutory_filing' && cat !== 'statutory_filing') return false;
      if (
        categoryFilter === 'other' &&
        (cat === 'login_session' || cat === 'voucher_edit' || cat === 'statutory_filing')
      ) {
        return false;
      }

      if (userFilter !== 'all' && log.userId !== userFilter) return false;
      if (scopeCompanyOnly && log.companyId && log.companyId !== company.id) return false;

      if (dateFrom) {
        const logDate = log.timestamp.slice(0, 10);
        if (logDate < dateFrom) return false;
      }
      if (dateTo) {
        const logDate = log.timestamp.slice(0, 10);
        if (logDate > dateTo) return false;
      }

      if (q) {
        const haystack = [
          log.action,
          log.details,
          log.userName,
          log.entityType,
          log.entityId,
          log.entryHash || '',
          log.filingForm || '',
          log.filingPeriod || '',
          log.filingReference || '',
          log.sessionId || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [auditLogs, categoryFilter, userFilter, scopeCompanyOnly, company.id, dateFrom, dateTo, searchQuery]);

  const selectedLog = useMemo(() => {
    return (
      filteredLogs.find((l) => l.id === selectedId) ||
      auditLogs.find((l) => l.id === selectedId) ||
      filteredLogs[0] ||
      null
    );
  }, [filteredLogs, auditLogs, selectedId]);

  const handleRunVerification = () => {
    setManualVerifiedAt(new Date().toISOString());
  };

  const diffKeys = useMemo(() => {
    if (!selectedLog) return [];
    const before = selectedLog.beforeSnapshot || {};
    const after = selectedLog.afterSnapshot || {};
    return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  }, [selectedLog]);

  return (
    <div className="space-y-5 pb-12">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              Immutable Audit Trail & Compliance Log
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              MCA Rule 11(g) · Append-Only Hash Chain
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tamper-evident chronological ledger capturing user login sessions, voucher edits with before/after snapshots, and statutory filing timestamps for {company.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="audit-verify-chain-btn"
            type="button"
            onClick={handleRunVerification}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
          >
            <RefreshCw className="w-3.5 h-3.5 text-indigo-500" />
            <span>Verify Hash Chain</span>
          </button>

          <button
            id="audit-export-excel-btn"
            type="button"
            onClick={() => exportAuditLogsExcel(filteredLogs, company)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            id="audit-export-pdf-btn"
            type="button"
            onClick={() => exportAuditLogsPDF(filteredLogs, company)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          <button
            id="audit-export-csv-btn"
            type="button"
            onClick={() => exportAuditLogsCSV(filteredLogs, company)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold shadow-xs transition"
          >
            <FileDown className="w-3.5 h-3.5 text-indigo-400" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Cryptographic Chain Integrity Strip */}
      <div
        id="audit-integrity-banner"
        className={`rounded-xl border px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          verification.valid
            ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80 text-emerald-950 dark:text-emerald-100'
            : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100'
        }`}
      >
        <div className="flex items-start md:items-center gap-3">
          {verification.valid ? (
            <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 md:mt-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 md:mt-0" />
          )}
          <div className="text-xs">
            <div className="font-bold">
              {verification.valid
                ? `Cryptographic Integrity Verified · ${verification.verifiedEntries} of ${verification.totalEntries} Immutable Records Validated`
                : `Chain Integrity Breach Detected at Sequence #${verification.brokenSequence}`}
            </div>
            <div className="text-[11px] opacity-85 mt-0.5">
              {verification.valid
                ? `Append-only mode enforced (edit/delete controls disabled). Verified at ${new Date(verification.verifiedAt).toLocaleTimeString('en-IN')}.`
                : verification.reason}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-[11px] font-mono shrink-0">
          <div>
            <span className="opacity-65">Head Seal: </span>
            <span className="font-semibold">{verification.headHash.slice(0, 16)}…</span>
          </div>
          <div className="hidden sm:block">
            <span className="opacity-65">Genesis: </span>
            <span className="font-semibold">{verification.genesisHash.slice(0, 12)}…</span>
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>Total Sealed Entries</span>
            <Layers className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {counts.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Sequence #1 to #{counts.total}</div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>User Login Sessions</span>
            <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
            {counts.login}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">RBAC & Google OAuth Auth</div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>Voucher Edits & Posts</span>
            <FileEdit className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {counts.voucher}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Before / After Field Snapshots</div>
        </div>

        <div className="bg-white dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-500">
            <span>Statutory Filings</span>
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {counts.filing}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">GSTR-1/3B · Form 26Q · ITR</div>
        </div>
      </div>

      {/* Category Filter Tabs + Search & Date Controls */}
      <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: `All Events (${counts.total})` },
                { id: 'login_session', label: `Login Sessions (${counts.login})` },
                { id: 'voucher_edit', label: `Voucher Edits (${counts.voucher})` },
                { id: 'statutory_filing', label: `Statutory Filings (${counts.filing})` },
                { id: 'other', label: 'Ledgers & Sync' }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                id={`audit-filter-${tab.id}`}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  categoryFilter === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-750'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={scopeCompanyOnly}
              onChange={(e) => setScopeCompanyOnly(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Active Entity Only ({company.name})</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              id="audit-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search voucher #, ARN, user, hash..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="all">All Users & Auditors</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 shrink-0">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="w-full py-1.5 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
            {(dateFrom || dateTo || searchQuery || userFilter !== 'all' || categoryFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setUserFilter('all');
                  setDateFrom('');
                  setDateTo('');
                  setSearchQuery('');
                  setScopeCompanyOnly(false);
                }}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Chronological Ledger Table + Immutable Record Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Immutable Chronological Log Table */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Chronological Immutable Ledger ({filteredLogs.length} Records)
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              Read-Only · Non-Editable
            </span>
          </div>

          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-750 text-slate-500 uppercase font-semibold sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3">Seq</th>
                  <th className="py-2.5 px-3">Timestamp (IST / UTC)</th>
                  <th className="py-2.5 px-3">Category & Actor</th>
                  <th className="py-2.5 px-3">Action & Ref</th>
                  <th className="py-2.5 px-3 text-right">Hash Seal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No immutable audit records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log, idx) => {
                    const cat = inferAuditCategory(log);
                    const ts = formatTimestampParts(log.timestamp);
                    const isSelected = selectedLog?.id === log.id;
                    const isBroken = !verification.valid && verification.brokenId === log.id;

                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedId(log.id)}
                        className={`cursor-pointer transition ${
                          isBroken
                            ? 'bg-rose-50/80 dark:bg-rose-950/40'
                            : isSelected
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 align-top">
                          #{log.sequence ?? filteredLogs.length - idx}
                        </td>
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          <div className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                            {ts.date}
                          </div>
                          <div className="font-mono tabular-nums text-[10px] text-slate-500">
                            {ts.timeLocal} IST
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="text-[10px] font-bold uppercase tracking-wide">
                            <span
                              className={
                                cat === 'login_session'
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : cat === 'voucher_edit'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : cat === 'statutory_filing'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {CATEGORY_LABELS[cat]}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {log.userName}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {(log.userRole || 'user').replace('_', ' ')}
                            {log.membershipNo ? ` · ${log.membershipNo}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                            {log.action}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {log.details}
                          </div>
                          {(log.filingReference || log.sessionId || (log.changedFields && log.changedFields.length > 0)) && (
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                              {log.filingReference
                                ? `Ref: ${log.filingReference}`
                                : log.sessionId
                                ? `Session: ${log.sessionId}`
                                : `Changed: ${log.changedFields?.join(', ')}`}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right align-top font-mono text-[10px]">
                          <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                            <Lock className="w-3 h-3 text-emerald-500 shrink-0" />
                            <span>{log.entryHash ? log.entryHash.slice(0, 10) : 'UNSEALED'}</span>
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5">{log.entityId}</div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Immutable Record Inspector Drawer/Panel */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 sticky top-20">
          {!selectedLog ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Select any record from the ledger to inspect its cryptographic proof and compliance payload.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-[11px] font-mono uppercase text-indigo-600 dark:text-indigo-400 font-bold">
                    Immutable Record #{selectedLog.sequence ?? '—'} · {CATEGORY_LABELS[inferAuditCategory(selectedLog)]}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                    {selectedLog.action}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Sealed</span>
                </span>
              </div>

              {/* Timestamp & Actor Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Timestamp (UTC)</div>
                  <div className="font-mono text-[11px] text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatTimestampParts(selectedLog.timestamp).timeUtc}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Local Time (IST)</div>
                  <div className="font-mono text-[11px] text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatTimestampParts(selectedLog.timestamp).date} · {formatTimestampParts(selectedLog.timestamp).timeLocal}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Actor / Auditor</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedLog.userName}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {(selectedLog.userRole || 'user').replace('_', ' ')}
                    {selectedLog.membershipNo ? ` · ${selectedLog.membershipNo}` : ''}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Entity Reference</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedLog.entityType}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 truncate">
                    {selectedLog.entityId}
                  </div>
                </div>
              </div>

              {/* Event Narrative */}
              <div className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-100 dark:border-slate-800 leading-relaxed">
                {selectedLog.details}
              </div>

              {/* Login Session Details */}
              {(selectedLog.sessionId || selectedLog.authMethod) && (
                <div className="p-3 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-1.5 text-xs">
                  <div className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                    Authentication Session Telemetry
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Session ID</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{selectedLog.sessionId || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Auth Method</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{selectedLog.authMethod || 'Workspace RBAC'}</span>
                  </div>
                  {selectedLog.userEmail && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Authenticated Email</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">{selectedLog.userEmail}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Statutory Filing Stamp */}
              {(selectedLog.filingForm || selectedLog.filingPeriod || selectedLog.filingReference) && (
                <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1.5 text-xs">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                    Statutory Return / Filing Timestamp Proof
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Form / Statement</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{selectedLog.filingForm || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tax Period</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{selectedLog.filingPeriod || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ARN / Reference</span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">{selectedLog.filingReference || '—'}</span>
                  </div>
                </div>
              )}

              {/* Voucher Before vs After Diff Table */}
              {diffKeys.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-750 flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
                    <span>Field-Level Audit Diff</span>
                    <span>
                      {selectedLog.beforeSnapshot && selectedLog.afterSnapshot
                        ? `${selectedLog.changedFields?.length || 0} Field(s) Modified`
                        : selectedLog.afterSnapshot
                        ? 'Initial Creation Snapshot'
                        : 'Pre-Deletion Snapshot'}
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-[11px] text-left">
                      <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-1.5 px-3">Field</th>
                          <th className="py-1.5 px-3">Before</th>
                          <th className="py-1.5 px-3">After</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {diffKeys.map((k) => {
                          const beforeVal = selectedLog.beforeSnapshot?.[k];
                          const afterVal = selectedLog.afterSnapshot?.[k];
                          const changed =
                            selectedLog.beforeSnapshot &&
                            selectedLog.afterSnapshot &&
                            beforeVal !== afterVal;

                          return (
                            <tr
                              key={k}
                              className={
                                changed
                                  ? 'bg-amber-50/70 dark:bg-amber-950/30 font-semibold'
                                  : ''
                              }
                            >
                              <td className="py-1.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                                {k}
                              </td>
                              <td className="py-1.5 px-3 font-mono text-slate-500 line-through decoration-rose-400/60">
                                {selectedLog.beforeSnapshot ? formatSnapshotVal(beforeVal) : '—'}
                              </td>
                              <td className="py-1.5 px-3 font-mono text-slate-900 dark:text-white">
                                <span className="inline-flex items-center gap-1">
                                  {changed && <ArrowRight className="w-3 h-3 text-amber-500" />}
                                  {selectedLog.afterSnapshot ? formatSnapshotVal(afterVal) : 'DELETED'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Cryptographic Chain Proof */}
              <div className="p-3 rounded-lg bg-slate-900 text-slate-200 space-y-2 text-[11px] font-mono">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-sans font-bold">
                  <span>256-Bit Hash Chain Proof</span>
                  <span className="text-emerald-400">Immutable · Append-Only</span>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Previous Entry Hash</div>
                  <div className="break-all text-slate-300 mt-0.5">
                    {selectedLog.previousHash || 'Not chained'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Sealed Entry Hash</div>
                  <div className="break-all text-emerald-400 font-semibold mt-0.5">
                    {selectedLog.entryHash || 'Not sealed'}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
