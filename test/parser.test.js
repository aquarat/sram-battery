import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBatteryCode } from '../src/parser.js';

const now = new Date('2026-11-28T12:00:00Z');
test('typical AXS serial: vendor/week/year/sequence', () => {
  const result = parseBatteryCode('3849300001', now);
  assert.deepEqual(result.date, { year: 2023, week: 49, inferred: true });
  assert.equal(result.vendor, '38');
  assert.equal(result.sequence, '00001');
});
test('real AXS battery 3814104729: week 14, 2021 (2011 predates eTap, 2031 is in the future)', () => {
  const result = parseBatteryCode('3814104729', now);
  assert.deepEqual(result.date, { year: 2021, week: 14, inferred: true });
  assert.deepEqual(result.years, [2021]);
  assert.equal(result.vendor, '38');
  assert.equal(result.sequence, '04729');
});
test('a 2018 battery uses digit 8, not digits in its sequence', () => {
  const result = parseBatteryCode('3824802018', now);
  assert.equal(result.date.year, 2018);
  assert.equal(result.week, 24);
});
test('official regulatory photo serial keeps 2016 / 2026 ambiguity', () => {
  const result = parseBatteryCode('3802602871', now);
  assert.deepEqual(result.years, [2016, 2026]);
  assert.equal(result.date, null);
  assert.match(result.dateLabel, /2016 or 2026/);
});
test('future decade rollovers never silently select newest battery', () => {
  const result = parseBatteryCode('3849300001', new Date('2034-01-01'));
  assert.deepEqual(result.years, [2023, 2033]);
  assert.equal(result.date, null);
});
test('unknown payloads remain untouched and are not mined for date substrings', () => {
  for (const raw of ['https://example.com/3849300001', 'SN3849300001', '38493000010', '3849O00001', '38493\n00001', '\u001d3849300001']) {
    const result = parseBatteryCode(raw, now);
    assert.equal(result.raw, raw);
    assert.equal(result.date, null);
    assert.equal(result.fields.length, 0);
  }
});
test('week validation and whitespace handling', () => {
  assert.equal(parseBatteryCode('3800300001', now).date, null);
  assert.equal(parseBatteryCode('3854300001', now).date, null);
  assert.equal(parseBatteryCode(' 3849300001\n', now).date.year, 2023);
  // 53 is preserved: SRAM does not specify an ISO calendar, so do not enforce ISO year rules.
  assert.equal(parseBatteryCode('3853300001', now).week, 53);
});
