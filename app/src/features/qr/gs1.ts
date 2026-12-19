/**
 * Product codes (GS1 Digital Link): the GTIN's check digit and the smallest size to print
 * (pure, unit-tested). The backend checks everything again.
 */

/** GS1's check digit of `digits`: mod 10, weights 3 and 1 from the right. */
export function checkDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    sum += Number(digits[digits.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** What is wrong with a GTIN, or `''`. Spaces and dashes are fine. */
export function gtinProblem(value: string): string {
  const gtin = value.replace(/[\s-]/g, '');
  if (!gtin) return "Enter the GTIN, the number under the product's barcode";
  if (!/^[0-9]+$/.test(gtin)) return 'A GTIN has digits only';
  if (![8, 12, 13, 14].includes(gtin.length)) {
    return `A GTIN has 8, 12, 13 or 14 digits; this one has ${gtin.length}`;
  }
  if (checkDigit(gtin.slice(0, -1)) !== Number(gtin.at(-1))) {
    return "The last digit doesn't match the others. Compare it with the product's barcode";
  }
  return '';
}

/** What is wrong with a lot or serial number, or `''`: up to 20 characters of GS1's set 82. */
export function gs1ValueProblem(value: string): string {
  const v = value.trim();
  if (!v || /^[!"%&'()*+,\-./0-9:;<=>?A-Z_a-z]{1,20}$/.test(v)) return '';
  return 'Use up to 20 letters, digits or common punctuation, without spaces';
}

/**
 * The smallest and the recommended width to print a code, in millimetres, with its white border:
 * squares of 0.396 mm at least and 0.495 mm as the target, and a border of 4 squares (GS1 UK,
 * "QR codes powered by GS1", design guidelines). `designation` is the code's version and level ("3-M").
 */
export function printSize(designation: string | null): { min: number; target: number } | null {
  const version = Number(designation?.split('-')[0]);
  if (!Number.isInteger(version) || version < 1 || version > 40) return null;
  const squares = 17 + 4 * version + 2 * 4;
  return { min: Math.ceil(squares * 0.396), target: Math.ceil(squares * 0.495) };
}
