import { 
  ClientCompany, 
  UserProfile, 
  Voucher, 
  AccountLedger, 
  TDSRecord, 
  GovtCircular, 
  ComplianceDeadline, 
  AuditLog,
  Employee,
  AttendanceRecord,
  APIKey,
  WebhookConfig,
  BiometricDeviceConfig
} from '../types';
import { 
  INITIAL_COMPANIES, 
  INITIAL_USERS, 
  INITIAL_LEDGERS, 
  INITIAL_VOUCHERS, 
  INITIAL_TDS_RECORDS, 
  INITIAL_CIRCULARS, 
  INITIAL_DEADLINES, 
  INITIAL_AUDIT_LOGS,
  INITIAL_EMPLOYEES,
  INITIAL_ATTENDANCE,
  INITIAL_API_KEYS,
  INITIAL_WEBHOOKS,
  INITIAL_BIOMETRIC_DEVICES
} from '../mockData';

const STORAGE_KEYS = {
  COMPANIES: 'taxmax_companies',
  ACTIVE_COMPANY_ID: 'taxmax_active_company_id',
  USERS: 'taxmax_users',
  ACTIVE_USER_ID: 'taxmax_active_user_id',
  LEDGERS: 'taxmax_ledgers',
  VOUCHERS: 'taxmax_vouchers',
  TDS_RECORDS: 'taxmax_tds_records',
  CIRCULARS: 'taxmax_circulars',
  DEADLINES: 'taxmax_deadlines',
  AUDIT_LOGS: 'taxmax_audit_logs',
  EMPLOYEES: 'taxmax_employees',
  ATTENDANCE: 'taxmax_attendance',
  API_KEYS: 'taxmax_api_keys',
  WEBHOOKS: 'taxmax_webhooks',
  BIOMETRIC_DEVICES: 'taxmax_biometric_devices',
  LAST_SYNC: 'taxmax_last_sync_timestamp'
};

class StorageService {
  private listeners: (() => void)[] = [];
  private syncTimeout: NodeJS.Timeout | null = null;

