import { AuditCategory, AuditChainVerificationResult, AuditLog, Voucher } from '../types';

export const GENESIS_AUDIT_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Synchronous deterministic 256-bit digest (64 hex chars) built from 8 independent
 * 32-bit FNV-1a / Murmur-mixed lanes so audit entries seal synchronously in both
 * browser and Node without async race conditions or WebCrypto origin limits.
 */
function deterministicDigest256(input: string): string {
  const seeds = [
    0x811c9dc5,
    0x9e3779b9,
    0x85ebca6b,
    0xc2b2ae35,
    0x27d4eb2f,
    0x165667b1,
    0xd3a2646c,
    0x45d9f3b1
  ];

  const state = [...seeds];
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    for (let s = 0; s < state.length; s++) {
      let h = state[s] ^ (ch + ((i + 1) * (s + 3)));
      h = Math.imul(h, 0x01000193);
      h ^= h >>> 15;
      h = Math.imul(h, 0x85ebca6b);
      h ^= h >>> 13;
      state[s] = h >>> 0;
    }
  }

  // Final avalanche mix across lanes
  for (let round = 0; round < 2; round++) {
    for (let s = 0; s < state.length; s++) {
      const neighbor = state[(s + 1) % state.length];
      let h = state[s] ^ neighbor ^ (round * 0x9e3779b9);
      h = Math.imul(h, 0xc2b2ae35);
      h ^= h >>> 16;
      state[s] = h >>> 0;
    }
  }

  return state.map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

function stableStringifySnapshot(
  snap?: Record<string, string | number | boolean | null>
): string {
  if (!snap) return '';
  const keys = Object.keys(snap).sort();
  const normalized: Record<string, string | number | boolean | null> = {};
  for (const k of keys) {
    normalized[k] = snap[k];
  }
  return JSON.stringify(normalized);
}

export function inferAuditCategory(log: Partial<AuditLog>): AuditCategory {
  if (log.category) return log.category;
  const entity = (log.entityType || '').toLowerCase();
  const action = (log.action || '').toLowerCase();

  if (
    entity.includes('session') ||
    action.includes('login') ||
    action.includes('logged in') ||
    action.includes('session') ||
    action.includes('sign-in') ||
    action.includes('sign out')
  ) {
    return 'login_session';
  }
  if (entity.includes('voucher')) {
    return 'voucher_edit';
  }
  if (
    entity.includes('gst') ||
    entity.includes('tds') ||
    entity.includes('tax') ||
    entity.includes('financial statements') ||
    action.includes('filed') ||
    action.includes('26q') ||
    action.includes('gstr') ||
    action.includes('challan 281')
  ) {
    return 'statutory_filing';
  }
  if (action.includes('attendance') || action.includes('employee') || action.includes('payroll')) {
    return 'payroll_compliance';
  }
  if (entity.includes('company') || entity.includes('user')) {
    return 'ledger_config';
  }
  return 'system_sync';
}

export function computeAuditEntryHash(entry: AuditLog, previousHash: string): string {
  const canonicalPayload = [
    String(entry.sequence ?? 0),
    entry.id,
    entry.timestamp,
    entry.userId,
    entry.userName,
    entry.userRole || '',
    entry.companyId || '',
    inferAuditCategory(entry),
    entry.entityType || '',
    entry.entityId || '',
    entry.action || '',
    entry.details || '',
    previousHash,
    entry.sessionId || '',
    entry.authMethod || '',
    stableStringifySnapshot(entry.beforeSnapshot),
    stableStringifySnapshot(entry.afterSnapshot),
    (entry.changedFields || []).join('|'),
    entry.filingForm || '',
    entry.filingPeriod || '',
    entry.filingReference || ''
  ].join('::');

  return deterministicDigest256(canonicalPayload);
}

/**
 * Seals an unsealed list of logs into an immutable chronological hash chain.
 * Returns logs sorted newest-first (head at index 0) for UI display.
 */
export function sealAuditTrailChain(logs: AuditLog[]): AuditLog[] {
  if (logs.length === 0) return [];

  // Sort chronologically ascending (oldest = sequence 1)
  const chronological = [...logs].sort((a, b) => {
    const seqDiff = (a.sequence || 0) - (b.sequence || 0);
    if (a.sequence && b.sequence && seqDiff !== 0) return seqDiff;
    const tA = new Date(a.timestamp).getTime();
    const tB = new Date(b.timestamp).getTime();
    if (tA !== tB) return tA - tB;
    return a.id.localeCompare(b.id);
  });

  let prevHash = GENESIS_AUDIT_HASH;
  const sealedChronological: AuditLog[] = chronological.map((raw, idx) => {
    const sequence = idx + 1;
    const entry: AuditLog = {
      ...raw,
      category: inferAuditCategory(raw),
      sequence,
      previousHash: prevHash,
      immutable: true
    };
    const entryHash = computeAuditEntryHash(entry, prevHash);
    prevHash = entryHash;
    return {
      ...entry,
      entryHash
    };
  });

  // Return newest first
  return sealedChronological.reverse();
}

