import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ACCOUNTS,
  INITIAL_APP_STATE,
  INITIAL_SETTINGS,
  createSampleJournalEntries,
} from '../constants/initialData';
import type {
  Account,
  AppSettings,
  AppState,
  BusinessDocument,
  CashInRecord,
  CashOutRecord,
  DocumentPaymentChannel,
  FinancialReports,
  JournalEntry,
  PeriodFilter,
  PurchaseRecord,
  SaleRecord,
} from '../types/accounting';
import {
  buildCashInJournalEntry,
  buildCashOutJournalEntry,
  buildDocumentJournalEntry,
  buildPurchaseJournalEntry,
  buildSaleJournalEntry,
  computeFinancialReports,
} from '../utils/accounting';
import { parseWebsiteBackup, type WebsiteBackupSummary } from '../utils/backup';
import { createId, getTodayISO } from '../utils/formatters';

const STORAGE_KEY = 'faza_pembukuan_state_v1';

interface AccountingContextValue {
  state: AppState;
  reports: FinancialReports;
  usedAccountCodes: Set<string>;
  // Account actions
  addAccount: (account: Account) => { ok: boolean; error?: string };
  updateAccount: (originalCode: string, updated: Account) => { ok: boolean; error?: string };
  deleteAccount: (code: string) => { ok: boolean; error?: string };
  // Journal Entry actions
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => void;
  updateJournalEntry: (id: string, entry: Omit<JournalEntry, 'id' | 'createdAt'>) => void;
  deleteJournalEntry: (id: string) => void;
  importJournalEntries: (entries: JournalEntry[], mode: 'append' | 'replace') => void;
  saveOpeningBalanceWizard: (date: string, balances: Array<{ code: string; debit: number; credit: number }>) => void;
  // Sub-ledger actions
  savePurchase: (record: Omit<PurchaseRecord, 'id'>, existingId?: string) => void;
  deletePurchase: (id: string) => void;
  saveSale: (record: Omit<SaleRecord, 'id'>, existingId?: string) => void;
  deleteSale: (id: string) => void;
  saveCashIn: (record: Omit<CashInRecord, 'id'>, existingId?: string) => void;
  deleteCashIn: (id: string) => void;
  saveCashOut: (record: Omit<CashOutRecord, 'id'>, existingId?: string) => void;
  deleteCashOut: (id: string) => void;
  // Invoice & Faktur document actions
  saveDocument: (record: Omit<BusinessDocument, 'id' | 'createdAt'>, existingId?: string) => BusinessDocument;
  deleteDocument: (id: string) => void;
  markDocumentPaid: (id: string, channel?: DocumentPaymentChannel) => void;
  // Settings & System actions
  updateBusinessName: (name: string) => void;
  updateBusinessProfile: (profile: {
    businessName: string;
    businessAddress?: string;
    businessPhone?: string;
    bankAccountInfo?: string;
  }) => void;
  updatePeriodFilter: (period: PeriodFilter) => void;
  updateTambahanModal: (amount: number) => void;
  loadSampleData: () => void;
  restoreFromJson: (rawJson: string) => { ok: boolean; summary?: WebsiteBackupSummary; error?: string };
  restoreFullState: (nextState: AppState) => void;
  resetAllData: () => void;
}

const AccountingContext = createContext<AccountingContextValue | null>(null);

function loadPersistedState(): AppState {
  if (typeof window === 'undefined') return INITIAL_APP_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_APP_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      accounts: Array.isArray(parsed.accounts) && parsed.accounts.length > 0
        ? parsed.accounts
        : INITIAL_ACCOUNTS,
      journalEntries: Array.isArray(parsed.journalEntries) ? parsed.journalEntries : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      cashIns: Array.isArray(parsed.cashIns) ? parsed.cashIns : [],
      cashOuts: Array.isArray(parsed.cashOuts) ? parsed.cashOuts : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      settings: {
        businessName: parsed.settings?.businessName || INITIAL_SETTINGS.businessName,
        businessAddress: parsed.settings?.businessAddress || '',
        businessPhone: parsed.settings?.businessPhone || '',
        bankAccountInfo: parsed.settings?.bankAccountInfo || '',
        period: {
          dateFrom: parsed.settings?.period?.dateFrom || '',
          dateTo: parsed.settings?.period?.dateTo || '',
        },
        tambahanModal:
          typeof parsed.settings?.tambahanModal === 'number'
            ? parsed.settings.tambahanModal
            : 0,
      },
    };
  } catch {
    return INITIAL_APP_STATE;
  }
}

