import {
  ClientCompany,
  EWayBill,
  EWayBillItem,
  EWayBillTransportMode,
  EWayBillVehicleType,
  Voucher
} from '../types';

export interface PinGeoNode {
  city: string;
  stateName: string;
  stateCode: string;
  lat: number;
  lon: number;
}

// 3-digit Indian Postal Index Prefix & State Centroid Directory for PIN-to-PIN distance computation
const PIN3_DIRECTORY: Record<string, PinGeoNode> = {
  '110': { city: 'New Delhi', stateName: 'Delhi', stateCode: '07', lat: 28.6139, lon: 77.209 },
  '122': { city: 'Gurugram', stateName: 'Haryana', stateCode: '06', lat: 28.4595, lon: 77.0266 },
  '160': { city: 'Chandigarh', stateName: 'Chandigarh', stateCode: '04', lat: 30.7333, lon: 76.7794 },
  '201': { city: 'Noida / Ghaziabad', stateName: 'Uttar Pradesh', stateCode: '09', lat: 28.5355, lon: 77.391 },
  '226': { city: 'Lucknow', stateName: 'Uttar Pradesh', stateCode: '09', lat: 26.8467, lon: 80.9462 },
  '248': { city: 'Dehradun', stateName: 'Uttarakhand', stateCode: '05', lat: 30.3165, lon: 78.0322 },
  '302': { city: 'Jaipur', stateName: 'Rajasthan', stateCode: '08', lat: 26.9124, lon: 75.7873 },
  '380': { city: 'Ahmedabad', stateName: 'Gujarat', stateCode: '24', lat: 23.0225, lon: 72.5714 },
  '395': { city: 'Surat', stateName: 'Gujarat', stateCode: '24', lat: 21.1702, lon: 72.8311 },
  '400': { city: 'Mumbai', stateName: 'Maharashtra', stateCode: '27', lat: 19.076, lon: 72.8777 },
  '411': { city: 'Pune', stateName: 'Maharashtra', stateCode: '27', lat: 18.5204, lon: 73.8567 },
  '440': { city: 'Nagpur', stateName: 'Maharashtra', stateCode: '27', lat: 21.1458, lon: 79.0882 },
  '452': { city: 'Indore', stateName: 'Madhya Pradesh', stateCode: '23', lat: 22.7196, lon: 75.8577 },
  '462': { city: 'Bhopal', stateName: 'Madhya Pradesh', stateCode: '23', lat: 23.2599, lon: 77.4126 },
  '500': { city: 'Hyderabad', stateName: 'Telangana', stateCode: '36', lat: 17.385, lon: 78.4867 },
  '530': { city: 'Visakhapatnam', stateName: 'Andhra Pradesh', stateCode: '37', lat: 17.6868, lon: 83.2185 },
  '560': { city: 'Bengaluru', stateName: 'Karnataka', stateCode: '29', lat: 12.9716, lon: 77.5946 },
  '600': { city: 'Chennai', stateName: 'Tamil Nadu', stateCode: '33', lat: 13.0827, lon: 80.2707 },
  '641': { city: 'Coimbatore', stateName: 'Tamil Nadu', stateCode: '33', lat: 11.0168, lon: 76.9558 },
  '682': { city: 'Kochi', stateName: 'Kerala', stateCode: '32', lat: 9.9312, lon: 76.2673 },
  '700': { city: 'Kolkata', stateName: 'West Bengal', stateCode: '19', lat: 22.5726, lon: 88.3639 },
  '751': { city: 'Bhubaneswar', stateName: 'Odisha', stateCode: '21', lat: 20.2961, lon: 85.8245 },
  '781': { city: 'Guwahati', stateName: 'Assam', stateCode: '18', lat: 26.1445, lon: 91.7362 },
  '800': { city: 'Patna', stateName: 'Bihar', stateCode: '10', lat: 25.5941, lon: 85.1376 }
};

