import React, { useState } from 'react';
import { 
  Users, 
  RefreshCw, 
  ShieldCheck, 
  UserPlus, 
  CheckCircle2, 
  X, 
  Clock, 
  Lock,
  Globe,
  Radio,
  FileDown,
  FileSpreadsheet
} from 'lucide-react';
import { UserProfile, UserRole, AuditLog, ClientCompany } from '../types';
import { exportAuditLogsPDF, exportAuditLogsCSV } from '../services/exportService';

interface MultiUserSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: UserProfile[];
  activeUser: UserProfile;
  auditLogs: AuditLog[];
  company: ClientCompany;
  isSyncing: boolean;
  lastSynced: string | null;
  onForceSync: () => void;
  onAddUser: (user: UserProfile) => void;
}

export const MultiUserSyncModal: React.FC<MultiUserSyncModalProps> = ({
  isOpen,
  onClose,
  users,
  activeUser,
  auditLogs,
  company,
  isSyncing,
  lastSynced,
  onForceSync,
  onAddUser
}) => {
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('tax_auditor');
  const [membershipNo, setMembershipNo] = useState('');

  if (!isOpen) return null;

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName || !newUserEmail) return;

    const created: UserProfile = {
      id: 'usr-' + Date.now(),
      name: newUserName,
      email: newUserEmail,
      role: newUserRole,
      membershipNo: newUserRole === 'admin_ca' || newUserRole === 'tax_auditor' ? membershipNo || 'FCA-59841' : undefined,
      avatar: `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80`
    };

    onAddUser(created);
    setNewUserName('');
    setNewUserEmail('');
    setMembershipNo('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Users className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Multi-User Collaboration & Cloud Sync</h3>
              <p className="text-[11px] text-slate-400">Role-based Access Control (RBAC) & Real-Time Sync Hub</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs flex-1">
          
          {/* Cloud Sync Status Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Cloud Data Replication</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Live
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Last Synced: {lastSynced ? new Date(lastSynced).toLocaleString() : 'Just now'}
                </div>
              </div>
            </div>

            <button
              onClick={onForceSync}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-xs transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Cloud Now'}</span>
            </button>
          </div>

          {/* Active Collaborators */}
          <div className="space-y-3">
            <h4 className="font-bold uppercase text-slate-400 text-[11px]">Active Team Members & Roles</h4>
            
            <div className="space-y-2">
              {users.map(u => (
                <div
                  key={u.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-850 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <img src={u.avatar} alt={u.name} className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-400" />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{u.name}</span>
                        {u.id === activeUser.id && (
                          <span className="text-[10px] text-indigo-500 font-semibold">(You)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{u.email} {u.membershipNo && `• ${u.membershipNo}`}</div>
                    </div>
                  </div>

                  <span className="px-2.5 py-1 rounded text-[11px] font-semibold capitalize bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {u.role.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Invite New Team Member Form */}
          <form onSubmit={handleCreateUser} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-indigo-500" />
              <span>Invite Team Member / Auditor</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="CA Priya Nair"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="priya@auditfirm.in"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">Assigned Role</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="admin_ca">Partner / CA (Full Authority)</option>
                  <option value="tax_auditor">Tax Auditor (Audit & Filing Review)</option>
                  <option value="accountant">Accountant (Vouchers & Ledgers)</option>
                  <option value="client_viewer">Client Viewer (Read-only)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1 font-semibold">ICAI / Membership # (Optional)</label>
                <input
                  type="text"
                  placeholder="ICAI-68924"
                  value={membershipNo}
                  onChange={(e) => setMembershipNo(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-xs"
              >
                Send Invite & Grant Access
              </button>
            </div>
          </form>

          {/* Audit Logs & Export */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold uppercase text-slate-400 text-[11px]">System Audit Trail & Security Logs</h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Chronological history of all financial & tax filings actions</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportAuditLogsPDF(auditLogs, company)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold transition"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportAuditLogsCSV(auditLogs, company)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-850">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-2.5 flex items-center justify-between text-[11px]">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{log.action}</div>
                    <div className="text-[10px] text-slate-400">
                      User: <span className="font-medium text-slate-600 dark:text-slate-300">{log.userName}</span> ({(log.userRole || 'user').replace('_', ' ')})
                    </div>
                  </div>
                  <div className="text-right text-[10px] font-mono text-slate-400">
                    <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                    <div>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
