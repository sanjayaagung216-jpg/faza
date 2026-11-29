import React, { useMemo, useState } from 'react';
import { Edit2, Eye, FileDown, Trash2 } from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import type { BusinessDocument, SalePaymentMethod, SaleRecord } from '../../types/accounting';
import { getDefaultSaleDebitAccount } from '../../utils/accounting';
import {
  formatDateID,
  formatNumberID,
  formatRupiah,
  generateNextCode,
  getTodayISO,
  sanitizeInt,
} from '../../utils/formatters';
import { exportDocumentToPdf, saleRecordToDocument } from '../../utils/pdf';
import { AccountSearchSelect } from '../AccountSearchSelect';
import { ConfirmModal } from '../ConfirmModal';
import { DocumentPreviewModal } from '../DocumentPreviewModal';

export function PenjualanPage() {
  const { state, saveSale, deleteSale } = useAccounting();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(() => getTodayISO());
  const [noteNo, setNoteNo] = useState(() =>
    generateNextCode('PJ', state.sales.map((s) => s.noteNo))
  );
  const [productName, setProductName] = useState('');
  const [customer, setCustomer] = useState('');
  const [qty, setQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<SalePaymentMethod>('Tunai');
  const [autoJournal, setAutoJournal] = useState(true);
  const [debitAccountCode, setDebitAccountCode] = useState('1101');
  const [creditAccountCode, setCreditAccountCode] = useState('4101');
  const [confirmDelete, setConfirmDelete] = useState<SaleRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<BusinessDocument | null>(null);

  const total = qty * unitPrice;

  const resetForm = (items: SaleRecord[] = state.sales) => {
    setEditingId(null);
    setDate(getTodayISO());
    setNoteNo(generateNextCode('PJ', items.map((s) => s.noteNo)));
    setProductName('');
    setCustomer('');
    setQty(1);
    setUnitPrice(0);
    setPaymentMethod('Tunai');
    setAutoJournal(true);
    setDebitAccountCode('1101');
    setCreditAccountCode('4101');
  };

  const handlePaymentMethodChange = (method: SalePaymentMethod) => {
    setPaymentMethod(method);
    setDebitAccountCode(getDefaultSaleDebitAccount(method));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim() || qty < 1 || total <= 0) return;

    const payload: Omit<SaleRecord, 'id'> = {
      date,
      noteNo: noteNo.trim(),
      productName: productName.trim(),
      customer: customer.trim(),
      qty,
      unitPrice,
      total,
      paymentMethod,
      autoJournal,
      debitAccountCode,
      creditAccountCode,
    };

    saveSale(payload, editingId ?? undefined);
    if (editingId) {
      resetForm();
    } else {
      const nextCode = generateNextCode('PJ', [
        ...state.sales.map((s) => s.noteNo),
        noteNo.trim(),
      ]);
      setEditingId(null);
      setDate(getTodayISO());
      setNoteNo(nextCode);
      setProductName('');
      setCustomer('');
      setQty(1);
      setUnitPrice(0);
      setPaymentMethod('Tunai');
      setAutoJournal(true);
      setDebitAccountCode('1101');
      setCreditAccountCode('4101');
    }
  };

  const handleEdit = (record: SaleRecord) => {
    setEditingId(record.id);
    setDate(record.date);
    setNoteNo(record.noteNo);
    setProductName(record.productName);
    setCustomer(record.customer);
    setQty(record.qty);
    setUnitPrice(record.unitPrice);
    setPaymentMethod(record.paymentMethod);
    setAutoJournal(record.autoJournal);
    setDebitAccountCode(record.debitAccountCode);
    setCreditAccountCode(record.creditAccountCode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totalSales = useMemo(
    () => state.sales.reduce((sum, s) => sum + s.total, 0),
    [state.sales]
  );

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1F4E78]">
              {editingId ? 'Edit Penjualan' : 'Input Transaksi Penjualan'}
            </h2>
            <p className="text-xs text-slate-500">
              Catat penjualan cetak brosur, sablon kaos, stiker, atau kemasan produk.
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
              <label htmlFor="pj-date" className="block text-xs font-semibold text-slate-700">
                Tanggal
              </label>
              <input
                id="pj-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pj-note" className="block text-xs font-semibold text-slate-700">
                No. Nota
              </label>
              <input
                id="pj-note"
                type="text"
                required
                value={noteNo}
                onChange={(e) => setNoteNo(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="pj-product" className="block text-xs font-semibold text-slate-700">
                Nama Produk
              </label>
              <input
                id="pj-product"
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Contoh: Cetak Kemasan Standing Pouch"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pj-customer" className="block text-xs font-semibold text-slate-700">
                Pelanggan
              </label>
              <input
                id="pj-customer"
                type="text"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="Contoh: UMKM Kopi Nusantara"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="pj-qty" className="block text-xs font-semibold text-slate-700">
                Qty
              </label>
              <input
                id="pj-qty"
                type="number"
                min={1}
                required
                value={qty === 0 ? '' : qty}
                onChange={(e) => setQty(sanitizeInt(e.target.value))}
                onBlur={() => {
                  if (qty < 1) setQty(1);
                }}
                placeholder="1"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pj-price" className="block text-xs font-semibold text-slate-700">
                Harga Satuan (Rp)
              </label>
              <input
                id="pj-price"
                type="number"
                min={0}
                required
                value={unitPrice === 0 ? '' : unitPrice}
                onChange={(e) => setUnitPrice(sanitizeInt(e.target.value))}
                placeholder="0"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pj-method" className="block text-xs font-semibold text-slate-700">
                Cara Bayar
              </label>
              <select
                id="pj-method"
                value={paymentMethod}
                onChange={(e) => handlePaymentMethodChange(e.target.value as SalePaymentMethod)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Tunai">Tunai (Kas 1101)</option>
                <option value="Transfer">Transfer (Bank 1102)</option>
                <option value="Piutang">Piutang (Piutang Usaha 1103)</option>
              </select>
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
                    value={debitAccountCode}
                    onChange={setDebitAccountCode}
                    ariaLabel="Akun debit penjualan"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-medium text-slate-600">
                    Pratinjau Akun Kredit ({formatRupiah(total)})
                  </span>
                  <AccountSearchSelect
                    accounts={state.accounts}
                    value={creditAccountCode}
                    onChange={setCreditAccountCode}
                    ariaLabel="Akun kredit penjualan"
                  />
                </div>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Transaksi hanya dicatat di rincian Penjualan tanpa memengaruhi Jurnal Umum.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={!productName.trim() || qty < 1 || total <= 0}
              className="rounded-md bg-[#1F4E78] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:bg-slate-300"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Penjualan'}
            </button>
          </div>
        </form>
      </section>

      {/* Sales Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-[#1F4E78]">
          Daftar Penjualan ({state.sales.length} transaksi)
        </h2>

        <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">No. Nota</th>
                <th className="px-3 py-3 font-semibold">Nama Produk</th>
                <th className="px-3 py-3 font-semibold">Pelanggan</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Qty</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                  Harga Satuan (Rp)
                </th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Total (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {state.sales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data penjualan. Tambahkan transaksi penjualan di form atas.
                  </td>
                </tr>
              ) : (
                state.sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">
                      {formatDateID(s.date)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[#1F4E78] whitespace-nowrap">
                      {s.noteNo}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {s.productName}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        · {s.paymentMethod}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{s.customer || '-'}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{s.qty}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatNumberID(s.unitPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNumberID(s.total)}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(saleRecordToDocument(s))}
                          aria-label={`Pratinjau faktur ${s.noteNo}`}
                          title="Pratinjau & Cetak Faktur"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            exportDocumentToPdf(saleRecordToDocument(s), state.settings)
                          }
                          aria-label={`Cetak faktur PDF ${s.noteNo}`}
                          title="Cetak Faktur dalam bentuk PDF"
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-[#1F4E78] hover:border-[#1F4E78] hover:bg-[#EBF2F8] whitespace-nowrap"
                        >
                          <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(s)}
                          aria-label={`Edit penjualan ${s.noteNo}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(s)}
                          aria-label={`Hapus penjualan ${s.noteNo}`}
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
                <td colSpan={6} className="px-3 py-3 text-right">
                  TOTAL PENJUALAN
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(totalSales)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <DocumentPreviewModal
        documentData={previewDoc}
        settings={state.settings}
        onClose={() => setPreviewDoc(null)}
      />

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Hapus Data Penjualan?"
        message={`Hapus nota ${confirmDelete?.noteNo}? Jurnal umum tertaut juga akan otomatis terhapus.`}
        confirmLabel="Hapus Penjualan"
        destructive
        onConfirm={() => {
          if (confirmDelete) deleteSale(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
