import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  Eye,
  FileDown,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import type {
  BusinessDocument,
  DocumentFlow,
  DocumentKind,
  DocumentLineItem,
  DocumentPaymentChannel,
  DocumentPaymentStatus,
} from '../../types/accounting';
import { computeDocumentTotals } from '../../utils/accounting';
import {
  createId,
  formatDateID,
  formatNumberID,
  formatRupiah,
  generateNextCode,
  getTodayISO,
  sanitizeInt,
} from '../../utils/formatters';
import { exportDocumentListToPdf, exportDocumentToPdf } from '../../utils/pdf';
import { AccountSearchSelect } from '../AccountSearchSelect';
import { ConfirmModal } from '../ConfirmModal';
import { DocumentPreviewModal } from '../DocumentPreviewModal';

interface DraftLine {
  id: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

function createEmptyLine(): DraftLine {
  return {
    id: createId('dli'),
    description: '',
    qty: 1,
    unit: 'pcs',
    unitPrice: 0,
  };
}

function getNextDocNo(kind: DocumentKind, docs: BusinessDocument[]): string {
  const prefix = kind === 'invoice' ? 'INV' : 'FKT';
  return generateNextCode(
    prefix,
    docs.filter((d) => d.kind === kind).map((d) => d.docNo)
  );
}

export function InvoiceFakturPage() {
  const { state, saveDocument, deleteDocument, markDocumentPaid } = useAccounting();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<DocumentKind>('invoice');
  const [flow, setFlow] = useState<DocumentFlow>('penjualan');
  const [docNo, setDocNo] = useState(() => getNextDocNo('invoice', state.documents));
  const [date, setDate] = useState(() => getTodayISO());
  const [dueDate, setDueDate] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyContact, setPartyContact] = useState('');
  const [items, setItems] = useState<DraftLine[]>([createEmptyLine()]);
  const [discount, setDiscount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<DocumentPaymentStatus>('Belum Lunas');
  const [paymentChannel, setPaymentChannel] = useState<DocumentPaymentChannel>('Transfer');
  const [paidAmountInput, setPaidAmountInput] = useState(0);
  const [notes, setNotes] = useState('');
  const [autoJournal, setAutoJournal] = useState(true);
  const [primaryAccountCode, setPrimaryAccountCode] = useState('4101');
  const [receivablePayableAccountCode, setReceivablePayableAccountCode] = useState('1103');

  // Filter & Preview states
  const [filterKind, setFilterKind] = useState<'semua' | DocumentKind>('semua');
  const [filterStatus, setFilterStatus] = useState<'semua' | DocumentPaymentStatus>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewDoc, setPreviewDoc] = useState<BusinessDocument | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<BusinessDocument | null>(null);

  const totals = useMemo(
    () =>
      computeDocumentTotals({
        items,
        discount,
        taxPercent,
        paymentStatus,
        paidAmountInput,
      }),
    [items, discount, taxPercent, paymentStatus, paidAmountInput]
  );

  const validItemsCount = useMemo(
    () => items.filter((i) => i.description.trim() && i.qty > 0).length,
    [items]
  );

  const canSave =
    Boolean(docNo.trim()) &&
    Boolean(partyName.trim()) &&
    validItemsCount > 0 &&
    totals.grandTotal > 0;

  const resetForm = (
    nextKind: DocumentKind = kind,
    existingDocs: BusinessDocument[] = state.documents
  ) => {
    const nextFlow: DocumentFlow = nextKind === 'invoice' ? 'penjualan' : flow;
    setEditingId(null);
    setKind(nextKind);
    setFlow(nextFlow);
    setDocNo(getNextDocNo(nextKind, existingDocs));
    setDate(getTodayISO());
    setDueDate('');
    setPartyName('');
    setPartyContact('');
    setItems([createEmptyLine()]);
    setDiscount(0);
    setTaxPercent(0);
    setPaymentStatus('Belum Lunas');
    setPaymentChannel('Transfer');
    setPaidAmountInput(0);
    setNotes('');
    setAutoJournal(true);
    setPrimaryAccountCode(nextFlow === 'pembelian' ? '1104' : '4101');
    setReceivablePayableAccountCode(nextFlow === 'pembelian' ? '2101' : '1103');
  };

