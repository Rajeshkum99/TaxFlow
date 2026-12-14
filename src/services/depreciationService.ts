import {
  AssetCategoryCoAct,
  AssetMethodCoAct,
  AssetShiftType,
  ClientCompany,
  FixedAsset,
  FixedAssetCoActRow,
  FixedAssetScheduleReport,
  ITAssetBlockId,
  ITBlockAssetBreakdown,
  ITBlockDepreciationSummary
} from '../types';

export interface CoActCategoryPreset {
  category: AssetCategoryCoAct;
  usefulLifeYears: number;
  defaultMethod: AssetMethodCoAct;
  defaultITBlockId: ITAssetBlockId;
  scheduleIIRef: string;
  allowShiftMultiplier: boolean;
}

export const CO_ACT_CATEGORY_PRESETS: Record<AssetCategoryCoAct, CoActCategoryPreset> = {
  'Computers & End-User Devices': {
    category: 'Computers & End-User Devices',
    usefulLifeYears: 3,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B6_COMPUTERS_40',
    scheduleIIRef: 'Part C - XII(ii) End User Devices (Laptops/Desktops)',
    allowShiftMultiplier: false
  },
  'Servers & Networks': {
    category: 'Servers & Networks',
    usefulLifeYears: 6,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B6_COMPUTERS_40',
    scheduleIIRef: 'Part C - XII(i) Servers & Networks',
    allowShiftMultiplier: false
  },
  'Plant & Machinery (General)': {
    category: 'Plant & Machinery (General)',
    usefulLifeYears: 15,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B4_PM_15',
    scheduleIIRef: 'Part C - IV General Plant & Machinery (NESD)',
    allowShiftMultiplier: true
  },
  'Furniture & Fittings': {
    category: 'Furniture & Fittings',
    usefulLifeYears: 10,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B3_FURNITURE',
    scheduleIIRef: 'Part C - V General Furniture & Fittings',
    allowShiftMultiplier: false
  },
  'Office Equipment': {
    category: 'Office Equipment',
    usefulLifeYears: 5,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B4_PM_15',
    scheduleIIRef: 'Part C - XI Office Equipment',
    allowShiftMultiplier: false
  },
  'Motor Cars & Vehicles': {
    category: 'Motor Cars & Vehicles',
    usefulLifeYears: 8,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B4_PM_15',
    scheduleIIRef: 'Part C - VI(2) Motor Cycles, Scooters & Motor Cars',
    allowShiftMultiplier: false
  },
  'Commercial Vehicles & Lorries': {
    category: 'Commercial Vehicles & Lorries',
    usefulLifeYears: 6,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B5_VEHICLES_30',
    scheduleIIRef: 'Part C - VI(1) Motor Buses, Lorries & Taxis',
    allowShiftMultiplier: false
  },
  'Electrical Installations': {
    category: 'Electrical Installations',
    usefulLifeYears: 10,
    defaultMethod: 'WDV',
    defaultITBlockId: 'IT_B3_FURNITURE',
    scheduleIIRef: 'Part C - X Electrical Installations & Equipment',
    allowShiftMultiplier: true
  },
  'Factory Buildings': {
    category: 'Factory Buildings',
    usefulLifeYears: 30,
    defaultMethod: 'SLM',
    defaultITBlockId: 'IT_B2_BLDG_COMM',
    scheduleIIRef: 'Part C - I(b) Factory Buildings',
    allowShiftMultiplier: false
  },
  'Office / RCC Buildings': {
    category: 'Office / RCC Buildings',
    usefulLifeYears: 60,
    defaultMethod: 'SLM',
    defaultITBlockId: 'IT_B2_BLDG_COMM',
    scheduleIIRef: 'Part C - I(a) Buildings (RCC Frame Structure)',
    allowShiftMultiplier: false
  },
  'Intangible Assets (Software & Licenses)': {
    category: 'Intangible Assets (Software & Licenses)',
    usefulLifeYears: 3,
    defaultMethod: 'SLM',
    defaultITBlockId: 'IT_B6_COMPUTERS_40',
    scheduleIIRef: 'Ind AS 38 / AS-26 Amortisation over Useful Life',
    allowShiftMultiplier: false
  },
  'Freehold Land': {
    category: 'Freehold Land',
    usefulLifeYears: 0,
    defaultMethod: 'SLM',
    defaultITBlockId: 'IT_B9_LAND_0',
    scheduleIIRef: 'AS-10 / Ind AS 16 (Non-Depreciable Asset)',
    allowShiftMultiplier: false
  }
};

