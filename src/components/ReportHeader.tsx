import React from 'react';
import { FileDown, Printer } from 'lucide-react';
import { useAccounting } from '../store/AccountingContext';
import { formatDateID } from '../utils/formatters';
import { exportReportToPdf, type PdfReportType } from '../utils/pdf';

interface ReportHeaderProps {
  title: string;
  reportType: Exclude<PdfReportType, 'semua'>;
  subtitle?: string;
  extraActions?: React.ReactNode;
}

export function ReportHeader({ title, reportType, subtitle, extraActions }: ReportHeaderProps) {
  const { state, reports } = useAccounting();
  const { businessName, period } = state.settings;

  const periodText =
    period.dateFrom && period.dateTo
      ? `Periode ${formatDateID(period.dateFrom)} s/d ${formatDateID(period.dateTo)}`
      : period.dateFrom
        ? `Mulai ${formatDateID(period.dateFrom)}`
        : period.dateTo
          ? `Sampai ${formatDateID(period.dateTo)}`
          : 'Semua Periode Transaksi';

  return (
    <div className="mb-6 flex flex-col justify-between gap-4 border-b-2 border-[#1F4E78] pb-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-sm font-bold tracking-wide text-[#1F4E78] uppercase">
          {businessName || 'FAZA'}
        </p>
        <h2 className="mt-0.5 text-xl font-bold text-slate-900">{title}</h2>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>{periodText}</span>
          {subtitle && (
            <>
              <span aria-hidden="true">·</span>
              <span>{subtitle}</span>
            </>
          )}
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-2">
        {extraActions}
        <button
          type="button"
          onClick={() => exportReportToPdf(reportType, state, reports)}
          className="inline-flex items-center gap-2 rounded-md bg-[#1F4E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A59] whitespace-nowrap shrink-0"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          Unduh PDF
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Cetak
        </button>
      </div>
    </div>
  );
}