  const handleKindChange = (nextKind: DocumentKind) => {
    setKind(nextKind);
    if (!editingId) {
      setDocNo(getNextDocNo(nextKind, state.documents));
    }
    if (nextKind === 'invoice') {
      setFlow('penjualan');
      setPrimaryAccountCode('4101');
      setReceivablePayableAccountCode('1103');
    }
  };

  const handleFlowChange = (nextFlow: DocumentFlow) => {
    setFlow(nextFlow);
    if (nextFlow === 'pembelian') {
      setPrimaryAccountCode('1104');
      setReceivablePayableAccountCode('2101');
    } else {
      setPrimaryAccountCode('4101');
      setReceivablePayableAccountCode('1103');
    }
  };

  const handleItemChange = (id: string, patch: Partial<DraftLine>) => {
    setItems((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, createEmptyLine()]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((line) => line.id !== id));
  };

  const buildPayload = (): Omit<BusinessDocument, 'id' | 'createdAt'> => {
    const cleanItems: DocumentLineItem[] = items
      .filter((i) => i.description.trim() && i.qty > 0)
      .map((i) => ({
        id: i.id,
        description: i.description.trim(),
        qty: Math.max(1, Math.round(i.qty)),
        unit: i.unit.trim() || 'pcs',
        unitPrice: Math.max(0, Math.round(i.unitPrice)),
        total: Math.max(0, Math.round(i.qty * i.unitPrice)),
      }));

    return {
      kind,
      flow,
      docNo: docNo.trim(),
      date,
      dueDate,
      partyName: partyName.trim(),
      partyContact: partyContact.trim(),
      items: cleanItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      taxPercent: Math.max(0, Number(taxPercent) || 0),
      taxAmount: totals.taxAmount,
      grandTotal: totals.grandTotal,
      paidAmount: totals.paidAmount,
      remainingAmount: totals.remainingAmount,
      paymentStatus,
      paymentChannel,
      notes: notes.trim(),
      autoJournal,
      primaryAccountCode,
      receivablePayableAccountCode,
    };
  };

  const handleSubmit = (
    e: React.FormEvent,
    openPreviewAfter = false,
    exportPdfAfter = false
  ) => {
    e.preventDefault();
    if (!canSave) return;

    const payload = buildPayload();
    const saved = saveDocument(payload, editingId ?? undefined);

    if (exportPdfAfter) {
      exportDocumentToPdf(saved, state.settings);
    } else if (openPreviewAfter) {
      setPreviewDoc(saved);
    }

    if (editingId) {
      resetForm(kind);
    } else {
      const updatedList = [saved, ...state.documents];
      resetForm(kind, updatedList);
    }
  };

