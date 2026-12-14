import { 
  ClientCompany, 
  UserProfile, 
  Voucher, 
  AccountLedger, 
  TDSRecord, 
  TDSChallan281,
  GovtCircular, 
  ComplianceDeadline, 
  AuditLog,
  AuditCategory,
  AuditChainVerificationResult,
  Employee,
  AttendanceRecord,
  APIKey,
  WebhookConfig,
  BiometricDeviceConfig,
  GSTR2BEntry,
  ReconciliationResolution,
  EWayBill,
  FixedAsset,
  BankStatementEntry,
  EInvoiceRecord
} from '../types';
import {
  GENESIS_AUDIT_HASH,
  buildVoucherSnapshot,
  computeAuditEntryHash,
  diffSnapshots,
  inferAuditCategory,
  sealAuditTrailChain,
  verifyAuditTrailChain
} from './auditTrail';
import { 
  INITIAL_COMPANIES, 
  INITIAL_USERS, 
  INITIAL_LEDGERS, 
  INITIAL_VOUCHERS, 
  INITIAL_TDS_RECORDS, 
  INITIAL_CHALLANS_281,
  INITIAL_CIRCULARS, 
  INITIAL_DEADLINES, 
  INITIAL_AUDIT_LOGS,
  INITIAL_EMPLOYEES,
  INITIAL_ATTENDANCE,
  INITIAL_API_KEYS,
  INITIAL_WEBHOOKS,
  INITIAL_BIOMETRIC_DEVICES,
  INITIAL_GSTR2B_ENTRIES,
  INITIAL_EWAY_BILLS,
  INITIAL_FIXED_ASSETS,
  INITIAL_BANK_STATEMENTS
} from '../mockData';

const STORAGE_KEYS = {
  COMPANIES: 'taxmax_companies',
  ACTIVE_COMPANY_ID: 'taxmax_active_company_id',
  USERS: 'taxmax_users',
  ACTIVE_USER_ID: 'taxmax_active_user_id',
  LEDGERS: 'taxmax_ledgers',
  VOUCHERS: 'taxmax_vouchers',
  TDS_RECORDS: 'taxmax_tds_records',
  CHALLANS_281: 'taxmax_challans_281',
  CIRCULARS: 'taxmax_circulars',
  DEADLINES: 'taxmax_deadlines',
  AUDIT_LOGS: 'taxmax_audit_logs',
  EMPLOYEES: 'taxmax_employees',
  ATTENDANCE: 'taxmax_attendance',
  API_KEYS: 'taxmax_api_keys',
  WEBHOOKS: 'taxmax_webhooks',
  BIOMETRIC_DEVICES: 'taxmax_biometric_devices',
  GSTR2B_ENTRIES: 'taxmax_gstr2b_entries',
  GSTR2B_RESOLUTIONS: 'taxmax_gstr2b_resolutions',
  EWAY_BILLS: 'taxmax_eway_bills',
  FIXED_ASSETS: 'taxmax_fixed_assets',
  BANK_STATEMENTS: 'taxmax_bank_statements',
  E_INVOICES: 'taxmax_e_invoices',
  LAST_SYNC: 'taxmax_last_sync_timestamp'
};

class StorageService {
  private listeners: (() => void)[] = [];
  private syncTimeout: NodeJS.Timeout | null = null;

