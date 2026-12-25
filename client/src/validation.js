// Checks for what the user types in the forms. The API checks everything again,
// because a request can also be sent without our forms.

export const OLDEST_DATE = '2000-01-01'; // the same as in server/src/validation.js

// "٠٧٩" -> "079"
function toLatinDigits(text) {
  return text.replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)); // ٧ is at position 7
}

// "٠٧٩ ١٢٣-٤٥٦٧" -> "0791234567". The same as cleanPhone in server/src/routes/patients.js.
function cleanPhone(phone) {
  return toLatinDigits(phone).replace(/[\s-]/g, ''); // spaces and dashes
}

// 07 and 8 more digits. An empty phone is also valid, because the phone is optional.
export function isValidPhone(phone) {
  return /^(07\d{8})?$/.test(cleanPhone(phone));
}

// Today's date at the clinic, e.g. "2026-01-15". The en-CA format is year-month-day.
export function getClinicToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Amman' });
}

// Dates written as year-month-day sort correctly as text, so >= and <= work here.
export function isValidDate(date) {
  return date >= OLDEST_DATE && date <= getClinicToday();
}

// " ٢٥٫٥ " -> "25.5". The API accepts only 0-9 and a dot, so the form sends this text.
// ٫ is the decimal point of Arabic keyboards. A comma is not changed, because "25,5" is not clear.
export function cleanMoney(money) {
  return toLatinDigits(money).replace('٫', '.').trim();
}

// Up to 7 digits, then up to 3 decimals. The same as moneySchema in the API.
export function isValidMoney(money) {
  return /^\d{1,7}(\.\d{1,3})?$/.test(cleanMoney(money));
}

// For a valid amount only: "0", "0.000" and "٠" have no other digit than zero.
export function isZeroMoney(money) {
  return !/[1-9]/.test(cleanMoney(money));
}

// "25.5" -> 25500. A whole number of fils is always exact, so two amounts can be compared safely.
function toFils(money) {
  const [whole, decimals = ''] = money.split('.');
  return Number(whole + decimals.padEnd(3, '0'));
}

// Is the refund larger than what the patient paid, after the other refunds?
// totals is the answer of GET /patients/:id/balance. When a payment is edited, totals still has
// its old amount, so oldPayment is taken out first.
export function isRefundTooLarge(amount, totals, oldPayment) {
  let paidFils = toFils(totals.payments_total) - toFils(totals.refunds_total);
  if (oldPayment?.type === 'payment') paidFils -= toFils(oldPayment.amount);
  if (oldPayment?.type === 'refund') paidFils += toFils(oldPayment.amount);
  return toFils(amount) > paidFils;
}
