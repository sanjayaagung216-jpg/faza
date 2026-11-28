import React, { useMemo, useState } from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import { CASH_IN_COUNTER_ACCOUNT_OPTIONS } from '../../constants/initialData';
import { useAccounting } from '../../store/AccountingContext';
import type { CashInRecord } from '../../types/accounting';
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

export function KasMasukPage() {
  const { state, saveCashIn, deleteCashIn } = useAccounting();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(() => getTodayISO());
  const [voucherNo, setVoucherNo] = useState(() =>
    generateNextCode('KM', state.cashIns.map((c) => c.voucherNo))
  );
  const [description, setDescription] = useState('');
  const [source, setSource] = useState('');
  const [cashAmount, setCashAmount] = useState(0);
  const [transferAmount, setTransferAmount] = useState(0);
  const [autoJournal, setAutoJournal] = useState(true);
  const [counterAccountCode, setCounterAccountCode] = useState('4101');
  const [confirmDelete, setConfirmDelete] = useState<CashInRecord | null>(null);

  const total = cashAmount + transferAmount;

  const accountMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.code, a])),
    [state.accounts]
  );

  const resetForm = (items: CashInRecord[] = state.cashIns) => {
    setEditingId(null);
    setDate(getTodayISO());
    setVoucherNo(generateNextCode('KM', items.map((c) => c.voucherNo)));
    setDescription('');
    setSource('');
    setCashAmount(0);
    setTransferAmount(0);
    setAutoJournal(true);
    setCounterAccountCode('4101');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || total <= 0) return;

    const payload: Omit<CashInRecord, 'id'> = {
      date,
      voucherNo: voucherNo.trim(),
      description: description.trim(),
      source: source.trim(),
      cashAmount,
      transferAmount,
      total,
      autoJournal,
      counterAccountCode,
    };

    saveCashIn(payload, editingId ?? undefined);
    if (editingId) {
      resetForm();
    } else {
      const nextCode = generateNextCode('KM', [
        ...state.cashIns.map((c) => c.voucherNo),
        voucherNo.trim(),
      ]);
      setEditingId(null);
      setDate(getTodayISO());
      setVoucherNo(nextCode);
      setDescription('');
      setSource('');
      setCashAmount(0);
      setTransferAmount(0);
      setAutoJournal(true);
      setCounterAccountCode('4101');
    }
  };

  const handleEdit = (record: CashInRecord) => {
    setEditingId(record.id);
    setDate(record.date);
    setVoucherNo(record.voucherNo);
    setDescription(record.description);
    setSource(record.source);
    setCashAmount(record.cashAmount);
    setTransferAmount(record.transferAmount);
    setAutoJournal(record.autoJournal);
    setCounterAccountCode(record.counterAccountCode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totals = useMemo(() => {
    return state.cashIns.reduce(
      (acc, c) => ({
        cash: acc.cash + c.cashAmount,
        transfer: acc.transfer + c.transferAmount,
        total: acc.total + c.total,
      }),
      { cash: 0, transfer: 0, total: 0 }
    );
  }, [state.cashIns]);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1F4E78]">
              {editingId ? 'Edit Kas Masuk' : 'Input Transaksi Kas Masuk'}
            </h2>
            <p className="text-xs text-slate-500">
              Catat penerimaan tunai (Kas 1101) dan/atau transfer bank (Bank 1102).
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
              <label htmlFor="km-date" className="block text-xs font-semibold text-slate-700">
                Tanggal
              </label>
              <input
                id="km-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="km-voucher" className="block text-xs font-semibold text-slate-700">
                No. Bukti
              </label>
              <input
                id="km-voucher"
                type="text"
                required
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="km-desc" className="block text-xs font-semibold text-slate-700">
                Keterangan
              </label>
              <input
                id="km-desc"
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Pelunasan piutang sablon"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="km-source" className="block text-xs font-semibold text-slate-700">
                Sumber
              </label>
              <input
                id="km-source"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Contoh: Pelanggan / Pemilik"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="km-cash" className="block text-xs font-semibold text-slate-700">
                Tunai (Rp) → Kas 1101
              </label>
              <input
                id="km-cash"
                type="number"
                min={0}
                value={cashAmount === 0 ? '' : cashAmount}
                onChange={(e) => setCashAmount(sanitizeInt(e.target.value))}
                placeholder="0"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="km-transfer" className="block text-xs font-semibold text-slate-700">
                Transfer (Rp) → Bank 1102
              </label>
              <input
                id="km-transfer"
                type="number"
                min={0}
                value={transferAmount === 0 ? '' : transferAmount}
                onChange={(e) => setTransferAmount(sanitizeInt(e.target.value))}
                placeholder="0"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="km-counter" className="block text-xs font-semibold text-slate-700">
                Akun Lawan (Kredit)
              </label>
              <select
                id="km-counter"
                value={
                  CASH_IN_COUNTER_ACCOUNT_OPTIONS.includes(counterAccountCode)
                    ? counterAccountCode
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') setCounterAccountCode(e.target.value);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CASH_IN_COUNTER_ACCOUNT_OPTIONS.map((code) => {
                  const acc = accountMap.get(code);
                  return (
                    <option key={code} value={code}>
                      {code} - {acc?.name ?? code}
                    </option>
                  );
                })}
                {!CASH_IN_COUNTER_ACCOUNT_OPTIONS.includes(counterAccountCode) && (
                  <option value="custom">
                    {counterAccountCode} - {accountMap.get(counterAccountCode)?.name ?? 'Kustom'}
                  </option>
                )}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700">Total (Rp)</span>
              <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-right font-mono text-sm font-bold text-[#1F4E78] tabular-nums">
                {formatRupiah(total)}
              </div>
            </div>
          </div>

          {/* Auto Journal Option & Preview */}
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
                <div className="rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
                  <p className="font-semibold text-slate-500">Pratinjau Debit:</p>
                  <p className="mt-1 font-mono">
                    {cashAmount > 0 ? `1101 Kas: ${formatRupiah(cashAmount)}` : ''}
                    {cashAmount > 0 && transferAmount > 0 ? ' · ' : ''}
                    {transferAmount > 0 ? `1102 Bank: ${formatRupiah(transferAmount)}` : ''}
                    {total === 0 ? 'Masukkan nominal Tunai/Transfer' : ''}
                  </p>
                </div>
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-600">
                    Pratinjau Akun Kredit ({formatRupiah(total)})
                  </span>
                  <AccountSearchSelect
                    accounts={state.accounts}
                    value={counterAccountCode}
                    onChange={setCounterAccountCode}
                    ariaLabel="Akun lawan kredit kas masuk"
                  />
                </div>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Transaksi hanya dicatat di rincian Kas Masuk tanpa memengaruhi Jurnal Umum.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={!description.trim() || total <= 0}
              className="rounded-md bg-[#1F4E78] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:bg-slate-300"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Kas Masuk'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-[#1F4E78]">
          Daftar Kas Masuk ({state.cashIns.length} transaksi)
        </h2>

        <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">No. Bukti</th>
                <th className="px-3 py-3 font-semibold">Keterangan</th>
                <th className="px-3 py-3 font-semibold">Sumber</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Tunai (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                  Transfer (Rp)
                </th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Total (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {state.cashIns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data kas masuk.
                  </td>
                </tr>
              ) : (
                state.cashIns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">
                      {formatDateID(c.date)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[#1F4E78] whitespace-nowrap">
                      {c.voucherNo}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{c.description}</td>
                    <td className="px-3 py-2.5 text-slate-600">{c.source || '-'}</td>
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
                          aria-label={`Edit kas masuk ${c.voucherNo}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          aria-label={`Hapus kas masuk ${c.voucherNo}`}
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
                  TOTAL KAS MASUK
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
        title="Hapus Data Kas Masuk?"
        message={`Hapus bukti ${confirmDelete?.voucherNo}? Jurnal umum tertaut juga akan otomatis terhapus.`}
        confirmLabel="Hapus Kas Masuk"
        destructive
        onConfirm={() => {
          if (confirmDelete) deleteCashIn(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