export interface ITBlockMeta {
  blockId: ITAssetBlockId;
  blockName: string;
  sectionRef: string;
  ratePct: number;
}

export const IT_ACT_BLOCKS: Record<ITAssetBlockId, ITBlockMeta> = {
  IT_B1_BLDG_RES: {
    blockId: 'IT_B1_BLDG_RES',
    blockName: 'Block I — Residential Buildings (Other than Hotels)',
    sectionRef: 'Appendix I Part A - I(1)',
    ratePct: 5
  },
  IT_B2_BLDG_COMM: {
    blockId: 'IT_B2_BLDG_COMM',
    blockName: 'Block II — Non-Residential / Factory / Office Buildings',
    sectionRef: 'Appendix I Part A - I(2)',
    ratePct: 10
  },
  IT_B3_FURNITURE: {
    blockId: 'IT_B3_FURNITURE',
    blockName: 'Block III — Furniture, Fittings & Electrical Fittings',
    sectionRef: 'Appendix I Part A - II',
    ratePct: 10
  },
  IT_B4_PM_15: {
    blockId: 'IT_B4_PM_15',
    blockName: 'Block IV — Plant & Machinery (General), Office Equip & Cars',
    sectionRef: 'Appendix I Part A - III(1)',
    ratePct: 15
  },
  IT_B5_VEHICLES_30: {
    blockId: 'IT_B5_VEHICLES_30',
    blockName: 'Block V — Motor Buses, Lorries & Commercial Hire Vehicles',
    sectionRef: 'Appendix I Part A - III(3)(ii)',
    ratePct: 30
  },
  IT_B6_COMPUTERS_40: {
    blockId: 'IT_B6_COMPUTERS_40',
    blockName: 'Block VI — Computers, Servers & Computer Software',
    sectionRef: 'Appendix I Part A - III(5)',
    ratePct: 40
  },
  IT_B7_INTANGIBLE_25: {
    blockId: 'IT_B7_INTANGIBLE_25',
    blockName: 'Block VII — Intangible Assets (Patents, Know-how, Licenses)',
    sectionRef: 'Appendix I Part B - Sec 32(1)(ii)',
    ratePct: 25
  },
  IT_B8_RENEWABLE_40: {
    blockId: 'IT_B8_RENEWABLE_40',
    blockName: 'Block VIII — Renewable Energy & Pollution Control Systems',
    sectionRef: 'Appendix I Part A - III(8)',
    ratePct: 40
  },
  IT_B9_LAND_0: {
    blockId: 'IT_B9_LAND_0',
    blockName: 'Block IX — Freehold / Leasehold Land (Non-Depreciable)',
    sectionRef: 'Sec 32(1) Exclusion (Land)',
    ratePct: 0
  }
};

export const AVAILABLE_FINANCIAL_YEARS = [
  { fyLabel: '2024-25', ayLabel: 'AY 2025-26' },
  { fyLabel: '2025-26', ayLabel: 'AY 2026-27' },
  { fyLabel: '2026-27', ayLabel: 'AY 2027-28' }
];

export function parseFYBounds(fyLabel: string): {
  fyLabel: string;
  startYear: number;
  endYear: number;
  startDate: string;
  endDate: string;
  totalDays: number;
} {
  const parts = fyLabel.split('-');
  const startYear = Number(parts[0]) || 2025;
  const endYear = startYear + 1;
  const startDate = `${startYear}-04-01`;
  const endDate = `${endYear}-03-31`;
  const totalDays = diffDaysInclusive(startDate, endDate);
  return { fyLabel: `${startYear}-${String(endYear).slice(-2)}`, startYear, endYear, startDate, endDate, totalDays };
}

export function getFYLabelForDate(dateStr: string): string {
  const clean = (dateStr || '').slice(0, 10);
  const year = Number(clean.slice(0, 4)) || 2025;
  const month = Number(clean.slice(5, 7)) || 4;
  const fyStartYear = month >= 4 ? year : year - 1;
  return `${fyStartYear}-${String(fyStartYear + 1).slice(-2)}`;
}