/**
 * Verifies every link in the audit hash chain from sequence 1 (genesis) to the head entry.
 * Detects any modification, deletion of an intermediate record, or hash mismatch.
 */
export function verifyAuditTrailChain(logs: AuditLog[]): AuditChainVerificationResult {
  const verifiedAt = new Date().toISOString();
  if (logs.length === 0) {
    return {
      valid: true,
      totalEntries: 0,
      verifiedEntries: 0,
      genesisHash: GENESIS_AUDIT_HASH,
      headHash: GENESIS_AUDIT_HASH,
      verifiedAt
    };
  }

  // Sort ascending by sequence (fallback to timestamp if missing)
  const chronological = [...logs].sort((a, b) => {
    if (a.sequence !== undefined && b.sequence !== undefined) {
      return a.sequence - b.sequence;
    }
    return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
  });

  let expectedPrevHash = GENESIS_AUDIT_HASH;
  let verifiedEntries = 0;
  let genesisHash = GENESIS_AUDIT_HASH;
  let headHash = GENESIS_AUDIT_HASH;

  for (let i = 0; i < chronological.length; i++) {
    const entry = chronological[i];
    const expectedSeq = i + 1;

    if (!entry.entryHash || !entry.previousHash || entry.sequence === undefined) {
      return {
        valid: false,
        totalEntries: chronological.length,
        verifiedEntries,
        brokenSequence: entry.sequence ?? expectedSeq,
        brokenId: entry.id,
        reason: `Entry #${entry.id} is missing cryptographic seal fields (sequence, previousHash, or entryHash).`,
        genesisHash,
        headHash,
        verifiedAt
      };
    }

    if (entry.sequence !== expectedSeq) {
      return {
        valid: false,
        totalEntries: chronological.length,
        verifiedEntries,
        brokenSequence: entry.sequence,
        brokenId: entry.id,
        reason: `Sequence gap detected: expected #${expectedSeq}, found #${entry.sequence} (possible record deletion).`,
        genesisHash,
        headHash,
        verifiedAt
      };
    }

    if (entry.previousHash !== expectedPrevHash) {
      return {
        valid: false,
        totalEntries: chronological.length,
        verifiedEntries,
        brokenSequence: entry.sequence,
        brokenId: entry.id,
        reason: `Chain linkage mismatch at sequence #${entry.sequence} (previousHash does not match prior entry seal).`,
        genesisHash,
        headHash,
        verifiedAt
      };
    }

    const recomputedHash = computeAuditEntryHash(entry, expectedPrevHash);
    if (recomputedHash !== entry.entryHash) {
      return {
        valid: false,
        totalEntries: chronological.length,
        verifiedEntries,
        brokenSequence: entry.sequence,
        brokenId: entry.id,
        reason: `Payload tamper detected at sequence #${entry.sequence} (${entry.action}): recomputed digest does not match sealed entryHash.`,
        genesisHash,
        headHash,
        verifiedAt
      };
    }

    if (i === 0) genesisHash = entry.entryHash;
    headHash = entry.entryHash;
    expectedPrevHash = entry.entryHash;
    verifiedEntries++;
  }

  return {
    valid: true,
    totalEntries: chronological.length,
    verifiedEntries,
    genesisHash,
    headHash,
    verifiedAt
  };
}

export function buildVoucherSnapshot(
  v: Voucher
): Record<string, string | number | boolean | null> {
  return {
    voucherNumber: v.voucherNumber,
    voucherType: v.voucherType.toUpperCase(),
    date: v.date,
    partyName: v.partyName,
    partyGstin: v.partyGstin || 'URP',
    taxableValue: Number(v.subtotal || 0),
    gstTax: Number(v.totalTax || 0),
    tdsSection: v.tdsApplicable ? v.tdsSection || '194J' : 'None',
    tdsAmount: Number(v.tdsAmount || 0),
    grandTotal: Number(v.grandTotal || 0),
    debitAccount: v.debitAccount,
    creditAccount: v.creditAccount,
    status: v.status
  };
}

export function diffSnapshots(
  before: Record<string, string | number | boolean | null>,
  after: Record<string, string | number | boolean | null>
): string[] {
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return keys.filter((k) => before[k] !== after[k]);
}
