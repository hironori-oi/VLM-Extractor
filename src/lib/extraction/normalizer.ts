import type { DataType } from '@/types';

/**
 * Convert full-width characters to half-width.
 */
export function toHalfWidth(str: string): string {
  return str
    .replace(/[\uff10-\uff19]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .replace(/[\uff21-\uff3a]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .replace(/[\uff41-\uff5a]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    )
    .replace(/\u3000/g, ' ')
    .replace(/\uff0d/g, '-')
    .replace(/\uff0e/g, '.')
    .replace(/\uff20/g, '@');
}

// Wareki era definitions
const WAREKI_ERAS: { name: string; startYear: number }[] = [
  { name: '令和', startYear: 2019 },
  { name: '平成', startYear: 1989 },
  { name: '昭和', startYear: 1926 },
  { name: '大正', startYear: 1912 },
  { name: '明治', startYear: 1868 },
];

// Short era names
const WAREKI_SHORT: Record<string, string> = {
  R: '令和',
  H: '平成',
  S: '昭和',
  T: '大正',
  M: '明治',
};

/**
 * Convert Japanese wareki (era-based) date to ISO date string (YYYY-MM-DD).
 * Returns null if the input is not a wareki date.
 */
export function convertWareki(str: string): string | null {
  const cleaned = toHalfWidth(str).trim();

  // Pattern: 令和5年4月1日 or 令和元年4月1日
  for (const era of WAREKI_ERAS) {
    // Handle 元年 (first year)
    const gannenPattern = new RegExp(
      `${era.name}\\s*元\\s*年\\s*(\\d{1,2})\\s*月\\s*(\\d{1,2})\\s*日`
    );
    const gannenMatch = cleaned.match(gannenPattern);
    if (gannenMatch) {
      const month = gannenMatch[1].padStart(2, '0');
      const day = gannenMatch[2].padStart(2, '0');
      return `${era.startYear}-${month}-${day}`;
    }

    // Handle numeric year
    const pattern = new RegExp(
      `${era.name}\\s*(\\d{1,2})\\s*年\\s*(\\d{1,2})\\s*月\\s*(\\d{1,2})\\s*日`
    );
    const match = cleaned.match(pattern);
    if (match) {
      const year = era.startYear + parseInt(match[1], 10) - 1;
      const month = match[2].padStart(2, '0');
      const day = match[3].padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  // Short era pattern: R5.4.1 or H31/4/1 or R元.5.1
  for (const [short, full] of Object.entries(WAREKI_SHORT)) {
    // Handle 元 (first year) in short form: R元.5.1
    const gannenShortPattern = new RegExp(
      `${short}\\s*元[./]\\s*(\\d{1,2})[./]\\s*(\\d{1,2})`
    );
    const gannenShortMatch = cleaned.match(gannenShortPattern);
    if (gannenShortMatch) {
      const era = WAREKI_ERAS.find((e) => e.name === full);
      if (era) {
        const month = gannenShortMatch[1].padStart(2, '0');
        const day = gannenShortMatch[2].padStart(2, '0');
        return `${era.startYear}-${month}-${day}`;
      }
    }

    const pattern = new RegExp(
      `${short}\\s*(\\d{1,2})[./]\\s*(\\d{1,2})[./]\\s*(\\d{1,2})`
    );
    const match = cleaned.match(pattern);
    if (match) {
      const era = WAREKI_ERAS.find((e) => e.name === full);
      if (era) {
        const year = era.startYear + parseInt(match[1], 10) - 1;
        const month = match[2].padStart(2, '0');
        const day = match[3].padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
    }
  }

  return null;
}

/**
 * Parse various date formats into YYYY-MM-DD.
 */
export function parseFlexibleDate(str: string): string {
  const cleaned = toHalfWidth(str).trim();

  // Try wareki first
  const wareki = convertWareki(cleaned);
  if (wareki) return wareki;

  // YYYY年MM月DD日
  const jpMatch = cleaned.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (jpMatch) {
    return `${jpMatch[1]}-${jpMatch[2].padStart(2, '0')}-${jpMatch[3].padStart(2, '0')}`;
  }

  // YYYY/MM/DD or YYYY-MM-DD or YYYY.MM.DD
  const isoMatch = cleaned.match(/(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // MM/DD/YYYY (unlikely in Japanese docs, but handle)
  const usMatch = cleaned.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/);
  if (usMatch) {
    return `${usMatch[3]}-${usMatch[1].padStart(2, '0')}-${usMatch[2].padStart(2, '0')}`;
  }

  // Return as-is if no pattern matched
  return cleaned;
}

/**
 * Format phone number to XXX-XXXX-XXXX.
 */
export function formatPhone(str: string): string {
  const digits = str.replace(/[^\d]/g, '');

  if (digits.length === 11) {
    // Mobile: 090-1234-5678
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    // Landline: 03-1234-5678 or 045-123-4567
    if (digits.startsWith('0120') || digits.startsWith('0800')) {
      return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
    }
    // Default: XX-XXXX-XXXX
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  // Return cleaned digits with existing hyphens if no standard format matched
  return str.replace(/[^\d\-]/g, '');
}

/**
 * Format postal code to XXX-XXXX.
 */
export function formatPostal(str: string): string {
  const digits = str.replace(/[^\d]/g, '');
  if (digits.length === 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return str.replace(/[^\d\-]/g, '');
}

/**
 * Normalizer functions by data type.
 */
export const normalizers: Record<DataType, (value: string) => string> = {
  text: (v) => v.trim().replace(/\s+/g, ' '),
  number: (v) => toHalfWidth(v).replace(/[,\uff0c]/g, ''),
  date: (v) => {
    const wareki = convertWareki(v);
    return wareki ?? parseFlexibleDate(v);
  },
  amount: (v) => toHalfWidth(v).replace(/[,\uff0c\u5186\u00a5\uffe5]/g, ''),
  phone: (v) => formatPhone(toHalfWidth(v)),
  postal_code: (v) => formatPostal(toHalfWidth(v)),
  email: (v) => v.trim().toLowerCase(),
  choice: (v) => v.trim(),
};

/**
 * Normalize a value based on its data type.
 */
export function normalizeValue(value: string, dataType: DataType): string {
  const normalizer = normalizers[dataType];
  return normalizer ? normalizer(value) : value.trim();
}
