export const MOBILE_REGEX = /^[6-9]\d{9}$/;
export const PERSON_NAME_REGEX = /^[\p{L}\p{M}\s.'()\u0970\u0966-]+$/u;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const REF_NUMBER_REGEX = /^[\p{L}\p{M}\p{N}\s/\\._\u0970-]+$/u;

export function sanitizeMobileInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10);
}

export function isValidIndianMobile(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  return MOBILE_REGEX.test(trimmed);
}

export function isValidPersonName(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length < 2 || trimmed.length > 150) return false;
  if (!PERSON_NAME_REGEX.test(trimmed)) return false;
  // Must contain at least 2 letter characters
  const letters = trimmed.match(/\p{L}/gu);
  return (letters?.length ?? 0) >= 2;
}

export function isValidIsoDate(val: string, options?: { allowFuture?: boolean }): boolean {
  const trimmed = val.trim();
  if (!ISO_DATE_REGEX.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1950 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return false;
  }
  if (!options?.allowFuture) {
    // Allow up to +1 day for IST vs UTC boundary
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    if (dt.getTime() > tomorrow.getTime()) return false;
  }
  return true;
}

export function isValidReferenceNumber(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length < 1 || trimmed.length > 60) return false;
  if (!REF_NUMBER_REGEX.test(trimmed)) return false;
  return /[\p{L}\p{N}]/u.test(trimmed);
}
