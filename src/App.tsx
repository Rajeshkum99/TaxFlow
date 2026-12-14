import React, { useState, useEffect } from 'react';
import { 
  storage, 
  performCloudSync, 
  onDataChange 
} from './services/storage';
import { 
  ClientCompany, 
  Voucher, 
  TDSRecord, 
  AccountLedger, 
  GovtCircular, 
  ComplianceDeadline, 
  AuditLog, 
  UserProfile,
  Employee,
  AttendanceRecord,
  APIKey,
  WebhookConfig,
  BiometricDeviceConfig,
  PayrollRun,
  TDSChallan281,
  GSTR2BEntry,
  ReconciliationResolution,
  EWayBill,
  FixedAsset,
  FixedAssetScheduleReport,
  BankStatementEntry,
  EInvoiceRecord,
  TaxPeriodConfig,
  TAX_PERIODS
} from './types';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { AccountingModule } from './components/AccountingModule';
import { GSTModule } from './components/GSTModule';
import { IncomeTaxModule } from './components/IncomeTaxModule';
import { TDSModule } from './components/TDSModule';
import { GovtReleasesModule } from './components/GovtReleasesModule';
import { StatutoryMasterHub } from './components/StatutoryMasterHub';
import { PayrollModule } from './components/PayrollModule';
import { APIIntegrationModule } from './components/APIIntegrationModule';
import { GmailModule } from './components/GmailModule';
import { InstallAppModal } from './components/InstallAppModal';
import { AITaxAdvisorModal } from './components/AITaxAdvisorModal';
import { MultiUserSyncModal } from './components/MultiUserSyncModal';
import { AddCompanyModal } from './components/AddCompanyModal';
import { AuditTrailModule } from './components/AuditTrailModule';
import { EWayBillModule } from './components/EWayBillModule';
import { FixedAssetModule } from './components/FixedAssetModule';
import { BankReconciliationModule } from './components/BankReconciliationModule';
import { EInvoiceModule } from './components/EInvoiceModule';
import { AppThemeId, applyTheme, getSavedTheme } from './services/themeService';

