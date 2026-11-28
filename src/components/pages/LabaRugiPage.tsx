import React from 'react';
import { useAccounting } from '../../store/AccountingContext';
import { formatRupiah } from '../../utils/formatters';
import { ReportHeader } from '../ReportHeader';

export function LabaRugiPage() {
  const { reports } = useAccounting();
  const { incomeStatement, filteredEntriesCount } = reports;
  const isLoss = incomeStatement.labaBersih < 0;

  return (
    <div className="print-container rounded-lg border border-slate-200 bg-white p-6">
      <ReportHeader
        title="Laporan Laba Rugi"
        reportType="laba-rugi"
        subtitle={`${filteredEntriesCount} transaksi dihitung`}
      />

      {filteredEntriesCount === 0 ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-600">
          Belum ada transaksi pada periode yang dipilih. Catat transaksi di Jurnal Umum terlebih dahulu.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1F4E78] text-white">
                <th className="px-4 py-3 font-semibold">Keterangan</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {/* Pendapatan */}
              <tr className="bg-slate-50 font-semibold text-slate-800">
                <td colSpan={2} className="px-4 py-2.5">
                  PENDAPATAN
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 pl-8 text-slate-700">Penjualan (4101)</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(incomeStatement.penjualan)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 pl-8 text-slate-700">Pendapatan Lain-lain (4102)</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(incomeStatement.pendapatanLain)}
                </td>
              </tr>
              {incomeStatement.additionalRevenueItems.map((item) => (
                <tr key={item.code}>
                  <td className="px-4 py-2.5 pl-8 text-slate-700">
                    {item.name} ({item.code})
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(item.amount)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold text-slate-900">
                <td className="px-4 py-2.5">Total Pendapatan</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(incomeStatement.totalPendapatan)}
                </td>
              </tr>

              {/* HPP */}
              <tr className="bg-slate-50 font-semibold text-slate-800">
                <td colSpan={2} className="px-4 py-2.5">
                  HARGA POKOK PENJUALAN
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 pl-8 text-slate-700">
                  Harga Pokok Penjualan / HPP (5101)
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(incomeStatement.hpp)}
                </td>
              </tr>
              {incomeStatement.additionalHppItems.map((item) => (
                <tr key={item.code}>
                  <td className="px-4 py-2.5 pl-8 text-slate-700">
                    {item.name} ({item.code})
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(item.amount)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#EBF2F8] font-bold text-[#1F4E78]">
                <td className="px-4 py-3">Laba Kotor (Total Pendapatan - HPP)</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(incomeStatement.labaKotor, { accountingNegative: true })}
                </td>
              </tr>

              {/* Beban Operasional */}
              <tr className="bg-slate-50 font-semibold text-slate-800">
                <td colSpan={2} className="px-4 py-2.5">
                  BEBAN OPERASIONAL
                </td>
              </tr>
              {incomeStatement.operatingExpenses.map((exp) => (
                <tr key={exp.code}>
                  <td className="px-4 py-2.5 pl-8 text-slate-700">
                    {exp.name} ({exp.code})
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(exp.amount)}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold text-slate-900">
                <td className="px-4 py-2.5">Total Beban Operasional</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatRupiah(incomeStatement.totalBebanOperasional)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-100 text-base font-bold">
                <td className="px-4 py-3.5 text-slate-900">Laba / (Rugi) Bersih</td>
                <td
                  className={`px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                    isLoss ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {formatRupiah(incomeStatement.labaBersih, { accountingNegative: true })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