export function AccountingProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadPersistedState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  const reports = useMemo(
    () =>
      computeFinancialReports(
        state.accounts,
        state.journalEntries,
        state.settings.period,
        state.settings.tambahanModal
      ),
    [state.accounts, state.journalEntries, state.settings.period, state.settings.tambahanModal]
  );

  const usedAccountCodes = useMemo(() => {
    const used = new Set<string>();
    for (const entry of state.journalEntries) {
      for (const line of entry.lines) {
        used.add(line.accountCode);
      }
    }
    return used;
  }, [state.journalEntries]);

  const addAccount = (account: Account): { ok: boolean; error?: string } => {
    const cleanCode = account.code.trim();
    const cleanName = account.name.trim();
    if (!cleanCode || !cleanName) {
      return { ok: false, error: 'Kode akun dan nama akun wajib diisi.' };
    }
    if (state.accounts.some((a) => a.code === cleanCode)) {
      return { ok: false, error: `Kode akun "${cleanCode}" sudah terdaftar.` };
    }
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, { ...account, code: cleanCode, name: cleanName }].sort((a, b) =>
        a.code.localeCompare(b.code)
      ),
    }));
    return { ok: true };
  };

  const updateAccount = (
    originalCode: string,
    updated: Account
  ): { ok: boolean; error?: string } => {
    const cleanCode = updated.code.trim();
    const cleanName = updated.name.trim();
    if (!cleanCode || !cleanName) {
      return { ok: false, error: 'Kode akun dan nama akun wajib diisi.' };
    }
    if (cleanCode !== originalCode && state.accounts.some((a) => a.code === cleanCode)) {
      return { ok: false, error: `Kode akun "${cleanCode}" sudah digunakan akun lain.` };
    }

    setState((prev) => ({
      ...prev,
      accounts: prev.accounts
        .map((a) => (a.code === originalCode ? { ...updated, code: cleanCode, name: cleanName } : a))
        .sort((a, b) => a.code.localeCompare(b.code)),
      journalEntries:
        cleanCode !== originalCode
          ? prev.journalEntries.map((entry) => ({
              ...entry,
              lines: entry.lines.map((l) =>
                l.accountCode === originalCode ? { ...l, accountCode: cleanCode } : l
              ),
            }))
          : prev.journalEntries,
    }));
    return { ok: true };
  };

  const deleteAccount = (code: string): { ok: boolean; error?: string } => {
    if (usedAccountCodes.has(code)) {
      return {
        ok: false,
        error: `Akun ${code} sudah dipakai pada transaksi Jurnal Umum sehingga tidak dapat dihapus.`,
      };
    }
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.code !== code),
    }));
    return { ok: true };
  };

  const addJournalEntry = (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => {
    const newEntry: JournalEntry = {
      ...entry,
      id: createId('ju'),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      journalEntries: [...prev.journalEntries, newEntry],
    }));
  };

  const updateJournalEntry = (id: string, entry: Omit<JournalEntry, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.map((existing) =>
        existing.id === id
          ? {
              ...existing,
              ...entry,
              id,
            }
          : existing
      ),
    }));
  };

  const deleteJournalEntry = (id: string) => {
    setState((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.filter((e) => e.id !== id),
    }));
  };

  const importJournalEntries = (entries: JournalEntry[], mode: 'append' | 'replace') => {
    setState((prev) => ({
      ...prev,
      journalEntries: mode === 'replace' ? entries : [...prev.journalEntries, ...entries],
    }));
  };

  const saveOpeningBalanceWizard = (
    date: string,
    balances: Array<{ code: string; debit: number; credit: number }>
  ) => {
    const lines = balances
      .filter((b) => b.debit > 0 || b.credit > 0)
      .map((b) => ({
        id: createId('jl'),
        accountCode: b.code,
        debit: Math.round(b.debit),
        credit: Math.round(b.credit),
      }));

    setState((prev) => {
      const existingIndex = prev.journalEntries.findIndex(
        (e) => e.voucherNo.trim().toUpperCase() === 'SA-001'
      );
      const entry: JournalEntry = {
        id: existingIndex >= 0 ? prev.journalEntries[existingIndex].id : createId('ju-sa'),
        date,
        voucherNo: 'SA-001',
        description: 'Saldo Awal Pembukuan',
        lines,
        createdAt:
          existingIndex >= 0
            ? prev.journalEntries[existingIndex].createdAt
            : new Date().toISOString(),
      };

      const nextEntries =
        existingIndex >= 0
          ? prev.journalEntries.map((e, idx) => (idx === existingIndex ? entry : e))
          : [...prev.journalEntries, entry];

      return { ...prev, journalEntries: nextEntries };
    });
  };

  const syncLinkedJournalEntry = (
    entries: JournalEntry[],
    sourceType: 'purchase' | 'sale' | 'cash_in' | 'cash_out' | 'document',
    sourceId: string,
    builtEntry: JournalEntry | null
  ): JournalEntry[] => {
    const withoutOld = entries.filter(
      (e) => !(e.linkedSource?.type === sourceType && e.linkedSource?.id === sourceId)
    );
    return builtEntry ? [...withoutOld, builtEntry] : withoutOld;
  };

  const savePurchase = (record: Omit<PurchaseRecord, 'id'>, existingId?: string) => {
    const id = existingId || createId('pb');
    const fullRecord: PurchaseRecord = { ...record, id };
    const linkedEntry = fullRecord.autoJournal ? buildPurchaseJournalEntry(fullRecord) : null;

    setState((prev) => ({
      ...prev,
      purchases: existingId
        ? prev.purchases.map((p) => (p.id === existingId ? fullRecord : p))
        : [...prev.purchases, fullRecord],
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'purchase', id, linkedEntry),
    }));
  };

  const deletePurchase = (id: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.filter((p) => p.id !== id),
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'purchase', id, null),
    }));
  };

  const saveSale = (record: Omit<SaleRecord, 'id'>, existingId?: string) => {
    const id = existingId || createId('pj');
    const fullRecord: SaleRecord = { ...record, id };
    const linkedEntry = fullRecord.autoJournal ? buildSaleJournalEntry(fullRecord) : null;

    setState((prev) => ({
      ...prev,
      sales: existingId
        ? prev.sales.map((s) => (s.id === existingId ? fullRecord : s))
        : [...prev.sales, fullRecord],
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'sale', id, linkedEntry),
    }));
  };

  const deleteSale = (id: string) => {
    setState((prev) => ({
      ...prev,
      sales: prev.sales.filter((s) => s.id !== id),
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'sale', id, null),
    }));
  };

  const saveCashIn = (record: Omit<CashInRecord, 'id'>, existingId?: string) => {
    const id = existingId || createId('km');
    const fullRecord: CashInRecord = { ...record, id };
    const linkedEntry = fullRecord.autoJournal ? buildCashInJournalEntry(fullRecord) : null;

    setState((prev) => ({
      ...prev,
      cashIns: existingId
        ? prev.cashIns.map((c) => (c.id === existingId ? fullRecord : c))
        : [...prev.cashIns, fullRecord],
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'cash_in', id, linkedEntry),
    }));
  };

  const deleteCashIn = (id: string) => {
    setState((prev) => ({
      ...prev,
      cashIns: prev.cashIns.filter((c) => c.id !== id),
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'cash_in', id, null),
    }));
  };

  const saveCashOut = (record: Omit<CashOutRecord, 'id'>, existingId?: string) => {
    const id = existingId || createId('kk');
    const fullRecord: CashOutRecord = { ...record, id };
    const linkedEntry = fullRecord.autoJournal ? buildCashOutJournalEntry(fullRecord) : null;

    setState((prev) => ({
      ...prev,
      cashOuts: existingId
        ? prev.cashOuts.map((c) => (c.id === existingId ? fullRecord : c))
        : [...prev.cashOuts, fullRecord],
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'cash_out', id, linkedEntry),
    }));
  };

  const deleteCashOut = (id: string) => {
    setState((prev) => ({
      ...prev,
      cashOuts: prev.cashOuts.filter((c) => c.id !== id),
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'cash_out', id, null),
    }));
  };

  const saveDocument = (
    record: Omit<BusinessDocument, 'id' | 'createdAt'>,
    existingId?: string
  ): BusinessDocument => {
    const id = existingId || createId('doc');
    const fullRecord: BusinessDocument = {
      ...record,
      id,
      createdAt: new Date().toISOString(),
    };
    const linkedEntry = fullRecord.autoJournal ? buildDocumentJournalEntry(fullRecord) : null;

    setState((prev) => {
      const existing = existingId ? prev.documents.find((d) => d.id === existingId) : undefined;
      const finalRecord: BusinessDocument = existing
        ? { ...fullRecord, createdAt: existing.createdAt }
        : fullRecord;

      return {
        ...prev,
        documents: existingId
          ? prev.documents.map((d) => (d.id === existingId ? finalRecord : d))
          : [finalRecord, ...prev.documents],
        journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'document', id, linkedEntry),
      };
    });

    return fullRecord;
  };

  const deleteDocument = (id: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
      journalEntries: syncLinkedJournalEntry(prev.journalEntries, 'document', id, null),
    }));
  };

  const markDocumentPaid = (id: string, channel?: DocumentPaymentChannel) => {
    setState((prev) => {
      const target = prev.documents.find((d) => d.id === id);
      if (!target) return prev;
      const updatedDoc: BusinessDocument = {
        ...target,
        paymentStatus: 'Lunas',
        paymentChannel: channel ?? target.paymentChannel,
        paidAmount: target.grandTotal,
        remainingAmount: 0,
      };
      const linkedEntry = updatedDoc.autoJournal ? buildDocumentJournalEntry(updatedDoc) : null;

      return {
        ...prev,
        documents: prev.documents.map((d) => (d.id === id ? updatedDoc : d)),
        journalEntries: updatedDoc.autoJournal
          ? syncLinkedJournalEntry(prev.journalEntries, 'document', id, linkedEntry)
          : prev.journalEntries,
      };
    });
  };

  const updateBusinessName = (name: string) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, businessName: name },
    }));
  };

  const updateBusinessProfile = (profile: {
    businessName: string;
    businessAddress?: string;
    businessPhone?: string;
    bankAccountInfo?: string;
  }) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        businessName: profile.businessName,
        businessAddress: profile.businessAddress ?? '',
        businessPhone: profile.businessPhone ?? '',
        bankAccountInfo: profile.bankAccountInfo ?? '',
      },
    }));
  };

  const updatePeriodFilter = (period: PeriodFilter) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, period },
    }));
  };

  const updateTambahanModal = (amount: number) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, tambahanModal: Math.round(amount || 0) },
    }));
  };

  const loadSampleData = () => {
    const today = getTodayISO();
    const sampleEntries = createSampleJournalEntries(today);
    setState((prev) => ({
      ...INITIAL_APP_STATE,
      accounts: INITIAL_ACCOUNTS,
      journalEntries: sampleEntries,
      settings: {
        ...prev.settings,
        period: { dateFrom: '', dateTo: '' },
        tambahanModal: 0,
      },
    }));
  };

  const restoreFromJson = (
    rawJson: string
  ): { ok: boolean; summary?: WebsiteBackupSummary; error?: string } => {
    const parsed = parseWebsiteBackup(rawJson);
    if (!parsed.ok || !parsed.state) {
      return { ok: false, error: parsed.error };
    }
    setState(parsed.state);
    return { ok: true, summary: parsed.summary };
  };

  const restoreFullState = (nextState: AppState) => {
    setState(nextState);
  };

  const resetAllData = () => {
    setState(INITIAL_APP_STATE);
  };

  const value: AccountingContextValue = {
    state,
    reports,
    usedAccountCodes,
    addAccount,
    updateAccount,
    deleteAccount,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    importJournalEntries,
    saveOpeningBalanceWizard,
    savePurchase,
    deletePurchase,
    saveSale,
    deleteSale,
    saveCashIn,
    deleteCashIn,
    saveCashOut,
    deleteCashOut,
    saveDocument,
    deleteDocument,
    markDocumentPaid,
    updateBusinessName,
    updateBusinessProfile,
    updatePeriodFilter,
    updateTambahanModal,
    loadSampleData,
    restoreFromJson,
    restoreFullState,
    resetAllData,
  };

  return <AccountingContext.Provider value={value}>{children}</AccountingContext.Provider>;
}

export function useAccounting(): AccountingContextValue {
  const ctx = useContext(AccountingContext);
  if (!ctx) {
    throw new Error('useAccounting must be used within AccountingProvider');
  }
  return ctx;
}