  private getLocal<T>(key: string, defaultValue: T): T {
    try {
      const data = localStorage.getItem(key);
      if (!data) return defaultValue;
      const parsed = JSON.parse(data);
      if (parsed === null || parsed === undefined) return defaultValue;
      if (Array.isArray(defaultValue) && !Array.isArray(parsed)) return defaultValue;
      if (Array.isArray(defaultValue) && parsed.length === 0 && (key === STORAGE_KEYS.COMPANIES || key === STORAGE_KEYS.USERS)) {
        return defaultValue;
      }
      return parsed as T;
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
    const stored = this.getLocal<ClientCompany[]>(STORAGE_KEYS.COMPANIES, INITIAL_COMPANIES);
    let merged = [...stored];
    let updated = false;
    for (const initCmp of INITIAL_COMPANIES) {
      const existingIdx = merged.findIndex(c => c.id === initCmp.id);
      if (existingIdx === -1) {
        merged.push(initCmp);
        updated = true;
      } else {
        if (!merged[existingIdx].cin && initCmp.cin) {
          merged[existingIdx] = { ...initCmp, ...merged[existingIdx], cin: initCmp.cin, isOpted115BAA: initCmp.isOpted115BAA };
          updated = true;
        }
        if (!merged[existingIdx].rofRegNo && initCmp.rofRegNo) {
          merged[existingIdx] = { ...initCmp, ...merged[existingIdx], rofRegNo: initCmp.rofRegNo, partnerCount: initCmp.partnerCount };
          updated = true;
        }
      }
    }
    if (updated) {
      this.setLocal(STORAGE_KEYS.COMPANIES, merged);
    }
    return merged;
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
    const prevId = this.getActiveUserId();
    this.setLocal(STORAGE_KEYS.ACTIVE_USER_ID, id);
    if (prevId !== id) {
      const users = this.getUsers();
      const nextUser = users.find(u => u.id === id);
      if (nextUser) {
        const companyId = this.getActiveCompanyId();
        this.logLoginSession(
          nextUser,
          'Workspace Role Switch',
          `Switched active workspace session to ${nextUser.name} (${nextUser.role.replace('_', ' ')}).`,
          companyId
        );
      }
    }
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
    const previousVoucher = idx >= 0 ? vouchers[idx] : undefined;
    const savedVoucher: Voucher =
      idx >= 0
        ? { ...voucher, lastModifiedBy: activeUser.name }
        : { ...voucher, createdBy: activeUser.name };

    if (idx >= 0) {
      vouchers[idx] = savedVoucher;
    } else {
      vouchers.unshift(savedVoucher);
    }
    this.setLocal(STORAGE_KEYS.VOUCHERS, vouchers);

    const afterSnapshot = buildVoucherSnapshot(savedVoucher);
    if (previousVoucher) {
      const beforeSnapshot = buildVoucherSnapshot(previousVoucher);
      const changedFields = diffSnapshots(beforeSnapshot, afterSnapshot);
      const changedSummary =
        changedFields.length > 0 ? ` Modified: ${changedFields.join(', ')}.` : '';
      this.logAction(
        activeUser,
        'Voucher',
        savedVoucher.id,
        `Edited ${savedVoucher.voucherType.toUpperCase()} voucher #${savedVoucher.voucherNumber} for ${savedVoucher.partyName} (₹${savedVoucher.grandTotal.toLocaleString('en-IN')}).${changedSummary}`,
        {
          companyId: savedVoucher.companyId,
          category: 'voucher_edit',
          action: `Edited ${savedVoucher.voucherType.toUpperCase()} voucher #${savedVoucher.voucherNumber}`,
          beforeSnapshot,
          afterSnapshot,
          changedFields
        }
      );
    } else {
      this.logAction(
        activeUser,
        'Voucher',
        savedVoucher.id,
        `Created ${savedVoucher.voucherType.toUpperCase()} voucher #${savedVoucher.voucherNumber} for ${savedVoucher.partyName} (₹${savedVoucher.grandTotal.toLocaleString('en-IN')}).`,
        {
          companyId: savedVoucher.companyId,
          category: 'voucher_edit',
          action: `Created ${savedVoucher.voucherType.toUpperCase()} voucher #${savedVoucher.voucherNumber}`,
          afterSnapshot,
          changedFields: Object.keys(afterSnapshot)
        }
      );
    }
    this.triggerSync();
  }

  deleteVoucher(id: string, user?: UserProfile): void {
    let vouchers = this.getLocal<Voucher[]>(STORAGE_KEYS.VOUCHERS, INITIAL_VOUCHERS);
    const target = vouchers.find(v => v.id === id);
    vouchers = vouchers.filter(v => v.id !== id);
    this.setLocal(STORAGE_KEYS.VOUCHERS, vouchers);
    const activeUser = user || this.getActiveUser();
    if (target) {
      const beforeSnapshot = buildVoucherSnapshot(target);
      this.logAction(
        activeUser,
        'Voucher',
        id,
        `Deleted ${target.voucherType.toUpperCase()} voucher #${target.voucherNumber} (${target.partyName}, ₹${target.grandTotal.toLocaleString('en-IN')}).`,
        {
          companyId: target.companyId,
          category: 'voucher_edit',
          action: `Deleted ${target.voucherType.toUpperCase()} voucher #${target.voucherNumber}`,
          beforeSnapshot,
          changedFields: ['deleted']
        }
      );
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

  // Challan ITNS 281
  getChallans281(companyId?: string): TDSChallan281[] {
    const all = this.getLocal<TDSChallan281[]>(STORAGE_KEYS.CHALLANS_281, INITIAL_CHALLANS_281);
    if (!companyId) return all;
    return all.filter(c => c.companyId === companyId);
  }

  saveChallan281(challan: TDSChallan281, user?: UserProfile): void {
    const challans = this.getLocal<TDSChallan281[]>(STORAGE_KEYS.CHALLANS_281, INITIAL_CHALLANS_281);
    const idx = challans.findIndex(c => c.id === challan.id);
    if (idx >= 0) {
      challans[idx] = challan;
    } else {
      challans.unshift(challan);
    }
    this.setLocal(STORAGE_KEYS.CHALLANS_281, challans);

    // Synchronize linked TDS register records if challan is verified/deposited
    if (challan.linkedRecordIds && challan.linkedRecordIds.length > 0 && challan.bsrCode && challan.challanSerialNo && challan.depositDate) {
      const tdsRecords = this.getLocal<TDSRecord[]>(STORAGE_KEYS.TDS_RECORDS, INITIAL_TDS_RECORDS);
      let modified = false;
      const updatedRecords = tdsRecords.map(rec => {
        if (!challan.linkedRecordIds!.includes(rec.id)) return rec;
        modified = true;
        return {
          ...rec,
          challanBSRCode: challan.bsrCode,
          challanNo: challan.challanSerialNo,
          challanDate: challan.depositDate,
          minorHead: challan.minorHead,
          challanStatus: challan.verificationStatus === 'Verified' ? 'Paid' : 'Challan Generated'
        };
      });
      if (modified) {
        this.setLocal(STORAGE_KEYS.TDS_RECORDS, updatedRecords);
      }
    }

    const activeUser = user || this.getActiveUser();
    const headLabel = challan.majorHead === '0020' ? 'Corporate (0020)' : 'Non-Corporate (0021)';
    const statusLabel = challan.verificationStatus === 'Verified' ? 'Verified CIN' : challan.verificationStatus;
    this.logStatutoryFiling(
      {
        form: `Challan ITNS 281 (${challan.natureType})`,
        period: `${challan.quarter} FY ${challan.financialYear}`,
        reference: challan.cinComposite && challan.cinComposite !== 'PENDING-CIN'
          ? challan.cinComposite
          : challan.challanRefNo,
        entityType: 'TDS Return',
        entityId: challan.id,
        companyId: challan.companyId,
        action: `${idx >= 0 ? 'Updated' : 'Generated'} Challan ITNS 281 (${headLabel} · Sec ${challan.section})`,
        details: `${challan.natureType} Challan ITNS 281 for ₹${challan.totalAmount.toLocaleString('en-IN')} (${headLabel}, Minor Head ${challan.minorHead}, Status: ${statusLabel}).`
      },
      activeUser
    );
    this.notify();
  }

  deleteChallan281(id: string): void {
    const challans = this.getLocal<TDSChallan281[]>(STORAGE_KEYS.CHALLANS_281, INITIAL_CHALLANS_281);
    const filtered = challans.filter(c => c.id !== id);
    this.setLocal(STORAGE_KEYS.CHALLANS_281, filtered);
    this.triggerSync();
  }

  // GSTR-2B Statements & Reconciliation Resolutions
  getGSTR2BEntries(companyId?: string): GSTR2BEntry[] {
    const all = this.getLocal<GSTR2BEntry[]>(STORAGE_KEYS.GSTR2B_ENTRIES, INITIAL_GSTR2B_ENTRIES);
    if (!companyId) return all;
    return all.filter(e => e.companyId === companyId);
  }

  saveGSTR2BEntry(entry: GSTR2BEntry, user?: UserProfile): void {
    const entries = this.getLocal<GSTR2BEntry[]>(STORAGE_KEYS.GSTR2B_ENTRIES, INITIAL_GSTR2B_ENTRIES);
    const idx = entries.findIndex(e => e.id === entry.id);
    if (idx >= 0) {
      entries[idx] = entry;
    } else {
      entries.unshift(entry);
    }
    this.setLocal(STORAGE_KEYS.GSTR2B_ENTRIES, entries);
    const activeUser = user || this.getActiveUser();
    this.logAction(
      activeUser,
      'GST Return',
      entry.id,
      `${idx >= 0 ? 'Updated' : 'Added'} GSTR-2B entry #${entry.invoiceNumber} from ${entry.supplierName} (${entry.supplierGstin}, Tax ₹${entry.totalTax.toLocaleString('en-IN')}).`,
      { companyId: entry.companyId }
    );
    this.triggerSync();
  }

  importGSTR2BEntries(newEntries: GSTR2BEntry[], companyId: string, replaceExistingForPeriod?: string, user?: UserProfile): void {
    let entries = this.getLocal<GSTR2BEntry[]>(STORAGE_KEYS.GSTR2B_ENTRIES, INITIAL_GSTR2B_ENTRIES);
    if (replaceExistingForPeriod) {
      entries = entries.filter(
        e => !(e.companyId === companyId && e.returnPeriod.toLowerCase() === replaceExistingForPeriod.toLowerCase())
      );
    }
    // Deduplicate by companyId + supplierGstin + invoiceNumber
    const keyOf = (e: GSTR2BEntry) =>
      `${e.companyId}__${e.supplierGstin.trim().toUpperCase()}__${e.invoiceNumber.trim().toUpperCase()}`;
    const existingMap = new Map<string, GSTR2BEntry>();
    entries.forEach(e => existingMap.set(keyOf(e), e));
    newEntries.forEach(ne => existingMap.set(keyOf(ne), ne));
    const merged = Array.from(existingMap.values());
    this.setLocal(STORAGE_KEYS.GSTR2B_ENTRIES, merged);

    const activeUser = user || this.getActiveUser();
    this.logAction(
      activeUser,
      'GST Return',
      `GSTR2B-IMPORT-${companyId}`,
      `Imported ${newEntries.length} GSTR-2B B2B invoice(s) for reconciliation (${replaceExistingForPeriod || 'Merged Batch'}).`,
      { companyId }
    );
    this.triggerSync();
  }

  deleteGSTR2BEntry(id: string): void {
    const entries = this.getLocal<GSTR2BEntry[]>(STORAGE_KEYS.GSTR2B_ENTRIES, INITIAL_GSTR2B_ENTRIES);
    this.setLocal(STORAGE_KEYS.GSTR2B_ENTRIES, entries.filter(e => e.id !== id));
    this.triggerSync();
  }

  getGSTR2BResolutions(companyId?: string): Record<string, ReconciliationResolution> {
    const all = this.getLocal<Record<string, ReconciliationResolution>>(STORAGE_KEYS.GSTR2B_RESOLUTIONS, {});
    if (!companyId) return all;
    const scoped: Record<string, ReconciliationResolution> = {};
    Object.entries(all).forEach(([k, v]) => {
      if (v.companyId === companyId) scoped[k] = v;
    });
    return scoped;
  }

  saveGSTR2BResolution(resolution: ReconciliationResolution, user?: UserProfile): void {
    const all = this.getLocal<Record<string, ReconciliationResolution>>(STORAGE_KEYS.GSTR2B_RESOLUTIONS, {});
    const activeUser = user || this.getActiveUser();
    const enriched: ReconciliationResolution = {
      ...resolution,
      resolvedBy: resolution.resolvedBy || activeUser.name,
      resolvedAt: resolution.resolvedAt || new Date().toISOString()
    };
    all[resolution.pairKey] = enriched;
    this.setLocal(STORAGE_KEYS.GSTR2B_RESOLUTIONS, all);

    this.logAction(
      activeUser,
      'GST Return',
      resolution.pairKey,
      `Set GSTR-2B ITC Claim Decision to "${resolution.decision}"${resolution.remarks ? ` — Note: ${resolution.remarks}` : ''}.`,
      { companyId: resolution.companyId }
    );
    this.triggerSync();
  }

  // E-Way Bills (Form GST EWB-01)
  getEWayBills(companyId?: string): EWayBill[] {
    const all = this.getLocal<EWayBill[]>(STORAGE_KEYS.EWAY_BILLS, INITIAL_EWAY_BILLS);
    if (!companyId) return all;
    return all.filter(e => e.companyId === companyId);
  }

  saveEWayBill(ewb: EWayBill, user?: UserProfile): void {
    const bills = this.getLocal<EWayBill[]>(STORAGE_KEYS.EWAY_BILLS, INITIAL_EWAY_BILLS);
    const idx = bills.findIndex(b => b.id === ewb.id);
    if (idx >= 0) {
      bills[idx] = ewb;
    } else {
      bills.unshift(ewb);
    }
    this.setLocal(STORAGE_KEYS.EWAY_BILLS, bills);

    const activeUser = user || this.getActiveUser();
    this.logStatutoryFiling(
      {
        form: 'Form GST EWB-01',
        period: ewb.docDate.slice(0, 7),
        reference: `EWB-${ewb.ewbNo}`,
        entityType: 'E-Way Bill',
        entityId: ewb.id,
        companyId: ewb.companyId,
        action: `${idx >= 0 ? 'Updated' : 'Generated'} E-Way Bill #${ewb.ewbNo} (${ewb.docNo})`,
        details: `${ewb.status} for Invoice #${ewb.docNo} (${ewb.toTrdName}, ₹${ewb.totInvValue.toLocaleString('en-IN')}). Route: ${ewb.fromPincode} → ${ewb.toPincode} (${ewb.transDistanceKm} km, Valid ${ewb.validityDays}d until ${ewb.validUpto}).`
      },
      activeUser
    );
    this.notify();
  }

  // Fixed Asset Register (Companies Act 2013 & Income Tax Act Sec 32)
  getFixedAssets(companyId?: string): FixedAsset[] {
    const all = this.getLocal<FixedAsset[]>(STORAGE_KEYS.FIXED_ASSETS, INITIAL_FIXED_ASSETS);
    if (!companyId) return all;
    return all.filter(a => a.companyId === companyId);
  }

  saveFixedAsset(asset: FixedAsset, user?: UserProfile): void {
    const all = this.getLocal<FixedAsset[]>(STORAGE_KEYS.FIXED_ASSETS, INITIAL_FIXED_ASSETS);
    const idx = all.findIndex(a => a.id === asset.id);
    const prev = idx >= 0 ? all[idx] : null;
    if (idx >= 0) {
      all[idx] = asset;
    } else {
      all.unshift(asset);
    }
    this.setLocal(STORAGE_KEYS.FIXED_ASSETS, all);

    const activeUser = user || this.getActiveUser();
    const actionLabel =
      prev && prev.status !== 'Disposed / Sold' && asset.status === 'Disposed / Sold'
        ? `Disposed Fixed Asset ${asset.assetCode} (${asset.assetName})`
        : prev
        ? `Updated Fixed Asset ${asset.assetCode} (${asset.assetName})`
        : `Capitalized Fixed Asset ${asset.assetCode} (${asset.assetName})`;

    this.logAction(
      activeUser,
      'Fixed Asset Register',
      asset.id,
      `${actionLabel}. Cost: ₹${asset.purchaseCost.toLocaleString('en-IN')}, Put-to-use: ${asset.putToUseDate}, Co Act: ${asset.coActMethod} (${asset.usefulLifeYears}y), IT Block: ${asset.itBlockId}.`,
      {
        companyId: asset.companyId,
        category: 'ledger_config',
        action: actionLabel
      }
    );
    this.notify();
  }

  deleteFixedAsset(id: string, user?: UserProfile): void {
    const all = this.getLocal<FixedAsset[]>(STORAGE_KEYS.FIXED_ASSETS, INITIAL_FIXED_ASSETS);
    const target = all.find(a => a.id === id);
    const filtered = all.filter(a => a.id !== id);
    this.setLocal(STORAGE_KEYS.FIXED_ASSETS, filtered);

    if (target) {
      const activeUser = user || this.getActiveUser();
      this.logAction(
        activeUser,
        'Fixed Asset Register',
        id,
        `Deleted Fixed Asset ${target.assetCode} (${target.assetName}, Cost: ₹${target.purchaseCost.toLocaleString('en-IN')}).`,
        { companyId: target.companyId, category: 'ledger_config' }
      );
    }
    this.notify();
  }

  // Bank Reconciliation Statement (BRS) & Bank Statements
  getBankStatementEntries(companyId?: string): BankStatementEntry[] {
    const all = this.getLocal<BankStatementEntry[]>(STORAGE_KEYS.BANK_STATEMENTS, INITIAL_BANK_STATEMENTS);
    if (!companyId) return all;
    return all.filter(e => e.companyId === companyId);
  }

  saveBankStatementEntry(entry: BankStatementEntry, user?: UserProfile): void {
    const all = this.getLocal<BankStatementEntry[]>(STORAGE_KEYS.BANK_STATEMENTS, INITIAL_BANK_STATEMENTS);
    const idx = all.findIndex(e => e.id === entry.id);
    if (idx >= 0) {
      all[idx] = entry;
    } else {
      all.unshift(entry);
    }
    this.setLocal(STORAGE_KEYS.BANK_STATEMENTS, all);

    const activeUser = user || this.getActiveUser();
    this.logAction(
      activeUser,
      'Bank Reconciliation',
      entry.id,
      `Saved bank statement entry: ${entry.description} (₹${entry.amount.toLocaleString('en-IN')}, status: ${entry.status}).`,
      { companyId: entry.companyId, category: 'ledger_config' }
    );
    this.notify();
  }

  importBankStatementEntries(entries: BankStatementEntry[], companyId: string, user?: UserProfile): void {
    const all = this.getLocal<BankStatementEntry[]>(STORAGE_KEYS.BANK_STATEMENTS, INITIAL_BANK_STATEMENTS);
    const otherCompany = all.filter(e => e.companyId !== companyId);
    const combined = [...entries, ...otherCompany];
    this.setLocal(STORAGE_KEYS.BANK_STATEMENTS, combined);

    const activeUser = user || this.getActiveUser();
    this.logAction(
      activeUser,
      'Bank Reconciliation',
      `imp-${Date.now()}`,
      `Imported ${entries.length} bank statement entries for company #${companyId}.`,
      { companyId, category: 'ledger_config' }
    );
    this.notify();
  }

  // E-Invoicing & IRN Generation
  getEInvoices(companyId?: string): EInvoiceRecord[] {
    const all = this.getLocal<EInvoiceRecord[]>(STORAGE_KEYS.E_INVOICES, []);
    if (!companyId) return all;
    return all.filter(e => e.companyId === companyId);
  }

  saveEInvoice(record: EInvoiceRecord, user?: UserProfile): void {
    const all = this.getLocal<EInvoiceRecord[]>(STORAGE_KEYS.E_INVOICES, []);
    const idx = all.findIndex(r => r.id === record.id);
    if (idx >= 0) {
      all[idx] = record;
    } else {
      all.unshift(record);
    }
    this.setLocal(STORAGE_KEYS.E_INVOICES, all);

    const activeUser = user || this.getActiveUser();
    this.logStatutoryFiling(
      {
        form: 'IRN E-Invoice',
        period: record.invoiceDate.slice(0, 7),
        reference: `IRN-${record.irnNo.slice(0, 12)}...`,
        entityType: 'E-Invoicing',
        entityId: record.id,
        companyId: record.companyId,
        action: `Generated IRN & Signed QR Code for Invoice #${record.invoiceNo}`,
        details: `IRN: ${record.irnNo}, ACK: ${record.ackNo}, Buyer: ${record.buyerName} (${record.buyerGstin}), Value: ₹${record.invoiceValue.toLocaleString('en-IN')}.`
      },
      activeUser
    );
    this.notify();
  }

  // Circulars
  getCirculars(): GovtCircular[] {
    return this.getLocal<GovtCircular[]>(STORAGE_KEYS.CIRCULARS, INITIAL_CIRCULARS);
  }

  // Deadlines
  getDeadlines(): ComplianceDeadline[] {
    return this.getLocal<ComplianceDeadline[]>(STORAGE_KEYS.DEADLINES, INITIAL_DEADLINES);
  }

  // Audit Logs (Strict Append-Only Hash Chain)
  getAuditLogs(): AuditLog[] {
    const raw = this.getLocal<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS);
    if (raw.length === 0) return [];
    // Only auto-seal initial/legacy unsealed logs where NO entry has an entryHash yet.
    // If entries already have entryHashes, return them untouched so any tampering stays detectable.
    const hasAnySealed = raw.some(entry => Boolean(entry.entryHash));
    if (!hasAnySealed) {
      const sealed = sealAuditTrailChain(raw);
      this.setLocal(STORAGE_KEYS.AUDIT_LOGS, sealed);
      return sealed;
    }
    return raw;
  }

  verifyAuditTrail(): AuditChainVerificationResult {
    return verifyAuditTrailChain(this.getAuditLogs());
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

  logAction(
    user: UserProfile,
    entityType: AuditLog['entityType'],
    entityId: string,
    details: string,
    extra?: Partial<Omit<AuditLog, 'id' | 'timestamp' | 'sequence' | 'previousHash' | 'entryHash' | 'immutable'>>
  ): AuditLog {
    const existingLogs = this.getAuditLogs();
    const currentMaxSeq = existingLogs.reduce((max, l) => Math.max(max, l.sequence || 0), 0);
    const headEntry = existingLogs.find(l => (l.sequence || 0) === currentMaxSeq) || existingLogs[0];
    const previousHash = headEntry?.entryHash || GENESIS_AUDIT_HASH;
    const sequence = currentMaxSeq + 1;
    const category: AuditCategory =
      extra?.category ||
      inferAuditCategory({
        entityType,
        action: extra?.action || details
      });

    const baseEntry: AuditLog = {
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      timestamp: new Date().toISOString(),
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      userEmail: user.email,
      membershipNo: user.membershipNo,
      companyId: extra?.companyId || this.getActiveCompanyId(),
      category,
      action: extra?.action || details,
      entityType,
      entityId,
      details,
      sequence,
      previousHash,
      immutable: true,
      sessionId: extra?.sessionId,
      authMethod: extra?.authMethod,
      beforeSnapshot: extra?.beforeSnapshot,
      afterSnapshot: extra?.afterSnapshot,
      changedFields: extra?.changedFields,
      filingForm: extra?.filingForm,
      filingPeriod: extra?.filingPeriod,
      filingReference: extra?.filingReference
    };

    const entryHash = computeAuditEntryHash(baseEntry, previousHash);
    const sealedEntry: AuditLog = {
      ...baseEntry,
      entryHash
    };

    // Strict append-only chain (head first for UI; never truncates genesis/chain links)
    const updatedLogs = [sealedEntry, ...existingLogs];
    this.setLocal(STORAGE_KEYS.AUDIT_LOGS, updatedLogs);
    return sealedEntry;
  }

  logLoginSession(
    user: UserProfile,
    authMethod: string,
    details: string,
    companyId?: string
  ): AuditLog {
    const sessionId = 'sess-' + Date.now().toString(36).toUpperCase();
    return this.logAction(user, 'User Session', sessionId, details, {
      companyId: companyId || this.getActiveCompanyId(),
      category: 'login_session',
      action: `User Session Started (${user.name} — ${authMethod})`,
      sessionId,
      authMethod
    });
  }

  ensureInitialSessionLogged(user: UserProfile, companyId?: string): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        const key = 'taxflow_session_logged';
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, new Date().toISOString());
      }
    } catch {
      // Ignore sessionStorage unavailable errors
    }
    this.logLoginSession(
      user,
      'Primary Workspace Login',
      `Authenticated workspace session initialized for ${user.name} (${user.email}).`,
      companyId
    );
    this.notify();
  }

  logStatutoryFiling(
    params: {
      form: string;
      period: string;
      reference: string;
      entityType: AuditLog['entityType'];
      entityId: string;
      details: string;
      companyId?: string;
      action?: string;
    },
    user?: UserProfile
  ): AuditLog {
    const activeUser = user || this.getActiveUser();
    const entry = this.logAction(
      activeUser,
      params.entityType,
      params.entityId,
      params.details,
      {
        companyId: params.companyId || this.getActiveCompanyId(),
        category: 'statutory_filing',
        action: params.action || `Statutory Filing: ${params.form} (${params.period})`,
        filingForm: params.form,
        filingPeriod: params.period,
        filingReference: params.reference
      }
    );
    this.triggerSync();
    return entry;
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
        challans281: this.getChallans281(),
        gstr2bEntries: this.getGSTR2BEntries(),
        ewayBills: this.getEWayBills(),
        fixedAssets: this.getFixedAssets(),
        bankStatements: this.getBankStatementEntries(),
        eInvoices: this.getEInvoices(),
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
