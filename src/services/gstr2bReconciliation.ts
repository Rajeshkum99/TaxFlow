import {
  ClientCompany,
  GSTR2BDiscrepancyFlag,
  GSTR2BEntry,
  GSTR2BReconResultRow,
  GSTR2BReconciliationSummary,
  GSTR2BVendorSummary,
  ITCClaimDecision,
  ReconciliationResolution,
  ReconciliationStatus,
  Voucher
} from '../types';

export function normalizeGstin(gstin?: string): string {
  return (gstin || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function normalizeInvoiceNo(inv?: string): string {
  return (inv || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^0+/, '');
}

function extractNumericSuffix(inv?: string): string {
  const digits = (inv || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
  return digits;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function daysBetween(dateA?: string, dateB?: string): number {
  if (!dateA || !dateB) return 9999;
  const t1 = Date.parse(`${dateA}T00:00:00Z`);
  const t2 = Date.parse(`${dateB}T00:00:00Z`);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return 9999;
  return Math.round(Math.abs(t1 - t2) / 86400000);
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function getBooksPurchaseInwardVouchers(vouchers: Voucher[]): Voucher[] {
  // Primary purchase register bills + GST-bearing inward expense/payment bills with supplier GSTIN
  return vouchers.filter(
    (v) =>
      v.status !== 'cancelled' &&
      (v.voucherType === 'purchase' ||
        (v.voucherType === 'payment' && v.totalTax > 0 && Boolean(v.partyGstin)))
  );
}

function computeClaimableBreakdown(
  books: Voucher | undefined,
  g2b: GSTR2BEntry | undefined,
  decision: ITCClaimDecision
): {
  claimableIGST: number;
  claimableCGST: number;
  claimableSGST: number;
  claimableCess: number;
  claimableITCTotal: number;
  deferredITCTotal: number;
  ineligibleITCTotal: number;
} {
  const bIgst = books?.igstTotal || 0;
  const bCgst = books?.cgstTotal || 0;
  const bSgst = books?.sgstTotal || 0;
  const bCess = books?.cessTotal || 0;
  const bTotal = round2(bIgst + bCgst + bSgst + bCess);

  const gIgst = g2b?.igstAmount || 0;
  const gCgst = g2b?.cgstAmount || 0;
  const gSgst = g2b?.sgstAmount || 0;
  const gCess = g2b?.cessAmount || 0;
  const gTotal = round2(gIgst + gCgst + gSgst + gCess);

  if (decision === 'Ineligible / Reverse ITC') {
    const baseBlocked = bTotal > 0 ? bTotal : gTotal;
    return {
      claimableIGST: 0,
      claimableCGST: 0,
      claimableSGST: 0,
      claimableCess: 0,
      claimableITCTotal: 0,
      deferredITCTotal: 0,
      ineligibleITCTotal: baseBlocked
    };
  }

  if (decision === 'Hold / Defer ITC (Rule 36(4))') {
    return {
      claimableIGST: 0,
      claimableCGST: 0,
      claimableSGST: 0,
      claimableCess: 0,
      claimableITCTotal: 0,
      deferredITCTotal: Math.max(bTotal, gTotal),
      ineligibleITCTotal: 0
    };
  }

  if (decision === 'Accept & Book in Register') {
    const cIgst = g2b ? gIgst : bIgst;
    const cCgst = g2b ? gCgst : bCgst;
    const cSgst = g2b ? gSgst : bSgst;
    const cCess = g2b ? gCess : bCess;
    return {
      claimableIGST: round2(cIgst),
      claimableCGST: round2(cCgst),
      claimableSGST: round2(cSgst),
      claimableCess: round2(cCess),
      claimableITCTotal: round2(cIgst + cCgst + cSgst + cCess),
      deferredITCTotal: 0,
      ineligibleITCTotal: 0
    };
  }

  if (decision === 'Claim as per 2B (Lower)') {
    if (!g2b) {
      return {
        claimableIGST: 0,
        claimableCGST: 0,
        claimableSGST: 0,
        claimableCess: 0,
        claimableITCTotal: 0,
        deferredITCTotal: bTotal,
        ineligibleITCTotal: 0
      };
    }
    if (!books) {
      return {
        claimableIGST: round2(gIgst),
        claimableCGST: round2(gCgst),
        claimableSGST: round2(gSgst),
        claimableCess: round2(gCess),
        claimableITCTotal: gTotal,
        deferredITCTotal: 0,
        ineligibleITCTotal: 0
      };
    }
    // Head-wise lower unless cross-head IGST vs CGST+SGST mismatch exists, in which case cap at GSTR-2B portal tax head
    const booksHasIGST = bIgst > 0 && bCgst === 0 && bSgst === 0;
    const g2bHasIGST = gIgst > 0 && gCgst === 0 && gSgst === 0;
    const booksHasCGST = bCgst + bSgst > 0 && bIgst === 0;
    const g2bHasCGST = gCgst + gSgst > 0 && gIgst === 0;
    if ((booksHasIGST && g2bHasCGST) || (booksHasCGST && g2bHasIGST)) {
      const claimTotal = Math.min(bTotal, gTotal);
      const scale = gTotal > 0 ? claimTotal / gTotal : 0;
      const cIgst = round2(gIgst * scale);
      const cCgst = round2(gCgst * scale);
      const cSgst = round2(gSgst * scale);
      const cCess = round2(gCess * scale);
      const cTot = round2(cIgst + cCgst + cSgst + cCess);
      return {
        claimableIGST: cIgst,
        claimableCGST: cCgst,
        claimableSGST: cSgst,
        claimableCess: cCess,
        claimableITCTotal: cTot,
        deferredITCTotal: round2(Math.max(0, bTotal - cTot)),
        ineligibleITCTotal: 0
      };
    }

    const cIgst = round2(Math.min(bIgst, gIgst));
    const cCgst = round2(Math.min(bCgst, gCgst));
    const cSgst = round2(Math.min(bSgst, gSgst));
    const cCess = round2(Math.min(bCess, gCess));
    const cTot = round2(cIgst + cCgst + cSgst + cCess);
    return {
      claimableIGST: cIgst,
      claimableCGST: cCgst,
      claimableSGST: cSgst,
      claimableCess: cCess,
      claimableITCTotal: cTot,
      deferredITCTotal: round2(Math.max(0, bTotal - cTot)),
      ineligibleITCTotal: 0
    };
  }

  // Claim Full ITC (Books)
  const cIgst = books ? bIgst : gIgst;
  const cCgst = books ? bCgst : gCgst;
  const cSgst = books ? bSgst : gSgst;
  const cCess = books ? bCess : gCess;
  return {
    claimableIGST: round2(cIgst),
    claimableCGST: round2(cCgst),
    claimableSGST: round2(cSgst),
    claimableCess: round2(cCess),
    claimableITCTotal: round2(cIgst + cCgst + cSgst + cCess),
    deferredITCTotal: 0,
    ineligibleITCTotal: 0
  };
}

function evaluateMatchedPair(
  books: Voucher,
  g2b: GSTR2BEntry,
  tolerance: number,
  resolution?: ReconciliationResolution
): GSTR2BReconResultRow {
  const flags: GSTR2BDiscrepancyFlag[] = [];
  const booksTax = round2(books.totalTax);
  const g2bTax = round2(g2b.totalTax);
  const booksTaxable = round2(books.subtotal);
  const g2bTaxable = round2(g2b.taxableValue);
  const taxDiff = round2(booksTax - g2bTax);
  const taxableDiff = round2(booksTaxable - g2bTaxable);
  const absTaxDiff = Math.abs(taxDiff);
  const absTaxableDiff = Math.abs(taxableDiff);

  const isIneligible17_5 =
    books.itcEligibility === 'ineligible_17_5' || books.itcEligibility === 'exempt';

  if (isIneligible17_5) {
    flags.push({
      code: 'DISC_SEC_17_5',
      severity: 'critical',
      label: 'Blocked ITC u/s 17(5)',
      description: `Voucher marked "${books.itcEligibility === 'exempt' ? 'Exempt Supply' : 'Ineligible u/s 17(5)'}" — credit is blocked under CGST Act Sec 17(5) and must be reversed in GSTR-3B Table 4(B)(1).`
    });
  }

  if (g2b.itcAvailability === 'Not Available') {
    flags.push({
      code: 'DISC_2B_NOT_AVAILABLE',
      severity: 'critical',
      label: '2B Marks ITC Unavailable',
      description: g2b.reasonNotAvailable || 'GST Portal GSTR-2B classifies this invoice as ITC Not Available (e.g. POS mismatch / Sec 16(4) cut-off).'
    });
  }

  if (g2b.reverseCharge === 'Y') {
    flags.push({
      code: 'DISC_RCM',
      severity: 'info',
      label: 'Reverse Charge (RCM)',
      description: 'Attracting Reverse Charge Mechanism u/s 9(3)/9(4); ITC available only after cash discharge under Table 3.1(d).'
    });
  }

  // Head mismatch check (IGST vs CGST+SGST)
  const booksIgstOnly = books.igstTotal > 0 && books.cgstTotal === 0 && books.sgstTotal === 0;
  const booksCgstOnly = books.cgstTotal + books.sgstTotal > 0 && books.igstTotal === 0;
  const g2bIgstOnly = g2b.igstAmount > 0 && g2b.cgstAmount === 0 && g2b.sgstAmount === 0;
  const g2bCgstOnly = g2b.cgstAmount + g2b.sgstAmount > 0 && g2b.igstAmount === 0;
  const headMismatch = (booksIgstOnly && g2bCgstOnly) || (booksCgstOnly && g2bIgstOnly);

  if (headMismatch) {
    flags.push({
      code: 'DISC_HEAD_MISMATCH',
      severity: 'critical',
      label: 'IGST vs CGST/SGST Head Mismatch',
      description: `Books booked ${booksIgstOnly ? `IGST ₹${books.igstTotal.toLocaleString('en-IN')}` : `CGST+SGST ₹${(books.cgstTotal + books.sgstTotal).toLocaleString('en-IN')}`}, whereas GSTR-2B reflects ${g2bIgstOnly ? `IGST ₹${g2b.igstAmount.toLocaleString('en-IN')}` : `CGST+SGST ₹${(g2b.cgstAmount + g2b.sgstAmount).toLocaleString('en-IN')}`}. Verify Place of Supply.`
    });
  }

  // Tax difference beyond tolerance
  if (absTaxDiff > tolerance) {
    if (taxDiff > 0) {
      flags.push({
        code: 'DISC_TAX_EXCESS_BOOKS',
        severity: 'critical',
        label: `Excess in Books (+₹${absTaxDiff.toLocaleString('en-IN')})`,
        description: `Purchase Register claims ₹${booksTax.toLocaleString('en-IN')} vs GSTR-2B ₹${g2bTax.toLocaleString('en-IN')}. Excess claim above 2B violates Rule 36(4) / Sec 16(2)(aa).`
      });
    } else {
      flags.push({
        code: 'DISC_TAX_EXCESS_2B',
        severity: 'warning',
        label: `Higher in 2B (-₹${absTaxDiff.toLocaleString('en-IN')})`,
        description: `GSTR-2B shows ₹${g2bTax.toLocaleString('en-IN')} vs Books ₹${booksTax.toLocaleString('en-IN')}. Potential unclaimed ITC or unrecorded debit/invoice value.`
      });
    }
  } else if (absTaxDiff > 0 && absTaxDiff <= tolerance) {
    flags.push({
      code: 'DISC_TOLERANCE_OK',
      severity: 'info',
      label: `Rounding Variance (₹${absTaxDiff})`,
      description: `Tax variance of ₹${absTaxDiff} is within configured ₹${tolerance} reconciliation tolerance.`
    });
  }

  // Taxable value check beyond tolerance
  if (absTaxableDiff > tolerance) {
    flags.push({
      code: 'DISC_TAXABLE_DIFF',
      severity: 'warning',
      label: `Taxable Diff (₹${absTaxableDiff.toLocaleString('en-IN')})`,
      description: `Taxable base differs: Books ₹${booksTaxable.toLocaleString('en-IN')} vs 2B ₹${g2bTaxable.toLocaleString('en-IN')}.`
    });
  }

  // Date diff check
  const dateDiffDays = daysBetween(books.date, g2b.invoiceDate);
  if (dateDiffDays > 0) {
    flags.push({
      code: 'DISC_DATE_MISMATCH',
      severity: dateDiffDays > 5 ? 'warning' : 'info',
      label: `Date Diff (${dateDiffDays}d)`,
      description: `Books date (${books.date}) differs from GSTR-2B invoice date (${g2b.invoiceDate}) by ${dateDiffDays} day(s).`
    });
  }

  // Invoice format check
  if (books.voucherNumber.trim().toUpperCase() !== g2b.invoiceNumber.trim().toUpperCase()) {
    flags.push({
      code: 'DISC_INV_FORMAT',
      severity: 'info',
      label: 'Invoice Format Variance',
      description: `Matched via fuzzy/normalized key: Books "${books.voucherNumber}" vs 2B "${g2b.invoiceNumber}".`
    });
  }

  // Determine overall status & recommended decision
  let status: ReconciliationStatus = 'Exact Match';
  let recommendedDecision: ITCClaimDecision = 'Claim Full ITC';

  if (isIneligible17_5 || g2b.itcAvailability === 'Not Available') {
    status = 'Ineligible ITC u/s 17(5)';
    recommendedDecision = 'Ineligible / Reverse ITC';
  } else if (headMismatch) {
    status = 'Tax Head Mismatch (IGST vs CGST/SGST)';
    recommendedDecision = 'Hold / Defer ITC (Rule 36(4))';
  } else if (absTaxDiff > tolerance || absTaxableDiff > tolerance) {
    status = 'Value / Tax Mismatch';
    recommendedDecision = taxDiff > 0 ? 'Claim as per 2B (Lower)' : 'Claim Full ITC';
  } else if (dateDiffDays > 3 || books.voucherNumber.trim().toUpperCase() !== g2b.invoiceNumber.trim().toUpperCase()) {
    status = absTaxDiff > 0 ? 'Matched (Within Tolerance)' : 'Date / Invoice # Mismatch';
    recommendedDecision = 'Claim as per 2B (Lower)';
  } else if (absTaxDiff > 0) {
    status = 'Matched (Within Tolerance)';
    recommendedDecision = 'Claim as per 2B (Lower)';
  } else {
    status = 'Exact Match';
    recommendedDecision = 'Claim Full ITC';
  }

  const selectedDecision = resolution?.decision || recommendedDecision;
  const breakdown = computeClaimableBreakdown(books, g2b, selectedDecision);
  const pairKey = `${normalizeGstin(g2b.supplierGstin)}__${books.id}__${g2b.id}`;

  return {
    pairKey,
    status,
    booksVoucher: books,
    gstr2bEntry: g2b,
    supplierGstin: normalizeGstin(g2b.supplierGstin || books.partyGstin),
    supplierName: books.partyName || g2b.supplierName,
    invoiceNumber: books.voucherNumber,
    gstr2bInvoiceNumber: g2b.invoiceNumber,
    invoiceDate: books.date,
    gstr2bInvoiceDate: g2b.invoiceDate,
    booksTaxable,
    gstr2bTaxable: g2bTaxable,
    booksTax,
    gstr2bTax: g2bTax,
    booksIGST: books.igstTotal,
    booksCGST: books.cgstTotal,
    booksSGST: books.sgstTotal,
    gstr2bIGST: g2b.igstAmount,
    gstr2bCGST: g2b.cgstAmount,
    gstr2bSGST: g2b.sgstAmount,
    taxableDifference: taxableDiff,
    taxDifference: taxDiff,
    flags,
    hasCriticalFlag: flags.some((f) => f.severity === 'critical'),
    hasWarningFlag: flags.some((f) => f.severity === 'warning'),
    recommendedDecision,
    selectedDecision,
    isOverridden: Boolean(resolution && resolution.decision !== recommendedDecision),
    ...breakdown,
    resolutionNote: resolution?.remarks,
    resolvedBy: resolution?.resolvedBy,
    resolvedAt: resolution?.resolvedAt
  };
}

export function reconcileGSTR2BWithPurchaseRegister(params: {
  vouchers: Voucher[];
  gstr2bEntries: GSTR2BEntry[];
  resolutions?: Record<string, ReconciliationResolution>;
  toleranceAmount?: number;
  returnPeriod?: string;
}): {
  rows: GSTR2BReconResultRow[];
  summary: GSTR2BReconciliationSummary;
  vendorSummaries: GSTR2BVendorSummary[];
} {
  const tolerance = params.toleranceAmount ?? 10;
  const resolutions = params.resolutions || {};
  const booksVouchers = getBooksPurchaseInwardVouchers(params.vouchers);

  // Filter GSTR-2B entries by period if specified and entries exist for that period; otherwise include all company 2B entries
  const periodEntries =
    params.returnPeriod && params.returnPeriod !== 'All'
      ? params.gstr2bEntries.filter(
          (e) => e.returnPeriod.toLowerCase() === params.returnPeriod!.toLowerCase()
        )
      : params.gstr2bEntries;
  const active2BEntries = periodEntries.length > 0 ? periodEntries : params.gstr2bEntries;

  const matchedBookIds = new Set<string>();
  const matched2BIds = new Set<string>();
  const rows: GSTR2BReconResultRow[] = [];

  // PASS 1: Exact Normalized GSTIN + Exact Normalized Invoice Number
  for (const bv of booksVouchers) {
    const bGstin = normalizeGstin(bv.partyGstin);
    const bInv = normalizeInvoiceNo(bv.voucherNumber);
    if (!bGstin || !bInv) continue;

    const match2b = active2BEntries.find(
      (g) =>
        !matched2BIds.has(g.id) &&
        normalizeGstin(g.supplierGstin) === bGstin &&
        normalizeInvoiceNo(g.invoiceNumber) === bInv
    );

    if (match2b) {
      matchedBookIds.add(bv.id);
      matched2BIds.add(match2b.id);
      const pairKey = `${bGstin}__${bv.id}__${match2b.id}`;
      rows.push(evaluateMatchedPair(bv, match2b, tolerance, resolutions[pairKey]));
    }
  }

  // PASS 2: Fuzzy Match on Same Supplier GSTIN (numeric suffix / Levenshtein <= 2 / close tax + date within 45d)
  for (const bv of booksVouchers) {
    if (matchedBookIds.has(bv.id)) continue;
    const bGstin = normalizeGstin(bv.partyGstin);
    const bInv = normalizeInvoiceNo(bv.voucherNumber);
    const bDigits = extractNumericSuffix(bv.voucherNumber);
    if (!bGstin) continue;

    let bestCandidate: GSTR2BEntry | undefined;
    let bestScore = -1;

    for (const g of active2BEntries) {
      if (matched2BIds.has(g.id)) continue;
      if (normalizeGstin(g.supplierGstin) !== bGstin) continue;

      const gInv = normalizeInvoiceNo(g.invoiceNumber);
      const gDigits = extractNumericSuffix(g.invoiceNumber);
      const dist = levenshtein(bInv, gInv);
      const suffixMatch = Boolean(bDigits && gDigits && (bDigits === gDigits || bDigits.endsWith(gDigits) || gDigits.endsWith(bDigits)));
      const taxClose = Math.abs(bv.totalTax - g.totalTax) <= Math.max(tolerance, bv.totalTax * 0.05);
      const dateClose = daysBetween(bv.date, g.invoiceDate) <= 45;

      let score = 0;
      if (dist <= 2) score += 60;
      if (suffixMatch) score += 50;
      if (taxClose) score += 30;
      if (dateClose) score += 20;

      if (score >= 50 && score > bestScore) {
        bestScore = score;
        bestCandidate = g;
      }
    }

    if (bestCandidate) {
      matchedBookIds.add(bv.id);
      matched2BIds.add(bestCandidate.id);
      const pairKey = `${bGstin}__${bv.id}__${bestCandidate.id}`;
      rows.push(evaluateMatchedPair(bv, bestCandidate, tolerance, resolutions[pairKey]));
    }
  }

  // PASS 3A: Remaining Books Vouchers -> Missing in GSTR-2B (Books Only)
  for (const bv of booksVouchers) {
    if (matchedBookIds.has(bv.id)) continue;
    const gstin = normalizeGstin(bv.partyGstin) || 'URP-MISSING-GSTIN';
    const pairKey = `${gstin}__${bv.id}__MISSING2B`;
    const isBlocked = bv.itcEligibility === 'ineligible_17_5' || bv.itcEligibility === 'exempt';

    const flags: GSTR2BDiscrepancyFlag[] = [
      {
        code: 'DISC_MISSING_2B',
        severity: 'critical',
        label: 'Missing in GSTR-2B (Supplier Non-Filer)',
        description: `Invoice #${bv.voucherNumber} is recorded in Purchase Register (₹${bv.totalTax.toLocaleString('en-IN')} ITC) but not reflected in supplier's GSTR-1/GSTR-2B. Cannot claim ITC under Sec 16(2)(aa) & Rule 36(4).`
      }
    ];
    if (isBlocked) {
      flags.push({
        code: 'DISC_SEC_17_5',
        severity: 'critical',
        label: 'Blocked ITC u/s 17(5)',
        description: 'Additionally marked as blocked/ineligible credit u/s 17(5).'
      });
    }

    const recommendedDecision: ITCClaimDecision = isBlocked
      ? 'Ineligible / Reverse ITC'
      : 'Hold / Defer ITC (Rule 36(4))';
    const resolution = resolutions[pairKey];
    const selectedDecision = resolution?.decision || recommendedDecision;
    const breakdown = computeClaimableBreakdown(bv, undefined, selectedDecision);

    rows.push({
      pairKey,
      status: isBlocked ? 'Ineligible ITC u/s 17(5)' : 'Missing in GSTR-2B (Books Only)',
      booksVoucher: bv,
      gstr2bEntry: undefined,
      supplierGstin: gstin,
      supplierName: bv.partyName,
      invoiceNumber: bv.voucherNumber,
      invoiceDate: bv.date,
      booksTaxable: round2(bv.subtotal),
      gstr2bTaxable: 0,
      booksTax: round2(bv.totalTax),
      gstr2bTax: 0,
      booksIGST: bv.igstTotal,
      booksCGST: bv.cgstTotal,
      booksSGST: bv.sgstTotal,
      gstr2bIGST: 0,
      gstr2bCGST: 0,
      gstr2bSGST: 0,
      taxableDifference: round2(bv.subtotal),
      taxDifference: round2(bv.totalTax),
      flags,
      hasCriticalFlag: true,
      hasWarningFlag: false,
      recommendedDecision,
      selectedDecision,
      isOverridden: Boolean(resolution && resolution.decision !== recommendedDecision),
      ...breakdown,
      resolutionNote: resolution?.remarks,
      resolvedBy: resolution?.resolvedBy,
      resolvedAt: resolution?.resolvedAt
    });
  }

  // PASS 3B: Remaining GSTR-2B Entries -> Missing in Books (2B Only)
  for (const g2b of active2BEntries) {
    if (matched2BIds.has(g2b.id)) continue;
    const gstin = normalizeGstin(g2b.supplierGstin);
    const pairKey = `${gstin}__MISSINGBOOKS__${g2b.id}`;
    const flags: GSTR2BDiscrepancyFlag[] = [
      {
        code: 'DISC_MISSING_BOOKS',
        severity: 'warning',
        label: 'Missing in Purchase Register',
        description: `Vendor ${g2b.supplierName} uploaded invoice #${g2b.invoiceNumber} (Tax ₹${g2b.totalTax.toLocaleString('en-IN')}) in GSTR-1/2B, but no purchase voucher exists in Books. Verify receipt of goods/services & book invoice.`
      }
    ];
    if (g2b.itcAvailability === 'Not Available') {
      flags.push({
        code: 'DISC_2B_NOT_AVAILABLE',
        severity: 'critical',
        label: '2B Marks ITC Unavailable',
        description: g2b.reasonNotAvailable || 'GSTR-2B marks ITC as Not Available.'
      });
    }

    const recommendedDecision: ITCClaimDecision =
      g2b.itcAvailability === 'Not Available'
        ? 'Ineligible / Reverse ITC'
        : 'Hold / Defer ITC (Rule 36(4))';
    const resolution = resolutions[pairKey];
    const selectedDecision = resolution?.decision || recommendedDecision;
    const breakdown = computeClaimableBreakdown(undefined, g2b, selectedDecision);

    rows.push({
      pairKey,
      status: 'Missing in Books (2B Only)',
      booksVoucher: undefined,
      gstr2bEntry: g2b,
      supplierGstin: gstin,
      supplierName: g2b.supplierName,
      invoiceNumber: g2b.invoiceNumber,
      gstr2bInvoiceNumber: g2b.invoiceNumber,
      invoiceDate: g2b.invoiceDate,
      gstr2bInvoiceDate: g2b.invoiceDate,
      booksTaxable: 0,
      gstr2bTaxable: round2(g2b.taxableValue),
      booksTax: 0,
      gstr2bTax: round2(g2b.totalTax),
      booksIGST: 0,
      booksCGST: 0,
      booksSGST: 0,
      gstr2bIGST: g2b.igstAmount,
      gstr2bCGST: g2b.cgstAmount,
      gstr2bSGST: g2b.sgstAmount,
      taxableDifference: round2(-g2b.taxableValue),
      taxDifference: round2(-g2b.totalTax),
      flags,
      hasCriticalFlag: flags.some((f) => f.severity === 'critical'),
      hasWarningFlag: true,
      recommendedDecision,
      selectedDecision,
      isOverridden: Boolean(resolution && resolution.decision !== recommendedDecision),
      ...breakdown,
      resolutionNote: resolution?.remarks,
      resolvedBy: resolution?.resolvedBy,
      resolvedAt: resolution?.resolvedAt
    });
  }

  // Sort: Discrepancies / Critical items first, Exact Matches last
  const priorityOrder: Record<ReconciliationStatus, number> = {
    'Missing in GSTR-2B (Books Only)': 1,
    'Tax Head Mismatch (IGST vs CGST/SGST)': 2,
    'Value / Tax Mismatch': 3,
    'Missing in Books (2B Only)': 4,
    'Ineligible ITC u/s 17(5)': 5,
    'Date / Invoice # Mismatch': 6,
    'Matched (Within Tolerance)': 7,
    'Exact Match': 8
  };
  rows.sort((a, b) => priorityOrder[a.status] - priorityOrder[b.status]);

  // Summary Computation
  const exactMatchCount = rows.filter((r) => r.status === 'Exact Match').length;
  const toleranceMatchCount = rows.filter((r) => r.status === 'Matched (Within Tolerance)').length;
  const mismatchCount = rows.filter(
    (r) =>
      r.status === 'Value / Tax Mismatch' ||
      r.status === 'Tax Head Mismatch (IGST vs CGST/SGST)' ||
      r.status === 'Date / Invoice # Mismatch'
  ).length;
  const missingIn2BCount = rows.filter((r) => r.status === 'Missing in GSTR-2B (Books Only)').length;
  const missingInBooksCount = rows.filter((r) => r.status === 'Missing in Books (2B Only)').length;
  const ineligible17_5Count = rows.filter((r) => r.status === 'Ineligible ITC u/s 17(5)').length;
  const discrepancyCount = rows.filter(
    (r) => r.status !== 'Exact Match' && r.status !== 'Matched (Within Tolerance)'
  ).length;

  const booksTotalTaxable = round2(rows.reduce((s, r) => s + r.booksTaxable, 0));
  const gstr2bTotalTaxable = round2(rows.reduce((s, r) => s + r.gstr2bTaxable, 0));
  const booksTotalTax = round2(rows.reduce((s, r) => s + r.booksTax, 0));
  const gstr2bTotalTax = round2(rows.reduce((s, r) => s + r.gstr2bTax, 0));
  const claimableIGST = round2(rows.reduce((s, r) => s + r.claimableIGST, 0));
  const claimableCGST = round2(rows.reduce((s, r) => s + r.claimableCGST, 0));
  const claimableSGST = round2(rows.reduce((s, r) => s + r.claimableSGST, 0));
  const claimableCess = round2(rows.reduce((s, r) => s + r.claimableCess, 0));
  const claimableITCTotal = round2(rows.reduce((s, r) => s + r.claimableITCTotal, 0));
  const deferredITCTotal = round2(rows.reduce((s, r) => s + r.deferredITCTotal, 0));
  const ineligibleITCTotal = round2(rows.reduce((s, r) => s + r.ineligibleITCTotal, 0));
  const netVarianceAbs = round2(rows.reduce((s, r) => s + Math.abs(r.taxDifference), 0));
  const matchRatePct =
    rows.length > 0
      ? Math.round(((exactMatchCount + toleranceMatchCount) / rows.length) * 100)
      : 100;

  // Vendor Compliance Scorecard
  const vendorMap = new Map<string, GSTR2BVendorSummary>();
  for (const r of rows) {
    const key = r.supplierGstin || r.supplierName;
    const existing = vendorMap.get(key) || {
      supplierGstin: r.supplierGstin,
      supplierName: r.supplierName,
      totalInvoices: 0,
      matchedCount: 0,
      mismatchCount: 0,
      missingIn2BCount: 0,
      missingInBooksCount: 0,
      booksTax: 0,
      gstr2bTax: 0,
      claimableITC: 0,
      atRiskITC: 0,
      netTaxVariance: 0,
      complianceRating: 'Compliant' as const
    };

    existing.totalInvoices += 1;
    if (r.status === 'Exact Match' || r.status === 'Matched (Within Tolerance)' || r.status === 'Ineligible ITC u/s 17(5)') {
      if (r.status !== 'Ineligible ITC u/s 17(5)') existing.matchedCount += 1;
    } else if (r.status === 'Missing in GSTR-2B (Books Only)') {
      existing.missingIn2BCount += 1;
    } else if (r.status === 'Missing in Books (2B Only)') {
      existing.missingInBooksCount += 1;
    } else {
      existing.mismatchCount += 1;
    }

    existing.booksTax = round2(existing.booksTax + r.booksTax);
    existing.gstr2bTax = round2(existing.gstr2bTax + r.gstr2bTax);
    existing.claimableITC = round2(existing.claimableITC + r.claimableITCTotal);
    existing.atRiskITC = round2(existing.atRiskITC + r.deferredITCTotal);
    existing.netTaxVariance = round2(existing.netTaxVariance + r.taxDifference);

    if (existing.missingIn2BCount > 0 || existing.atRiskITC > 0 && existing.mismatchCount > 0) {
      existing.complianceRating = 'Non-Compliant Risk';
    } else if (existing.mismatchCount > 0 || existing.missingInBooksCount > 0 || existing.atRiskITC > 0) {
      existing.complianceRating = 'Attention Needed';
    } else {
      existing.complianceRating = 'Compliant';
    }

    vendorMap.set(key, existing);
  }

  const vendorSummaries = Array.from(vendorMap.values()).sort((a, b) => b.atRiskITC - a.atRiskITC);

  return {
    rows,
    summary: {
      totalPairs: rows.length,
      exactMatchCount,
      toleranceMatchCount,
      mismatchCount,
      missingIn2BCount,
      missingInBooksCount,
      ineligible17_5Count,
      discrepancyCount,
      booksTotalTaxable,
      gstr2bTotalTaxable,
      booksTotalTax,
      gstr2bTotalTax,
      claimableITCTotal,
      claimableIGST,
      claimableCGST,
      claimableSGST,
      claimableCess,
      deferredITCTotal,
      ineligibleITCTotal,
      netVarianceAbs,
      matchRatePct
    },
    vendorSummaries
  };
}

export function parseGSTR2BJsonPayload(
  rawText: string,
  companyId: string,
  returnPeriod: string
): { entries: GSTR2BEntry[]; warnings: string[] } {
  const warnings: string[] = [];
  const entries: GSTR2BEntry[] = [];

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { entries: [], warnings: ['Invalid JSON syntax. Please provide valid GSTR-2B portal JSON or an array of GSTR-2B invoice objects.'] };
  }

  // Case 1: Array of simplified GSTR2BEntry-like objects
  if (Array.isArray(parsed)) {
    parsed.forEach((item, idx) => {
      if (!item || (!item.supplierGstin && !item.ctin)) {
        warnings.push(`Skipped row #${idx + 1}: missing supplier GSTIN.`);
        return;
      }
      const igst = Number(item.igstAmount ?? item.igst ?? 0);
      const cgst = Number(item.cgstAmount ?? item.cgst ?? 0);
      const sgst = Number(item.sgstAmount ?? item.sgst ?? 0);
      const cess = Number(item.cessAmount ?? item.cess ?? 0);
      const taxable = Number(item.taxableValue ?? item.txval ?? 0);
      const totalTax = round2(Number(item.totalTax ?? igst + cgst + sgst + cess));
      const gstin = normalizeGstin(item.supplierGstin || item.ctin);

      entries.push({
        id: item.id || `2b-imp-${Date.now()}-${idx}`,
        companyId,
        returnPeriod: item.returnPeriod || returnPeriod,
        supplierGstin: gstin,
        supplierName: item.supplierName || item.trdnm || `Supplier (${gstin})`,
        invoiceNumber: String(item.invoiceNumber || item.inum || `INV-${idx + 1}`),
        invoiceDate: String(item.invoiceDate || item.dt || new Date().toISOString().slice(0, 10)),
        invoiceType: item.invoiceType || 'B2B',
        placeOfSupply: String(item.placeOfSupply || item.pos || gstin.slice(0, 2) || '27'),
        reverseCharge: item.reverseCharge === 'Y' || item.rev === 'Y' ? 'Y' : 'N',
        taxableValue: taxable,
        igstAmount: igst,
        cgstAmount: cgst,
        sgstAmount: sgst,
        cessAmount: cess,
        totalTax,
        invoiceValue: round2(Number(item.invoiceValue ?? item.val ?? taxable + totalTax)),
        itcAvailability: item.itcAvailability || (item.itcavl === 'N' ? 'Not Available' : 'Available'),
        gstr1FilingStatus: item.gstr1FilingStatus || 'Filed',
        gstr1FilingDate: item.gstr1FilingDate,
        reasonNotAvailable: item.reasonNotAvailable,
        source: 'JSON Upload'
      });
    });
    return { entries, warnings };
  }

  // Case 2: Official GSTN GSTR-2B schema (`data.docdata.b2b` or `docdata.b2b`)
  const b2bList =
    parsed?.data?.docdata?.b2b ||
    parsed?.docdata?.b2b ||
    parsed?.b2b ||
    [];

  if (Array.isArray(b2bList) && b2bList.length > 0) {
    b2bList.forEach((supplierBlock: any, sIdx: number) => {
      const gstin = normalizeGstin(supplierBlock.ctin);
      const supplierName = supplierBlock.trdnm || `Registered Supplier (${gstin})`;
      const filingDate = supplierBlock.supfildt;
      const invs = Array.isArray(supplierBlock.inv) ? supplierBlock.inv : [];
      invs.forEach((inv: any, iIdx: number) => {
        const items = Array.isArray(inv.items) ? inv.items : [];
        let taxable = Number(inv.txval ?? 0);
        let igst = Number(inv.igst ?? 0);
        let cgst = Number(inv.cgst ?? 0);
        let sgst = Number(inv.sgst ?? 0);
        let cess = Number(inv.cess ?? 0);

        if (items.length > 0 && taxable === 0) {
          for (const it of items) {
            taxable += Number(it.txval ?? 0);
            igst += Number(it.igst ?? 0);
            cgst += Number(it.cgst ?? 0);
            sgst += Number(it.sgst ?? 0);
            cess += Number(it.cess ?? 0);
          }
        }

        // Convert DD-MM-YYYY from GSTN JSON to YYYY-MM-DD if needed
        let rawDate = String(inv.dt || '');
        if (/^\d{2}-\d{2}-\d{4}$/.test(rawDate)) {
          const [dd, mm, yyyy] = rawDate.split('-');
          rawDate = `${yyyy}-${mm}-${dd}`;
        }

        const totalTax = round2(igst + cgst + sgst + cess);
        entries.push({
          id: `2b-gstn-${Date.now()}-${sIdx}-${iIdx}`,
          companyId,
          returnPeriod,
          supplierGstin: gstin,
          supplierName,
          invoiceNumber: String(inv.inum || `2B-${sIdx + 1}-${iIdx + 1}`),
          invoiceDate: rawDate || new Date().toISOString().slice(0, 10),
          invoiceType: 'B2B',
          placeOfSupply: String(inv.pos || gstin.slice(0, 2) || '27'),
          reverseCharge: inv.rev === 'Y' ? 'Y' : 'N',
          taxableValue: round2(taxable),
          igstAmount: round2(igst),
          cgstAmount: round2(cgst),
          sgstAmount: round2(sgst),
          cessAmount: round2(cess),
          totalTax,
          invoiceValue: round2(Number(inv.val ?? taxable + totalTax)),
          itcAvailability: inv.itcavl === 'N' ? 'Not Available' : 'Available',
          gstr1FilingStatus: 'Filed',
          gstr1FilingDate: filingDate,
          reasonNotAvailable: inv.rsn,
          source: 'JSON Upload'
        });
      });
    });
  } else {
    warnings.push('No GSTR-2B B2B invoice blocks (docdata.b2b or array) found in JSON.');
  }

  return { entries, warnings };
}

export function buildPurchaseVoucherFromGSTR2B(
  entry: GSTR2BEntry,
  company: ClientCompany,
  createdBy: string
): Voucher {
  const isInterState = entry.igstAmount > 0 && entry.cgstAmount === 0;
  const gstRate =
    entry.taxableValue > 0
      ? Math.round((entry.totalTax / entry.taxableValue) * 100)
      : 18;

  return {
    id: `vch-2b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    companyId: company.id,
    voucherNumber: entry.invoiceNumber,
    voucherType: 'purchase',
    date: entry.invoiceDate,
    partyName: entry.supplierName,
    partyGstin: entry.supplierGstin,
    partyPan: entry.supplierGstin.length >= 12 ? entry.supplierGstin.slice(2, 12) : undefined,
    partyStateCode: entry.placeOfSupply || entry.supplierGstin.slice(0, 2),
    isInterState,
    items: [
      {
        id: `item-2b-${Date.now()}`,
        description: `Inward Supply imported from GSTR-2B (${entry.returnPeriod})`,
        hsnSac: '9983',
        quantity: 1,
        unit: 'NOS',
        rate: entry.taxableValue,
        discount: 0,
        taxableValue: entry.taxableValue,
        gstRate,
        cgstAmount: entry.cgstAmount,
        sgstAmount: entry.sgstAmount,
        igstAmount: entry.igstAmount,
        cessAmount: entry.cessAmount,
        totalAmount: entry.invoiceValue
      }
    ],
    subtotal: entry.taxableValue,
    totalTax: entry.totalTax,
    cgstTotal: entry.cgstAmount,
    sgstTotal: entry.sgstAmount,
    igstTotal: entry.igstAmount,
    cessTotal: entry.cessAmount,
    grandTotal: entry.invoiceValue,
    tdsApplicable: false,
    netPayableReceivable: entry.invoiceValue,
    debitAccount: 'Purchase / Operating Expenses A/c',
    creditAccount: entry.supplierName,
    narration: `Auto-booked from GSTR-2B reconciliation (${entry.returnPeriod}) against Supplier GSTIN ${entry.supplierGstin}.`,
    status: 'reconciled',
    itcEligibility: entry.itcAvailability === 'Not Available' ? 'ineligible_17_5' : 'eligible',
    createdAt: new Date().toISOString(),
    createdBy
  };
}

export function buildVendorFollowUpNotice(
  vendor: GSTR2BVendorSummary,
  discrepantRows: GSTR2BReconResultRow[],
  companyName: string,
  companyGstin: string,
  returnPeriod: string
): string {
  const lines = discrepantRows.map((r, idx) => {
    const issueSummary = r.flags.map((f) => f.label).join('; ');
    return `${idx + 1}. Inv #${r.invoiceNumber} (Dt: ${r.invoiceDate}) | Books Tax: ₹${r.booksTax.toLocaleString('en-IN')} | GSTR-2B Tax: ₹${r.gstr2bTax.toLocaleString('en-IN')} | Issue: ${issueSummary}`;
  });

  return [
    `Subject: Urgent GST Reconciliation Notice (Sec 16(2)(aa) / Rule 36(4)) - ${returnPeriod} | ${companyName} (${companyGstin})`,
    '',
    `Dear Accounts & GST Compliance Team (${vendor.supplierName} - GSTIN: ${vendor.supplierGstin}),`,
    '',
    `During our automated GSTR-2B vs Purchase Register reconciliation for ${returnPeriod}, we identified discrepancies affecting Input Tax Credit (ITC) of ₹${vendor.atRiskITC.toLocaleString('en-IN')}:`,
    '',
    ...lines,
    '',
    'Action Requested:',
    '- Please verify and file/amend the above B2B invoice(s) in your upcoming GSTR-1 / IFF so they reflect accurately in our GSTR-2B.',
    '- Kindly note that under Section 16(2)(aa) of the CGST Act, ITC not appearing in GSTR-2B is being held on deferment pending portal compliance.',
    '',
    `Regards,`,
    `Finance & GST Desk — ${companyName}`
  ].join('\n');
}
