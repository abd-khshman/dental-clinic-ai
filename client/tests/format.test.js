import { expect, test } from 'vitest';
import { formatDate, formatMoney } from '../src/format.js';

test('money has 3 decimals, commas and the currency of the language', () => {
  expect(formatMoney('1250.000', 'ar')).toBe('1,250.000 د.أ');
  expect(formatMoney('25.500', 'en')).toBe('JOD 25.500');
  expect(formatMoney('0.000', 'en')).toBe('JOD 0.000');
});

test('dates use the month names of the language', () => {
  expect(formatDate('2026-01-15', 'ar')).toBe('15 كانون الثاني 2026');
  expect(formatDate('2026-01-15', 'en')).toBe('15 Jan 2026');
});
