import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLeadToCrmQueue,
  computePlaceFitScore,
  computeSatellitePosition,
  dampValue,
  projectIndiaGeoToDisc,
  validateDemoBooking,
} from './spatialMath';

test('dampValue moves smoothly toward target and clamps extreme dt', () => {
  const mid = dampValue(0, 10, 5, 0.1);
  assert.ok(mid > 3.5 && mid < 4.5, `expected damped value around 3.93, got ${mid}`);
  const zeroStep = dampValue(4, 10, 5, 0);
  assert.equal(zeroStep, 4);
});

test('computeSatellitePosition expands radius and height with explodeFactor', () => {
  const collapsed = computeSatellitePosition(0, 7, 0);
  const exploded = computeSatellitePosition(0, 7, 1);

  const r0 = Math.hypot(collapsed.x, collapsed.z);
  const r1 = Math.hypot(exploded.x, exploded.z);
  assert.ok(r1 > r0 + 1.4, 'exploded satellite should sit further out radially');
  assert.ok(exploded.y > collapsed.y + 0.5, 'exploded satellite should elevate vertically');
});

test('projectIndiaGeoToDisc places Delhi north of Bengaluru and stays within disc bounds', () => {
  const delhi = projectIndiaGeoToDisc(28.6139, 77.209, 2.4);
  const bengaluru = projectIndiaGeoToDisc(12.9716, 77.5946, 2.4);

  assert.ok(delhi.z < bengaluru.z, 'north coordinates map to smaller Z on the 3D platter');
  assert.ok(Math.hypot(delhi.x, delhi.z) <= 2.4, 'delhi stays inside disc radius');
  assert.ok(Math.hypot(bengaluru.x, bengaluru.z) <= 2.4, 'bengaluru stays inside disc radius');
});

test('computePlaceFitScore ranks high-rating operational merchants as Hot', () => {
  const hot = computePlaceFitScore({
    rating: 4.7,
    userRatingCount: 420,
    businessStatus: 'OPERATIONAL',
  });
  assert.equal(hot.tier, 'Hot');
  assert.ok(hot.score >= 82);

  const closed = computePlaceFitScore({
    rating: 3.1,
    userRatingCount: 12,
    businessStatus: 'CLOSED_PERMANENTLY',
  });
  assert.equal(closed.tier, 'Nurture');
  assert.ok(closed.score < 50);
});

test('addLeadToCrmQueue appends unique leads and prevents duplicates', () => {
  const lead = {
    placeId: 'ChIJ_sample_01',
    displayName: 'Test Pharmacy',
    formattedAddress: 'MG Road, Pune',
    rating: 4.6,
    userRatingCount: 180,
    businessStatus: 'OPERATIONAL',
    city: 'Pune',
    category: 'Pharmacies',
  };

  const first = addLeadToCrmQueue([], lead, '2026-11-27T12:00:00.000Z');
  assert.equal(first.added, true);
  assert.equal(first.queue.length, 1);
  assert.equal(first.queue[0].priorityTier, 'Hot');

  const duplicate = addLeadToCrmQueue(first.queue, lead, '2026-11-27T12:05:00.000Z');
  assert.equal(duplicate.added, false);
  assert.equal(duplicate.queue.length, 1);
});

test('validateDemoBooking rejects empty fields and accepts valid entries', () => {
  const invalid = validateDemoBooking({
    fullName: '',
    companyName: '',
    whatsappPhone: '123',
    city: '',
    primaryTool: 'WhatsApp CRM',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.companyName);
  assert.ok(invalid.errors.whatsappPhone);
  assert.ok(invalid.errors.city);

  const valid = validateDemoBooking({
    fullName: 'Rohan Kulkarni',
    companyName: 'Apex Retail Systems',
    whatsappPhone: '+91 98765 43210',
    city: 'Pune',
    primaryTool: 'WhatsApp CRM',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});
