import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTargetDimensions, isSafeCategoryImageUrl } from './imageUpload';

test('isSafeCategoryImageUrl allows relative assets, http/https URLs, and safe base64 image data URIs', () => {
  assert.equal(isSafeCategoryImageUrl(''), true);
  assert.equal(isSafeCategoryImageUrl('/src/assets/images/cat_candle_holders_1796267914175.jpg'), true);
  assert.equal(isSafeCategoryImageUrl('https://cdn.theraya.pk/salt.webp'), true);
  assert.equal(isSafeCategoryImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w=='), true);
  assert.equal(isSafeCategoryImageUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4'), true);
});

test('isSafeCategoryImageUrl blocks XSS protocols, SVG data URIs, and oversized payloads', () => {
  assert.equal(isSafeCategoryImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeCategoryImageUrl('//evil.example/img.jpg'), false);
  assert.equal(isSafeCategoryImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeCategoryImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(
    isSafeCategoryImageUrl(`data:image/jpeg;base64,${'A'.repeat(260000)}`),
    false
  );
});

test('computeTargetDimensions scales down oversized images proportionally', () => {
  assert.deepEqual(computeTargetDimensions(1600, 1200, 800), { width: 800, height: 600 });
  assert.deepEqual(computeTargetDimensions(600, 450, 800), { width: 600, height: 450 });
  assert.deepEqual(computeTargetDimensions(1200, 2400, 800), { width: 400, height: 800 });
});
