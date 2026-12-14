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
  PayrollRun
} from './types';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { AccountingModule } from './components/AccountingModule';
import { GSTModule } from './components/GSTModule';
import { IncomeTaxModule } from './components/IncomeTaxModule';
import { TDSModule } from './components/TDSModule';
import { GovtReleasesModule } from './components/GovtReleasesModule';
import { PayrollModule } from './components/PayrollModule';
import { APIIntegrationModule } from './components/APIIntegrationModule';
import { GmailModule } from './components/GmailModule';
import { InstallAppModal } from './components/InstallAppModal';
import { AITaxAdvisorModal } from './components/AITaxAdvisorModal';
import { MultiUserSyncModal } from './components/MultiUserSyncModal';
import { AddCompanyModal } from './components/AddCompanyModal';

export default function App() {
  const [companies, setCompanies] = useState<ClientCompany[]>([]);
  const [activeCompany, setActiveCompany] = useState<ClientCompany | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeUser, setActiveUser] = useState<UserProfile | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [ledgers, setLedgers] = useState<AccountLedger[]>([]);
  const [tdsRecords, setTdsRecords] = useState<TDSRecord[]>([]);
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      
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
            user={activeUser}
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
            user={activeUser}
            onSaveTDSRecord={handleSaveTDSRecord}
          />
        )}

        {activeTab === 'gmail' && (
          <GmailModule
            currentCompany={activeCompany}
            vouchers={vouchers}
            employees={employees}
          />
        )}

        {activeTab === 'govtreleases' && (
          <GovtReleasesModule
            circulars={circulars}
            deadlines={deadlines}
            company={activeCompany}
            onAskAIAboutCircular={handleAskAIAboutCircular}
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
      <footer className="h-8 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between text-[9px] text-slate-500 shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Connected to Govt API v4.2 & Biometric Server</span>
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

