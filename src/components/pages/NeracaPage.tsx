import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import { formatRupiah } from '../../utils/formatters';
import { ReportHeader } from '../ReportHeader';

export function NeracaPage() {
  const { reports } = useAccounting();
  const { balanceSheet, filteredEntriesCount } = reports;

  return (
    <div className="print-container rounded-lg border border-slate-200 bg-white p-6">
      <ReportHeader
        title="Neraca (Laporan Posisi Keuangan)"
        reportType="neraca"
        subtitle={`${filteredEntriesCount} transaksi dihitung`}
      />

      {filteredEntriesCount === 0 ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-600">
          Belum ada transaksi pada periode yang dipilih. Catat transaksi di Jurnal Umum terlebih dahulu.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Balance Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <span className="font-medium text-slate-700">
              Persamaan Akuntansi (Total Aset = Total Utang + Modal)
            </span>
            {balanceSheet.isBalanced ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Seimbang (Selisih Rp 0)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-bold text-red-600">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                Tidak seimbang · Selisih {formatRupiah(balanceSheet.difference)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {/* ASET */}
            <div className="overflow-x-auto self-start rounded-md border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#1F4E78] text-white">
                    <th className="px-4 py-3 font-semibold">ASET</th>
                    <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  <tr>
                    <td className="px-4 py-2.5 text-slate-800">Kas (1101)</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.kas)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-slate-800">Bank (1102)</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.bank)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-slate-800">Piutang Usaha (1103)</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.piutangUsaha)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-slate-800">Persediaan Bahan/Barang (1104)</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.persediaan)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 text-slate-800">
                      <div>Peralatan Bersih (1105 - 1106)</div>
                      <div className="text-xs text-slate-500">
                        Peralatan {formatRupiah(balanceSheet.peralatan)} · Akum. Penyusutan{' '}
                        {formatRupiah(balanceSheet.akumulasiPenyusutan)}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.peralatanBersih)}
                    </td>
                  </tr>
                  {balanceSheet.additionalAssets.map((item) => (
                    <tr key={item.code}>
                      <td className="px-4 py-2.5 text-slate-800">
                        {item.name} ({item.code})
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(item.amount, { accountingNegative: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-[#1F4E78]">
                    <td className="px-4 py-3.5">TOTAL ASET</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.totalAset, { accountingNegative: true })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* UTANG + MODAL */}
            <div className="overflow-x-auto self-start rounded-md border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#1F4E78] text-white">
                    <th className="px-4 py-3 font-semibold">UTANG &amp; MODAL</th>
                    <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  <tr className="bg-slate-50 font-semibold text-slate-700">
                    <td colSpan={2} className="px-4 py-2">
                      Liabilitas / Utang
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 pl-6 text-slate-800">Utang Usaha (2101)</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.utangUsaha)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 pl-6 text-slate-800">Utang Lainnya (2102)</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.utangLainnya)}
                    </td>
                  </tr>
                  {balanceSheet.additionalLiabilities.map((item) => (
                    <tr key={item.code}>
                      <td className="px-4 py-2.5 pl-6 text-slate-800">
                        {item.name} ({item.code})
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-semibold text-slate-700">
                    <td colSpan={2} className="px-4 py-2">
                      Ekuitas / Modal
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 pl-6 text-slate-800">
                      Modal Akhir (dari Perubahan Modal)
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.modalAkhir, { accountingNegative: true })}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-[#1F4E78]">
                    <td className="px-4 py-3.5">TOTAL UTANG + MODAL</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatRupiah(balanceSheet.totalUtangDanModal, { accountingNegative: true })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
