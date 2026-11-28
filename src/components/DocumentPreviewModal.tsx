import React, { useEffect } from 'react';
import { FileDown, Printer, X } from 'lucide-react';
import type { AppSettings, BusinessDocument } from '../types/accounting';
import { formatDateID, formatNumberID, formatRupiah } from '../utils/formatters';
import { exportDocumentToPdf, getDocumentHeadingLabel } from '../utils/pdf';

interface DocumentPreviewModalProps {
  documentData: BusinessDocument | null;
  settings: AppSettings;
  onClose: () => void;
}

export function DocumentPreviewModal({
  documentData,
  settings,
  onClose,
}: DocumentPreviewModalProps) {
  useEffect(() => {
    if (!documentData) return;
    document.body.classList.add('printing-document-modal');

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('printing-document-modal');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [documentData, onClose]);

  if (!documentData) return null;

  const businessName = settings.businessName || 'FAZA';
  const headingLabel = getDocumentHeadingLabel(documentData);

  const statusColorClass =
    documentData.paymentStatus === 'Lunas'
      ? 'text-emerald-700'
      : documentData.paymentStatus === 'Sebagian'
        ? 'text-amber-700'
        : 'text-red-700';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${headingLabel} ${documentData.docNo}`}
      className="document-print-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:p-6"
    >
      <div className="document-print-sheet w-full max-w-4xl rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 rounded-t-lg">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-[#1F4E78]">
              Pratinjau {headingLabel} · {documentData.docNo}
            </h3>
            <p className="text-xs text-slate-500">
              Siap dicetak dalam bentuk berkas PDF (A4) atau cetak langsung ke printer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportDocumentToPdf(documentData, settings)}
              title="Cetak / Simpan dalam bentuk PDF"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1F4E78] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163A59] whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="Cetak langsung lewat browser"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak Kertas
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau dokumen"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Tutup
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="p-6 sm:p-10 text-slate-900">
          {/* Kop Usaha & Judul Dokumen */}
          <div className="flex flex-col justify-between gap-6 border-b-2 border-[#1F4E78] pb-5 sm:flex-row sm:items-start">
            <div className="space-y-1">
              <div className="text-xl font-bold tracking-tight text-[#1F4E78] uppercase">
                {businessName}
              </div>
              {settings.businessAddress && (
                <p className="max-w-sm text-xs leading-relaxed text-slate-600 whitespace-pre-line">
                  {settings.businessAddress}
                </p>
              )}
              {settings.businessPhone && (
                <p className="text-xs text-slate-600">Telp/WA: {settings.businessPhone}</p>
              )}
              {!settings.businessAddress && !settings.businessPhone && (
                <p className="text-xs text-slate-500">Usaha Percetakan, Sablon &amp; Kemasan</p>
              )}
            </div>

            <div className="sm:text-right">
              <h2 className="text-2xl font-bold tracking-tight text-[#1F4E78]">
                {headingLabel}
              </h2>
              <div className="mt-2 space-y-0.5 text-xs text-slate-700">
                <div>
                  <span className="text-slate-500">No. Dokumen: </span>
                  <span className="font-mono font-bold text-slate-900">{documentData.docNo}</span>
                </div>
                <div>
                  <span className="text-slate-500">Tanggal: </span>
                  <span className="font-mono">{formatDateID(documentData.date)}</span>
                </div>
                {documentData.dueDate && (
                  <div>
                    <span className="text-slate-500">Jatuh Tempo: </span>
                    <span className="font-mono">{formatDateID(documentData.dueDate)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Info Pihak Terkait & Status */}
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {documentData.flow === 'pembelian' ? 'Dari Supplier' : 'Kepada Yth.'}
              </div>
              <div className="mt-1 text-base font-bold text-slate-900">
                {documentData.partyName || '-'}
              </div>
              {documentData.partyContact && (
                <p className="mt-0.5 max-w-md text-xs text-slate-600 whitespace-pre-line">
                  {documentData.partyContact}
                </p>
              )}
            </div>

            <div className="sm:text-right">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Status Pembayaran
              </div>
              <div className={`mt-1 text-sm font-bold ${statusColorClass}`}>
                {documentData.paymentStatus}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Metode: {documentData.paymentChannel}
              </div>
            </div>
          </div>

          {/* Tabel Item */}
          <div className="mt-6 overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#1F4E78] text-white">
                  <th className="w-10 px-3 py-2.5 text-center font-semibold">No</th>
                  <th className="px-3 py-2.5 font-semibold">Uraian Barang / Jasa</th>
                  <th className="w-20 px-3 py-2.5 text-right font-semibold">Qty</th>
                  <th className="w-24 px-3 py-2.5 text-center font-semibold">Satuan</th>
                  <th className="w-36 px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    Harga Satuan (Rp)
                  </th>
                  <th className="w-36 px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    Jumlah (Rp)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {documentData.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 text-center font-mono text-xs text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{item.description}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatNumberID(item.qty)}
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs text-slate-600">
                      {item.unit || 'pcs'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatNumberID(item.unitPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNumberID(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Ringkasan & Catatan */}
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="space-y-4 text-xs text-slate-700">
              {documentData.flow === 'penjualan' && settings.bankAccountInfo && (
                <div>
                  <div className="font-semibold text-slate-500 uppercase">Rekening Pembayaran</div>
                  <p className="mt-1 whitespace-pre-line text-slate-800">
                    {settings.bankAccountInfo}
                  </p>
                </div>
              )}
              {documentData.notes && (
                <div>
                  <div className="font-semibold text-slate-500 uppercase">Catatan</div>
                  <p className="mt-1 whitespace-pre-line text-slate-800">{documentData.notes}</p>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3 sm:border-t-0 sm:pt-0">
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatRupiah(documentData.subtotal)}</span>
              </div>
              {documentData.discount > 0 && (
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Diskon</span>
                  <span className="font-mono text-red-700 tabular-nums">
                    -{formatRupiah(documentData.discount)}
                  </span>
                </div>
              )}
              {documentData.taxAmount > 0 && (
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>PPN ({documentData.taxPercent}%)</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(documentData.taxAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t-2 border-[#1F4E78] pt-2 text-base font-bold text-[#1F4E78]">
                <span>Total Tagihan</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(documentData.grandTotal)}
                </span>
              </div>
              {documentData.paidAmount > 0 && documentData.paidAmount < documentData.grandTotal && (
                <>
                  <div className="flex items-center justify-between text-sm text-slate-600">
                    <span>Dibayar / DP</span>
                    <span className="font-mono tabular-nums">
                      {formatRupiah(documentData.paidAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                    <span>Sisa Tagihan</span>
                    <span className="font-mono tabular-nums">
                      {formatRupiah(documentData.remainingAmount)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Blok Tanda Tangan */}
          <div className="mt-12 grid grid-cols-2 gap-8 text-center text-xs text-slate-600">
            <div>
              <p>{documentData.flow === 'pembelian' ? 'Supplier / Penjual,' : 'Penerima / Pelanggan,'}</p>
              <div className="mx-auto mt-16 w-44 border-b border-slate-400" />
              <p className="mt-1 font-medium text-slate-800">{documentData.partyName || '____________________'}</p>
            </div>
            <div>
              <p>Hormat Kami,</p>
              <div className="mx-auto mt-16 w-44 border-b border-slate-400" />
              <p className="mt-1 font-semibold text-[#1F4E78]">{businessName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