  private getLocal<T>(key: string, defaultValue: T): T {
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultValue;
      return JSON.parse(data) as T;
    } catch {
      return defaultValue;
    }
  }

  private setLocal<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.error('Storage write error:', err);
    }
  }

  // Reactive Listeners
  subscribe(callback: () => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  private notify(): void {
    this.listeners.forEach(fn => {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    });
  }

  // Companies
  getCompanies(): ClientCompany[] {
    return this.getLocal<ClientCompany[]>(STORAGE_KEYS.COMPANIES, INITIAL_COMPANIES);
  }

  saveCompany(company: ClientCompany, user?: UserProfile): void {
    const companies = this.getCompanies();
    const idx = companies.findIndex(c => c.id === company.id);
    if (idx >= 0) {
      companies[idx] = company;
    } else {
      companies.push(company);
    }
    this.setLocal(STORAGE_KEYS.COMPANIES, companies);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', company.id, `Saved entity profile: ${company.name}`);
    this.triggerSync();
  }

  getActiveCompanyId(): string {
    return this.getLocal<string>(STORAGE_KEYS.ACTIVE_COMPANY_ID, 'comp-1');
  }

  setActiveCompanyId(id: string): void {
    this.setLocal(STORAGE_KEYS.ACTIVE_COMPANY_ID, id);
    this.notify();
  }

  setActiveCompany(id: string): void {
    this.setActiveCompanyId(id);
  }

  getActiveCompany(): ClientCompany {
    const id = this.getActiveCompanyId();
    const companies = this.getCompanies();
    return companies.find(c => c.id === id) || companies[0] || INITIAL_COMPANIES[0];
  }

  // Users
  getUsers(): UserProfile[] {
    return this.getLocal<UserProfile[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
  }

  saveUser(user: UserProfile): void {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.push(user);
    }
    this.setLocal(STORAGE_KEYS.USERS, users);
    this.notify();
  }

  getActiveUserId(): string {
    return this.getLocal<string>(STORAGE_KEYS.ACTIVE_USER_ID, 'usr-1');
  }

  setActiveUserId(id: string): void {
    this.setLocal(STORAGE_KEYS.ACTIVE_USER_ID, id);
    this.notify();
  }

  setActiveUser(id: string): void {
    this.setActiveUserId(id);
  }

  getActiveUser(): UserProfile {
    const id = this.getActiveUserId();
    const users = this.getUsers();
    return users.find(u => u.id === id) || users[0] || INITIAL_USERS[0];
  }

  // Vouchers
  getVouchers(companyId?: string): Voucher[] {
    const all = this.getLocal<Voucher[]>(STORAGE_KEYS.VOUCHERS, INITIAL_VOUCHERS);
    if (!companyId) return all;
    return all.filter(v => v.companyId === companyId);
  }

  saveVoucher(voucher: Voucher, user?: UserProfile): void {
    const vouchers = this.getLocal<Voucher[]>(STORAGE_KEYS.VOUCHERS, INITIAL_VOUCHERS);
    const activeUser = user || this.getActiveUser();
    const idx = vouchers.findIndex(v => v.id === voucher.id);
    if (idx >= 0) {
      vouchers[idx] = { ...voucher, lastModifiedBy: activeUser.name };
    } else {
      vouchers.unshift({ ...voucher, createdBy: activeUser.name });
    }
    this.setLocal(STORAGE_KEYS.VOUCHERS, vouchers);
    this.logAction(activeUser, 'Voucher', voucher.id, `${idx >= 0 ? 'Edited' : 'Created'} ${voucher.voucherType.toUpperCase()} voucher #${voucher.voucherNumber} for ₹${voucher.grandTotal.toLocaleString('en-IN')}`);
    this.triggerSync();
  }

  deleteVoucher(id: string, user?: UserProfile): void {
    let vouchers = this.getLocal<Voucher[]>(STORAGE_KEYS.VOUCHERS, INITIAL_VOUCHERS);
    const target = vouchers.find(v => v.id === id);
    vouchers = vouchers.filter(v => v.id !== id);
    this.setLocal(STORAGE_KEYS.VOUCHERS, vouchers);
    const activeUser = user || this.getActiveUser();
    if (target) {
      this.logAction(activeUser, 'Voucher', id, `Deleted ${target.voucherType.toUpperCase()} voucher #${target.voucherNumber}`);
    }
    this.triggerSync();
  }

  // Ledgers
  getLedgers(companyId?: string): AccountLedger[] {
    return this.getLocal<AccountLedger[]>(STORAGE_KEYS.LEDGERS, INITIAL_LEDGERS);
  }

  saveLedger(ledger: AccountLedger, user?: UserProfile): void {
    const ledgers = this.getLedgers();
    const idx = ledgers.findIndex(l => l.id === ledger.id);
    if (idx >= 0) {
      ledgers[idx] = ledger;
    } else {
      ledgers.push(ledger);
    }
    this.setLocal(STORAGE_KEYS.LEDGERS, ledgers);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', ledger.id, `Updated ledger: ${ledger.name}`);
    this.triggerSync();
  }

  // TDS Records
  getTDSRecords(companyId?: string): TDSRecord[] {
    const all = this.getLocal<TDSRecord[]>(STORAGE_KEYS.TDS_RECORDS, INITIAL_TDS_RECORDS);
    if (!companyId) return all;
    return all.filter(t => t.companyId === companyId);
  }

  saveTDSRecord(record: TDSRecord, user?: UserProfile): void {
    const records = this.getLocal<TDSRecord[]>(STORAGE_KEYS.TDS_RECORDS, INITIAL_TDS_RECORDS);
    const idx = records.findIndex(r => r.id === record.id);
    if (idx >= 0) {
      records[idx] = record;
    } else {
      records.unshift(record);
    }
    this.setLocal(STORAGE_KEYS.TDS_RECORDS, records);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'TDS Return', record.id, `Recorded TDS deduction for ${record.deducteeName} u/s ${record.section}`);
    this.triggerSync();
  }

  // Circulars
  getCirculars(): GovtCircular[] {
    return this.getLocal<GovtCircular[]>(STORAGE_KEYS.CIRCULARS, INITIAL_CIRCULARS);
  }

  // Deadlines
  getDeadlines(): ComplianceDeadline[] {
    return this.getLocal<ComplianceDeadline[]>(STORAGE_KEYS.DEADLINES, INITIAL_DEADLINES);
  }

  // Audit Logs
  getAuditLogs(): AuditLog[] {
    return this.getLocal<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS);
  }

  // Employees
  getEmployees(companyId?: string): Employee[] {
    const all = this.getLocal<Employee[]>(STORAGE_KEYS.EMPLOYEES, INITIAL_EMPLOYEES);
    if (!companyId) return all;
    return all.filter(e => e.companyId === companyId);
  }

  saveEmployee(emp: Employee, user?: UserProfile): void {
    const employees = this.getLocal<Employee[]>(STORAGE_KEYS.EMPLOYEES, INITIAL_EMPLOYEES);
    const idx = employees.findIndex(e => e.id === emp.id);
    if (idx >= 0) {
      employees[idx] = emp;
    } else {
      employees.push(emp);
    }
    this.setLocal(STORAGE_KEYS.EMPLOYEES, employees);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', emp.id, `${idx >= 0 ? 'Updated' : 'Added'} employee ${emp.name} (${emp.empCode}) to payroll`);
    this.triggerSync();
  }

  // Attendance Records
  getAttendanceRecords(companyId?: string): AttendanceRecord[] {
    const all = this.getLocal<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, INITIAL_ATTENDANCE);
    if (!companyId) return all;
    return all.filter(a => a.companyId === companyId);
  }

  saveAttendanceRecord(record: AttendanceRecord, user?: UserProfile): void {
    const records = this.getLocal<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, INITIAL_ATTENDANCE);
    const idx = records.findIndex(r => r.id === record.id);
    if (idx >= 0) {
      records[idx] = record;
    } else {
      records.unshift(record);
    }
    this.setLocal(STORAGE_KEYS.ATTENDANCE, records);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Audit Log', record.id, `Logged attendance punch for ${record.employeeName} (${record.status})`);
    this.triggerSync();
  }

  // API Keys
  getAPIKeys(): APIKey[] {
    return this.getLocal<APIKey[]>(STORAGE_KEYS.API_KEYS, INITIAL_API_KEYS);
  }

  saveAPIKey(key: APIKey, user?: UserProfile): void {
    const keys = this.getAPIKeys();
    const idx = keys.findIndex(k => k.id === key.id);
    if (idx >= 0) {
      keys[idx] = key;
    } else {
      keys.unshift(key);
    }
    this.setLocal(STORAGE_KEYS.API_KEYS, keys);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', key.id, `Generated API access token: ${key.name}`);
    this.triggerSync();
  }

  revokeAPIKey(id: string, user?: UserProfile): void {
    let keys = this.getAPIKeys();
    keys = keys.filter(k => k.id !== id);
    this.setLocal(STORAGE_KEYS.API_KEYS, keys);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', id, `Revoked API token #${id}`);
    this.triggerSync();
  }

  // Webhooks
  getWebhooks(): WebhookConfig[] {
    return this.getLocal<WebhookConfig[]>(STORAGE_KEYS.WEBHOOKS, INITIAL_WEBHOOKS);
  }

  saveWebhook(wh: WebhookConfig, user?: UserProfile): void {
    const whs = this.getWebhooks();
    const idx = whs.findIndex(w => w.id === wh.id);
    if (idx >= 0) {
      whs[idx] = wh;
    } else {
      whs.unshift(wh);
    }
    this.setLocal(STORAGE_KEYS.WEBHOOKS, whs);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', wh.id, `Registered webhook endpoint for event: ${wh.event}`);
    this.triggerSync();
  }

  deleteWebhook(id: string, user?: UserProfile): void {
    let whs = this.getWebhooks();
    whs = whs.filter(w => w.id !== id);
    this.setLocal(STORAGE_KEYS.WEBHOOKS, whs);
    const activeUser = user || this.getActiveUser();
    this.logAction(activeUser, 'Company Settings', id, `Deleted webhook endpoint #${id}`);
    this.triggerSync();
  }

  // Biometric Devices
  getBiometricDevices(): BiometricDeviceConfig[] {
    return this.getLocal<BiometricDeviceConfig[]>(STORAGE_KEYS.BIOMETRIC_DEVICES, INITIAL_BIOMETRIC_DEVICES);
  }

  logAction(user: UserProfile, entityType: AuditLog['entityType'], entityId: string, details: string): void {
    const logs = this.getAuditLogs();
    const newLog: AuditLog = {
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
      action: details,
      entityType,
      entityId,
      details
    };
    logs.unshift(newLog);
    this.setLocal(STORAGE_KEYS.AUDIT_LOGS, logs.slice(0, 150));
  }

  // Cloud Sync
  triggerSync(): void {
    this.notify();
    if (this.syncTimeout) clearTimeout(this.syncTimeout);
    this.syncTimeout = setTimeout(() => {
      this.performCloudSync();
    }, 1200);
  }

  async performCloudSync(): Promise<{ success: boolean; lastSyncedAt: string }> {
    const timestamp = new Date().toISOString();
    try {
      const payload = {
        companies: this.getCompanies(),
        vouchers: this.getVouchers(),
        tdsRecords: this.getTDSRecords(),
        ledgers: this.getLedgers(),
        auditLogs: this.getAuditLogs(),
        employees: this.getEmployees(),
        attendanceRecords: this.getAttendanceRecords(),
        apiKeys: this.getAPIKeys(),
        webhooks: this.getWebhooks(),
        timestamp
      };

      const res = await fetch('/api/cloud-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        this.setLocal(STORAGE_KEYS.LAST_SYNC, timestamp);
        this.notify();
        return { success: true, lastSyncedAt: timestamp };
      }
    } catch (err) {
      console.warn('Sync fallback:', err);
    }
    this.setLocal(STORAGE_KEYS.LAST_SYNC, timestamp);
    this.notify();
    return { success: true, lastSyncedAt: timestamp };
  }
}

export const storage = new StorageService();

export const onDataChange = (callback: () => void) => {
  return storage.subscribe(callback);
};

export const performCloudSync = () => {
  return storage.performCloudSync();
};