  const handleEdit = (doc: BusinessDocument) => {
    setEditingId(doc.id);
    setKind(doc.kind);
    setFlow(doc.flow);
    setDocNo(doc.docNo);
    setDate(doc.date);
    setDueDate(doc.dueDate);
    setPartyName(doc.partyName);
    setPartyContact(doc.partyContact);
    setItems(
      doc.items.length > 0
        ? doc.items.map((i) => ({
            id: i.id,
            description: i.description,
            qty: i.qty,
            unit: i.unit,
            unitPrice: i.unitPrice,
          }))
        : [createEmptyLine()]
    );
    setDiscount(doc.discount);
    setTaxPercent(doc.taxPercent);
    setPaymentStatus(doc.paymentStatus);
    setPaymentChannel(doc.paymentChannel);
    setPaidAmountInput(doc.paidAmount);
    setNotes(doc.notes);
    setAutoJournal(doc.autoJournal);
    setPrimaryAccountCode(doc.primaryAccountCode);
    setReceivablePayableAccountCode(doc.receivablePayableAccountCode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const summaryStats = useMemo(() => {
    let totalAll = 0;
    let totalOutstanding = 0;
    let outstandingCount = 0;
    let totalPaidDocs = 0;
    let paidCount = 0;

    for (const d of state.documents) {
      totalAll += d.grandTotal;
      if (d.paymentStatus === 'Lunas') {
        totalPaidDocs += d.grandTotal;
        paidCount += 1;
      } else {
        totalOutstanding += d.remainingAmount;
        outstandingCount += 1;
      }
    }

    return {
      totalCount: state.documents.length,
      totalAll,
      totalOutstanding,
      outstandingCount,
      totalPaidDocs,
      paidCount,
    };
  }, [state.documents]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.documents.filter((doc) => {
      if (filterKind !== 'semua' && doc.kind !== filterKind) return false;
      if (filterStatus !== 'semua' && doc.paymentStatus !== filterStatus) return false;
      if (q) {
        const matchNo = doc.docNo.toLowerCase().includes(q);
        const matchParty = doc.partyName.toLowerCase().includes(q);
        const matchItems = doc.items.some((i) => i.description.toLowerCase().includes(q));
        if (!matchNo && !matchParty && !matchItems) return false;
      }
      return true;
    });
  }, [state.documents, filterKind, filterStatus, searchQuery]);

  const cashBankCode = paymentChannel === 'Transfer' ? '1102' : '1101';

  return (
    <div className="space-y-6">
      {/* Ringkasan */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Dokumen Invoice &amp; Faktur</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#1F4E78] tabular-nums">
            {formatRupiah(summaryStats.totalAll)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summaryStats.totalCount} dokumen tercatat
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Sisa Belum Lunas / DP</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
            {formatRupiah(summaryStats.totalOutstanding)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summaryStats.outstandingCount} dokumen menunggu pelunasan
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Sudah Lunas</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(summaryStats.totalPaidDocs)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summaryStats.paidCount} dokumen lunas
          </div>
        </div>
      </section>

      {/* Form Buat / Edit Invoice & Faktur */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#1F4E78]">
              {editingId
                ? `Edit ${kind === 'invoice' ? 'Invoice' : 'Faktur'} (${docNo})`
                : 'Buat Invoice atau Faktur Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Susun tagihan multi-item untuk percetakan, sablon, atau kemasan, siap cetak A4 dan unduh PDF.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleKindChange('invoice')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  kind === 'invoice'
                    ? 'bg-white text-[#1F4E78] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Invoice (Tagihan)
              </button>
              <button
                type="button"
                onClick={() => handleKindChange('faktur')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  kind === 'faktur'
                    ? 'bg-white text-[#1F4E78] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Faktur
              </button>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={() => resetForm(kind)}
                className="text-xs font-medium text-slate-600 hover:underline whitespace-nowrap"
              >
                Batal Edit
              </button>
            )}
          </div>
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="mt-4 space-y-5">
          {/* Header Dokumen */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kind === 'faktur' && (
              <div>
                <label htmlFor="doc-flow" className="block text-xs font-semibold text-slate-700">
                  Jenis Faktur
                </label>
                <select
                  id="doc-flow"
                  value={flow}
                  onChange={(e) => handleFlowChange(e.target.value as DocumentFlow)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="penjualan">Faktur Penjualan</option>
                  <option value="pembelian">Faktur Pembelian</option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="doc-no" className="block text-xs font-semibold text-slate-700">
                No. {kind === 'invoice' ? 'Invoice' : 'Faktur'}
              </label>
              <input
                id="doc-no"
                type="text"
                required
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="doc-date" className="block text-xs font-semibold text-slate-700">
                Tanggal Dokumen
              </label>
              <input
                id="doc-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="doc-due-date" className="block text-xs font-semibold text-slate-700">
                Jatuh Tempo (Opsional)
              </label>
              <input
                id="doc-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className={kind === 'faktur' ? 'sm:col-span-2' : ''}>
              <label htmlFor="doc-party" className="block text-xs font-semibold text-slate-700">
                {flow === 'pembelian' ? 'Nama Supplier' : 'Nama Pelanggan / Instansi'}
              </label>
              <input
                id="doc-party"
                type="text"
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder={
                  flow === 'pembelian'
                    ? 'Contoh: CV Kertas Jaya Abadi'
                    : 'Contoh: UMKM Kopi Nusantara'
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className={kind === 'faktur' ? 'sm:col-span-2' : 'lg:col-span-3'}>
              <label htmlFor="doc-contact" className="block text-xs font-semibold text-slate-700">
                Kontak / Alamat {flow === 'pembelian' ? 'Supplier' : 'Pelanggan'} (Opsional)
              </label>
              <input
                id="doc-contact"
                type="text"
                value={partyContact}
                onChange={(e) => setPartyContact(e.target.value)}
                placeholder="Contoh: Jl. Merdeka No. 12 · WA 0812-xxxx-xxxx"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Rincian Item */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Rincian Barang / Jasa
              </span>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1 rounded-md border border-[#1F4E78] px-2.5 py-1 text-xs font-medium text-[#1F4E78] hover:bg-[#EBF2F8] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Item
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#1F4E78] text-white">
                    <th className="w-10 px-3 py-2.5 text-center font-semibold">No</th>
                    <th className="min-w-[220px] px-3 py-2.5 font-semibold">Uraian Barang / Jasa</th>
                    <th className="w-24 px-3 py-2.5 text-right font-semibold">Qty</th>
                    <th className="w-28 px-3 py-2.5 font-semibold">Satuan</th>
                    <th className="w-40 px-3 py-2.5 text-right font-semibold">Harga Satuan (Rp)</th>
                    <th className="w-40 px-3 py-2.5 text-right font-semibold">Jumlah (Rp)</th>
                    <th className="w-12 px-2 py-2.5 text-center font-semibold">
                      <span className="sr-only">Hapus</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((item, idx) => {
                    const lineTotal = Math.max(0, Math.round(item.qty * item.unitPrice));
                    return (
                      <tr key={item.id}>
                        <td className="px-3 py-2 text-center font-mono text-xs text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="text"
                            required={idx === 0}
                            value={item.description}
                            onChange={(e) =>
                              handleItemChange(item.id, { description: e.target.value })
                            }
                            aria-label={`Uraian item ${idx + 1}`}
                            placeholder="Contoh: Cetak Standing Pouch Kraft 14x22"
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min={1}
                            required={idx === 0}
                            value={item.qty === 0 ? '' : item.qty}
                            onChange={(e) =>
                              handleItemChange(item.id, {
                                qty: sanitizeInt(e.target.value),
                              })
                            }
                            onBlur={() => {
                              if (item.qty < 1) {
                                handleItemChange(item.id, { qty: 1 });
                              }
                            }}
                            placeholder="1"
                            aria-label={`Qty item ${idx + 1}`}
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) => handleItemChange(item.id, { unit: e.target.value })}
                            placeholder="pcs"
                            aria-label={`Satuan item ${idx + 1}`}
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min={0}
                            value={item.unitPrice === 0 ? '' : item.unitPrice}
                            onChange={(e) =>
                              handleItemChange(item.id, {
                                unitPrice: sanitizeInt(e.target.value),
                              })
                            }
                            placeholder="0"
                            aria-label={`Harga satuan item ${idx + 1}`}
                            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatNumberID(lineTotal)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            disabled={items.length <= 1}
                            aria-label={`Hapus baris item ${idx + 1}`}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Diskon, Pajak, Pembayaran & Ringkasan */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="doc-discount" className="block text-xs font-semibold text-slate-700">
                    Diskon (Rp)
                  </label>
                  <input
                    id="doc-discount"
                    type="number"
                    min={0}
                    value={discount === 0 ? '' : discount}
                    onChange={(e) => setDiscount(sanitizeInt(e.target.value))}
                    placeholder="0"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="doc-tax" className="block text-xs font-semibold text-slate-700">
                    PPN (%)
                  </label>
                  <input
                    id="doc-tax"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={taxPercent === 0 ? '' : taxPercent}
                    onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="0"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="doc-status" className="block text-xs font-semibold text-slate-700">
                    Status Bayar
                  </label>
                  <select
                    id="doc-status"
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as DocumentPaymentStatus)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Belum Lunas">Belum Lunas</option>
                    <option value="Sebagian">Sebagian / DP</option>
                    <option value="Lunas">Lunas</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-channel" className="block text-xs font-semibold text-slate-700">
                    Metode Bayar
                  </label>
                  <select
                    id="doc-channel"
                    value={paymentChannel}
                    onChange={(e) => setPaymentChannel(e.target.value as DocumentPaymentChannel)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Transfer">Transfer (Bank 1102)</option>
                    <option value="Tunai">Tunai (Kas 1101)</option>
                  </select>
                </div>
              </div>

              {paymentStatus === 'Sebagian' && (
                <div className="max-w-xs">
                  <label htmlFor="doc-dp" className="block text-xs font-semibold text-slate-700">
                    Jumlah DP / Sudah Dibayar (Rp)
                  </label>
                  <input
                    id="doc-dp"
                    type="number"
                    min={0}
                    max={totals.grandTotal}
                    value={paidAmountInput === 0 ? '' : paidAmountInput}
                    onChange={(e) => setPaidAmountInput(sanitizeInt(e.target.value))}
                    placeholder="0"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>
              )}

              <div>
                <label htmlFor="doc-notes" className="block text-xs font-semibold text-slate-700">
                  Catatan / Syarat Pembayaran (Opsional)
                </label>
                <textarea
                  id="doc-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Pembayaran maksimal 7 hari setelah barang diterima."
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-4 lg:col-span-5">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totals.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Diskon</span>
                  <span className="font-mono tabular-nums">-{formatRupiah(totals.discount)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>PPN ({taxPercent || 0}%)</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totals.taxAmount)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-300 pt-2 text-base font-bold text-[#1F4E78]">
                  <span>Total Tagihan</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totals.grandTotal)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Dibayar / DP</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totals.paidAmount)}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                  <span>Sisa Tagihan</span>
                  <span className="font-mono tabular-nums">{formatRupiah(totals.remainingAmount)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Sinkron Jurnal Umum Otomatis */}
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
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-xs font-medium text-slate-600">
                      {flow === 'pembelian'
                        ? `Akun Debit Pembelian (${formatRupiah(totals.grandTotal)})`
                        : `Akun Kredit Penjualan (${formatRupiah(totals.grandTotal)})`}
                    </span>
                    <AccountSearchSelect
                      accounts={state.accounts}
                      value={primaryAccountCode}
                      onChange={setPrimaryAccountCode}
                      ariaLabel="Akun utama dokumen"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-medium text-slate-600">
                      {flow === 'pembelian'
                        ? `Akun Utang jika belum lunas (${formatRupiah(totals.remainingAmount)})`
                        : `Akun Piutang jika belum lunas (${formatRupiah(totals.remainingAmount)})`}
                    </span>
                    <AccountSearchSelect
                      accounts={state.accounts}
                      value={receivablePayableAccountCode}
                      onChange={setReceivablePayableAccountCode}
                      ariaLabel="Akun piutang atau utang dokumen"
                    />
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Bagian yang sudah dibayar ({formatRupiah(totals.paidAmount)}) dicatat otomatis ke akun{' '}
                  <span className="font-semibold text-slate-700">
                    {cashBankCode === '1102' ? '1102 - Bank' : '1101 - Kas'}
                  </span>
                  .
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                Dokumen hanya disimpan sebagai arsip tagihan/faktur tanpa memengaruhi Jurnal Umum.
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={!canSave}
              onClick={(e) => handleSubmit(e, false, true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1F4E78] bg-[#EBF2F8] px-4 py-2 text-sm font-medium text-[#1F4E78] hover:bg-[#dce8f3] disabled:opacity-50 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Simpan &amp; Cetak PDF
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={(e) => handleSubmit(e, true, false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              Simpan &amp; Pratinjau
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="rounded-md bg-[#1F4E78] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A59] disabled:bg-slate-300 whitespace-nowrap"
            >
              {editingId
                ? 'Simpan Perubahan'
                : kind === 'invoice'
                  ? 'Simpan Invoice'
                  : 'Simpan Faktur'}
            </button>
          </div>
        </form>
      </section>

      {/* Tabel Daftar Invoice & Faktur */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-base font-bold text-[#1F4E78]">
            Daftar Invoice &amp; Faktur ({filteredDocuments.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['semua', 'invoice', 'faktur'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterKind(tab)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    filterKind === tab
                      ? 'bg-white text-[#1F4E78] shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'semua' ? 'Semua' : tab === 'invoice' ? 'Invoice' : 'Faktur'}
                </button>
              ))}
            </div>

            <select
              value={filterStatus}
              onChange={(e) =>
                setFilterStatus(e.target.value as 'semua' | DocumentPaymentStatus)
              }
              aria-label="Filter status pembayaran"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="semua">Semua Status</option>
              <option value="Belum Lunas">Belum Lunas</option>
              <option value="Sebagian">Sebagian / DP</option>
              <option value="Lunas">Lunas</option>
            </select>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari no, pelanggan, item..."
                aria-label="Cari invoice atau faktur"
                className="w-48 rounded-md border border-slate-300 py-1.5 pr-3 pl-8 text-xs focus:border-[#1F4E78] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={filteredDocuments.length === 0}
              onClick={() => {
                const kindLabel =
                  filterKind === 'semua'
                    ? 'Semua Invoice & Faktur'
                    : filterKind === 'invoice'
                      ? 'Daftar Invoice'
                      : 'Daftar Faktur';
                const statusLabel = filterStatus === 'semua' ? 'Semua Status' : filterStatus;
                exportDocumentListToPdf(
                  filteredDocuments,
                  state.settings,
                  `${kindLabel} · ${statusLabel}`
                );
              }}
              title="Cetak rekap daftar Invoice & Faktur dalam bentuk PDF"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E78] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163A59] disabled:bg-slate-300 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak PDF Rekap
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">No. Dokumen</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Jenis</th>
                <th className="px-3 py-3 font-semibold">Pelanggan / Supplier</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Total (Rp)</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Sisa (Rp)</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">Status</th>
                <th className="px-3 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredDocuments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data Invoice atau Faktur yang sesuai. Buat dokumen baru pada form di atas.
                  </td>
                </tr>
              ) : (
                filteredDocuments.map((doc) => {
                  const statusClass =
                    doc.paymentStatus === 'Lunas'
                      ? 'text-emerald-700 font-semibold'
                      : doc.paymentStatus === 'Sebagian'
                        ? 'text-amber-700 font-semibold'
                        : 'text-red-700 font-semibold';
                  const kindText =
                    doc.kind === 'invoice'
                      ? 'Invoice'
                      : doc.flow === 'pembelian'
                        ? 'Faktur Beli'
                        : 'Faktur Jual';

                  return (
                    <tr key={doc.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">
                        <div>{formatDateID(doc.date)}</div>
                        {doc.dueDate && (
                          <div className="text-[11px] text-slate-400">
                            JT: {formatDateID(doc.dueDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[#1F4E78] whitespace-nowrap">
                        {doc.docNo}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                        {kindText}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">{doc.partyName}</div>
                        <div className="text-xs text-slate-400">
                          {doc.items.length} item · {doc.paymentChannel}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatNumberID(doc.grandTotal)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {formatNumberID(doc.remainingAmount)}
                      </td>
                      <td className={`px-3 py-2.5 text-xs whitespace-nowrap ${statusClass}`}>
                        {doc.paymentStatus}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            aria-label={`Pratinjau ${doc.docNo}`}
                            title="Pratinjau & Cetak"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => exportDocumentToPdf(doc, state.settings)}
                            aria-label={`Cetak PDF ${doc.docNo}`}
                            title="Cetak dalam bentuk PDF"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-[#1F4E78] hover:border-[#1F4E78] hover:bg-[#EBF2F8] whitespace-nowrap"
                          >
                            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                            PDF
                          </button>
                          {doc.paymentStatus !== 'Lunas' && (
                            <button
                              type="button"
                              onClick={() => markDocumentPaid(doc.id)}
                              aria-label={`Tandai lunas ${doc.docNo}`}
                              title="Tandai Lunas"
                              className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEdit(doc)}
                            aria-label={`Edit ${doc.docNo}`}
                            title="Edit"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1F4E78]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(doc)}
                            aria-label={`Hapus ${doc.docNo}`}
                            title="Hapus"
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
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
        title="Hapus Dokumen?"
        message={`Hapus ${confirmDelete?.kind === 'invoice' ? 'Invoice' : 'Faktur'} ${confirmDelete?.docNo}? Jurnal umum tertaut juga akan otomatis terhapus.`}
        confirmLabel="Hapus Dokumen"
        destructive
        onConfirm={() => {
          if (confirmDelete) deleteDocument(confirmDelete.id);
          setConfirmDelete(null);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
