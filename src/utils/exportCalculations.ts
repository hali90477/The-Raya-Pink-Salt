export interface QuotationLineInput {
  productName: string;
  grade: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

export interface QuotationTotals {
  subtotal: number;
  packagingCharges: number;
  shippingCharges: number;
  discountAmount: number;
  totalAmount: number;
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeLineTotal(quantity: number, unitPrice: number): number {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const safePrice = Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0;
  return roundCurrency(safeQty * safePrice);
}

export function computeQuotationTotals(
  items: QuotationLineInput[],
  packagingCharges = 0,
  shippingCharges = 0,
  discountAmount = 0
): QuotationTotals {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + computeLineTotal(item.quantity, item.unitPrice), 0)
  );
  const safePkg = roundCurrency(Math.max(0, Number(packagingCharges) || 0));
  const safeShip = roundCurrency(Math.max(0, Number(shippingCharges) || 0));
  const safeDisc = roundCurrency(Math.max(0, Number(discountAmount) || 0));
  const totalAmount = roundCurrency(Math.max(0, subtotal + safePkg + safeShip - safeDisc));
  return {
    subtotal,
    packagingCharges: safePkg,
    shippingCharges: safeShip,
    discountAmount: safeDisc,
    totalAmount,
  };
}

export function formatMoney(amount: number, currency = 'USD'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${currency || 'USD'} ${safe.toFixed(2)}`;
  }
}

export function slugifyText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}