export function diffDaysInclusive(startStr: string, endStr: string): number {
  const s = new Date(`${startStr.slice(0, 10)}T00:00:00Z`);
  const e = new Date(`${endStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function diffDaysExclusiveEnd(startStr: string, endStr: string): number {
  const s = new Date(`${startStr.slice(0, 10)}T00:00:00Z`);
  const e = new Date(`${endStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
}

export function getShiftMultiplier(shiftType: AssetShiftType, category: AssetCategoryCoAct): number {
  const preset = CO_ACT_CATEGORY_PRESETS[category];
  if (!preset || !preset.allowShiftMultiplier) return 1.0;
  if (shiftType === 'Double Shift (+50%)') return 1.5;
  if (shiftType === 'Triple Shift (+100%)') return 2.0;
  return 1.0;
}

/**
 * Exact Companies Act Schedule II WDV rate formula:
 * r = 1 - (Residual / Cost) ^ (1 / UsefulLife)
 */
export function computeCoActRates(params: {
  purchaseCost: number;
  residualValue: number;
  usefulLifeYears: number;
}): { wdvRatePct: number; slmRatePct: number } {
  const cost = Math.max(0, params.purchaseCost);
  const life = Math.max(0, params.usefulLifeYears);
  if (cost <= 0 || life <= 0) return { wdvRatePct: 0, slmRatePct: 0 };

  const safeResidual = Math.min(Math.max(0.01, params.residualValue), cost * 0.99);
  const wdvRatio = 1 - Math.pow(safeResidual / cost, 1 / life);
  const slmRatio = Math.max(0, cost - params.residualValue) / (cost * life);

  return {
    wdvRatePct: Number((wdvRatio * 100).toFixed(2)),
    slmRatePct: Number((slmRatio * 100).toFixed(2))
  };
}

export function getApplicableTaxRatePct(company?: ClientCompany): number {
  if (!company) return 25.17;
  const raw = (company.constitution || '').toLowerCase();
  if (raw.includes('company') || raw.includes('ltd') || raw.includes('pvt')) {
    return 25.17; // Domestic Company Sec 115BAA (22% + 10% surcharge + 4% cess)
  }
  if (raw.includes('llp') || raw.includes('partnership')) {
    return 31.2; // Partnership Firm / LLP (30% + 4% cess)
  }
  if (raw.includes('proprietor') || raw.includes('individual')) {
    return 30.0; // Proprietary Firm max marginal bracket
  }
  return 25.17;
}

function listFYSequence(earliestStartYear: number, targetEndStartYear: number): string[] {
  const years: string[] = [];
  const safeStart = Math.min(earliestStartYear, targetEndStartYear);
  for (let y = safeStart; y <= targetEndStartYear; y++) {
    years.push(`${y}-${String(y + 1).slice(-2)}`);
  }
  return years;
}

/**
 * Compute Companies Act 2013 Schedule II row for a single asset in target FY
 * by rolling forward exact annual/pro-rata depreciation from Put-to-Use Date.
 */
export function computeCoActAssetForFY(
  asset: FixedAsset,
  targetFyLabel: string,
  methodOverride?: AssetMethodCoAct | 'ASSET_DEFAULT'
): FixedAssetCoActRow | null {
  const targetBounds = parseFYBounds(targetFyLabel);
  const putDate = asset.putToUseDate.slice(0, 10);
  const disposalDate = asset.status === 'Disposed / Sold' && asset.disposalDate ? asset.disposalDate.slice(0, 10) : null;

  // Asset was put to use AFTER the selected FY ended
  if (putDate > targetBounds.endDate) {
    return null;
  }
  // Asset was already disposed BEFORE the selected FY started
  if (disposalDate && disposalDate < targetBounds.startDate) {
    return null;
  }

  const effectiveMethod: AssetMethodCoAct =
    methodOverride && methodOverride !== 'ASSET_DEFAULT' ? methodOverride : asset.coActMethod;
  const { wdvRatePct, slmRatePct } = computeCoActRates({
    purchaseCost: asset.purchaseCost,
    residualValue: asset.residualValue,
    usefulLifeYears: asset.usefulLifeYears
  });
  const annualRatePct = effectiveMethod === 'WDV' ? wdvRatePct : slmRatePct;
  const shiftMultiplier = getShiftMultiplier(asset.shiftType, asset.coActCategory);

  const putBounds = parseFYBounds(getFYLabelForDate(putDate));
  const fySequence = listFYSequence(putBounds.startYear, targetBounds.startYear);

  let openingAccumDep = 0;
  let currentFYDepreciation = 0;
  let daysActiveInTargetFY = 0;

  for (const fy of fySequence) {
    const b = parseFYBounds(fy);
    const activeStart = putDate > b.startDate ? putDate : b.startDate;
    const isTarget = fy === targetBounds.fyLabel;

    let activeDays = 0;
    const disposedInThisFY = Boolean(disposalDate && disposalDate >= b.startDate && disposalDate <= b.endDate);
    if (disposedInThisFY && disposalDate) {
      // Standard ICAI Practice: exclude disposal date from usage days
      activeDays = diffDaysExclusiveEnd(activeStart, disposalDate);
    } else {
      activeDays = diffDaysInclusive(activeStart, b.endDate);
    }
    activeDays = Math.max(0, Math.min(b.totalDays, activeDays));

    const openingNBV = Math.max(0, asset.purchaseCost - openingAccumDep);
    const maxDepAllowed = Math.max(0, openingNBV - asset.residualValue);

    let depForYear = 0;
    if (asset.usefulLifeYears > 0 && maxDepAllowed > 0 && activeDays > 0) {
      if (effectiveMethod === 'WDV') {
        depForYear = openingNBV * (wdvRatePct / 100) * shiftMultiplier * (activeDays / b.totalDays);
      } else {
        const annualSlm = Math.max(0, asset.purchaseCost - asset.residualValue) / asset.usefulLifeYears;
        depForYear = annualSlm * shiftMultiplier * (activeDays / b.totalDays);
      }
      depForYear = Math.min(maxDepAllowed, Math.round(depForYear));
    }

    if (isTarget) {
      currentFYDepreciation = depForYear;
      daysActiveInTargetFY = activeDays;
    } else {
      openingAccumDep += depForYear;
    }
  }

  const isAddedInTargetFY = putDate >= targetBounds.startDate && putDate <= targetBounds.endDate;
  const isDisposedInTargetFY = Boolean(
    disposalDate && disposalDate >= targetBounds.startDate && disposalDate <= targetBounds.endDate
  );

  const openingGrossBlock = isAddedInTargetFY ? 0 : asset.purchaseCost;
  const additionsDuringFY = isAddedInTargetFY ? asset.purchaseCost : 0;
  const disposalsGrossBlock = isDisposedInTargetFY ? asset.purchaseCost : 0;
  const closingGrossBlock = openingGrossBlock + additionsDuringFY - disposalsGrossBlock;

  const accumDepBeforeDisposal = openingAccumDep + currentFYDepreciation;
  const disposalAccumDepAdjustment = isDisposedInTargetFY ? accumDepBeforeDisposal : 0;
  const closingAccumDep = isDisposedInTargetFY ? 0 : accumDepBeforeDisposal;

  const openingNetBlock = isAddedInTargetFY ? 0 : Math.max(0, openingGrossBlock - openingAccumDep);
  const closingNetBlock = isDisposedInTargetFY ? 0 : Math.max(0, closingGrossBlock - closingAccumDep);

  let profitOrLossOnDisposal: number | null = null;
  if (isDisposedInTargetFY) {
    const carryingValueAtSale = Math.max(0, asset.purchaseCost - accumDepBeforeDisposal);
    profitOrLossOnDisposal = Math.round((asset.saleProceeds || 0) - carryingValueAtSale);
  }

  return {
    asset,
    fyLabel: targetBounds.fyLabel,
    effectiveMethod,
    annualRatePct,
    shiftMultiplier,
    openingGrossBlock,
    additionsDuringFY,
    disposalsGrossBlock,
    closingGrossBlock,
    openingAccumDep: isAddedInTargetFY ? 0 : openingAccumDep,
    daysActiveInFY: daysActiveInTargetFY,
    totalDaysInFY: targetBounds.totalDays,
    currentFYDepreciation,
    disposalAccumDepAdjustment,
    closingAccumDep,
    openingNetBlock,
    closingNetBlock,
    profitOrLossOnDisposal
  };
}

/**
 * Full Fixed Asset Register & Depreciation Schedule across:
 * 1) Companies Act 2013 (Schedule II)
 * 2) Income Tax Act 1961 (Section 32 Block of Assets + 180-Day Rule + Sec 32(1)(iia) Addl Dep)
 * 3) AS-22 / Ind AS 12 Deferred Tax Timing Difference
 */
export function generateFixedAssetSchedule(params: {
  assets: FixedAsset[];
  fyLabel: string;
  company?: ClientCompany;
  coActMethodOverride?: AssetMethodCoAct | 'ASSET_DEFAULT';
}): FixedAssetScheduleReport {
  const { assets, company, coActMethodOverride = 'ASSET_DEFAULT' } = params;
  const targetBounds = parseFYBounds(params.fyLabel);

  // 1. Companies Act Schedule II unit-wise rows
  const coActRows: FixedAssetCoActRow[] = assets
    .map((a) => computeCoActAssetForFY(a, targetBounds.fyLabel, coActMethodOverride))
    .filter((row): row is FixedAssetCoActRow => row !== null);

  const coActTotals = coActRows.reduce(
    (acc, r) => {
      acc.openingGrossBlock += r.openingGrossBlock;
      acc.additionsDuringFY += r.additionsDuringFY;
      acc.disposalsGrossBlock += r.disposalsGrossBlock;
      acc.closingGrossBlock += r.closingGrossBlock;
      acc.openingAccumDep += r.openingAccumDep;
      acc.currentFYDepreciation += r.currentFYDepreciation;
      acc.closingAccumDep += r.closingAccumDep;
      acc.openingNetBlock += r.openingNetBlock;
      acc.closingNetBlock += r.closingNetBlock;
      if (r.profitOrLossOnDisposal !== null) {
        acc.netDisposalGainLoss += r.profitOrLossOnDisposal;
      }
      return acc;
    },
    {
      openingGrossBlock: 0,
      additionsDuringFY: 0,
      disposalsGrossBlock: 0,
      closingGrossBlock: 0,
      openingAccumDep: 0,
      currentFYDepreciation: 0,
      closingAccumDep: 0,
      openingNetBlock: 0,
      closingNetBlock: 0,
      netDisposalGainLoss: 0
    }
  );

  // 2. Income Tax Act Section 32 Block-of-Assets Rollforward
  let earliestStartYear = targetBounds.startYear;
  for (const a of assets) {
    const putFy = parseFYBounds(getFYLabelForDate(a.putToUseDate));
    if (putFy.startYear < earliestStartYear) {
      earliestStartYear = putFy.startYear;
    }
  }
  const fySequence = listFYSequence(earliestStartYear, targetBounds.startYear);

  const itBlocks: ITBlockDepreciationSummary[] = [];

  for (const blockId of Object.keys(IT_ACT_BLOCKS) as ITAssetBlockId[]) {
    const meta = IT_ACT_BLOCKS[blockId];
    const blockAssets = assets.filter((a) => a.itBlockId === blockId);

    // Skip empty blocks only if no assets exist in that block at all
    if (blockAssets.length === 0) continue;

    let rollingWDV = 0;
    let carryoverHalfAddlDep = 0; // Remaining 10% u/s 32(1)(iia) 3rd proviso carried to next FY
    let targetSummary: ITBlockDepreciationSummary | null = null;

    for (const fy of fySequence) {
      const b = parseFYBounds(fy);
      const openingWDV = rollingWDV;

      let additionsFullRate = 0;
      let additionsHalfRate = 0;
      let disposalsProceeds = 0;
      let currentYearAddlDep = carryoverHalfAddlDep;
      let nextYearCarryoverAddlDep = 0;

      const breakdowns: ITBlockAssetBreakdown[] = [];

      // Assets already in block prior to current FY and not disposed earlier
      const priorActiveAssets = blockAssets.filter((a) => {
        const pDate = a.putToUseDate.slice(0, 10);
        const dDate = a.status === 'Disposed / Sold' && a.disposalDate ? a.disposalDate.slice(0, 10) : null;
        return pDate < b.startDate && (!dDate || dDate >= b.startDate);
      });

      for (const pa of priorActiveAssets) {
        if (fy === targetBounds.fyLabel) {
          breakdowns.push({
            assetId: pa.id,
            assetCode: pa.assetCode,
            assetName: pa.assetName,
            putToUseDate: pa.putToUseDate,
            classification: 'Opening Pool',
            daysPutToUseInFY: b.totalDays,
            costOrProceeds: pa.purchaseCost,
            addlDep32iiaAmount: 0
          });
        }
      }

      // Additions in current FY
      const addedInFY = blockAssets.filter((a) => {
        const pDate = a.putToUseDate.slice(0, 10);
        return pDate >= b.startDate && pDate <= b.endDate;
      });

      for (const addAsset of addedInFY) {
        const daysUsed = diffDaysInclusive(addAsset.putToUseDate, b.endDate);
        const isFullRate = daysUsed >= 180;
        if (isFullRate) {
          additionsFullRate += addAsset.purchaseCost;
        } else {
          additionsHalfRate += addAsset.purchaseCost;
        }

        let assetAddlDep = 0;
        if (addAsset.eligibleForAddlDep32iia && blockId === 'IT_B4_PM_15') {
          if (isFullRate) {
            assetAddlDep = Math.round(addAsset.purchaseCost * 0.2);
          } else {
            assetAddlDep = Math.round(addAsset.purchaseCost * 0.1);
            nextYearCarryoverAddlDep += Math.round(addAsset.purchaseCost * 0.1);
          }
          currentYearAddlDep += assetAddlDep;
        }

        if (fy === targetBounds.fyLabel) {
          breakdowns.push({
            assetId: addAsset.id,
            assetCode: addAsset.assetCode,
            assetName: addAsset.assetName,
            putToUseDate: addAsset.putToUseDate,
            classification: isFullRate ? 'Addition (>= 180 Days)' : 'Addition (< 180 Days)',
            daysPutToUseInFY: daysUsed,
            costOrProceeds: addAsset.purchaseCost,
            addlDep32iiaAmount: assetAddlDep
          });
        }
      }

      // Disposals in current FY
      const disposedInFY = blockAssets.filter((a) => {
        const dDate = a.status === 'Disposed / Sold' && a.disposalDate ? a.disposalDate.slice(0, 10) : null;
        return Boolean(dDate && dDate >= b.startDate && dDate <= b.endDate && a.putToUseDate.slice(0, 10) <= b.endDate);
      });

      for (const dispAsset of disposedInFY) {
        const proceeds = Math.max(0, dispAsset.saleProceeds || 0);
        disposalsProceeds += proceeds;
        if (fy === targetBounds.fyLabel) {
          breakdowns.push({
            assetId: dispAsset.id,
            assetCode: dispAsset.assetCode,
            assetName: dispAsset.assetName,
            putToUseDate: dispAsset.putToUseDate,
            classification: 'Disposed During FY',
            daysPutToUseInFY: 0,
            costOrProceeds: proceeds,
            addlDep32iiaAmount: 0
          });
        }
      }

      const grossAvailable = openingWDV + additionsFullRate + additionsHalfRate;
      const totalAcquiredUpToFY = blockAssets.filter((a) => a.putToUseDate.slice(0, 10) <= b.endDate).length;
      const totalDisposedUpToFY = blockAssets.filter(
        (a) =>
          a.status === 'Disposed / Sold' &&
          a.disposalDate &&
          a.disposalDate.slice(0, 10) <= b.endDate &&
          a.putToUseDate.slice(0, 10) <= b.endDate
      ).length;
      const blockCeasesToExist = totalAcquiredUpToFY > 0 && totalAcquiredUpToFY === totalDisposedUpToFY;

      let netBlockBeforeDep = 0;
      let halfRateBase = 0;
      let fullRateBase = 0;
      let normalDepreciation = 0;
      let additionalDepreciation32iia = 0;
      let totalITDepreciation = 0;
      let closingWDV = 0;
      let stcgOrLossSec50 = 0;

      if (disposalsProceeds > grossAvailable) {
        stcgOrLossSec50 = Math.round(disposalsProceeds - grossAvailable); // STCG u/s 50
        netBlockBeforeDep = 0;
        closingWDV = 0;
      } else {
        netBlockBeforeDep = Math.max(0, grossAvailable - disposalsProceeds);
        if (blockCeasesToExist && netBlockBeforeDep > 0) {
          // Sec 50(2): Block ceases to exist -> Short-Term Capital Loss, No Depreciation
          stcgOrLossSec50 = -Math.round(netBlockBeforeDep);
          closingWDV = 0;
        } else if (netBlockBeforeDep > 0 && meta.ratePct > 0) {
          halfRateBase = Math.min(netBlockBeforeDep, additionsHalfRate);
          fullRateBase = Math.max(0, netBlockBeforeDep - halfRateBase);
          normalDepreciation = Math.round(
            fullRateBase * (meta.ratePct / 100) + halfRateBase * (meta.ratePct / 200)
          );
          additionalDepreciation32iia = Math.min(
            Math.max(0, netBlockBeforeDep - normalDepreciation),
            Math.round(currentYearAddlDep)
          );
          totalITDepreciation = Math.min(
            netBlockBeforeDep,
            normalDepreciation + additionalDepreciation32iia
          );
          closingWDV = Math.max(0, netBlockBeforeDep - totalITDepreciation);
        } else {
          closingWDV = netBlockBeforeDep; // Land 0% block retains cost unless sold
        }
      }

      rollingWDV = closingWDV;
      carryoverHalfAddlDep = nextYearCarryoverAddlDep;

      if (fy === targetBounds.fyLabel) {
        const hasActivity =
          openingWDV > 0 ||
          additionsFullRate > 0 ||
          additionsHalfRate > 0 ||
          disposalsProceeds > 0 ||
          breakdowns.length > 0;
        if (hasActivity) {
          targetSummary = {
            blockId,
            blockName: meta.blockName,
            sectionRef: meta.sectionRef,
            ratePct: meta.ratePct,
            openingWDV,
            additionsFullRate,
            additionsHalfRate,
            totalAdditions: additionsFullRate + additionsHalfRate,
            disposalsProceeds,
            netBlockBeforeDep,
            halfRateBase,
            fullRateBase,
            normalDepreciation,
            additionalDepreciation32iia,
            totalITDepreciation,
            closingWDV,
            stcgOrLossSec50,
            assetBreakdowns: breakdowns
          };
        }
      }
    }

    if (targetSummary) {
      itBlocks.push(targetSummary);
    }
  }

  const itTotals = itBlocks.reduce(
    (acc, b) => {
      acc.openingWDV += b.openingWDV;
      acc.additionsFullRate += b.additionsFullRate;
      acc.additionsHalfRate += b.additionsHalfRate;
      acc.disposalsProceeds += b.disposalsProceeds;
      acc.normalDepreciation += b.normalDepreciation;
      acc.additionalDepreciation += b.additionalDepreciation32iia;
      acc.totalITDepreciation += b.totalITDepreciation;
      acc.closingWDV += b.closingWDV;
      acc.totalStcgSec50 += b.stcgOrLossSec50;
      return acc;
    },
    {
      openingWDV: 0,
      additionsFullRate: 0,
      additionsHalfRate: 0,
      disposalsProceeds: 0,
      normalDepreciation: 0,
      additionalDepreciation: 0,
      totalITDepreciation: 0,
      closingWDV: 0,
      totalStcgSec50: 0
    }
  );

  // 3. AS-22 / Ind AS 12 Deferred Tax Timing Difference
  const applicableTaxRatePct = getApplicableTaxRatePct(company);
  const bookClosingNetBlock = coActTotals.closingNetBlock;
  const taxClosingWDV = itTotals.closingWDV;
  const cumulativeTimingDifference = Math.round(bookClosingNetBlock - taxClosingWDV);
  const currentYearTimingDiff = Math.round(coActTotals.currentFYDepreciation - itTotals.totalITDepreciation);
  const deferredTaxBalance = Math.round((Math.abs(cumulativeTimingDifference) * applicableTaxRatePct) / 100);
  const deferredTaxPosition =
    cumulativeTimingDifference > 0
      ? 'Deferred Tax Liability (DTL)'
      : cumulativeTimingDifference < 0
      ? 'Deferred Tax Asset (DTA)'
      : 'Nil Timing Difference';

  return {
    fyLabel: targetBounds.fyLabel,
    fyStartDate: targetBounds.startDate,
    fyEndDate: targetBounds.endDate,
    totalDaysInFY: targetBounds.totalDays,
    coActRows,
    coActTotals,
    itBlocks,
    itTotals,
    deferredTax: {
      applicableTaxRatePct,
      bookClosingNetBlock,
      taxClosingWDV,
      cumulativeTimingDifference,
      currentYearTimingDiff,
      deferredTaxBalance,
      deferredTaxPosition
    }
  };
}
