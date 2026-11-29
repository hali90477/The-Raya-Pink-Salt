import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeHttpOrRelativeUrl,
  isValidEmail,
  validatePasswordStrength,
  validateQuoteSubmission,
} from './validation';

test('isValidEmail accepts standard corporate emails and rejects malformed ones', () => {
  assert.equal(isValidEmail('procurement@globalfoods.ae'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('a@b'), false);
});

test('isSafeHttpOrRelativeUrl blocks javascript: and data: XSS URLs', () => {
  assert.equal(isSafeHttpOrRelativeUrl('/products/pink-salt-chunks'), true);
  assert.equal(isSafeHttpOrRelativeUrl('https://theraya.pk/spec.pdf'), true);
  assert.equal(isSafeHttpOrRelativeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpOrRelativeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpOrRelativeUrl('//evil.example.com'), false);
});

test('validateQuoteSubmission enforces required fields and honeypot check', () => {
  const invalid = validateQuoteSubmission({ fullName: 'A', businessEmail: 'bad' });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.businessEmail);

  const spam = validateQuoteSubmission({
    fullName: 'Bot User',
    companyName: 'Spam Co',
    businessEmail: 'bot@spam.test',
    phoneWhatsapp: '+12345678',
    country: 'USA',
    productRequired: 'Pink Salt Fine',
    quantityRequired: '20 MT',
    websiteHoneypot: 'http://spam-link.example',
  });
  assert.equal(spam.ok, false);
  assert.ok(spam.errors._spam);

  const valid = validateQuoteSubmission({
    fullName: 'Tariq Mahmood',
    companyName: 'Al Noor Imports LLC',
    businessEmail: 'tariq@alnoor.ae',
    phoneWhatsapp: '+971 50 123 4567',
    country: 'United Arab Emirates',
    productRequired: 'Pink Salt Fine',
    productGrade: '20-50 Mesh',
    quantityRequired: '24 MT (1 x 20ft FCL)',
    packagingRequirements: '25 kg PP Woven Bags',
    privateLabelRequired: true,
    shippingDestination: 'Jebel Ali Port, Dubai',
    additionalMessage: 'Need FOB Karachi & CIF Jebel Ali pricing.',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data?.privateLabelRequired, true);
});

test('validatePasswordStrength enforces minimum length and alphanumeric complexity', () => {
  assert.ok(validatePasswordStrength('short'));
  assert.ok(validatePasswordStrength('onlyletters'));
  assert.equal(validatePasswordStrength('RayaExport2026'), null);
});
