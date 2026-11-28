import React from 'react';
import { useAccounting } from '../../store/AccountingContext';
import { formatRupiah } from '../../utils/formatters';
import { ReportHeader } from '../ReportHeader';

export function ArusKasPage() {
  const { reports } = useAccounting();
  const { cashFlow, filteredEntriesCount } = reports;
  const isNegativeChange = cashFlow.kenaikanKas < 0;

  return (
    <div className="print-container rounded-lg border border-slate-200 bg-white p-6">
      <ReportHeader
        title="Laporan Arus Kas (Sederhana)"
        reportType="arus-kas"
        subtitle={`${filteredEntriesCount} transaksi dihitung`}
      />

      {filteredEntriesCount === 0 ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-600">
          Belum ada transaksi pada periode yang dipilih. Catat transaksi di Jurnal Umum terlebih dahulu.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#1F4E78] text-white">
                  <th className="px-4 py-3 font-semibold">Keterangan Arus Kas</th>
                  <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                <tr>
                  <td className="px-4 py-3 text-slate-800">
                    Kas Masuk (Total Debit Akun Kas 1101 + Bank 1102)
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatRupiah(cashFlow.kasMasuk)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-slate-800">
                    Kas Keluar (Total Kredit Akun Kas 1101 + Bank 1102)
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-red-600 tabular-nums whitespace-nowrap">
                    {formatRupiah(cashFlow.kasKeluar)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-100 text-base font-bold">
                  <td className="px-4 py-3.5 text-slate-900">Kenaikan / (Penurunan) Kas</td>
                  <td
                    className={`px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap ${
                      isNegativeChange ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatRupiah(cashFlow.kenaikanKas, { accountingNegative: true })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="px-4 py-2.5 font-semibold">Rincian Saldo Kas &amp; Bank Saat Ini</th>
                  <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                <tr>
                  <td className="px-4 py-2.5 text-slate-700">Saldo Kas Tunai (1101)</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(cashFlow.saldoKas, { accountingNegative: true })}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-slate-700">Saldo Rekening Bank (1102)</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(cashFlow.saldoBank, { accountingNegative: true })}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-[#EBF2F8] font-bold text-[#1F4E78]">
                  <td className="px-4 py-3">Total Saldo Kas + Bank</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(cashFlow.saldoKasDanBank, { accountingNegative: true })}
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
