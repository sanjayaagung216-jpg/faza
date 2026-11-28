import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import { formatNumberID, formatRupiah } from '../../utils/formatters';
import { ReportHeader } from '../ReportHeader';

export function NeracaSaldoPage() {
  const { reports } = useAccounting();
  const { trialBalance, filteredEntriesCount } = reports;

  return (
    <div className="print-container rounded-lg border border-slate-200 bg-white p-6">
      <ReportHeader
        title="Neraca Saldo"
        reportType="neraca-saldo"
        subtitle={`${filteredEntriesCount} transaksi dihitung`}
      />

      {filteredEntriesCount === 0 ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-600">
          Belum ada transaksi pada periode yang dipilih. Catat transaksi di Jurnal Umum terlebih dahulu.
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <span className="font-medium text-slate-700">Status Keseimbangan Neraca Saldo</span>
            {trialBalance.isBalanced ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Seimbang
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-bold text-red-600">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                Tidak seimbang · Selisih {formatRupiah(trialBalance.difference)}
              </span>
            )}
          </div>

          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#1F4E78] text-white">
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Kode Akun</th>
                  <th className="px-4 py-3 font-semibold">Nama Akun</th>
                  <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Debit (Rp)</th>
                  <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Kredit (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {trialBalance.rows.map((row) => (
                  <tr key={row.code} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#1F4E78] whitespace-nowrap">
                      {row.code}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800">{row.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {row.debit > 0 ? formatNumberID(row.debit) : '0'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {row.credit > 0 ? formatNumberID(row.credit) : '0'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                  <td colSpan={2} className="px-4 py-3 text-right">
                    TOTAL
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(trialBalance.totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(trialBalance.totalCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
