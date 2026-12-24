// Turns values from the API into text for the user.

const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 3 });

// timeZone UTC: "2026-01-15" is read as midnight in UTC, so another time zone could show another day.
const dateOptions = { day: 'numeric', year: 'numeric', timeZone: 'UTC' };
const dateFormats = {
  // ar-JO = Arabic with the month names used in Jordan. nu-latn = the digits 0-9.
  ar: new Intl.DateTimeFormat('ar-JO-u-nu-latn', { ...dateOptions, month: 'long' }),
  en: new Intl.DateTimeFormat('en-GB', { ...dateOptions, month: 'short' }),
};

// "1250.000" -> "1,250.000 د.أ" or "JOD 1,250.000".
// The amount stays text and is never turned into a floating-point number.
export function formatMoney(amount, language) {
  const number = moneyFormat.format(amount);
  return language === 'ar' ? `${number} د.أ` : `JOD ${number}`;
}

// "2026-01-15" -> "15 كانون الثاني 2026" or "15 Jan 2026"
export function formatDate(date, language) {
  return dateFormats[language].format(new Date(date));
}