// Fallback 1-digit Postal Zone centroids for any valid 6-digit Indian PIN code
const PIN1_FALLBACK: Record<string, PinGeoNode> = {
  '1': { city: 'Delhi NCR / North Zone', stateName: 'Delhi', stateCode: '07', lat: 28.6139, lon: 77.209 },
  '2': { city: 'UP / Uttarakhand Zone', stateName: 'Uttar Pradesh', stateCode: '09', lat: 26.8467, lon: 80.9462 },
  '3': { city: 'Gujarat / Rajasthan Zone', stateName: 'Gujarat', stateCode: '24', lat: 23.0225, lon: 72.5714 },
  '4': { city: 'Maharashtra / MP Zone', stateName: 'Maharashtra', stateCode: '27', lat: 19.076, lon: 72.8777 },
  '5': { city: 'Telangana / Karnataka Zone', stateName: 'Karnataka', stateCode: '29', lat: 15.3173, lon: 75.7139 },
  '6': { city: 'Tamil Nadu / Kerala Zone', stateName: 'Tamil Nadu', stateCode: '33', lat: 11.1271, lon: 78.6569 },
  '7': { city: 'West Bengal / East Zone', stateName: 'West Bengal', stateCode: '19', lat: 22.5726, lon: 88.3639 },
  '8': { city: 'Bihar / Jharkhand Zone', stateName: 'Bihar', stateCode: '10', lat: 25.0961, lon: 85.3131 }
};

export const STATE_DEFAULT_PIN: Record<string, { pincode: string; place: string; stateCode: string }> = {
  '05': { pincode: '248001', place: 'Dehradun', stateCode: '05' },
  '06': { pincode: '122001', place: 'Gurugram', stateCode: '06' },
  '07': { pincode: '110020', place: 'Okhla Industrial Area, New Delhi', stateCode: '07' },
  '08': { pincode: '302001', place: 'Jaipur', stateCode: '08' },
  '09': { pincode: '201301', place: 'Noida', stateCode: '09' },
  '19': { pincode: '700001', place: 'Kolkata', stateCode: '19' },
  '24': { pincode: '380009', place: 'Ahmedabad', stateCode: '24' },
  '27': { pincode: '400001', place: 'Mumbai', stateCode: '27' },
  '29': { pincode: '560038', place: 'Bengaluru', stateCode: '29' },
  '32': { pincode: '682001', place: 'Kochi', stateCode: '32' },
  '33': { pincode: '600001', place: 'Chennai', stateCode: '33' },
  '36': { pincode: '500081', place: 'Hyderabad', stateCode: '36' }
};

export interface TransporterDirectoryItem {
  transporterId: string;
  transporterName: string;
  defaultMode: EWayBillTransportMode;
  hubCity: string;
}

export const TRANSPORTER_DIRECTORY: TransporterDirectoryItem[] = [
  { transporterId: '27AAACB0446L1Z9', transporterName: 'Blue Dart Express Ltd', defaultMode: '1 - Road', hubCity: 'Mumbai / Pan-India' },
  { transporterId: '06AAACT0214B1Z2', transporterName: 'Transport Corporation of India (TCI Freight)', defaultMode: '1 - Road', hubCity: 'Gurugram / National Highway' },
  { transporterId: '07AAACS3890R1Z1', transporterName: 'Safexpress Pvt Ltd', defaultMode: '1 - Road', hubCity: 'New Delhi / Logistics Park' },
  { transporterId: '29AAACV4410G1Z8', transporterName: 'VRL Logistics Ltd', defaultMode: '1 - Road', hubCity: 'Bengaluru / Hubballi' },
  { transporterId: '06AABCD5520K1Z4', transporterName: 'Delhivery Supply Chain Services', defaultMode: '3 - Air', hubCity: 'Gurugram / Air Cargo' },
  { transporterId: '19AAACC2210H1Z7', transporterName: 'CONCOR (Container Corp of India - Rail)', defaultMode: '2 - Rail', hubCity: 'Kolkata / Inland ICD' }
];

export const EWB_CANCEL_REASONS = [
  '1 - Duplicate E-Way Bill Generated',
  '2 - Order Cancelled / Goods Not Moved',
  '3 - Data Entry Mistake in Part-A',
  '4 - Others (Customer Refused Delivery)'
];

export function isValidIndianPincode(pin?: string): boolean {
  return /^[1-9]\d{5}$/.test((pin || '').trim());
}

export function isValidVehicleNo(vehicleNo?: string): boolean {
  const clean = (vehicleNo || '').trim().toUpperCase().replace(/[\s-]/g, '');
  if (!clean) return false;
  // Standard Indian RTO format (e.g., MH12AB1234, DL01C1234) or Temporary (TR) / BH series
  return /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/.test(clean);
}

