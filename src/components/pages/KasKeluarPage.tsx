import React, { useMemo, useState } from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import { CASH_OUT_CATEGORY_MAP } from '../../constants/initialData';
import { useAccounting } from '../../store/AccountingContext';
import type { CashOutCategory, CashOutRecord } from '../../types/accounting';
import {
  formatDateID,
  formatNumberID,
  formatRupiah,
  generateNextCode,
  getTodayISO,
  sanitizeInt,
} from '../../utils/formatters';
import { AccountSearchSelect } from '../AccountSearchSelect';
import { ConfirmModal } from '../ConfirmModal';

const CATEGORIES: CashOutCategory[] = [
  'Gaji',
  'Listrik & Air',
  'Sewa',
  'Transportasi',
  'Operasional Lainnya',
  'Prive',
  'Bayar Utang',
  'Beli Peralatan',
];

export function KasKeluarPage() {
  const { state, saveCashOut, deleteCashOut } = useAccounting();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(() => getTodayISO());
  const [voucherNo, setVoucherNo] = useState(() =>
    generateNextCode('KK', state.cashOuts.map((c) => c.voucherNo))
  );
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CashOutCategory>('Operasional Lainnya');
  const [cashAmount, setCashAmount] = useState(0);
  const [transferAmount, setTransferAmount] = useState(0);
  const [autoJournal, setAutoJournal] = useState(true);
  const [counterAccountCode, setCounterAccountCode] = useState(
    CASH_OUT_CATEGORY_MAP['Operasional Lainnya']
  );
  const [confirmDelete, setConfirmDelete] = useState<CashOutRecord | null>(null);

  const total = cashAmount + transferAmount;

  const resetForm = (items: CashOutRecord[] = state.cashOuts) => {
    setEditingId(null);
    setDate(getTodayISO());
    setVoucherNo(generateNextCode('KK', items.map((c) => c.voucherNo)));
    setDescription('');
    setCategory('Operasional Lainnya');
    setCashAmount(0);
    setTransferAmount(0);
    setAutoJournal(true);
    setCounterAccountCode(CASH_OUT_CATEGORY_MAP['Operasional Lainnya']);
  };

  const handleCategoryChange = (nextCategory: CashOutCategory) => {
    setCategory(nextCategory);
    setCounterAccountCode(CASH_OUT_CATEGORY_MAP[nextCategory]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || total <= 0) return;

    const payload: Omit<CashOutRecord, 'id'> = {
      date,
      voucherNo: voucherNo.trim(),
      description: description.trim(),
      category,
      cashAmount,
      transferAmount,
      total,
      autoJournal,
      counterAccountCode,
    };

    saveCashOut(payload, editingId ?? undefined);
    if (editingId) {
      resetForm();
    } else {
      const nextCode = generateNextCode('KK', [
        ...state.cashOuts.map((c) => c.voucherNo),
        voucherNo.trim(),
      ]);
      setEditingId(null);
      setDate(getTodayISO());
      setVoucherNo(nextCode);
      setDescription('');
      setCategory('Operasional Lainnya');
      setCashAmount(0);
      setTransferAmount(0);
      setAutoJournal(true);
      setCounterAccountCode(CASH_OUT_CATEGORY_MAP['Operasional Lainnya']);
    }
  };

  const handleEdit = (record: CashOutRecord) => {
    setEditingId(record.id);
    setDate(record.date);
    setVoucherNo(record.voucherNo);
    setDescription(record.description);
    setCategory(record.category);
    setCashAmount(record.cashAmount);
    setTransferAmount(record.transferAmount);
    setAutoJournal(record.autoJournal);
    setCounterAccountCode(record.counterAccountCode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totals = useMemo(() => {
    return state.cashOuts.reduce(
      (acc, c) => ({
        cash: acc.cash + c.cashAmount,
        transfer: acc.transfer + c.transferAmount,
        total: acc.total + c.total,
      }),
      { cash: 0, transfer: 0, total: 0 }
    );
  }, [state.cashOuts]);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1F4E78]">
              {editingId ? 'Edit Kas Keluar' : 'Input Transaksi Kas Keluar'}
            </h2>
            <p className="text-xs text-slate-500">
              Catat pengeluaran beban operasional, prive, bayar utang, atau beli peralatan.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="text-xs font-medium text-slate-600 hover:underline"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="kk-date" className="block text-xs font-semibold text-slate-700">
                Tanggal
              </label>
              <input
                id="kk-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="kk-voucher" className="block text-xs font-semibold text-slate-700">
                No. Bukti
              </label>
              <input
                id="kk-voucher"
                type="text"
                required
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="kk-desc" className="block text-xs font-semibold text-slate-700">
                Keterangan
              </label>
              <input
                id="kk-desc"
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Bayar sewa ruko bulan ini"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="kk-category" className="block text-xs font-semibold text-slate-700">
                Kategori
              </label>
              <select
                id="kk-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as CashOutCategory)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} ({CASH_OUT_CATEGORY_MAP[cat]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="kk-cash" className="block text-xs font-semibold text-slate-700">
                Tunai (Rp) → Kas 1101
              </label>
              <input
                id="kk-cash"
                type="number"
                min={0}
                value={cashAmount === 0 ? '' : cashAmount}
                onChange={(e) => setCashAmount(sanitizeInt(e.target.value))}
                placeholder="0"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="kk-transfer" className="block text-xs font-semibold text-slate-700">
                Transfer (Rp) → Bank 1102
              </label>
              <input
                id="kk-transfer"
                type="number"
                min={0}
                value={transferAmount === 0 ? '' : transferAmount}
                onChange={(e) => setTransferAmount(sanitizeInt(e.target.value))}
                placeholder="0"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700">Total (Rp)</span>
              <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-right font-mono text-sm font-bold text-[#1F4E78] tabular-nums">
                {formatRupiah(total)}
              </div>
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={autoJournal}
                onChange={(e) => setAutoJournal(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#1F4E78]"
              />
              Buat jurnal umum otomatis
            </label>

            {autoJournal ? (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-600">
                    Pratinjau Akun Debit ({formatRupiah(total)})
                  </span>
                  <AccountSearchSelect
                    accounts={state.accounts}
                    value={counterAccountCode}
                    onChange={setCounterAccountCode}
                    ariaLabel="Akun lawan debit kas keluar"
                  />
                </div>
                <div className="rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                  <p className="font-semibold text-slate-500">Pratinjau Kredit:</p>
                  <p className="mt-1 font-mono">
                    {cashAmount > 0 ? `1101 Kas: ${formatRupiah(cashAmount)}` : ''}
                    {cashAmount > 0 && transferAmount > 0 ? ' · ' : ''}
                    {transferAmount > 0 ? `1102 Bank: ${formatRupiah(transferAmount)}` : ''}
                    {total === 0 ? 'Masukkan nominal Tunai/Transfer' : ''}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Transaksi hanya dicatat di rincian Kas Keluar tanpa memengaruhi Jurnal Umum.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={!description.trim() || total <= 0}
              className="rounded-md bg-[#1F4E78] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:bg-slate-300"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Kas Keluar'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-[#1F4E78]">
          Daftar Kas Keluar ({state.cashOuts.length} transaksi)
        </h2>

        <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">No. Bukti</th>
                <th className="px-3 py-3 font-semibold">Keterangan</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Kategori</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Tunai (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                  Transfer (Rp)
                </th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Total (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {state.cashOuts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data kas keluar.
                  </td>
                </tr>
              ) : (
                state.cashOuts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">
                      {formatDateID(c.date)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[#1F4E78] whitespace-nowrap">
                      {c.voucherNo}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{c.description}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{c.category}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatNumberID(c.cashAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatNumberID(c.transferAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNumberID(c.total)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(c)}
                          aria-label={`Edit kas keluar ${c.voucherNo}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          aria-label={`Hapus kas keluar ${c.voucherNo}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                <td colSpan={4} className="px-3 py-3 text-right">
                  TOTAL KAS KELUAR
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(totals.cash)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(totals.transfer)}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(totals.total)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Hapus Data Kas Keluar?"
        message={`Hapus bukti ${confirmDelete?.voucherNo}? Jurnal umum tertaut juga akan otomatis terhapus.`}
        confirmLabel="Hapus Kas Keluar"
        destructive
        onConfirm={() => {
          if (confirmDelete) deleteCashOut(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
