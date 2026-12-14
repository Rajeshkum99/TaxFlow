import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Users,
  RefreshCw,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  FileText,
  Calculator,
  Receipt,
  Scale,
  Newspaper,
  LayoutDashboard,
  Plus,
  Search,
  Download,
  Clock,
  Code2,
  Mail,
  ShieldCheck,
  Palette,
  Sun,
  Moon,
  Truck,
  Landmark,
  ArrowRightLeft,
  QrCode,
  Calendar,
  Flame,
  Zap
} from 'lucide-react';
import { ClientCompany, UserProfile, UserRole, TaxPeriodConfig, TAX_PERIODS } from '../types';
import { APP_THEMES, AppThemeId } from '../services/themeService';
import { normalizeConstitution } from '../services/entityService';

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
  activeTheme: AppThemeId;
  onSelectTheme: (themeId: AppThemeId) => void;
  isSyncing: boolean;
  lastSynced: string | null;
  onForceSync: () => void;
  onOpenAdvisor: () => void;
  onOpenTeamSync: () => void;
  onOpenInstallModal: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  activePeriod?: TaxPeriodConfig;
  onSelectPeriod?: (period: TaxPeriodConfig) => void;
}

const THEME_SWATCH_CLASSES: Record<AppThemeId, string> = {
  light: 'bg-slate-100 border-indigo-600',
  dark: 'bg-slate-950 border-indigo-400',
  indigo_dark: 'bg-indigo-950 border-violet-400',
  emerald_light: 'bg-emerald-50 border-emerald-600'
};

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
  activeTheme,
  onSelectTheme,
  isSyncing,
  lastSynced,
  onForceSync,
  onOpenAdvisor,
  onOpenTeamSync,
  onOpenInstallModal,
  searchQuery = '',
  onSearchChange,
  activePeriod = TAX_PERIODS[0],
  onSelectPeriod
}) => {
  const [openMenu, setOpenMenu] = useState<'company' | 'user' | 'theme' | 'period' | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const subNavRef = useRef<HTMLDivElement>(null);

  const scrollSubNav = (direction: 'left' | 'right') => {
    if (subNavRef.current) {
      subNavRef.current.scrollBy({
        left: direction === 'left' ? -260 : 260,
        behavior: 'smooth'
      });
    }
  };

  // Close open dropdowns on outside click or Escape
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const currentThemeMeta = APP_THEMES.find((t) => t.id === activeTheme) || APP_THEMES[0];

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin_ca':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-950 text-amber-300 border border-amber-800/60">CA / Partner</span>;
      case 'tax_auditor':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-purple-950 text-purple-300 border border-purple-800/60">Auditor</span>;
      case 'accountant':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-blue-950 text-blue-300 border border-blue-800/60">Accountant</span>;
      case 'client_viewer':
        return <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-slate-800 text-slate-300 border border-slate-700">Client</span>;
    }
  };

  const getConstitutionBadge = (rawConstitution: string) => {
    const norm = normalizeConstitution(rawConstitution);
    switch (norm) {
      case 'Domestic Company':
        return <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-indigo-950 text-indigo-300 border border-indigo-800/80">Company</span>;
      case 'Partnership Firm':
        return <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-amber-950 text-amber-300 border border-amber-800/80">Partnership</span>;
      case 'LLP':
        return <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-purple-950 text-purple-300 border border-purple-800/80">LLP</span>;
      case 'Proprietorship':
        return <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-emerald-950 text-emerald-300 border border-emerald-800/80">Proprietor</span>;
    }
  };

  // Colorful, visually distinctive navigation configuration
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      tag: 'Overview',
      icon: LayoutDashboard,
      activeBg: 'bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600',
      activeGlow: 'shadow-sky-500/30',
      activeBorder: 'border-sky-300/70',
      iconColor: 'text-sky-400 group-hover:text-sky-300',
      iconChipBg: 'bg-sky-500/15 group-hover:bg-sky-500/25 border border-sky-500/30',
      inactiveTagBg: 'bg-sky-950/70 text-sky-300 border border-sky-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-sky-500/40'
    },
    {
      id: 'accounting',
      label: 'Accounting & Vouchers',
      tag: 'Ledger & JV',
      icon: Receipt,
      activeBg: 'bg-gradient-to-r from-emerald-600 via-teal-600 to-green-600',
      activeGlow: 'shadow-emerald-500/30',
      activeBorder: 'border-emerald-300/70',
      iconColor: 'text-emerald-400 group-hover:text-emerald-300',
      iconChipBg: 'bg-emerald-500/15 group-hover:bg-emerald-500/25 border border-emerald-500/30',
      inactiveTagBg: 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-emerald-500/40'
    },
    {
      id: 'fixedassets',
      label: 'Fixed Assets (FAR)',
      tag: 'Sch II & 3CD',
      icon: Landmark,
      activeBg: 'bg-gradient-to-r from-amber-600 via-yellow-600 to-orange-600',
      activeGlow: 'shadow-amber-500/30',
      activeBorder: 'border-amber-300/70',
      iconColor: 'text-amber-400 group-hover:text-amber-300',
      iconChipBg: 'bg-amber-500/15 group-hover:bg-amber-500/25 border border-amber-500/30',
      inactiveTagBg: 'bg-amber-950/70 text-amber-300 border border-amber-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-amber-500/40'
    },
    {
      id: 'brs',
      label: 'Bank Reconciliation (BRS)',
      tag: 'Multi-Bank',
      icon: ArrowRightLeft,
      activeBg: 'bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600',
      activeGlow: 'shadow-cyan-500/30',
      activeBorder: 'border-cyan-300/70',
      iconColor: 'text-cyan-400 group-hover:text-cyan-300',
      iconChipBg: 'bg-cyan-500/15 group-hover:bg-cyan-500/25 border border-cyan-500/30',
      inactiveTagBg: 'bg-cyan-950/70 text-cyan-300 border border-cyan-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-cyan-500/40'
    },
    {
      id: 'payroll',
      label: 'Payroll & Attendance',
      tag: 'EPF • ESIC',
      icon: Clock,
      activeBg: 'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600',
      activeGlow: 'shadow-violet-500/30',
      activeBorder: 'border-violet-300/70',
      iconColor: 'text-purple-400 group-hover:text-purple-300',
      iconChipBg: 'bg-purple-500/15 group-hover:bg-purple-500/25 border border-purple-500/30',
      inactiveTagBg: 'bg-purple-950/70 text-purple-300 border border-purple-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-purple-500/40'
    },
    {
      id: 'gst',
      label: 'GST Returns (1 & 3B)',
      tag: '2B Auto-Recon',
      icon: FileText,
      activeBg: 'bg-gradient-to-r from-rose-600 via-pink-600 to-red-600',
      activeGlow: 'shadow-rose-500/30',
      activeBorder: 'border-rose-300/70',
      iconColor: 'text-rose-400 group-hover:text-rose-300',
      iconChipBg: 'bg-rose-500/15 group-hover:bg-rose-500/25 border border-rose-500/30',
      inactiveTagBg: 'bg-rose-950/70 text-rose-300 border border-rose-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-rose-500/40'
    },
    {
      id: 'ewaybill',
      label: 'E-Way Bill (EWB-01)',
      tag: 'Part-A & B',
      icon: Truck,
      activeBg: 'bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600',
      activeGlow: 'shadow-orange-500/30',
      activeBorder: 'border-orange-300/70',
      iconColor: 'text-orange-400 group-hover:text-orange-300',
      iconChipBg: 'bg-orange-500/15 group-hover:bg-orange-500/25 border border-orange-500/30',
      inactiveTagBg: 'bg-orange-950/70 text-orange-300 border border-orange-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-orange-500/40'
    },
    {
      id: 'einvoicing',
      label: 'E-Invoicing & IRN',
      tag: 'B2B QR Code',
      icon: QrCode,
      activeBg: 'bg-gradient-to-r from-fuchsia-600 via-pink-600 to-purple-600',
      activeGlow: 'shadow-fuchsia-500/30',
      activeBorder: 'border-fuchsia-300/70',
      iconColor: 'text-fuchsia-400 group-hover:text-fuchsia-300',
      iconChipBg: 'bg-fuchsia-500/15 group-hover:bg-fuchsia-500/25 border border-fuchsia-500/30',
      inactiveTagBg: 'bg-fuchsia-950/70 text-fuchsia-300 border border-fuchsia-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-fuchsia-500/40'
    },
    {
      id: 'incometax',
      label: 'Income Tax & Slabs',
      tag: '4 Entities & MAT',
      icon: Calculator,
      activeBg: 'bg-gradient-to-r from-red-600 via-rose-600 to-orange-600',
      activeGlow: 'shadow-red-500/30',
      activeBorder: 'border-red-300/70',
      iconColor: 'text-red-400 group-hover:text-red-300',
      iconChipBg: 'bg-red-500/15 group-hover:bg-red-500/25 border border-red-500/30',
      inactiveTagBg: 'bg-red-950/70 text-red-300 border border-red-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-red-500/40'
    },
    {
      id: 'tds',
      label: 'TDS / TCS Filings',
      tag: '26Q • 24Q • 27Q',
      icon: Scale,
      activeBg: 'bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600',
      activeGlow: 'shadow-teal-500/30',
      activeBorder: 'border-teal-300/70',
      iconColor: 'text-teal-400 group-hover:text-teal-300',
      iconChipBg: 'bg-teal-500/15 group-hover:bg-teal-500/25 border border-teal-500/30',
      inactiveTagBg: 'bg-teal-950/70 text-teal-300 border border-teal-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-teal-500/40'
    },
    {
      id: 'statutoryupdates',
      label: 'Statutory Updates & Masters',
      tag: 'IT • TDS • GST • ROC • ESIC',
      icon: Flame,
      activeBg: 'bg-gradient-to-r from-amber-500 via-orange-500 to-red-500',
      activeGlow: 'shadow-amber-500/40',
      activeBorder: 'border-amber-300',
      iconColor: 'text-amber-300 group-hover:text-amber-200',
      iconChipBg: 'bg-gradient-to-br from-amber-500/25 to-orange-500/35 border border-amber-400/50',
      inactiveTagBg: 'bg-gradient-to-r from-amber-950/90 to-orange-950/90 text-amber-300 border border-amber-600/50',
      inactiveHover: 'hover:bg-amber-950/40 hover:border-amber-400/50',
      isHot: true
    },
    {
      id: 'gmail',
      label: 'Gmail & Tax Dispatch',
      tag: 'Direct Dispatch',
      icon: Mail,
      activeBg: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-600',
      activeGlow: 'shadow-blue-500/30',
      activeBorder: 'border-blue-300/70',
      iconColor: 'text-blue-400 group-hover:text-blue-300',
      iconChipBg: 'bg-blue-500/15 group-hover:bg-blue-500/25 border border-blue-500/30',
      inactiveTagBg: 'bg-blue-950/70 text-blue-300 border border-blue-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-blue-500/40'
    },
    {
      id: 'audittrail',
      label: 'Audit Trail (MCA)',
      tag: 'Sec 143(3)',
      icon: ShieldCheck,
      activeBg: 'bg-gradient-to-r from-slate-600 via-zinc-700 to-slate-800',
      activeGlow: 'shadow-slate-500/30',
      activeBorder: 'border-slate-400/70',
      iconColor: 'text-slate-300 group-hover:text-white',
      iconChipBg: 'bg-slate-700/30 group-hover:bg-slate-700/50 border border-slate-600/40',
      inactiveTagBg: 'bg-slate-800/80 text-slate-300 border border-slate-700',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-slate-500/40'
    },
    {
      id: 'api',
      label: 'API & ERP Integration',
      tag: 'Webhooks & Sync',
      icon: Code2,
      activeBg: 'bg-gradient-to-r from-cyan-600 via-teal-700 to-emerald-700',
      activeGlow: 'shadow-cyan-500/30',
      activeBorder: 'border-cyan-300/70',
      iconColor: 'text-cyan-400 group-hover:text-cyan-300',
      iconChipBg: 'bg-cyan-500/15 group-hover:bg-cyan-500/25 border border-cyan-500/30',
      inactiveTagBg: 'bg-cyan-950/70 text-cyan-300 border border-cyan-800/60',
      inactiveHover: 'hover:bg-slate-800/90 hover:border-cyan-500/40'
    }
  ];

  return (
    <header
      ref={headerRef}
      className="tf-header-bar text-slate-100 border-b border-slate-800 sticky top-0 z-40 shrink-0 shadow-md"
      id="app-header"
    >
      {/* Primary High Density Header (z-30 ensures dropdowns stay above sub-nav bar) */}
      <div className="relative z-30 px-3 sm:px-6 h-12 flex items-center justify-between gap-2 border-b border-slate-800/80">
        
        {/* Left: Brand + Period Dropdown + Quick Search */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded flex items-center justify-center font-bold text-white text-xs shadow-xs">
              Tx
            </div>
            <span className="text-white font-bold text-sm tracking-tight hidden xs:inline">TaxFlow Pro</span>
          </div>

          {/* Interactive AY / FY / TY Selector Dropdown */}
          <div className="relative shrink-0">
            <button
              id="tax-period-switcher-btn"
              type="button"
              onClick={() => setOpenMenu(openMenu === 'period' ? null : 'period')}
              title={`Active Tax Period: AY ${activePeriod.ay} • FY ${activePeriod.fy} (${activePeriod.status})`}
              className="flex items-center gap-1.5 px-2 py-1 bg-gradient-to-r from-slate-900 to-indigo-950 hover:from-slate-850 hover:to-indigo-900 rounded-md border border-indigo-500/50 text-xs font-semibold text-slate-100 shadow-xs transition"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <div className="flex items-center gap-1">
                <span className="text-amber-400 font-bold tracking-tight text-[11px]">AY {activePeriod.ay}</span>
                <span className="text-slate-400 text-[10px] hidden sm:inline">&bull; FY {activePeriod.fy}</span>
                <span className={`px-1 py-0.2 rounded text-[8px] font-bold uppercase tracking-wider hidden md:inline ${
                  activePeriod.status === 'Current'
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                    : activePeriod.status === 'Upcoming'
                    ? 'bg-purple-950 text-purple-400 border border-purple-800'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}>
                  {activePeriod.status}
                </span>
              </div>
              <ChevronDown className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${openMenu === 'period' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'period' && (
              <div className="absolute left-0 mt-2 w-80 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 ring-1 ring-black/50 py-1.5 z-50 divide-y divide-slate-800">
                <div className="px-3 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">
                      Tax Period (AY / FY / TY)
                    </span>
                  </div>
                  <span className="text-[9px] text-amber-400 font-semibold">CBDT Tax Year Rules</span>
                </div>

                <div className="p-1 space-y-1">
                  {TAX_PERIODS.map((period) => {
                    const isSelected = activePeriod.ay === period.ay && activePeriod.fy === period.fy;
                    return (
                      <button
                        key={period.label}
                        type="button"
                        onClick={() => {
                          if (onSelectPeriod) onSelectPeriod(period);
                          setOpenMenu(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-lg transition flex items-start justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-gradient-to-r from-indigo-950 via-indigo-900/90 to-purple-950/80 border border-indigo-600/80 text-white'
                            : 'hover:bg-slate-800/80 text-slate-300 border border-transparent'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-white">
                              AY {period.ay} &bull; FY {period.fy}
                            </span>
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                              period.status === 'Current'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : period.status === 'Upcoming'
                                ? 'bg-purple-950 text-purple-300 border border-purple-800'
                                : period.status === 'Previous'
                                ? 'bg-blue-950 text-blue-300 border border-blue-800'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}>
                              {period.status}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{period.description}</div>
                          <div className="text-[9px] text-slate-400 font-mono mt-1">
                            {period.startDate} to {period.endDate} &bull; {period.ty}
                          </div>
                        </div>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="h-5 w-px bg-slate-800 hidden md:block"></div>

          {/* Quick Search */}
          <div className="relative w-44 sm:w-56 max-w-xs hidden md:block">
            <div className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-3.5 h-3.5" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
              placeholder="Search clients or PAN..."
              className="bg-slate-800 border border-slate-700 text-slate-100 placeholder-slate-400 text-xs rounded py-1 pl-8 pr-3 w-full focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition"
            />
          </div>

          <div className="hidden xl:flex items-center gap-2">
            <span className="bg-emerald-950 border border-emerald-800 text-emerald-400 px-2 py-0.5 rounded text-[10px] font-bold tracking-tight">
              SYNC ACTIVE
            </span>
            <span className="bg-indigo-950 border border-indigo-800 text-indigo-300 px-2 py-0.5 rounded text-[10px] font-bold tracking-tight">
              V.2.4.1
            </span>
          </div>
        </div>

        {/* Center/Right: Client Company Selector, Theme Switcher, & User / Tools */}
        <div className="flex items-center gap-2 shrink-0">
          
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
              type="button"
              onClick={() => setOpenMenu(openMenu === 'company' ? null : 'company')}
              className="flex items-center gap-2 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded border border-slate-700 text-xs font-medium transition text-left"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <div className="max-w-[120px] sm:max-w-[170px] truncate flex items-center gap-1.5">
                <span className="font-semibold text-slate-100 text-xs truncate leading-tight">{activeCompany.name}</span>
                {getConstitutionBadge(activeCompany.constitution)}
              </div>
              <ChevronDown className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${openMenu === 'company' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'company' && (
              <div className="absolute right-0 mt-2 w-80 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 ring-1 ring-black/40 py-1.5 z-50 divide-y divide-slate-800">
                <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Select Client Entity</span>
                  <span className="text-[9px] text-slate-500 font-normal">4 Constitutions Supported</span>
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {companies.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCompany(c);
                        setOpenMenu(null);
                      }}
                      className={`w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-start justify-between gap-2 ${
                        c.id === activeCompany.id ? 'bg-indigo-950/80 text-indigo-200' : 'text-slate-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-xs text-white truncate">{c.name}</span>
                          {getConstitutionBadge(c.constitution)}
                        </div>
                        <div className="text-[11px] text-slate-300 font-mono">GSTIN: {c.gstin}</div>
                        <div className="text-[10px] text-slate-400">{c.constitution} &bull; {c.state}</div>
                      </div>
                      {c.id === activeCompany.id && (
                        <CheckCircle2 className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onAddCompany();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Client Entity
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Theme Picker Selector */}
          <div className="relative">
            <button
              id="theme-switcher-btn"
              type="button"
              onClick={() => setOpenMenu(openMenu === 'theme' ? null : 'theme')}
              title={`Active Theme: ${currentThemeMeta.name}`}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition"
            >
              {currentThemeMeta.isDark ? (
                <Moon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span className="hidden lg:inline">{currentThemeMeta.name}</span>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${openMenu === 'theme' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'theme' && (
              <div className="absolute right-0 mt-2 w-64 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 ring-1 ring-black/40 py-1.5 z-50 divide-y divide-slate-800">
                <div className="px-3 py-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Palette className="w-3 h-3 text-indigo-400" />
                    Workspace Theme
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    {currentThemeMeta.isDark ? 'Dark' : 'Light'}
                  </span>
                </div>
                <div className="p-1.5 space-y-1">
                  {APP_THEMES.map((theme) => {
                    const isSelected = theme.id === activeTheme;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          onSelectTheme(theme.id);
                          setOpenMenu(null);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-indigo-950/90 border border-indigo-700/80 text-white'
                            : 'hover:bg-slate-800 text-slate-200 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-5 h-5 rounded-full border-2 shrink-0 ${THEME_SWATCH_CLASSES[theme.id]}`}
                          />
                          <div>
                            <div className="text-xs font-bold leading-tight">{theme.name}</div>
                            <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{theme.subtitle}</div>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Install App Button */}
          <button
            id="install-pwa-app-btn"
            type="button"
            onClick={onOpenInstallModal}
            title="Install TaxFlow Pro App on Windows PC or Android Tablet/Phone"
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white font-semibold text-[11px] border border-indigo-500/40 shadow-xs transition"
          >
            <Download className="w-3 h-3 text-indigo-400" />
            <span className="hidden xl:inline">Install App</span>
          </button>

          {/* Sync Trigger Button */}
          <button
            id="cloud-sync-status-btn"
            type="button"
            onClick={onForceSync}
            title={lastSynced ? `Last Synced: ${new Date(lastSynced).toLocaleTimeString()}` : 'Sync with cloud'}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 transition"
          >
            <RefreshCw className={`w-3 h-3 text-emerald-400 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">{isSyncing ? 'Syncing...' : 'Sync'}</span>
          </button>

          {/* AI Tax Advisor Button */}
          <button
            id="ai-tax-advisor-btn"
            type="button"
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
              type="button"
              onClick={() => setOpenMenu(openMenu === 'user' ? null : 'user')}
              className="flex items-center gap-1.5 p-1 rounded bg-slate-800 hover:bg-slate-700 transition border border-slate-700"
            >
              <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-[10px] font-bold text-white">
                {activeUser.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${openMenu === 'user' ? 'rotate-180' : ''}`} />
            </button>

            {openMenu === 'user' && (
              <div className="absolute right-0 mt-2 w-72 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 ring-1 ring-black/40 py-1.5 z-50 divide-y divide-slate-800">
                <div className="px-3 py-2.5">
                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-tight">Active User</div>
                  <div className="font-bold text-xs text-white mt-0.5">{activeUser.name}</div>
                  <div className="text-[11px] text-slate-300 font-mono truncate">{activeUser.email}</div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {getRoleBadge(activeUser.role)}
                    {activeUser.membershipNo && (
                      <span className="text-[10px] text-slate-400 font-mono">{activeUser.membershipNo}</span>
                    )}
                  </div>
                </div>

                <div className="py-1">
                  <div className="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                    Switch User
                  </div>
                  {users.map(u => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        onSelectUser(u);
                        setOpenMenu(null);
                      }}
                      className={`w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-center justify-between text-xs ${
                        u.id === activeUser.id ? 'bg-indigo-950/80 text-indigo-200' : 'text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-[9px] font-bold text-white shrink-0">
                          {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-white truncate">{u.name}</div>
                          <div className="text-[10px] text-slate-400 capitalize">{u.role.replace('_', ' ')}</div>
                        </div>
                      </div>
                      {u.id === activeUser.id && (
                        <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenTeamSync();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Multi-User Sync
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* High Density Colorful Sub-Navigation Strip */}
      <div className="relative border-t border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
        {/* Scroll Left Button */}
        <button
          type="button"
          onClick={() => scrollSubNav('left')}
          aria-label="Scroll Navigation Left"
          title="Scroll tabs left"
          className="hidden md:flex absolute left-0 top-0 bottom-0 z-20 w-8 items-center justify-center bg-gradient-to-r from-slate-950 via-slate-950/90 to-transparent text-slate-400 hover:text-white transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Scrollable Nav Strip */}
        <div
          ref={subNavRef}
          className="tf-subnav-bar px-3 sm:px-8 flex items-center gap-2 overflow-x-auto py-1.5 scrollbar-none scroll-smooth"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-tab-${item.id}`}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`group relative flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-200 shrink-0 cursor-pointer ${
                  isActive
                    ? `${item.activeBg} text-white shadow-lg ${item.activeGlow} ${item.activeBorder} border font-bold scale-[1.02]`
                    : `bg-slate-900/90 text-slate-300 border border-slate-800 ${item.inactiveHover} hover:text-white`
                }`}
              >
                {/* Dedicated Icon Chip with vivid color */}
                <span
                  className={`w-6 h-6 rounded-md flex items-center justify-center transition-transform duration-200 group-hover:scale-110 shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white shadow-xs'
                      : `${item.iconChipBg} ${item.iconColor}`
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>

                {/* Tab Heading Label */}
                <span className="tracking-tight text-[12px]">{item.label}</span>

                {/* Thematic Sub-tag Badge */}
                {item.tag && (
                  <span
                    className={`hidden sm:inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold tracking-tight uppercase transition-colors ${
                      isActive
                        ? 'bg-white/25 text-white shadow-2xs'
                        : item.inactiveTagBg
                    }`}
                  >
                    {item.tag}
                  </span>
                )}

                {/* Live Ping indicator for Hot / Updates tab */}
                {item.isHot && (
                  <span className="relative flex h-2 w-2 ml-0.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                  </span>
                )}

                {/* Subtle active highlight bar at bottom */}
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-white rounded-full shadow-xs"></span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scroll Right Button */}
        <button
          type="button"
          onClick={() => scrollSubNav('right')}
          aria-label="Scroll Navigation Right"
          title="Scroll tabs right"
          className="hidden md:flex absolute right-0 top-0 bottom-0 z-20 w-8 items-center justify-center bg-gradient-to-l from-slate-950 via-slate-950/90 to-transparent text-slate-400 hover:text-white transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
