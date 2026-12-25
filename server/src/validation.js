import { z } from 'zod';

export const CLINIC_TIMEZONE = 'Asia/Amman';
const OLDEST_DATE = '2000-01-01'; // also catches typing mistakes such as 0206-01-15

export const idSchema = z.coerce.number().int().positive(); // for :id in the URL

// Today's date at the clinic, e.g. "2026-01-15". The en-CA format is year-month-day.
export function getClinicToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: CLINIC_TIMEZONE });
}

// Dates written as year-month-day sort correctly as text, so >= and <= work here.
function isAllowedDate(date) {
  return date >= OLDEST_DATE && date <= getClinicToday();
}

// Writes money the way the database returns it: "25.5" and "025.50" both become "25.500".
// Without this, sending "25.5" for a saved "25.500" would look like a change.
function normalizeMoney(money) {
  const [whole, decimals = ''] = money.split('.');
  return `${Number(whole)}.${decimals.padEnd(3, '0')}`; // Number() only removes zeros at the start
}

// The day of a visit or a payment.
export const dateSchema = z.iso
  .date()
  .refine(isAllowedDate, `Must be between ${OLDEST_DATE} and today`);

// Text, not a number, so it stays exact. The limits match NUMERIC(10,3) in the database.
export const moneySchema = z
  .string()
  .regex(/^\d{1,7}(\.\d{1,3})?$/, 'Must be text like "25.500"')
  .transform(normalizeMoney);

// A new visit and a new payment, for the routes and the agent's tools.
export const visitSchema = z.object({
  visit_date: dateSchema,
  treatment: z.string().trim().min(1).max(1000),
  cost: moneySchema,
});

export const paymentSchema = z.object({
  type: z.enum(['payment', 'refund']), // refund = money given back to the patient
  // moneySchema already turned "0" and "0.0" into "0.000", so one comparison is enough.
  amount: moneySchema.refine((amount) => amount !== '0.000', 'Must be more than 0'),
  payment_date: dateSchema,
  note: z.string().trim().max(1000).nullish(), // nullish = may be missing or null
});
