import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileDown,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import { serializeWebsiteBackup } from '../../utils/backup';
import {
  exportWorkbookToExcel,
  importFullWorkbookFromExcel,
  importJurnalUmumFromExcel,
} from '../../utils/excel';
import { getTodayISO } from '../../utils/formatters';
import { exportReportToPdf } from '../../utils/pdf';
import { ConfirmModal } from '../ConfirmModal';

export function PengaturanPage() {
  const {
    state,
    reports,
    updateBusinessProfile,
    updatePeriodFilter,
    importJournalEntries,
    loadSampleData,
    restoreFromJson,
    restoreFullState,
    resetAllData,
  } = useAccounting();

  const [nameInput, setNameInput] = useState(state.settings.businessName);
  const [addressInput, setAddressInput] = useState(state.settings.businessAddress ?? '');
  const [phoneInput, setPhoneInput] = useState(state.settings.businessPhone ?? '');
  const [bankInput, setBankInput] = useState(state.settings.bankAccountInfo ?? '');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmSampleOpen, setConfirmSampleOpen] = useState(false);

  const excelJournalInputRef = useRef<HTMLInputElement>(null);
  const excelFullInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(state.settings.businessName);
    setAddressInput(state.settings.businessAddress ?? '');
    setPhoneInput(state.settings.businessPhone ?? '');
    setBankInput(state.settings.bankAccountInfo ?? '');
  }, [
    state.settings.businessName,
    state.settings.businessAddress,
    state.settings.businessPhone,
    state.settings.bankAccountInfo,
  ]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim() || 'FAZA';
    updateBusinessProfile({
      businessName: trimmed,
      businessAddress: addressInput.trim(),
      businessPhone: phoneInput.trim(),
      bankAccountInfo: bankInput.trim(),
    });
    setNameInput(trimmed);
    setStatusMessage({
      type: 'success',
      text: `Identitas usaha "${trimmed}" berhasil diperbarui.`,
    });
  };

  const handleExportAllPdf = () => {
    exportReportToPdf('semua', state, reports);
    setStatusMessage({
      type: 'success',
      text: 'Berkas PDF gabungan berisi 5 laporan keuangan (Neraca Saldo, Laba Rugi, Perubahan Modal, Neraca, Arus Kas) berhasil diunduh.',
    });
  };

  const handleExportExcel = () => {
    exportWorkbookToExcel(state, reports);
    setStatusMessage({
      type: 'success',
      text: 'Berkas Excel (.xlsx) berisi 12 sheet berhasil diunduh.',
    });
  };

  const handleImportExcelJournal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const { entries, warnings } = await importJurnalUmumFromExcel(file, state.accounts);
      if (entries.length === 0) {
        setStatusMessage({
          type: 'error',
          text: 'Tidak ada baris transaksi valid yang ditemukan pada sheet Jurnal Umum.',
        });
        return;
      }
      importJournalEntries(entries, 'append');
      const warnSuffix = warnings.length > 0 ? ` (${warnings.length} catatan peringatan)` : '';
      setStatusMessage({
        type: 'success',
        text: `Berhasil menambahkan ${entries.length} transaksi ke Jurnal Umum${warnSuffix}.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimpor berkas Excel.',
      });
    }
  };

  const handleImportFullExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const { nextState, summaryText } = await importFullWorkbookFromExcel(file, state);
      restoreFullState(nextState);
      setStatusMessage({
        type: 'success',
        text: `Berhasil mengimpor workbook Excel lengkap (${summaryText}).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimpor workbook Excel.',
      });
    }
  };

  const handleExportWebsiteJson = () => {
    const serialized = serializeWebsiteBackup(state);
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (state.settings.businessName || 'FAZA').replace(/[^a-zA-Z0-9_-]+/g, '_');
    link.href = url;
    link.download = `Data_Website_${safeName}_${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage({
      type: 'success',
      text: `Seluruh data website berhasil diekspor (${state.accounts.length} akun, ${state.journalEntries.length} jurnal umum, ${state.purchases.length} pembelian, ${state.sales.length} penjualan, ${state.documents.length} invoice/faktur).`,
    });
  };

  const handleImportWebsiteJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const res = restoreFromJson(text);
      if (!res.ok) {
        setStatusMessage({ type: 'error', text: res.error || 'Gagal memulihkan data website.' });
        return;
      }
      const s = res.summary;
      const detail = s
        ? ` (${s.accountsCount} akun, ${s.journalEntriesCount} jurnal umum, ${s.purchasesCount} pembelian, ${s.salesCount} penjualan, ${s.cashInsCount} kas masuk, ${s.cashOutsCount} kas keluar, ${s.documentsCount} invoice/faktur)`
        : '';
      setStatusMessage({
        type: 'success',
        text: `Data website berhasil diimpor dan dipulihkan${detail}.`,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Gagal membaca berkas JSON.' });
    }
  };

  const handleConfirmSample = () => {
    loadSampleData();
    setConfirmSampleOpen(false);
    setStatusMessage({
      type: 'success',
      text: '5 transaksi contoh berhasil dimuat ke Jurnal Umum.',
    });
  };

  const handleConfirmReset = () => {
    resetAllData();
    setNameInput('FAZA');
    setConfirmResetOpen(false);
    setStatusMessage({
      type: 'success',
      text: 'Seluruh transaksi dan jurnal pembantu telah dikosongkan ke kondisi awal.',
    });
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm ${
            statusMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {statusMessage.text}
          </span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Ekspor & Impor Data Website */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-[#1F4E78]">Ekspor &amp; Impor Data Website</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Simpan seluruh isi pembukuan website (Daftar Akun, Jurnal Umum, Pembelian, Penjualan,
          Kas Masuk, Kas Keluar, dan Pengaturan Usaha) ke satu berkas cadangan agar dapat
          dipindahkan ke perangkat atau browser lain tanpa mengisi ulang dari awal.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportWebsiteJson}
            className="inline-flex items-center gap-2 rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Ekspor Data Website (.json)
          </button>

          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-[#1F4E78] bg-[#EBF2F8] px-4 py-2 text-sm font-medium text-[#1F4E78] hover:bg-[#dce8f3] whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Impor Data Website (.json)
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportWebsiteJson}
            className="hidden"
            aria-label="Pilih berkas cadangan data website JSON"
          />
        </div>
      </section>

      {/* Ekstrak Laporan ke PDF & Excel */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-[#1F4E78]">Ekstrak Laporan (PDF &amp; Excel)</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Unduh seluruh 5 laporan keuangan dalam satu berkas PDF, atau ekspor/impor workbook
          Excel (.xlsx) berisi 12 sheet lengkap.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportAllPdf}
            className="inline-flex items-center gap-2 rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59] whitespace-nowrap shrink-0"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Unduh Semua Laporan (PDF)
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Export Excel 12 Sheet (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => excelFullInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Impor Lengkap dari Excel (.xlsx)
          </button>
          <input
            ref={excelFullInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportFullExcel}
            className="hidden"
            aria-label="Pilih berkas Excel lengkap untuk diimpor"
          />

          <button
            type="button"
            onClick={() => excelJournalInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import Jurnal Umum Saja (.xlsx)
          </button>
          <input
            ref={excelJournalInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportExcelJournal}
            className="hidden"
            aria-label="Pilih berkas Excel Jurnal Umum untuk diimpor"
          />
        </div>
      </section>

      {/* Identitas Usaha */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-[#1F4E78]">Identitas &amp; Kop Usaha</h2>
        <p className="mt-1 text-xs text-slate-500">
          Nama, alamat, telepon, dan info rekening tampil di kop laporan keuangan serta kop cetak
          Invoice &amp; Faktur.
        </p>

        <form onSubmit={handleSaveName} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-business-name" className="block text-xs font-semibold text-slate-700">
                Nama Usaha
              </label>
              <input
                id="settings-business-name"
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="FAZA"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="settings-business-phone" className="block text-xs font-semibold text-slate-700">
                No. Telepon / WhatsApp (Opsional)
              </label>
              <input
                id="settings-business-phone"
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Contoh: 0812-3456-7890"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="settings-business-address" className="block text-xs font-semibold text-slate-700">
                Alamat Usaha (Opsional)
              </label>
              <textarea
                id="settings-business-address"
                rows={2}
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="Contoh: Jl. Percetakan Raya No. 18, Bandung"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="settings-bank-info" className="block text-xs font-semibold text-slate-700">
                Info Rekening Pembayaran Invoice (Opsional)
              </label>
              <textarea
                id="settings-bank-info"
                rows={2}
                value={bankInput}
                onChange={(e) => setBankInput(e.target.value)}
                placeholder="Contoh: BCA 1234567890 a.n. FAZA"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1F4E78] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-md bg-[#1F4E78] px-5 py-2 text-sm font-medium text-white hover:bg-[#163A59] whitespace-nowrap shrink-0"
            >
              Simpan Identitas Usaha
            </button>
          </div>
        </form>
      </section>

      {/* Filter Periode Laporan */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#1F4E78]">Filter Periode Laporan</h2>
            <p className="mt-1 text-xs text-slate-500">
              Berlaku otomatis untuk Neraca Saldo, Laba Rugi, Perubahan Modal, Neraca, dan Arus Kas.
              Kosongkan untuk menghitung semua transaksi.
            </p>
          </div>
          {(state.settings.period.dateFrom || state.settings.period.dateTo) && (
            <button
              type="button"
              onClick={() => updatePeriodFilter({ dateFrom: '', dateTo: '' })}
              className="text-xs font-semibold text-[#1F4E78] hover:underline whitespace-nowrap shrink-0"
            >
              Tampilkan Semua Periode
            </button>
          )}
        </div>

        <div className="mt-4 grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="period-from" className="block text-xs font-semibold text-slate-700">
              Dari Tanggal
            </label>
            <input
              id="period-from"
              type="date"
              value={state.settings.period.dateFrom}
              onChange={(e) =>
                updatePeriodFilter({ ...state.settings.period, dateFrom: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="period-to" className="block text-xs font-semibold text-slate-700">
              Sampai Tanggal
            </label>
            <input
              id="period-to"
              type="date"
              value={state.settings.period.dateTo}
              onChange={(e) =>
                updatePeriodFilter({ ...state.settings.period, dateTo: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Simulasi & Reset Data */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-[#1F4E78]">Simulasi &amp; Reset Data</h2>
        <p className="mt-1 text-xs text-slate-500">
          Semua data tersimpan otomatis di peramban (localStorage). Gunakan tombol di bawah untuk
          menguji data contoh atau mengosongkan data pembukuan.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setConfirmSampleOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border border-[#1F4E78] bg-[#EBF2F8] px-4 py-2 text-sm font-medium text-[#1F4E78] hover:bg-[#dce8f3] whitespace-nowrap shrink-0"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            Muat Data Contoh
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset Data
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmSampleOpen}
        title="Muat Data Contoh?"
        message="Memuat 5 transaksi contoh akan mengganti transaksi yang ada dengan skenario uji standar (Modal 50 jt, Beli bahan 8 jt, Jual brosur 12 jt, Sewa 2 jt, HPP 5 jt)."
        confirmLabel="Muat Data Contoh"
        onConfirm={handleConfirmSample}
        onCancel={() => setConfirmSampleOpen(false)}
      />

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset Seluruh Data Pembukuan?"
        message="Semua transaksi Jurnal Umum, Pembelian, Penjualan, Kas Masuk, dan Kas Keluar akan dihapus permanen. Pastikan Anda sudah mengekspor data website jika diperlukan."
        confirmLabel="Ya, Reset Data"
        destructive
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
