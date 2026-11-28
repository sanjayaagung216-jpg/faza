/**
 * Format bilangan bulat ke format Rupiah Indonesia tanpa desimal: "Rp 1.234.567".
 * Untuk format akuntansi negatif, tampilkan dalam tanda kurung: "(Rp 1.234.567)".
 */
export function formatRupiah(
  amount: number,
  options?: { accountingNegative?: boolean }
): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(Math.abs(rounded));

  if (rounded < 0) {
    if (options?.accountingNegative) {
      return `(Rp ${absFormatted})`;
    }
    return `-Rp ${absFormatted}`;
  }
  return `Rp ${absFormatted}`;
}

/**
 * Format angka saja tanpa awalan "Rp" untuk kolom tabel yang header-nya sudah bertuliskan (Rp).
 */
export function formatNumberID(
  amount: number,
  options?: { accountingNegative?: boolean }
): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(Math.abs(rounded));

  if (rounded < 0) {
    return options?.accountingNegative ? `(${absFormatted})` : `-${absFormatted}`;
  }
  return absFormatted;
}

/**
 * Konversi ISO date (YYYY-MM-DD) ke format Indonesia dd/mm/yyyy.
 */
export function formatDateID(isoDate: string): string {
  if (!isoDate) return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

/**
 * Konversi berbagai format tanggal (dd/mm/yyyy atau YYYY-MM-DD) menjadi ISO YYYY-MM-DD.
 */
export function parseFlexibleDateToISO(input: string): string {
  const trimmed = String(input ?? '').trim();
  if (!trimmed) return getTodayISO();

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const idMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
  if (idMatch) {
    const [, d, m, y] = idMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  return getTodayISO();
}

export function sanitizeInt(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  }
  const str = String(value ?? '').replace(/[^\d-]/g, '');
  const parsed = Number.parseInt(str, 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function sanitizeSignedInt(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : 0;
  }
  const str = String(value ?? '').replace(/[^\d-]/g, '');
  const parsed = Number.parseInt(str, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateNextCode(prefix: string, existingCodes: string[]): string {
  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  for (const code of existingCodes) {
    const match = regex.exec(code.trim());
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}
