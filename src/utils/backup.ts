import { INITIAL_ACCOUNTS, INITIAL_SETTINGS } from '../constants/initialData';
import type { AppSettings, AppState } from '../types/accounting';

export interface WebsiteBackupEnvelope {
  app: 'FAZA-Pembukuan';
  version: number;
  exportedAt: string;
  data: AppState;
}

export interface WebsiteBackupSummary {
  businessName: string;
  accountsCount: number;
  journalEntriesCount: number;
  purchasesCount: number;
  salesCount: number;
  cashInsCount: number;
  cashOutsCount: number;
  documentsCount: number;
  exportedAt?: string;
}

export function serializeWebsiteBackup(state: AppState): string {
  const envelope: WebsiteBackupEnvelope = {
    app: 'FAZA-Pembukuan',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseWebsiteBackup(rawJson: string): {
  ok: boolean;
  state?: AppState;
  summary?: WebsiteBackupSummary;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as
      | Partial<WebsiteBackupEnvelope>
      | Partial<AppState>;

    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Berkas JSON tidak valid atau kosong.' };
    }

    const candidate: Partial<AppState> =
      'app' in parsed && parsed.app === 'FAZA-Pembukuan' && parsed.data && typeof parsed.data === 'object'
        ? parsed.data
        : (parsed as Partial<AppState>);

    if (!Array.isArray(candidate.accounts)) {
      return {
        ok: false,
        error: 'Struktur berkas tidak dikenali. Gunakan berkas hasil Ekspor Data Website.',
      };
    }

    const nextSettings: AppSettings = {
      businessName: candidate.settings?.businessName || INITIAL_SETTINGS.businessName,
      businessAddress: candidate.settings?.businessAddress || '',
      businessPhone: candidate.settings?.businessPhone || '',
      bankAccountInfo: candidate.settings?.bankAccountInfo || '',
      period: {
        dateFrom: candidate.settings?.period?.dateFrom || '',
        dateTo: candidate.settings?.period?.dateTo || '',
      },
      tambahanModal:
        typeof candidate.settings?.tambahanModal === 'number'
          ? candidate.settings.tambahanModal
          : 0,
    };

    const nextState: AppState = {
      accounts: candidate.accounts.length > 0 ? candidate.accounts : INITIAL_ACCOUNTS,
      journalEntries: Array.isArray(candidate.journalEntries) ? candidate.journalEntries : [],
      purchases: Array.isArray(candidate.purchases) ? candidate.purchases : [],
      sales: Array.isArray(candidate.sales) ? candidate.sales : [],
      cashIns: Array.isArray(candidate.cashIns) ? candidate.cashIns : [],
      cashOuts: Array.isArray(candidate.cashOuts) ? candidate.cashOuts : [],
      documents: Array.isArray(candidate.documents) ? candidate.documents : [],
      settings: nextSettings,
    };

    const summary: WebsiteBackupSummary = {
      businessName: nextState.settings.businessName,
      accountsCount: nextState.accounts.length,
      journalEntriesCount: nextState.journalEntries.length,
      purchasesCount: nextState.purchases.length,
      salesCount: nextState.sales.length,
      cashInsCount: nextState.cashIns.length,
      cashOutsCount: nextState.cashOuts.length,
      documentsCount: nextState.documents.length,
      exportedAt: 'exportedAt' in parsed ? parsed.exportedAt : undefined,
    };

    return { ok: true, state: nextState, summary };
  } catch {
    return { ok: false, error: 'Gagal membaca berkas JSON. Pastikan format berkas valid.' };
  }
}
