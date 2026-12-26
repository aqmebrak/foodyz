/** GS1 check digit for a code without its last digit. */
function checkDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    // Weights run 3,1,3,1... from the right-most digit of the body.
    sum += Number(body[body.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/**
 * Validates an EAN-13, EAN-8 or UPC-A and returns its stored form
 * (UPC-A becomes an EAN-13 with a leading 0). Null when it isn't a valid code.
 */
export function normalizeBarcode(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  if (!/^(?:\d{8}|\d{12}|\d{13})$/.test(digits)) return null;
  if (checkDigit(digits.slice(0, -1)) !== Number(digits.at(-1))) return null;
  return digits.length === 12 ? `0${digits}` : digits;
}

/**
 * Codes printed by the shop itself (weighed fruit, cheese counter...): EAN-13 starting with
 * 02 or 20-29, EAN-8 starting with 0 or 2. The same code can mean another product elsewhere,
 * so they are never looked up or saved.
 */
export function isStoreCode(barcode: string): boolean {
  return barcode.length === 8 ? /^[02]/.test(barcode) : /^(?:02|2)/.test(barcode);
}
