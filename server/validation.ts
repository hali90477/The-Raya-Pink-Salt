export interface ValidationResult<T> {
  ok: boolean;
  errors: Record<string, string>;
  data?: T;
}

export interface QuoteSubmissionInput {
  fullName: string;
  companyName: string;
  businessEmail: string;
  phoneWhatsapp: string;
  country: string;
  productRequired: string;
  productGrade: string;
  quantityRequired: string;
  packagingRequirements: string;
  privateLabelRequired: boolean;
  shippingDestination: string;
  additionalMessage: string;
  websiteHoneypot?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(String(email || '').trim());
}

export function isSafeHttpOrRelativeUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function cleanString(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateQuoteSubmission(raw: Record<string, unknown>): ValidationResult<QuoteSubmissionInput> {
  const errors: Record<string, string> = {};
  const websiteHoneypot = cleanString(raw.websiteHoneypot, 200);
  if (websiteHoneypot) {
    errors._spam = 'Spam check failed.';
    return { ok: false, errors };
  }

  const fullName = cleanString(raw.fullName, 120);
  const companyName = cleanString(raw.companyName, 160);
  const businessEmail = cleanString(raw.businessEmail, 160);
  const phoneWhatsapp = cleanString(raw.phoneWhatsapp, 60);
  const country = cleanString(raw.country, 100);
  const productRequired = cleanString(raw.productRequired, 160);
  const productGrade = cleanString(raw.productGrade, 120);
  const quantityRequired = cleanString(raw.quantityRequired, 120);
  const packagingRequirements = cleanString(raw.packagingRequirements, 300);
  const privateLabelRequired = Boolean(raw.privateLabelRequired);
  const shippingDestination = cleanString(raw.shippingDestination, 160);
  const additionalMessage = cleanString(raw.additionalMessage, 2500);

  if (fullName.length < 2) errors.fullName = 'Full name is required (at least 2 characters).';
  if (companyName.length < 2) errors.companyName = 'Company name is required.';
  if (!isValidEmail(businessEmail)) errors.businessEmail = 'Please enter a valid business email address.';
  if (phoneWhatsapp.length < 6) errors.phoneWhatsapp = 'Valid phone or WhatsApp number is required.';
  if (country.length < 2) errors.country = 'Country is required.';
  if (productRequired.length < 2) errors.productRequired = 'Please specify the required product.';
  if (quantityRequired.length < 1) errors.quantityRequired = 'Please specify the required quantity.';

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      fullName,
      companyName,
      businessEmail,
      phoneWhatsapp,
      country,
      productRequired,
      productGrade,
      quantityRequired,
      packagingRequirements,
      privateLabelRequired,
      shippingDestination,
      additionalMessage,
    },
  };
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain both letters and numbers.';
  }
  return null;
}
