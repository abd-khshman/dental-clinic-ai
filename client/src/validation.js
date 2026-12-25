// Checks for what the user types in the forms. The API checks everything again,
// because a request can also be sent without our forms.

// "٠٧٩ ١٢٣-٤٥٦٧" -> "0791234567". The same as cleanPhone in server/src/routes/patients.js.
function cleanPhone(phone) {
  return phone
    .replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)) // ٧ is at position 7
    .replace(/[\s-]/g, ''); // spaces and dashes
}

// 07 and 8 more digits. An empty phone is also valid, because the phone is optional.
export function isValidPhone(phone) {
  return /^(07\d{8})?$/.test(cleanPhone(phone));
}