export function isValidGstinOrTransin(id?: string): boolean {
  const clean = (id || '').trim().toUpperCase();
  if (!clean) return false;
  if (clean === 'URP') return true;
  return /^(\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}|88[A-Z]{5}\d{4}[A-Z0-9]{4})$/.test(clean);
}

export function lookupPinNode(pincode?: string): PinGeoNode | null {
  const clean = (pincode || '').trim();
  if (!isValidIndianPincode(clean)) return null;
  const p3 = clean.slice(0, 3);
  if (PIN3_DIRECTORY[p3]) return PIN3_DIRECTORY[p3];
  const p1 = clean.slice(0, 1);
  return PIN1_FALLBACK[p1] || PIN1_FALLBACK['4'];
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export interface PinDistanceResult {
  valid: boolean;
  distanceKm: number;
  fromNode: PinGeoNode | null;
  toNode: PinGeoNode | null;
  routeLabel: string;
}

export function calculatePinToPinDistance(fromPin?: string, toPin?: string): PinDistanceResult {
  const fClean = (fromPin || '').trim();
  const tClean = (toPin || '').trim();
  const fromNode = lookupPinNode(fClean);
  const toNode = lookupPinNode(tClean);

  if (!fromNode || !toNode) {
    return {
      valid: false,
      distanceKm: 0,
      fromNode,
      toNode,
      routeLabel: 'Enter valid 6-digit Origin & Destination PIN codes'
    };
  }

  if (fClean === tClean) {
    return {
      valid: true,
      distanceKm: 15,
      fromNode,
      toNode,
      routeLabel: `Local Intra-PIN Dispatch (${fromNode.city}, ${fromNode.stateName})`
    };
  }

  if (fClean.slice(0, 3) === tClean.slice(0, 3)) {
    const suffixDelta = Math.abs(Number(fClean.slice(3)) - Number(tClean.slice(3)));
    const localKm = Math.max(18, Math.min(65, 18 + Math.round(suffixDelta * 0.45)));
    return {
      valid: true,
      distanceKm: localKm,
      fromNode,
      toNode,
      routeLabel: `Intra-City / Metro Corridor (${fromNode.city})`
    };
  }

  // Haversine Great-Circle Distance * 1.22 Indian Road Route Factor
  const R = 6371;
  const dLat = toRad(toNode.lat - fromNode.lat);
  const dLon = toRad(toNode.lon - fromNode.lon);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(fromNode.lat)) *
      Math.cos(toRad(toNode.lat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightKm = R * c;
  const roadKm = Math.max(25, Math.round(straightKm * 1.22));

  return {
    valid: true,
    distanceKm: roadKm,
    fromNode,
    toNode,
    routeLabel: `${fromNode.city} (${fromNode.stateCode}) → ${toNode.city} (${toNode.stateCode})`
  };
}

/**
 * CGST Rule 138(10) E-Way Bill Validity Calculation:
 * - Regular Cargo (Road/Rail/Air/Ship): 1 day up to 200 km + 1 day per additional 200 km or part thereof.
 * - Over Dimensional Cargo (ODC) / Multimodal Ship: 1 day up to 20 km + 1 day per additional 20 km or part thereof.
 * Expires at 11:59 PM (23:59) of the relevant day counted from generation date.
 */
export function calculateRule138Validity(params: {
  distanceKm: number;
  vehicleType: EWayBillVehicleType;
  transMode: EWayBillTransportMode;
  generatedDateStr?: string; // YYYY-MM-DD
}): { validityDays: number; validUpto: string; ruleNote: string } {
  const km = Math.max(1, Number(params.distanceKm) || 1);
  const isOdcOrShip =
    params.vehicleType === 'Over Dimensional Cargo (ODC)' || params.transMode === '4 - Ship';
  const slabKm = isOdcOrShip ? 20 : 200;
  const validityDays = Math.max(1, Math.ceil(km / slabKm));

  const baseDateStr = params.generatedDateStr || new Date().toISOString().slice(0, 10);
  const baseDate = new Date(`${baseDateStr}T00:00:00Z`);
  if (!Number.isNaN(baseDate.getTime())) {
    baseDate.setUTCDate(baseDate.getUTCDate() + validityDays);
  }
  const expiryDateStr = Number.isNaN(baseDate.getTime())
    ? baseDateStr
    : baseDate.toISOString().slice(0, 10);

  return {
    validityDays,
    validUpto: `${expiryDateStr} 23:59`,
    ruleNote: isOdcOrShip
      ? `Rule 138(10) ODC / Multimodal Slab: 1 day per 20 km (${validityDays} day(s) for ${km} km)`
      : `Rule 138(10) Regular Slab: 1 day per 200 km (${validityDays} day(s) for ${km} km)`
  };
}

export function extractPincodeFromAddress(address?: string, stateCode?: string): string {
  const match = (address || '').match(/\b([1-9]\d{5})\b/);
  if (match) return match[1];
  const fallback = STATE_DEFAULT_PIN[stateCode || '27'] || STATE_DEFAULT_PIN['27'];
  return fallback.pincode;
}

export function extractPlaceFromAddress(address?: string, stateCode?: string): string {
  if (address) {
    const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return parts[parts.length - 1].replace(/\s*-\s*\d{6}$/, '').trim();
    }
  }
  const fallback = STATE_DEFAULT_PIN[stateCode || '27'] || STATE_DEFAULT_PIN['27'];
  return fallback.place;
}

export function generateNIC12DigitEwbNo(): string {
  const prefix = '3410';
  const body = Math.floor(10000000 + Math.random() * 89999999).toString();
  return `${prefix}${body}`;
}

export function mapGSTR1InvoiceToEWayBillDraft(
  invoice: Voucher,
  company: ClientCompany
): Omit<EWayBill, 'id' | 'ewbNo' | 'ewbDate' | 'status' | 'createdBy' | 'createdAt'> {
  const fromPin = extractPincodeFromAddress(company.address, company.stateCode);
  const fromPlace = extractPlaceFromAddress(company.address, company.stateCode);
  const toStateCode =
    invoice.partyStateCode ||
    (invoice.partyGstin ? invoice.partyGstin.slice(0, 2) : company.stateCode);
  const toDefaults = STATE_DEFAULT_PIN[toStateCode] || STATE_DEFAULT_PIN['27'];
  const toPin = toDefaults.pincode;
  const toPlace = invoice.partyState ? `${toDefaults.place}` : toDefaults.place;

  const distRes = calculatePinToPinDistance(fromPin, toPin);
  const validity = calculateRule138Validity({
    distanceKm: distRes.distanceKm,
    vehicleType: 'Regular',
    transMode: '1 - Road',
    generatedDateStr: invoice.date
  });

  const items: EWayBillItem[] = invoice.items.map((it) => ({
    id: it.id,
    productName: it.description.slice(0, 60),
    productDesc: it.description,
    hsnCode: it.hsnSac || '9983',
    quantity: it.quantity || 1,
    qtyUnit: (it.unit || 'NOS').toUpperCase().slice(0, 3),
    taxableAmount: it.taxableValue,
    gstRate: it.gstRate,
    cgstAmount: it.cgstAmount,
    sgstAmount: it.sgstAmount,
    igstAmount: it.igstAmount,
    cessAmount: it.cessAmount
  }));

  const mainHsnCode = items[0]?.hsnCode || '9983';

  return {
    companyId: company.id,
    validUpto: validity.validUpto,
    sourceVoucherId: invoice.id,
    supplyType: 'Outward',
    subSupplyType: 'Supply',
    docType: 'Tax Invoice',
    docNo: invoice.voucherNumber,
    docDate: invoice.date,
    transactionType: 'Regular',
    fromGstin: company.gstin,
    fromTrdName: company.tradeName || company.name,
    fromAddr1: company.address || `${company.state} Office`,
    fromPlace,
    fromPincode: fromPin,
    fromStateCode: company.stateCode,
    actFromStateCode: company.stateCode,
    toGstin: invoice.partyGstin || 'URP',
    toTrdName: invoice.partyName,
    toAddr1: `${invoice.partyName}, ${invoice.partyState || toDefaults.place}`,
    toPlace,
    toPincode: toPin,
    toStateCode,
    actToStateCode: toStateCode,
    totalValue: invoice.subtotal,
    cgstValue: invoice.cgstTotal,
    sgstValue: invoice.sgstTotal,
    igstValue: invoice.igstTotal,
    cessValue: invoice.cessTotal,
    totInvValue: invoice.grandTotal,
    mainHsnCode,
    items,
    transporterId: TRANSPORTER_DIRECTORY[0].transporterId,
    transporterName: TRANSPORTER_DIRECTORY[0].transporterName,
    transMode: '1 - Road',
    transDistanceKm: distRes.distanceKm,
    distanceSource: 'PIN-to-PIN Auto',
    transDocNo: '',
    transDocDate: invoice.date,
    vehicleNo: '',
    vehicleType: 'Regular',
    validityDays: validity.validityDays,
    thresholdEligible: invoice.grandTotal > 50000
  };
}

export function buildNICJsonPayload(ewb: EWayBill): Record<string, unknown> {
  const modeCode = ewb.transMode.split(' ')[0] || '1';
  const docTypeMap: Record<EWayBill['docType'], string> = {
    'Tax Invoice': 'INV',
    'Bill of Supply': 'BIL',
    'Bill of Entry': 'BOE',
    'Delivery Challan': 'CHL',
    'Others': 'OTH'
  };
  const subTypeMap: Record<EWayBill['subSupplyType'], number> = {
    'Supply': 1,
    'Export': 3,
    'Job Work': 4,
    'SKD/CKD/Lots': 5,
    'Recipient Not Known': 6,
    'For Own Use': 7,
    'Exhibition or Fairs': 8,
    'Line Sales': 9,
    'Others': 10
  };
  const txTypeMap: Record<EWayBill['transactionType'], number> = {
    'Regular': 1,
    'Bill To - Ship To': 2,
    'Bill From - Dispatch From': 3,
    'Combination of 2 and 3': 4
  };
  const formattedDocDate = /^\d{4}-\d{2}-\d{2}$/.test(ewb.docDate)
    ? `${ewb.docDate.slice(8, 10)}/${ewb.docDate.slice(5, 7)}/${ewb.docDate.slice(0, 4)}`
    : ewb.docDate;

  return {
    version: '1.0.0421',
    billLists: [
      {
        ewbNo: ewb.ewbNo,
        supplyType: ewb.supplyType === 'Outward' ? 'O' : 'I',
        subSupplyType: subTypeMap[ewb.subSupplyType] || 1,
        docType: docTypeMap[ewb.docType] || 'INV',
        docNo: ewb.docNo,
        docDate: formattedDocDate,
        transactionType: txTypeMap[ewb.transactionType] || 1,
        fromGstin: ewb.fromGstin,
        fromTrdName: ewb.fromTrdName,
        fromAddr1: ewb.fromAddr1,
        fromPlace: ewb.fromPlace,
        fromPincode: Number(ewb.fromPincode),
        fromStateCode: Number(ewb.fromStateCode),
        actFromStateCode: Number(ewb.actFromStateCode),
        toGstin: ewb.toGstin,
        toTrdName: ewb.toTrdName,
        toAddr1: ewb.toAddr1,
        toPlace: ewb.toPlace,
        toPincode: Number(ewb.toPincode),
        toStateCode: Number(ewb.toStateCode),
        actToStateCode: Number(ewb.actToStateCode),
        totalValue: ewb.totalValue,
        cgstValue: ewb.cgstValue,
        sgstValue: ewb.sgstValue,
        igstValue: ewb.igstValue,
        cessValue: ewb.cessValue,
        totInvValue: ewb.totInvValue,
        mainHsnCode: Number(ewb.mainHsnCode.replace(/\D/g, '') || 9983),
        transMode: modeCode,
        transDistance: ewb.transDistanceKm,
        transporterName: ewb.transporterName || '',
        transporterId: ewb.transporterId || '',
        transDocNo: ewb.transDocNo || '',
        transDocDate: ewb.transDocDate || formattedDocDate,
        vehicleNo: (ewb.vehicleNo || '').replace(/[\s-]/g, '').toUpperCase(),
        vehicleType: ewb.vehicleType === 'Regular' ? 'R' : 'O',
        itemList: ewb.items.map((it, idx) => ({
          itemNo: idx + 1,
          productName: it.productName,
          productDesc: it.productDesc,
          hsnCode: Number(it.hsnCode.replace(/\D/g, '') || 9983),
          quantity: it.quantity,
          qtyUnit: it.qtyUnit,
          taxableAmount: it.taxableAmount,
          sgstRate: ewb.sgstValue > 0 ? it.gstRate / 2 : 0,
          cgstRate: ewb.cgstValue > 0 ? it.gstRate / 2 : 0,
          igstRate: ewb.igstValue > 0 ? it.gstRate : 0,
          cessRate: 0
        }))
      }
    ]
  };
}
