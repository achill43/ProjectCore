/**
 * Ukrainian phone mask: +38(0xx)-xxx-xx-xx
 *
 * `formatPhoneNumber` is for display, `stripPhoneNumberMask` produces the
 * +380XXXXXXXXX form the API stores.
 */

/** Length of the fully masked value, e.g. "+38(098)-525-46-99". */
export const PHONE_MASK_LENGTH = 18;

/** Digits of the national part, e.g. "0985254699". */
const NATIONAL_DIGITS = 10;

export function formatPhoneNumber(value: string): string {
  let digits = value.replace(/\D/g, '');

  // Bare country code and nothing else. Returning '' rather than '+38' keeps
  // backspace working: '+38' would reformat back to itself and trap the caret.
  if (digits === '3' || digits === '38') {
    return '';
  }
  if (digits.startsWith('380')) {
    digits = digits.slice(2); // keep the leading 0 of the operator code
  } else if (digits.startsWith('38')) {
    digits = digits.slice(2);
  }

  if (!digits) {
    return '';
  }

  // National numbers always start with 0, so tolerate "98…" as well as "098…".
  if (!digits.startsWith('0')) {
    digits = `0${digits}`;
  }
  digits = digits.slice(0, NATIONAL_DIGITS);

  // Each separator appears only once the group after it has a digit, so
  // backspace can always delete a character instead of getting stuck on a
  // bracket the formatter keeps re-adding.
  let result = `+38(${digits.slice(0, 3)}`;
  if (digits.length > 3) {
    result += `)-${digits.slice(3, 6)}`;
  }
  if (digits.length > 6) {
    result += `-${digits.slice(6, 8)}`;
  }
  if (digits.length > 8) {
    result += `-${digits.slice(8, 10)}`;
  }
  return result;
}

/** "+38(098)-525-46-99" -> "+380985254699" */
export function stripPhoneNumberMask(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits ? `+${digits}` : '';
}

/** True once the whole mask is filled in. */
export function isPhoneNumberComplete(value: string): boolean {
  return value.replace(/\D/g, '').length === NATIONAL_DIGITS + 2;
}