export default function App() {
  const [companies, setCompanies] = useState<ClientCompany[]>([]);
  const [activeCompany, setActiveCompany] = useState<ClientCompany | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeUser, setActiveUser] = useState<UserProfile | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [ledgers, setLedgers] = useState<AccountLedger[]>([]);
  const [tdsRecords, setTdsRecords] = useState<TDSRecord[]>([]);
  const [challans281, setChallans281] = useState<TDSChallan281[]>([]);
  const [gstr2bEntries, setGstr2bEntries] = useState<GSTR2BEntry[]>([]);
  const [gstr2bResolutions, setGstr2bResolutions] = useState<Record<string, ReconciliationResolution>>({});
  const [ewayBills, setEwayBills] = useState<EWayBill[]>([]);
  const [fixedAssets, setFixedAssets] = useState<FixedAsset[]>([]);
  const [bankStatementEntries, setBankStatementEntries] = useState<BankStatementEntry[]>([]);
  const [eInvoices, setEInvoices] = useState<EInvoiceRecord[]>([]);
  const [circulars, setCirculars] = useState<GovtCircular[]>([]);
  const [deadlines, setDeadlines] = useState<ComplianceDeadline[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [apiKeys, setApiKeys] = useState<APIKey[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [biometricDevices, setBiometricDevices] = useState<BiometricDeviceConfig[]>([]);

  // Navigation & UI States
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [activePeriod, setActivePeriod] = useState<TaxPeriodConfig>(() => TAX_PERIODS[0]);
  const [preselectedEwbVoucherId, setPreselectedEwbVoucherId] = useState<string | null>(null);
  const [activeTheme, setActiveTheme] = useState<AppThemeId>(() => getSavedTheme());
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSynced, setLastSynced] = useState<string | null>(null);

  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);

  // Modals
  const [isAdvisorOpen, setIsAdvisorOpen] = useState(false);
  const [advisorInitialPrompt, setAdvisorInitialPrompt] = useState<string | undefined>(undefined);
  const [isTeamSyncOpen, setIsTeamSyncOpen] = useState(false);
  const [isAddCompanyOpen, setIsAddCompanyOpen] = useState(false);

  // PWA Install Prompt Listener
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  // Refresh all state from local storage engine
  const refreshLocalData = () => {
    const allCompanies = storage.getCompanies();
    setCompanies(allCompanies);

    const activeCmp = storage.getActiveCompany();
    setActiveCompany(activeCmp);

    const allUsers = storage.getUsers();
    setUsers(allUsers);

    const activeUsr = storage.getActiveUser();
    setActiveUser(activeUsr);

    if (activeCmp) {
      setVouchers(storage.getVouchers(activeCmp.id));
      setLedgers(storage.getLedgers(activeCmp.id));
      setTdsRecords(storage.getTDSRecords(activeCmp.id));
      setChallans281(storage.getChallans281(activeCmp.id));
      setGstr2bEntries(storage.getGSTR2BEntries(activeCmp.id));
      setGstr2bResolutions(storage.getGSTR2BResolutions(activeCmp.id));
      setEwayBills(storage.getEWayBills(activeCmp.id));
      setFixedAssets(storage.getFixedAssets(activeCmp.id));
      setBankStatementEntries(storage.getBankStatementEntries(activeCmp.id));
      setEInvoices(storage.getEInvoices(activeCmp.id));
      setEmployees(storage.getEmployees(activeCmp.id));
      setAttendanceRecords(storage.getAttendanceRecords(activeCmp.id));
    }

    setApiKeys(storage.getAPIKeys());
    setWebhooks(storage.getWebhooks());
    setBiometricDevices(storage.getBiometricDevices());
    setCirculars(storage.getCirculars());
    setDeadlines(storage.getDeadlines());
    setAuditLogs(storage.getAuditLogs());
  };

  // Initial load & data subscription
  useEffect(() => {
    storage.ensureInitialSessionLogged(storage.getActiveUser(), storage.getActiveCompany()?.id);
    refreshLocalData();

    // Subscribe to storage changes
    const unsubscribe = onDataChange(() => {
      refreshLocalData();
    });

    // Auto-sync in background on startup
    handleTriggerSync();

    // Interval background sync every 45s
    const interval = setInterval(() => {
      handleTriggerSync();
    }, 45000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  // When active company changes, reload company-scoped data
  useEffect(() => {
    if (activeCompany) {
      setVouchers(storage.getVouchers(activeCompany.id));
      setLedgers(storage.getLedgers(activeCompany.id));
      setTdsRecords(storage.getTDSRecords(activeCompany.id));
      setChallans281(storage.getChallans281(activeCompany.id));
      setGstr2bEntries(storage.getGSTR2BEntries(activeCompany.id));
      setGstr2bResolutions(storage.getGSTR2BResolutions(activeCompany.id));
      setEwayBills(storage.getEWayBills(activeCompany.id));
      setFixedAssets(storage.getFixedAssets(activeCompany.id));
      setBankStatementEntries(storage.getBankStatementEntries(activeCompany.id));
      setEInvoices(storage.getEInvoices(activeCompany.id));
      setEmployees(storage.getEmployees(activeCompany.id));
      setAttendanceRecords(storage.getAttendanceRecords(activeCompany.id));
    }
  }, [activeCompany?.id]);

  // Cloud Synchronization Handler
  const handleTriggerSync = async () => {
    setIsSyncing(true);
    try {
      const res = await performCloudSync();
      if (res && res.success) {
        setLastSynced(res.lastSyncedAt);
      }
    } catch (err) {
      console.warn('Sync failed:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Switch Active Client Entity
  const handleSelectCompany = (company: ClientCompany) => {
    storage.setActiveCompany(company.id);
    setActiveCompany(company);
  };

  // Switch Active Tax Period (AY / FY / TY)
  const handleSelectPeriod = (period: TaxPeriodConfig) => {
    setActivePeriod(period);
    if (activeCompany) {
      const updated: ClientCompany = {
        ...activeCompany,
        financialYear: period.fy,
        assessmentYear: period.ay
      };
      storage.saveCompany(updated);
      setActiveCompany(updated);
    }
  };

  // Switch Active User / Role
  const handleSelectUser = (user: UserProfile) => {
    storage.setActiveUser(user.id);
    setActiveUser(user);
  };

  // Save new or edited voucher
  const handleSaveVoucher = (voucher: Voucher) => {
    storage.saveVoucher(voucher);
    handleTriggerSync();
  };

  // Delete voucher
  const handleDeleteVoucher = (id: string) => {
    storage.deleteVoucher(id);
    handleTriggerSync();
  };

  // Save new TDS record
  const handleSaveTDSRecord = (record: TDSRecord) => {
    storage.saveTDSRecord(record);
    handleTriggerSync();
  };

  // Save or verify Challan ITNS 281
  const handleSaveChallan281 = (challan: TDSChallan281) => {
    storage.saveChallan281(challan);
    handleTriggerSync();
  };

  // GSTR-2B Entries & Reconciliation Handlers
  const handleSaveGSTR2BEntry = (entry: GSTR2BEntry) => {
    storage.saveGSTR2BEntry(entry);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleImportGSTR2BEntries = (entries: GSTR2BEntry[], replacePeriod?: string) => {
    if (!activeCompany) return;
    storage.importGSTR2BEntries(entries, activeCompany.id, replacePeriod);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleSaveGSTR2BResolution = (resolution: ReconciliationResolution) => {
    storage.saveGSTR2BResolution(resolution);
    refreshLocalData();
    handleTriggerSync();
  };

  // E-Way Bill (Form GST EWB-01) Handler
  const handleSaveEWayBill = (ewb: EWayBill) => {
    storage.saveEWayBill(ewb, activeUser || undefined);
    refreshLocalData();
    handleTriggerSync();
  };

  // Fixed Asset Register Handlers
  const handleSaveFixedAsset = (asset: FixedAsset) => {
    storage.saveFixedAsset(asset, activeUser || undefined);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleDeleteFixedAsset = (id: string) => {
    storage.deleteFixedAsset(id, activeUser || undefined);
    refreshLocalData();
    handleTriggerSync();
  };

  // Bank Reconciliation Statement Handlers
  const handleSaveBankStatementEntry = (entry: BankStatementEntry) => {
    storage.saveBankStatementEntry(entry, activeUser || undefined);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleImportBankStatementEntries = (entries: BankStatementEntry[]) => {
    if (!activeCompany) return;
    storage.importBankStatementEntries(entries, activeCompany.id, activeUser || undefined);
    refreshLocalData();
    handleTriggerSync();
  };

  // E-Invoicing & IRN Handlers
  const handleSaveEInvoice = (record: EInvoiceRecord) => {
    storage.saveEInvoice(record, activeUser || undefined);
    refreshLocalData();
    handleTriggerSync();
  };

  const handlePostDepreciationVoucher = (report: FixedAssetScheduleReport) => {
    if (!activeCompany || report.coActTotals.currentFYDepreciation <= 0) return;
    const depAmount = report.coActTotals.currentFYDepreciation;
    const vch: Voucher = {
      id: `vch-dep-${activeCompany.id}-${report.fyLabel}`,
      companyId: activeCompany.id,
      voucherNumber: `JV/DEP/FY${report.fyLabel}`,
      voucherType: 'journal',
      date: report.fyEndDate,
      partyName: 'Accumulated Depreciation Reserve',
      isInterState: false,
      items: [
        {
          id: 'item-dep-1',
          description: `Annual Depreciation under Companies Act 2013 Schedule II (FY ${report.fyLabel}, ${report.coActRows.length} Assets)`,
          hsnSac: '9983',
          quantity: 1,
          unit: 'NOS',
          rate: depAmount,
          discount: 0,
          taxableValue: depAmount,
          gstRate: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          igstAmount: 0,
          cessAmount: 0,
          totalAmount: depAmount
        }
      ],
      subtotal: depAmount,
      totalTax: 0,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: 0,
      cessTotal: 0,
      grandTotal: depAmount,
      status: 'posted',
      tdsApplicable: false,
      tdsRate: 0,
      tdsAmount: 0,
      netPayableReceivable: depAmount,
      debitAccount: 'Depreciation & Amortization Expense A/c',
      creditAccount: 'Accumulated Depreciation Reserve',
      narration: `Being annual depreciation charge for FY ${report.fyLabel} per Companies Act Schedule II (₹${depAmount.toLocaleString('en-IN')}). Tax depreciation u/s 32 for Form 3CD: ₹${report.itTotals.totalITDepreciation.toLocaleString('en-IN')}.`,
      createdBy: activeUser?.name || 'Fixed Asset Engine',
      createdAt: new Date().toISOString()
    };
    storage.saveVoucher(vch);
    refreshLocalData();
    handleTriggerSync();
  };

  // Payroll & Attendance Handlers
  const handleAddEmployee = (emp: Employee) => {
    storage.saveEmployee(emp);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleUpdateEmployee = (emp: Employee) => {
    storage.saveEmployee(emp);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleRecordAttendance = (record: AttendanceRecord) => {
    storage.saveAttendanceRecord(record);
    refreshLocalData();
    handleTriggerSync();
  };

  // Post Salary Journal Voucher to General Ledgers
  const handlePostSalaryJournal = (payrollRun: PayrollRun) => {
    if (!activeCompany) return;

    const vch: Voucher = {
      id: `vch-sal-${payrollRun.id}`,
      companyId: activeCompany.id,
      voucherNumber: `JV/SAL/${payrollRun.month.slice(0, 3).toUpperCase()}/${payrollRun.year}`,
      voucherType: 'journal',
      date: new Date().toISOString().split('T')[0],
      partyName: 'Salaries & Statutory Payables',
      isInterState: false,
      items: [
        {
          id: 'item-1',
          description: `Gross Salaries for ${payrollRun.month} ${payrollRun.year} (${payrollRun.totalEmployees} Employees)`,
          hsnSac: '998311',
          quantity: payrollRun.totalEmployees,
          unit: 'NOS',
          rate: payrollRun.totalGrossPay / payrollRun.totalEmployees,
          discount: 0,
          taxableValue: payrollRun.totalGrossPay,
          gstRate: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          igstAmount: 0,
          cessAmount: 0,
          totalAmount: payrollRun.totalGrossPay
        }
      ],
      subtotal: payrollRun.totalGrossPay,
      totalTax: 0,
      cgstTotal: 0,
      sgstTotal: 0,
      igstTotal: 0,
      cessTotal: 0,
      grandTotal: payrollRun.totalGrossPay,
      status: 'posted',
      tdsApplicable: payrollRun.totalTDSWithheld > 0,
      tdsSection: '192',
      tdsRate: 0,
      tdsAmount: payrollRun.totalTDSWithheld,
      netPayableReceivable: payrollRun.totalNetPay,
      debitAccount: 'Salary & Wages Expense A/c',
      creditAccount: 'Salary & Statutory Deductions Payable',
      narration: `Being salary provision for ${payrollRun.month} ${payrollRun.year}. Gross: ₹${payrollRun.totalGrossPay.toLocaleString('en-IN')}, Net Payout: ₹${payrollRun.totalNetPay.toLocaleString('en-IN')}, EPF: ₹${payrollRun.totalEPFContribution.toLocaleString('en-IN')}, ESIC: ₹${payrollRun.totalESICContribution.toLocaleString('en-IN')}, TDS u/s 192: ₹${payrollRun.totalTDSWithheld.toLocaleString('en-IN')}, PT: ₹${payrollRun.totalPTWithheld.toLocaleString('en-IN')}.`,
      createdBy: activeUser?.name || 'System Payroll Engine',
      createdAt: new Date().toISOString()
    };

    storage.saveVoucher(vch);
    refreshLocalData();
    handleTriggerSync();
  };

  // API & Webhook Handlers
  const handleAddApiKey = (key: APIKey) => {
    storage.saveAPIKey(key);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleRevokeApiKey = (id: string) => {
    storage.revokeAPIKey(id);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleAddWebhook = (wh: WebhookConfig) => {
    storage.saveWebhook(wh);
    refreshLocalData();
    handleTriggerSync();
  };

  const handleDeleteWebhook = (id: string) => {
    storage.deleteWebhook(id);
    refreshLocalData();
    handleTriggerSync();
  };

  // Add new client company
  const handleAddCompany = (company: ClientCompany) => {
    storage.saveCompany(company);
    storage.setActiveCompany(company.id);
    refreshLocalData();
    handleTriggerSync();
  };

  // Add new user
  const handleAddUser = (user: UserProfile) => {
    storage.saveUser(user);
    refreshLocalData();
    handleTriggerSync();
  };

  // Open AI Advisor from Circular
  const handleAskAIAboutCircular = (circular: GovtCircular) => {
    setAdvisorInitialPrompt(
      `Please explain the impact of Government Circular/Gazette Notification ${circular.circularNumber || circular.circularNo} ("${circular.title}") issued by ${circular.authority} for my company ${activeCompany?.name} (${activeCompany?.constitution}). What specific accounting entries or filing changes do we need to make?`
    );
    setIsAdvisorOpen(true);
  };

  const [searchQuery, setSearchQuery] = useState<string>('');

  const handleSelectTheme = (themeId: AppThemeId) => {
    setActiveTheme(themeId);
    applyTheme(themeId);
  };

  if (!activeCompany || !activeUser) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white p-4">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-[11px] text-slate-400 font-mono">Initializing TaxMax Enterprise Tax Engine...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="tf-app-shell min-h-screen flex flex-col font-sans selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      
      {/* Top High Density Navigation Bar */}
      <Navbar
        companies={companies}
        activeCompany={activeCompany}
        onSelectCompany={handleSelectCompany}
        onAddCompany={() => setIsAddCompanyOpen(true)}
        users={users}
        activeUser={activeUser}
        onSelectUser={handleSelectUser}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeTheme={activeTheme}
        onSelectTheme={handleSelectTheme}
        isSyncing={isSyncing}
        lastSynced={lastSynced}
        onForceSync={handleTriggerSync}
        onOpenAdvisor={() => {
          setAdvisorInitialPrompt(undefined);
          setIsAdvisorOpen(true);
        }}
        onOpenTeamSync={() => setIsTeamSyncOpen(true)}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activePeriod={activePeriod}
        onSelectPeriod={handleSelectPeriod}
      />

      {/* Main Container Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-8">
        {activeTab === 'dashboard' && (
          <Dashboard
            company={activeCompany}
            vouchers={vouchers}
            ledgers={ledgers}
            tdsRecords={tdsRecords}
            deadlines={deadlines}
            auditLogs={auditLogs}
            user={activeUser}
            onNavigate={(tab) => setActiveTab(tab)}
            onCreateVoucher={() => setActiveTab('accounting')}
            onOpenAdvisor={() => setIsAdvisorOpen(true)}
          />
        )}

        {activeTab === 'accounting' && (
          <AccountingModule
            company={activeCompany}
            vouchers={vouchers}
            ledgers={ledgers}
            user={activeUser}
            onSaveVoucher={handleSaveVoucher}
            onDeleteVoucher={handleDeleteVoucher}
            onSaveLedger={(l) => storage.saveLedger(l)}
          />
        )}

        {activeTab === 'fixedassets' && (
          <FixedAssetModule
            company={activeCompany}
            fixedAssets={fixedAssets}
            user={activeUser}
            onSaveFixedAsset={handleSaveFixedAsset}
            onDeleteFixedAsset={handleDeleteFixedAsset}
            onPostDepreciationVoucher={handlePostDepreciationVoucher}
          />
        )}

        {activeTab === 'brs' && (
          <BankReconciliationModule
            company={activeCompany}
            vouchers={vouchers}
            ledgers={ledgers}
            bankEntries={bankStatementEntries}
            user={activeUser}
            onSaveBankEntry={handleSaveBankStatementEntry}
            onImportBankEntries={handleImportBankStatementEntries}
          />
        )}

        {activeTab === 'payroll' && (
          <PayrollModule
            company={activeCompany}
            employees={employees}
            attendanceRecords={attendanceRecords}
            activeUser={activeUser}
            onAddEmployee={handleAddEmployee}
            onUpdateEmployee={handleUpdateEmployee}
            onRecordAttendance={handleRecordAttendance}
            onPostSalaryJournalToLedger={handlePostSalaryJournal}
          />
        )}

        {activeTab === 'gst' && (
          <GSTModule
            company={activeCompany}
            vouchers={vouchers}
            gstr2bEntries={gstr2bEntries}
            gstr2bResolutions={gstr2bResolutions}
            ewayBills={ewayBills}
            user={activeUser}
            onSaveVoucher={handleSaveVoucher}
            onSaveGSTR2BEntry={handleSaveGSTR2BEntry}
            onImportGSTR2BEntries={handleImportGSTR2BEntries}
            onSaveResolution={handleSaveGSTR2BResolution}
            onGenerateEWayBill={(voucherId) => {
              setPreselectedEwbVoucherId(voucherId);
              setActiveTab('ewaybill');
            }}
          />
        )}

        {activeTab === 'ewaybill' && (
          <EWayBillModule
            company={activeCompany}
            vouchers={vouchers}
            ewayBills={ewayBills}
            user={activeUser}
            preselectedVoucherId={preselectedEwbVoucherId}
            onClearPreselectedVoucher={() => setPreselectedEwbVoucherId(null)}
            onSaveEWayBill={handleSaveEWayBill}
          />
        )}

        {activeTab === 'einvoicing' && (
          <EInvoiceModule
            company={activeCompany}
            vouchers={vouchers}
            eInvoices={eInvoices}
            onSaveEInvoice={handleSaveEInvoice}
            currentUser={activeUser}
          />
        )}

        {activeTab === 'incometax' && (
          <IncomeTaxModule
            company={activeCompany}
            user={activeUser}
          />
        )}

        {activeTab === 'tds' && (
          <TDSModule
            company={activeCompany}
            tdsRecords={tdsRecords}
            challans281={challans281}
            user={activeUser}
            onSaveTDSRecord={handleSaveTDSRecord}
            onSaveChallan281={handleSaveChallan281}
          />
        )}

        {activeTab === 'gmail' && (
          <GmailModule
            currentCompany={activeCompany}
            vouchers={vouchers}
            employees={employees}
          />
        )}

        {(activeTab === 'statutoryupdates' || activeTab === 'govtreleases') && activeCompany && (
          <StatutoryMasterHub
            circulars={circulars}
            deadlines={deadlines}
            company={activeCompany}
            activePeriod={activePeriod}
            onSelectPeriod={handleSelectPeriod}
            onAskAIAboutCircular={handleAskAIAboutCircular}
          />
        )}

        {activeTab === 'audittrail' && (
          <AuditTrailModule
            company={activeCompany}
            auditLogs={auditLogs}
            users={users}
            activeUser={activeUser}
          />
        )}

        {activeTab === 'api' && (
          <APIIntegrationModule
            company={activeCompany}
            activeUser={activeUser}
            apiKeys={apiKeys}
            webhooks={webhooks}
            biometricDevices={biometricDevices}
            onAddApiKey={handleAddApiKey}
            onRevokeApiKey={handleRevokeApiKey}
            onAddWebhook={handleAddWebhook}
            onDeleteWebhook={handleDeleteWebhook}
          />
        )}
      </main>

      {/* High Density Footer */}
      <footer className="tf-footer-bar h-8 border-t px-4 sm:px-6 flex items-center justify-between text-[9px] shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Connected to Govt API v4.2 &amp; Biometric Server</span>
          <span>|</span>
          <span>Last Sync: {lastSynced ? new Date(lastSynced).toLocaleTimeString() : 'Just now'}</span>
        </div>
        <div className="flex items-center gap-4 hidden sm:flex">
          <span>PWA Standalone (Windows & Android Native)</span>
          <span>System Time: {new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC+5:30</span>
        </div>
      </footer>

      {/* Modals */}
      <InstallAppModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
        onInstallSuccess={() => setIsInstallModalOpen(false)}
      />

      <AITaxAdvisorModal
        isOpen={isAdvisorOpen}
        onClose={() => setIsAdvisorOpen(false)}
        company={activeCompany}
        user={activeUser}
        initialPrompt={advisorInitialPrompt}
      />

      <MultiUserSyncModal
        isOpen={isTeamSyncOpen}
        onClose={() => setIsTeamSyncOpen(false)}
        users={users}
        activeUser={activeUser}
        auditLogs={auditLogs}
        company={activeCompany}
        isSyncing={isSyncing}
        lastSynced={lastSynced}
        onForceSync={handleTriggerSync}
        onAddUser={handleAddUser}
      />

      <AddCompanyModal
        isOpen={isAddCompanyOpen}
        onClose={() => setIsAddCompanyOpen(false)}
        onAddCompany={handleAddCompany}
      />

    </div>
  );
}

