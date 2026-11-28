import React from 'react';
import { useAccounting } from '../../store/AccountingContext';
import { formatRupiah, sanitizeInt } from '../../utils/formatters';
import { ReportHeader } from '../ReportHeader';

export function PerubahanModalPage() {
  const { state, reports, updateTambahanModal } = useAccounting();
  const { equityStatement, filteredEntriesCount } = reports;

  return (
    <div className="print-container rounded-lg border border-slate-200 bg-white p-6">
      <ReportHeader
        title="Laporan Perubahan Modal"
        reportType="perubahan-modal"
        subtitle={`${filteredEntriesCount} transaksi dihitung`}
      />

      {filteredEntriesCount === 0 && state.settings.tambahanModal === 0 ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-600">
          Belum ada transaksi pada periode yang dipilih. Catat transaksi di Jurnal Umum terlebih dahulu.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#1F4E78] text-white">
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                <tr>
                  <td className="px-4 py-3 text-slate-800">
                    Modal Awal / Saldo Kredit Modal Pemilik (3101)
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap">
                    {formatRupiah(equityStatement.modalAwal)}
                  </td>
                </tr>

                <tr>
                  <td className="px-4 py-3 text-slate-800">
                    <div>
                      <label htmlFor="pm-tambahan" className="font-medium text-slate-800">
                        Tambahan Modal (Input Manual)
                      </label>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Isi hanya bila tidak dicatat melalui akun 3101 di Jurnal Umum agar tidak terhitung ganda.
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <input
                      id="pm-tambahan"
                      type="number"
                      min={0}
                      value={state.settings.tambahanModal === 0 ? '' : state.settings.tambahanModal}
                      onChange={(e) => updateTambahanModal(sanitizeInt(e.target.value))}
                      placeholder="0"
                      className="no-print w-44 rounded-md border border-slate-300 px-3 py-1.5 text-right font-mono text-sm tabular-nums focus:border-[#1F4E78] focus:outline-none"
                    />
                    <span className="print-only hidden font-mono tabular-nums">
                      {formatRupiah(equityStatement.tambahanModal)}
                    </span>
                  </td>
                </tr>

                <tr>
                  <td className="px-4 py-3 text-slate-800">Laba / (Rugi) Bersih Periode Berjalan</td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                      equityStatement.labaBersih < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatRupiah(equityStatement.labaBersih, { accountingNegative: true })}
                  </td>
                </tr>

                <tr>
                  <td className="px-4 py-3 text-slate-800">Dikurangi: Prive Pemilik (3102)</td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-red-600 tabular-nums whitespace-nowrap">
                    {equityStatement.prive > 0
                      ? `(${formatRupiah(equityStatement.prive)})`
                      : formatRupiah(0)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-100 text-base font-bold text-[#1F4E78]">
                  <td className="px-4 py-3.5">Modal Akhir</td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(equityStatement.modalAkhir, { accountingNegative: true })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
