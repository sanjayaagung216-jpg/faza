import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  Plus,
} from 'lucide-react';
import { useAccounting } from '../../store/AccountingContext';
import type { PageId } from '../../types/accounting';
import { getEntryTotals } from '../../utils/accounting';
import { formatDateID, formatRupiah } from '../../utils/formatters';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { state, reports, loadSampleData } = useAccounting();
  const hasEntries = state.journalEntries.length > 0;

  const latestEntries = useMemo(() => {
    return [...state.journalEntries]
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .slice(0, 5);
  }, [state.journalEntries]);

  const isLaba = reports.incomeStatement.labaBersih >= 0;
  const isNeracaBalanced = reports.balanceSheet.isBalanced && reports.trialBalance.isBalanced;

  if (!hasEntries) {
    return (
      <div className="space-y-6">
        <section className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#EBF2F8] text-[#1F4E78]">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Selamat Datang di Pembukuan {state.settings.businessName || 'FAZA'}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            Belum ada transaksi yang tercatat. Anda dapat mulai mencatat transaksi di Jurnal Umum,
            menggunakan Jurnal Pembantu, atau memuat data contoh untuk melihat simulasi laporan
            keuangan lengkap.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={loadSampleData}
              className="inline-flex items-center gap-2 rounded-md bg-[#1F4E78] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#163A59] whitespace-nowrap shrink-0"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              Muat Data Contoh
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jurnal-umum')}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Catat Transaksi Pertama
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('petunjuk')}
            className="rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#1F4E78]"
          >
            <h3 className="text-sm font-semibold text-[#1F4E78]">1. Baca Petunjuk</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Pahami alur pencatatan double-entry, saldo awal, dan penyesuaian HPP.
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('daftar-akun')}
            className="rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#1F4E78]"
          >
            <h3 className="text-sm font-semibold text-[#1F4E78]">2. Cek Daftar Akun</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {state.accounts.length} akun standar percetakan &amp; sablon siap dipakai atau disesuaikan.
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('penjualan')}
            className="rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#1F4E78]"
          >
            <h3 className="text-sm font-semibold text-[#1F4E78]">3. Input Penjualan / Pembelian</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Jurnal pembantu otomatis membuat entri Jurnal Umum yang seimbang.
            </p>
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section aria-label="Ringkasan Keuangan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Penjualan</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(reports.incomeStatement.penjualan)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Laba Kotor: <span className="font-mono font-medium text-slate-700 tabular-nums">{formatRupiah(reports.incomeStatement.labaKotor)}</span>
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Laba / (Rugi) Bersih</p>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              isLaba ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatRupiah(reports.incomeStatement.labaBersih, { accountingNegative: true })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Beban Operasional: <span className="font-mono font-medium text-slate-700 tabular-nums">{formatRupiah(reports.incomeStatement.totalBebanOperasional)}</span>
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Kas + Bank</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#1F4E78] tabular-nums">
            {formatRupiah(reports.cashFlow.saldoKasDanBank)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kas {formatRupiah(reports.cashFlow.saldoKas)} · Bank {formatRupiah(reports.cashFlow.saldoBank)}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Status Neraca</p>
          <div className="mt-2 flex items-center gap-2">
            {isNeracaBalanced ? (
              <>
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
                <span className="text-xl font-bold text-emerald-700">Seimbang</span>
              </>
            ) : (
              <>
                <AlertCircle className="h-6 w-6 shrink-0 text-red-600" aria-hidden="true" />
                <span className="text-xl font-bold text-red-600">Tidak Seimbang</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Total Aset: <span className="font-mono font-medium text-slate-700 tabular-nums">{formatRupiah(reports.balanceSheet.totalAset)}</span>
          </p>
        </div>
      </section>

      {/* Secondary KPI strip: Piutang, Utang, Persediaan */}
      <section aria-label="Posisi Aset dan Kewajiban" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-4">
          <span className="text-sm font-medium text-slate-600">Piutang Usaha (1103)</span>
          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
            {formatRupiah(reports.balanceSheet.piutangUsaha)}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-4">
          <span className="text-sm font-medium text-slate-600">Utang Usaha (2101)</span>
          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
            {formatRupiah(reports.balanceSheet.utangUsaha)}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-4">
          <span className="text-sm font-medium text-slate-600">Nilai Persediaan (1104)</span>
          <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
            {formatRupiah(reports.balanceSheet.persediaan)}
          </span>
        </div>
      </section>

      {/* Chart + 5 Latest Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1F4E78]">Penjualan vs Beban per Bulan</h2>
              <p className="text-xs text-slate-500">
                Rekap pendapatan (4xxx) dibandingkan total HPP dan beban operasional (5xxx + 6xxx)
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            {reports.monthlyChart.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Belum ada data pada periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={reports.monthlyChart}
                  barGap={8}
                  margin={{ top: 10, right: 16, left: 8, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={(val: number) =>
                      val >= 1000000
                        ? `${(val / 1000000).toFixed(1)} jt`
                        : val >= 1000
                          ? `${Math.round(val / 1000)} rb`
                          : String(val)
                    }
                  />
                  <Tooltip
                    formatter={(value) => formatRupiah(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: '6px',
                      borderColor: '#CBD5E1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="penjualan"
                    name="Penjualan / Pendapatan"
                    fill="#1F4E78"
                    maxBarSize={48}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="beban"
                    name="HPP & Beban"
                    fill="#94A3B8"
                    maxBarSize={48}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1F4E78]">5 Transaksi Terakhir</h2>
            <button
              type="button"
              onClick={() => onNavigate('jurnal-umum')}
              className="text-xs font-medium text-[#1F4E78] hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Semua
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {latestEntries.map((entry) => {
              const totals = getEntryTotals(entry.lines);
              return (
                <div key={entry.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">
                        {formatDateID(entry.date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{entry.voucherNo}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                      {entry.description}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(totals.totalDebit)}
                    </p>
                    {!totals.isBalanced && (
                      <p className="text-[11px] font-medium text-red-600">Tidak seimbang</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
