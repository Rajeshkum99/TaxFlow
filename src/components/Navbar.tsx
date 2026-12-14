import React, { useState } from 'react';
import { 
  Building2, 
  Users, 
  RefreshCw, 
  Sparkles, 
  ChevronDown, 
  CheckCircle2, 
  FileText,
  Calculator,
  Receipt,
  Scale,
  Newspaper,
  LayoutDashboard,
  Plus,
  Search,
  Activity,
  Bell,
  Download,
  Terminal,
  Clock,
  Code2,
  Smartphone,
  Mail
} from 'lucide-react';
import { ClientCompany, UserProfile, UserRole } from '../types';

interface NavbarProps {
  companies: ClientCompany[];
  activeCompany: ClientCompany;
  onSelectCompany: (company: ClientCompany) => void;
  onAddCompany: () => void;
  users: UserProfile[];
  activeUser: UserProfile;
  onSelectUser: (user: UserProfile) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isSyncing: boolean;
  lastSynced: string | null;
  onForceSync: () => void;
  onOpenAdvisor: () => void;
  onOpenTeamSync: () => void;
  onOpenInstallModal: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  companies,
  activeCompany,
  onSelectCompany,
  onAddCompany,
  users,
  activeUser,
  onSelectUser,
  activeTab,
  setActiveTab,
  isSyncing,
  lastSynced,
  onForceSync,
  onOpenAdvisor,
  onOpenTeamSync,
  onOpenInstallModal,
  searchQuery = '',
  onSearchChange
}) => {
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin_ca':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">CA / Partner</span>;
      case 'tax_auditor':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">Auditor</span>;
      case 'accountant':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">Accountant</span>;
      case 'client_viewer':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">Client</span>;
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'accounting', label: 'Accounting & Vouchers', icon: Receipt },
    { id: 'payroll', label: 'Payroll & Attendance', icon: Clock },
    { id: 'gst', label: 'GST Returns (1 & 3B)', icon: FileText },
    { id: 'incometax', label: 'Income Tax (Old vs New)', icon: Calculator },
    { id: 'tds', label: 'TDS / TCS Filings', icon: Scale },
    { id: 'gmail', label: 'Gmail & Tax Dispatch', icon: Mail },
    { id: 'govtreleases', label: 'Govt Gazette & Circulars', icon: Newspaper },
    { id: 'api', label: 'API & ERP Integration', icon: Code2 }
  ];

  return (
    <header className="bg-slate-900 text-slate-100 border-b border-slate-800 sticky top-0 z-40 shrink-0" id="app-header">
      {/* Primary High Density Header */}
      <div className="px-4 sm:px-6 h-12 flex items-center justify-between border-b border-slate-800/80">
        
        {/* Left: Brand + Quick Search */}
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 bg-indigo-500 rounded flex items-center justify-center font-bold text-white text-xs shadow-xs">
              Tx
            </div>
            <span className="text-white font-bold text-sm tracking-tight">TaxFlow Pro</span>
            <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-400 border border-slate-700">
              AY 2026-27
            </span>
          </div>

          <div className="h-5 w-px bg-slate-800 hidden md:block"></div>

          {/* Quick Search */}
          <div className="relative w-48 sm:w-64 max-w-xs hidden md:block">
            <div className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-3.5 h-3.5" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
              placeholder="Search clients or PAN..."
              className="bg-slate-800/80 border border-slate-700/60 text-slate-200 placeholder-slate-400 text-xs rounded py-1 pl-8 pr-3 w-full focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition"
            />
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <span className="bg-emerald-950/80 border border-emerald-800/60 text-emerald-400 px-2 py-0.5 rounded text-[10px] font-bold tracking-tight">
              SYNC ACTIVE
            </span>
            <span className="bg-indigo-950/80 border border-indigo-800/60 text-indigo-300 px-2 py-0.5 rounded text-[10px] font-bold tracking-tight">
              V.2.4.1
            </span>
          </div>
        </div>

        {/* Center/Right: Client Company Selector & User / Tools */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          
          {/* Govt Server Status */}
          <div className="hidden xl:flex flex-col items-end mr-1 text-right">
            <span className="text-[9px] text-slate-400 font-mono tracking-tighter uppercase leading-tight">GOVT SERVER STATUS</span>
            <span className="text-[10px] text-emerald-400 font-bold leading-tight flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> ONLINE
            </span>
          </div>

          <div className="h-5 w-px bg-slate-800 hidden xl:block"></div>

          {/* Active Company Selector */}
          <div className="relative">
            <button
              id="company-switcher-btn"
              onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
              className="flex items-center gap-2 px-2.5 py-1 bg-slate-800 hover:bg-slate-750 rounded border border-slate-700 text-xs font-medium transition text-left"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <div className="max-w-[140px] sm:max-w-[180px] truncate">
                <div className="font-semibold text-slate-100 text-xs truncate leading-tight">{activeCompany.name}</div>
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0 ml-0.5" />
            </button>

            {showCompanyDropdown && (
              <div className="absolute right-0 mt-1.5 w-72 bg-slate-850 rounded-lg shadow-xl border border-slate-700 py-1.5 z-50 divide-y divide-slate-750">
                <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Select Client Entity
                </div>
                <div className="max-h-56 overflow-y-auto py-1">
                  {companies.map(c => (
                    <button
                      key={c.id}
                      onClick={() => {
                        onSelectCompany(c);
                        setShowCompanyDropdown(false);
                      }}
                      className={`w-full text-left px-3 py-2 hover:bg-slate-750 transition flex items-start justify-between ${
                        c.id === activeCompany.id ? 'bg-indigo-950/50 text-indigo-300' : 'text-slate-200'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-xs text-slate-100">{c.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">GSTIN: {c.gstin}</div>
                        <div className="text-[10px] text-slate-500">{c.constitution} • {c.state}</div>
                      </div>
                      {c.id === activeCompany.id && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 mt-1 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="p-1.5">
                  <button
                    onClick={() => {
                      setShowCompanyDropdown(false);
                      onAddCompany();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1 px-2.5 rounded text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                  >
                    <Plus className="w-3 h-3" />
                    Add Client Entity
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Install App Button */}
          <button
            id="install-pwa-app-btn"
            onClick={onOpenInstallModal}
            title="Install TaxFlow Pro App on Windows PC or Android Tablet/Phone"
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-750 text-indigo-300 hover:text-white font-semibold text-[11px] border border-indigo-500/40 shadow-xs transition"
          >
            <Download className="w-3 h-3 text-indigo-400" />
            <span className="hidden sm:inline">Install App</span>
          </button>

          {/* Sync Trigger Button */}
          <button
            id="cloud-sync-status-btn"
            onClick={onForceSync}
            title={lastSynced ? `Last Synced: ${new Date(lastSynced).toLocaleTimeString()}` : 'Sync with cloud'}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 border border-slate-700 text-[11px] text-slate-300 transition"
          >
            <RefreshCw className={`w-3 h-3 text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">{isSyncing ? 'Syncing...' : 'Sync'}</span>
          </button>

          {/* AI Tax Advisor Button */}
          <button
            id="ai-tax-advisor-btn"
            onClick={onOpenAdvisor}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[11px] shadow-xs transition"
          >
            <Sparkles className="w-3 h-3" />
            <span className="hidden sm:inline">AI Copilot</span>
          </button>

          {/* User Profile Selector */}
          <div className="relative">
            <button
              id="user-profile-switcher-btn"
              onClick={() => setShowUserDropdown(!showUserDropdown)}
              className="flex items-center gap-1.5 p-1 rounded hover:bg-slate-800 transition border border-slate-700/80"
            >
              <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold text-white">
                {activeUser.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showUserDropdown && (
              <div className="absolute right-0 mt-1.5 w-64 bg-slate-850 rounded-lg shadow-xl border border-slate-700 py-1.5 z-50 divide-y divide-slate-750">
                <div className="px-3 py-2">
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-tight">Active User</div>
                  <div className="font-bold text-xs text-slate-100">{activeUser.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono truncate">{activeUser.email}</div>
                  <div className="mt-1 flex items-center gap-1.5">
                    {getRoleBadge(activeUser.role)}
                    {activeUser.membershipNo && (
                      <span className="text-[10px] text-slate-400 font-mono">{activeUser.membershipNo}</span>
                    )}
                  </div>
                </div>

                <div className="py-1">
                  <div className="px-3 py-0.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                    Switch User
                  </div>
                  {users.map(u => (
                    <button
                      key={u.id}
                      onClick={() => {
                        onSelectUser(u);
                        setShowUserDropdown(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-slate-750 transition flex items-center justify-between text-xs ${
                        u.id === activeUser.id ? 'bg-indigo-950/40 text-indigo-300' : 'text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-[9px] font-bold text-white">
                          {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-xs text-slate-200">{u.name}</div>
                          <div className="text-[9px] text-slate-400 capitalize">{u.role.replace('_', ' ')}</div>
                        </div>
                      </div>
                      {u.id === activeUser.id && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="p-1.5">
                  <button
                    onClick={() => {
                      setShowUserDropdown(false);
                      onOpenTeamSync();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1 px-2 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                  >
                    <Users className="w-3 h-3" />
                    Multi-User Sync
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* High Density Sub-Navigation Strip */}
      <div className="bg-slate-950 px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-1 scrollbar-none border-t border-slate-800/40">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`nav-tab-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};

