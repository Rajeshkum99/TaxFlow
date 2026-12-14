import { ClientCompany, EInvoiceRecord, Voucher } from '../types';

export function generateIRNAndQRCode(
  voucher: Voucher,
  company: ClientCompany,
  userName: string = 'System E-Invoicing Engine'
): EInvoiceRecord {
  // Deterministic 64-character hex IRN hash simulation based on Seller GSTIN + Invoice No + FY
  const rawString = `${company.gstin}-${voucher.voucherNumber}-${voucher.date}-${voucher.grandTotal}`;
  let hash1 = 5381;
  let hash2 = 33859;
  for (let i = 0; i < rawString.length; i++) {
    const char = rawString.charCodeAt(i);
    hash1 = (hash1 << 5) + hash1 + char;
    hash2 = (hash2 << 3) + hash2 + char;
  }
  const part1 = Math.abs(hash1).toString(16).padStart(16, 'a');
  const part2 = Math.abs(hash2).toString(16).padStart(16, 'b');
  const part3 = Math.abs(hash1 ^ hash2).toString(16).padStart(16, 'c');
  const part4 = Math.abs(hash1 + hash2).toString(16).padStart(16, 'd');
  const irnNo = `${part1}${part2}${part3}${part4}`.slice(0, 64).toLowerCase();

  const ackNo = Math.floor(100000000000000 + Math.random() * 899999999999999).toString();
  const ackDate = new Date().toISOString();

  const signedQrCodePayload = `GSTIN:${company.gstin}|BUYER:${voucher.partyGstin || 'URP'}|INV:${voucher.voucherNumber}|DATE:${voucher.date}|VAL:${voucher.grandTotal}|ITEMS:${voucher.items.length}|IRN:${irnNo}|ACK:${ackNo}`;

  const signedInvoiceJson = JSON.stringify(
    {
      Version: '1.1',
      TranDtls: {
        TaxSch: 'GST',
        SupTyp: voucher.isInterState ? 'B2B' : 'B2B',
        RegRev: 'N',
        EcmGstin: null
      },
      DocDtls: {
        Typ: 'INV',
        No: voucher.voucherNumber,
        Dt: voucher.date
      },
      SellerDtls: {
        Gstin: company.gstin,
        LglNm: company.name,
        Addr1: company.address
      },
      BuyerDtls: {
        Gstin: voucher.partyGstin || 'URP',
        LglNm: voucher.partyName,
        Pos: voucher.partyStateCode || company.stateCode
      },
      ValDtls: {
        AssVal: voucher.subtotal,
        CgstVal: voucher.cgstTotal,
        SgstVal: voucher.sgstTotal,
        IgstVal: voucher.igstTotal,
        TotInvVal: voucher.grandTotal
      },
      Irn: irnNo,
      AckNo: ackNo,
      AckDt: ackDate
    },
    null,
    2
  );

  return {
    id: `einv-${voucher.id}`,
    companyId: company.id,
    voucherId: voucher.id,
    irnNo,
    ackNo,
    ackDate,
    signedQrCodePayload,
    signedInvoiceJson,
    status: 'Generated',
    buyerGstin: voucher.partyGstin || 'URP',
    buyerName: voucher.partyName,
    sellerGstin: company.gstin,
    invoiceNo: voucher.voucherNumber,
    invoiceDate: voucher.date,
    invoiceValue: voucher.grandTotal,
    createdBy: userName,
    createdAt: new Date().toISOString()
  };
}
