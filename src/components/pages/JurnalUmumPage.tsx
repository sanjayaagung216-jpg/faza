import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Edit2,
  Layers,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import type { JournalEntry, JournalLine } from '../../types/accounting';
import { getEntryTotals, isJournalEntryBalanced } from '../../utils/accounting';
import {
  createId,
  formatDateID,
  formatNumberID,
  formatRupiah,
  generateNextCode,
  getTodayISO,
  sanitizeInt,
} from '../../utils/formatters';
import { AccountSearchSelect } from '../AccountSearchSelect';
import { ConfirmModal } from '../ConfirmModal';

interface DraftLine {
  id: string;
  accountCode: string;
  debit: number;
  credit: number;
}

function createEmptyLines(): DraftLine[] {
  return [
    { id: createId('jl'), accountCode: '', debit: 0, credit: 0 },
    { id: createId('jl'), accountCode: '', debit: 0, credit: 0 },
  ];
}

export function JurnalUmumPage() {
  const {
    state,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    saveOpeningBalanceWizard,
  } = useAccounting();

  const accountMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.code, a])),
    [state.accounts]
  );

  // Transaction Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState<string>(() => getTodayISO());
  const [voucherNo, setVoucherNo] = useState<string>(() =>
    generateNextCode(
      'JU',
      state.journalEntries.map((e) => e.voucherNo)
    )
  );
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<DraftLine[]>(createEmptyLines);

  // Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterAccount, setFilterAccount] = useState('');

  // Modals
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<JournalEntry | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState(() => getTodayISO());
  const [wizardBalances, setWizardBalances] = useState<
    Record<string, { debit: number; credit: number }>
  >({});

  const [adjustModal, setAdjustModal] = useState<'hpp' | 'penyusutan' | null>(null);
  const [adjDate, setAdjDate] = useState(() => getTodayISO());
  const [adjVoucher, setAdjVoucher] = useState('');
  const [adjDesc, setAdjDesc] = useState('');
  const [adjAmount, setAdjAmount] = useState(0);

  const lineValidation = useMemo(() => {
    const asJournalLines: JournalLine[] = lines.map((l) => ({
      id: l.id,
      accountCode: l.accountCode,
      debit: l.debit,
      credit: l.credit,
    }));
    const totals = getEntryTotals(asJournalLines);
    const activeLines = lines.filter((l) => l.debit > 0 || l.credit > 0);
    const allActiveHaveAccount =
      activeLines.length >= 2 && activeLines.every((l) => l.accountCode.trim() !== '');
    const canSave =
      totals.isBalanced &&
      allActiveHaveAccount &&
      date.trim() !== '' &&
      voucherNo.trim() !== '' &&
      description.trim() !== '';

    return { ...totals, activeLinesCount: activeLines.length, allActiveHaveAccount, canSave };
  }, [lines, date, voucherNo, description]);

  const resetForm = (entriesList: JournalEntry[] = state.journalEntries) => {
    setEditingId(null);
    setDate(getTodayISO());
    setVoucherNo(
      generateNextCode(
        'JU',
        entriesList.map((e) => e.voucherNo)
      )
    );
    setDescription('');
    setLines(createEmptyLines());
  };

  const handleLineChange = (
    idx: number,
    patch: Partial<Pick<DraftLine, 'accountCode' | 'debit' | 'credit'>>
  ) => {
    setLines((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.debit !== undefined && patch.debit > 0) {
          next.credit = 0;
        } else if (patch.credit !== undefined && patch.credit > 0) {
          next.debit = 0;
        }
        return next;
      })
    );
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lineValidation.canSave) return;

    const cleanLines: JournalLine[] = lines
      .filter((l) => l.debit > 0 || l.credit > 0)
      .map((l) => ({
        id: l.id || createId('jl'),
        accountCode: l.accountCode.trim(),
        debit: Math.round(l.debit),
        credit: Math.round(l.credit),
      }));

    if (editingId) {
      const prevEntry = state.journalEntries.find((item) => item.id === editingId);
      updateJournalEntry(editingId, {
        date,
        voucherNo: voucherNo.trim(),
        description: description.trim(),
        lines: cleanLines,
        linkedSource: prevEntry?.linkedSource,
      });
      resetForm();
    } else {
      const nextVoucherPreview = generateNextCode(
        'JU',
        [...state.journalEntries.map((x) => x.voucherNo), voucherNo.trim()]
      );
      addJournalEntry({
        date,
        voucherNo: voucherNo.trim(),
        description: description.trim(),
        lines: cleanLines,
      });
      setEditingId(null);
      setDate(getTodayISO());
      setVoucherNo(nextVoucherPreview);
      setDescription('');
      setLines(createEmptyLines());
    }
  };

  const handleEditEntry = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setVoucherNo(entry.voucherNo);
    setDescription(entry.description);
    setLines(
      entry.lines.map((l) => ({
        id: l.id,
        accountCode: l.accountCode,
        debit: l.debit,
        credit: l.credit,
      }))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Wizard Saldo Awal handlers
  const openWizard = () => {
    const existingSA = state.journalEntries.find(
      (e) => e.voucherNo.trim().toUpperCase() === 'SA-001'
    );
    const map: Record<string, { debit: number; credit: number }> = {};
    for (const acc of state.accounts) {
      map[acc.code] = { debit: 0, credit: 0 };
    }
    if (existingSA) {
      setWizardDate(existingSA.date);
      for (const l of existingSA.lines) {
        map[l.accountCode] = { debit: l.debit, credit: l.credit };
      }
    } else {
      setWizardDate(getTodayISO());
    }
    setWizardBalances(map);
    setWizardOpen(true);
  };

  const wizardTotals = useMemo(() => {
    let totalDebit = 0;
    let totalCredit = 0;
    for (const val of Object.values(wizardBalances)) {
      totalDebit += val.debit || 0;
      totalCredit += val.credit || 0;
    }
    const diff = Math.abs(totalDebit - totalCredit);
    return {
      totalDebit,
      totalCredit,
      diff,
      isBalanced: totalDebit > 0 && totalDebit === totalCredit,
    };
  }, [wizardBalances]);

  const handleSaveWizard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wizardTotals.isBalanced) return;
    const rows = Object.entries(wizardBalances).map(([code, val]) => ({
      code,
      debit: val.debit || 0,
      credit: val.credit || 0,
    }));
    saveOpeningBalanceWizard(wizardDate, rows);
    setWizardOpen(false);
  };

  // Catat HPP & Catat Penyusutan handlers
  const openAdjustmentModal = (type: 'hpp' | 'penyusutan') => {
    setAdjustModal(type);
    setAdjDate(getTodayISO());
    const prefix = type === 'hpp' ? 'HPP' : 'PYS';
    setAdjVoucher(
      generateNextCode(
        prefix,
        state.journalEntries.map((e) => e.voucherNo)
      )
    );
    setAdjDesc(
      type === 'hpp'
        ? 'Penyesuaian HPP pemakaian bahan akhir periode'
        : 'Penyesuaian beban penyusutan peralatan'
    );
    setAdjAmount(0);
  };

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal || adjAmount <= 0) return;

    const debitCode = adjustModal === 'hpp' ? '5101' : '6106';
    const creditCode = adjustModal === 'hpp' ? '1104' : '1106';

    addJournalEntry({
      date: adjDate,
      voucherNo: adjVoucher.trim(),
      description: adjDesc.trim(),
      lines: [
        { id: createId('jl'), accountCode: debitCode, debit: adjAmount, credit: 0 },
        { id: createId('jl'), accountCode: creditCode, debit: 0, credit: adjAmount },
      ],
    });
    setAdjustModal(null);
  };

  // Filtered entries
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.journalEntries]
      .sort((a, b) => {
        const d = a.date.localeCompare(b.date);
        if (d !== 0) return d;
        return a.voucherNo.localeCompare(b.voucherNo);
      })
      .filter((entry) => {
        if (filterDateFrom && entry.date < filterDateFrom) return false;
        if (filterDateTo && entry.date > filterDateTo) return false;
        if (
          filterAccount &&
          !entry.lines.some((l) => l.accountCode === filterAccount)
        ) {
          return false;
        }
        if (!q) return true;
        return (
          entry.voucherNo.toLowerCase().includes(q) ||
          entry.description.toLowerCase().includes(q) ||
          entry.lines.some((l) => {
            const acc = accountMap.get(l.accountCode);
            return (
              l.accountCode.toLowerCase().includes(q) ||
              (acc?.name.toLowerCase().includes(q) ?? false)
            );
          })
        );
      });
  }, [state.journalEntries, filterDateFrom, filterDateTo, filterAccount, searchQuery, accountMap]);

  const tableTotals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const entry of filteredEntries) {
      for (const l of entry.lines) {
        debit += l.debit || 0;
        credit += l.credit || 0;
      }
    }
    return { debit, credit };
  }, [filteredEntries]);

  return (
    <div className="space-y-6">
      {/* Quick Accounting Helpers */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h2 className="text-sm font-bold text-[#1F4E78]">Fitur Bantu Akuntansi</h2>
          <p className="text-xs text-slate-500">
            Buat saldo awal pembukaan atau jurnal penyesuaian HPP &amp; penyusutan secara cepat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openWizard}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1F4E78] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F4E78] hover:bg-[#EBF2F8] whitespace-nowrap shrink-0"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Wizard Saldo Awal
          </button>
          <button
            type="button"
            onClick={() => openAdjustmentModal('hpp')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Catat HPP
          </button>
          <button
            type="button"
            onClick={() => openAdjustmentModal('penyusutan')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            Catat Penyusutan
          </button>
        </div>
      </div>

      {/* Entry Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-[#1F4E78]">
            {editingId ? 'Edit Transaksi Jurnal Umum' : 'Input Transaksi Jurnal Umum'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmitEntry} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="ju-date" className="block text-xs font-semibold text-slate-700">
                Tanggal
              </label>
              <input
                id="ju-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
              />
            </div>

            <div>
              <label htmlFor="ju-voucher" className="block text-xs font-semibold text-slate-700">
                No. Bukti
              </label>
              <input
                id="ju-voucher"
                type="text"
                required
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                placeholder="JU-001"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ju-desc" className="block text-xs font-semibold text-slate-700">
                Keterangan Transaksi
              </label>
              <input
                id="ju-desc"
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Jual cetak brosur tunai / Beli bahan kertas"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
              />
            </div>
          </div>

          {/* Lines Table */}
          <div className="overflow-x-auto md:overflow-visible rounded-md border border-slate-200">
            <table className="w-full min-w-[540px] md:min-w-0 border-collapse text-left text-sm">
              <thead>
                <tr className="bg-slate-100 text-xs font-semibold text-slate-700">
                  <th className="px-3 py-2.5">Akun (Kode - Nama)</th>
                  <th className="w-40 px-3 py-2.5 text-right">Debit (Rp)</th>
                  <th className="w-40 px-3 py-2.5 text-right">Kredit (Rp)</th>
                  <th className="w-12 px-2 py-2.5 text-center">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {lines.map((line, idx) => (
                  <tr key={line.id}>
                    <td className="px-3 py-2">
                      <AccountSearchSelect
                        accounts={state.accounts}
                        value={line.accountCode}
                        onChange={(val) => handleLineChange(idx, { accountCode: val })}
                        ariaLabel={`Pilih akun baris ${idx + 1}`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={line.debit === 0 ? '' : line.debit}
                        onChange={(e) =>
                          handleLineChange(idx, { debit: sanitizeInt(e.target.value) })
                        }
                        placeholder="0"
                        aria-label={`Debit baris ${idx + 1}`}
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm text-slate-900 tabular-nums focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={line.credit === 0 ? '' : line.credit}
                        onChange={(e) =>
                          handleLineChange(idx, { credit: sanitizeInt(e.target.value) })
                        }
                        placeholder="0"
                        aria-label={`Kredit baris ${idx + 1}`}
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm text-slate-900 tabular-nums focus:border-[#1F4E78] focus:outline-none focus:ring-2 focus:ring-[#1F4E78]/20"
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        disabled={lines.length <= 2}
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Hapus baris ${idx + 1}`}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => [
                          ...prev,
                          { id: createId('jl'), accountCode: '', debit: 0, credit: 0 },
                        ])
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4E78] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Tambah Baris Akun
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-sm text-slate-900 tabular-nums">
                    {formatRupiah(lineValidation.totalDebit)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-sm text-slate-900 tabular-nums">
                    {formatRupiah(lineValidation.totalCredit)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {lineValidation.totalDebit === 0 && lineValidation.totalCredit === 0 ? (
                <span className="text-slate-500">
                  Isi minimal 1 baris Debit dan 1 baris Kredit dengan nominal seimbang.
                </span>
              ) : lineValidation.isBalanced && lineValidation.allActiveHaveAccount ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Seimbang (Selisih Rp 0)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  {!lineValidation.hasDebitLine || !lineValidation.hasCreditLine
                    ? 'Harus ada minimal 1 baris Debit dan 1 baris Kredit'
                    : !lineValidation.allActiveHaveAccount
                      ? 'Pilih kode akun pada setiap baris bernominal'
                      : `Tidak seimbang · Selisih ${formatRupiah(lineValidation.difference)}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                disabled={!lineValidation.canSave}
                className="rounded-md bg-[#1F4E78] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap shrink-0"
              >
                {editingId ? 'Simpan Perubahan' : 'Simpan Transaksi'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Journal Ledger Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-base font-bold text-[#1F4E78]">
            Daftar Transaksi Jurnal Umum ({filteredEntries.length} transaksi)
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {(searchQuery || filterDateFrom || filterDateTo || filterAccount) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterDateFrom('');
                  setFilterDateTo('');
                  setFilterAccount('');
                }}
                className="text-xs font-medium text-[#1F4E78] hover:underline"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari bukti, keterangan, akun..."
              aria-label="Cari jurnal umum"
              className="w-full rounded-md border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1F4E78] focus:outline-none"
            />
          </div>

          <input
            type="date"
            value={filterDateFrom}
            onChange={(e) => setFilterDateFrom(e.target.value)}
            aria-label="Filter tanggal dari"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none"
          />

          <input
            type="date"
            value={filterDateTo}
            onChange={(e) => setFilterDateTo(e.target.value)}
            aria-label="Filter tanggal sampai"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none"
          />

          <select
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
            aria-label="Filter berdasarkan akun"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1F4E78] focus:outline-none"
          >
            <option value="">Semua Akun</option>
            {[...state.accounts]
              .sort((a, b) => a.code.localeCompare(b.code))
              .map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} - {a.name}
                </option>
              ))}
          </select>
        </div>

        {/* Ledger Table */}
        <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">No. Bukti</th>
                <th className="px-3 py-3 font-semibold">Keterangan</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Kode Akun</th>
                <th className="px-3 py-3 font-semibold">Nama Akun</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Debit (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Kredit (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada transaksi di Jurnal Umum. Mulai catat transaksi melalui form di atas.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const balanced = isJournalEntryBalanced(entry);
                  return entry.lines.map((line, lineIdx) => {
                    const acc = accountMap.get(line.accountCode);
                    const isFirst = lineIdx === 0;
                    return (
                      <tr
                        key={`${entry.id}-${line.id}`}
                        className={
                          !balanced
                            ? 'bg-red-50 text-red-900 hover:bg-red-100/70'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                          {isFirst ? formatDateID(entry.date) : ''}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs font-semibold whitespace-nowrap">
                          {isFirst ? (
                            <span className="inline-flex items-center gap-1">
                              {entry.voucherNo}
                              {!balanced && (
                                <span title="Transaksi tidak seimbang" className="text-red-600">
                                  (!)
                                </span>
                              )}
                            </span>
                          ) : (
                            ''
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-800">
                          {isFirst ? (
                            <div>
                              <span>{entry.description}</span>
                              {!balanced && (
                                <p className="text-xs font-semibold text-red-600">
                                  Tidak seimbang — periksa debit &amp; kredit
                                </p>
                              )}
                            </div>
                          ) : (
                            ''
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs font-semibold text-[#1F4E78] whitespace-nowrap">
                          {line.accountCode}
                        </td>
                        <td className="px-3 py-2 text-slate-800">
                          {acc ? acc.name : 'Akun tidak ditemukan'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {line.debit > 0 ? formatNumberID(line.debit) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {line.credit > 0 ? formatNumberID(line.credit) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {isFirst && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditEntry(entry)}
                                aria-label={`Edit transaksi ${entry.voucherNo}`}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteEntry(entry)}
                                aria-label={`Hapus transaksi ${entry.voucherNo}`}
                                className="rounded p-1 text-slate-500 hover:bg-red-100 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                <td colSpan={5} className="px-3 py-3 text-right">
                  TOTAL JURNAL UMUM
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(tableTotals.debit)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(tableTotals.credit)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Wizard Saldo Awal Modal */}
      {wizardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wizard-sa-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="wizard-sa-title" className="text-base font-bold text-[#1F4E78]">
                  Wizard Saldo Awal Pembukuan (No. Bukti: SA-001)
                </h3>
                <p className="text-xs text-slate-500">
                  Masukkan saldo awal tiap akun dengan total Debit dan Kredit yang seimbang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                aria-label="Tutup wizard saldo awal"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWizard} className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-slate-100 px-6 py-3">
                <label htmlFor="wizard-date" className="mr-3 text-xs font-semibold text-slate-700">
                  Tanggal Pembukaan:
                </label>
                <input
                  id="wizard-date"
                  type="date"
                  required
                  value={wizardDate}
                  onChange={(e) => setWizardDate(e.target.value)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                />
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-3">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2">Kode</th>
                      <th className="py-2">Nama Akun</th>
                      <th className="py-2">Normal</th>
                      <th className="w-36 py-2 text-right">Debit (Rp)</th>
                      <th className="w-36 py-2 text-right">Kredit (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...state.accounts]
                      .sort((a, b) => a.code.localeCompare(b.code))
                      .map((acc) => {
                        const bal = wizardBalances[acc.code] ?? { debit: 0, credit: 0 };
                        return (
                          <tr key={acc.code}>
                            <td className="py-1.5 font-mono text-xs font-semibold text-[#1F4E78]">
                              {acc.code}
                            </td>
                            <td className="py-1.5 text-slate-800">{acc.name}</td>
                            <td className="py-1.5 text-xs text-slate-500">{acc.normalBalance}</td>
                            <td className="py-1.5 pl-2">
                              <input
                                type="number"
                                min={0}
                                value={bal.debit === 0 ? '' : bal.debit}
                                placeholder="0"
                                aria-label={`Saldo awal debit ${acc.code}`}
                                onChange={(e) => {
                                  const v = sanitizeInt(e.target.value);
                                  setWizardBalances((prev) => ({
                                    ...prev,
                                    [acc.code]: { debit: v, credit: v > 0 ? 0 : bal.credit },
                                  }));
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                              />
                            </td>
                            <td className="py-1.5 pl-2">
                              <input
                                type="number"
                                min={0}
                                value={bal.credit === 0 ? '' : bal.credit}
                                placeholder="0"
                                aria-label={`Saldo awal kredit ${acc.code}`}
                                onChange={(e) => {
                                  const v = sanitizeInt(e.target.value);
                                  setWizardBalances((prev) => ({
                                    ...prev,
                                    [acc.code]: { debit: v > 0 ? 0 : bal.debit, credit: v },
                                  }));
                                }}
                                className="w-full rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                              />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                <div className="space-y-0.5 text-xs">
                  <div className="flex items-center gap-4 font-mono">
                    <span>Total Debit: {formatRupiah(wizardTotals.totalDebit)}</span>
                    <span>Total Kredit: {formatRupiah(wizardTotals.totalCredit)}</span>
                  </div>
                  <p
                    className={`font-semibold ${
                      wizardTotals.isBalanced ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {wizardTotals.isBalanced
                      ? 'Seimbang — siap disimpan sebagai SA-001'
                      : `Belum seimbang · Selisih ${formatRupiah(wizardTotals.diff)}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWizardOpen(false)}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={!wizardTotals.isBalanced}
                    className="rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    Simpan Saldo Awal
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Catat HPP / Penyusutan Modal */}
      {adjustModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="adj-modal-title"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 id="adj-modal-title" className="text-base font-bold text-[#1F4E78]">
                {adjustModal === 'hpp'
                  ? 'Catat Penyesuaian HPP'
                  : 'Catat Penyesuaian Penyusutan'}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModal(null)}
                aria-label="Tutup modal penyesuaian"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              {adjustModal === 'hpp'
                ? 'Otomatis membuat jurnal: Debit 5101 (HPP) · Kredit 1104 (Persediaan).'
                : 'Otomatis membuat jurnal: Debit 6106 (Beban Penyusutan) · Kredit 1106 (Akumulasi Penyusutan).'}
            </p>

            <form onSubmit={handleSaveAdjustment} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adj-date" className="block text-xs font-semibold text-slate-700">
                    Tanggal
                  </label>
                  <input
                    id="adj-date"
                    type="date"
                    required
                    value={adjDate}
                    onChange={(e) => setAdjDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="adj-voucher" className="block text-xs font-semibold text-slate-700">
                    No. Bukti
                  </label>
                  <input
                    id="adj-voucher"
                    type="text"
                    required
                    value={adjVoucher}
                    onChange={(e) => setAdjVoucher(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="adj-desc" className="block text-xs font-semibold text-slate-700">
                  Keterangan
                </label>
                <input
                  id="adj-desc"
                  type="text"
                  required
                  value={adjDesc}
                  onChange={(e) => setAdjDesc(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="adj-amount" className="block text-xs font-semibold text-slate-700">
                  Nominal (Rp)
                </label>
                <input
                  id="adj-amount"
                  type="number"
                  min={1}
                  required
                  value={adjAmount === 0 ? '' : adjAmount}
                  onChange={(e) => setAdjAmount(sanitizeInt(e.target.value))}
                  placeholder="Contoh: 5000000"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setAdjustModal(null)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={adjAmount <= 0}
                  className="rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:bg-slate-300"
                >
                  Simpan Jurnal Penyesuaian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteEntry)}
        title="Hapus Transaksi Jurnal?"
        message={`Hapus transaksi ${confirmDeleteEntry?.voucherNo} (${confirmDeleteEntry?.description}) dari Jurnal Umum?`}
        confirmLabel="Hapus Transaksi"
        destructive
        onConfirm={() => {
          if (confirmDeleteEntry) deleteJournalEntry(confirmDeleteEntry.id);
          setConfirmDeleteEntry(null);
        }}
        onCancel={() => setConfirmDeleteEntry(null)}
      />
    </div>
  );
}
