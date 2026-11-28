import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import type { AppState, FinancialReports } from '../types/accounting';
import { formatDateID, formatNumberID, formatRupiah, getTodayISO } from './formatters';

export type PdfReportType =
  | 'neraca-saldo'
  | 'laba-rugi'
  | 'perubahan-modal'
  | 'neraca'
  | 'arus-kas'
  | 'semua';

export interface PdfTableSection {
  title: string;
  head: string[][];
  body: RowInput[];
  foot?: RowInput[];
  columnAlignments: Array<'left' | 'right' | 'center'>;
  statusLine?: string;
}

const NAVY_RGB: [number, number, number] = [31, 78, 120];
const LIGHT_NAVY_RGB: [number, number, number] = [235, 242, 248];
const SLATE_100_RGB: [number, number, number] = [241, 245, 249];

function getPeriodLabel(state: AppState): string {
  const { dateFrom, dateTo } = state.settings.period;
  if (dateFrom && dateTo) {
    return `Periode ${formatDateID(dateFrom)} s/d ${formatDateID(dateTo)}`;
  }
  if (dateFrom) {
    return `Mulai ${formatDateID(dateFrom)}`;
  }
  if (dateTo) {
    return `Sampai ${formatDateID(dateTo)}`;
  }
  return 'Semua Periode Transaksi';
}

export function buildPdfSections(
  reportType: Exclude<PdfReportType, 'semua'>,
  reports: FinancialReports
): PdfTableSection[] {
  switch (reportType) {
    case 'neraca-saldo': {
      const tb = reports.trialBalance;
      return [
        {
          title: 'Neraca Saldo',
          statusLine: tb.isBalanced
            ? 'Status: Seimbang (Selisih Rp 0)'
            : `Status: Tidak Seimbang (Selisih ${formatRupiah(tb.difference)})`,
          head: [['Kode Akun', 'Nama Akun', 'Debit (Rp)', 'Kredit (Rp)']],
          body: tb.rows.map((r) => [
            r.code,
            r.name,
            r.debit > 0 ? formatNumberID(r.debit) : '0',
            r.credit > 0 ? formatNumberID(r.credit) : '0',
          ]),
          foot: [['', 'TOTAL', formatRupiah(tb.totalDebit), formatRupiah(tb.totalCredit)]],
          columnAlignments: ['left', 'left', 'right', 'right'],
        },
      ];
    }

    case 'laba-rugi': {
      const is = reports.incomeStatement;
      const body: RowInput[] = [
        [{ content: 'PENDAPATAN', colSpan: 2, styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } }],
        ['   Penjualan (4101)', formatRupiah(is.penjualan)],
        ['   Pendapatan Lain-lain (4102)', formatRupiah(is.pendapatanLain)],
        ...is.additionalRevenueItems.map((i) => [`   ${i.name} (${i.code})`, formatRupiah(i.amount)]),
        [
          { content: 'Total Pendapatan', styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } },
          { content: formatRupiah(is.totalPendapatan), styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } },
        ],
        [{ content: 'HARGA POKOK PENJUALAN', colSpan: 2, styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } }],
        ['   Harga Pokok Penjualan / HPP (5101)', formatRupiah(is.hpp)],
        ...is.additionalHppItems.map((i) => [`   ${i.name} (${i.code})`, formatRupiah(i.amount)]),
        [
          { content: 'Laba Kotor (Total Pendapatan - HPP)', styles: { fillColor: LIGHT_NAVY_RGB, fontStyle: 'bold', textColor: NAVY_RGB } },
          {
            content: formatRupiah(is.labaKotor, { accountingNegative: true }),
            styles: { fillColor: LIGHT_NAVY_RGB, fontStyle: 'bold', textColor: NAVY_RGB },
          },
        ],
        [{ content: 'BEBAN OPERASIONAL', colSpan: 2, styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } }],
        ...is.operatingExpenses.map((e) => [`   ${e.name} (${e.code})`, formatRupiah(e.amount)]),
        [
          { content: 'Total Beban Operasional', styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } },
          { content: formatRupiah(is.totalBebanOperasional), styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } },
        ],
      ];

      return [
        {
          title: 'Laporan Laba Rugi',
          head: [['Keterangan', 'Jumlah']],
          body,
          foot: [
            [
              'Laba / (Rugi) Bersih',
              formatRupiah(is.labaBersih, { accountingNegative: true }),
            ],
          ],
          columnAlignments: ['left', 'right'],
        },
      ];
    }

    case 'perubahan-modal': {
      const eq = reports.equityStatement;
      return [
        {
          title: 'Laporan Perubahan Modal',
          head: [['Keterangan', 'Jumlah']],
          body: [
            ['Modal Awal / Saldo Kredit Modal Pemilik (3101)', formatRupiah(eq.modalAwal)],
            ['Tambahan Modal (Input Manual)', formatRupiah(eq.tambahanModal)],
            [
              'Laba / (Rugi) Bersih Periode Berjalan',
              formatRupiah(eq.labaBersih, { accountingNegative: true }),
            ],
            [
              'Dikurangi: Prive Pemilik (3102)',
              eq.prive > 0 ? `(${formatRupiah(eq.prive)})` : formatRupiah(0),
            ],
          ],
          foot: [['Modal Akhir', formatRupiah(eq.modalAkhir, { accountingNegative: true })]],
          columnAlignments: ['left', 'right'],
        },
      ];
    }

    case 'neraca': {
      const bs = reports.balanceSheet;
      const statusLine = bs.isBalanced
        ? 'Persamaan Akuntansi: Seimbang (Selisih Rp 0)'
        : `Persamaan Akuntansi: Tidak Seimbang (Selisih ${formatRupiah(bs.difference)})`;

      return [
        {
          title: 'Neraca (Laporan Posisi Keuangan) — Aset',
          statusLine,
          head: [['ASET', 'Jumlah']],
          body: [
            ['Kas (1101)', formatRupiah(bs.kas)],
            ['Bank (1102)', formatRupiah(bs.bank)],
            ['Piutang Usaha (1103)', formatRupiah(bs.piutangUsaha)],
            ['Persediaan Bahan/Barang (1104)', formatRupiah(bs.persediaan)],
            ['Peralatan (1105)', formatRupiah(bs.peralatan)],
            [
              'Akumulasi Penyusutan (1106)',
              bs.akumulasiPenyusutan > 0 ? `(${formatRupiah(bs.akumulasiPenyusutan)})` : formatRupiah(0),
            ],
            ['Peralatan Bersih', formatRupiah(bs.peralatanBersih)],
            ...bs.additionalAssets.map((a) => [
              `${a.name} (${a.code})`,
              formatRupiah(a.amount, { accountingNegative: true }),
            ]),
          ],
          foot: [['TOTAL ASET', formatRupiah(bs.totalAset, { accountingNegative: true })]],
          columnAlignments: ['left', 'right'],
        },
        {
          title: 'Neraca (Laporan Posisi Keuangan) — Utang & Modal',
          head: [['UTANG & MODAL', 'Jumlah']],
          body: [
            [{ content: 'Liabilitas / Utang', colSpan: 2, styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } }],
            ['   Utang Usaha (2101)', formatRupiah(bs.utangUsaha)],
            ['   Utang Lainnya (2102)', formatRupiah(bs.utangLainnya)],
            ...bs.additionalLiabilities.map((l) => [`   ${l.name} (${l.code})`, formatRupiah(l.amount)]),
            [{ content: 'Ekuitas / Modal', colSpan: 2, styles: { fillColor: SLATE_100_RGB, fontStyle: 'bold' } }],
            ['   Modal Akhir (dari Perubahan Modal)', formatRupiah(bs.modalAkhir, { accountingNegative: true })],
          ],
          foot: [
            [
              'TOTAL UTANG + MODAL',
              formatRupiah(bs.totalUtangDanModal, { accountingNegative: true }),
            ],
          ],
          columnAlignments: ['left', 'right'],
        },
      ];
    }

    case 'arus-kas': {
      const cf = reports.cashFlow;
      return [
        {
          title: 'Laporan Arus Kas (Sederhana)',
          head: [['Keterangan Arus Kas', 'Jumlah']],
          body: [
            ['Kas Masuk (Total Debit Akun Kas 1101 + Bank 1102)', formatRupiah(cf.kasMasuk)],
            ['Kas Keluar (Total Kredit Akun Kas 1101 + Bank 1102)', formatRupiah(cf.kasKeluar)],
          ],
          foot: [
            [
              'Kenaikan / (Penurunan) Kas',
              formatRupiah(cf.kenaikanKas, { accountingNegative: true }),
            ],
          ],
          columnAlignments: ['left', 'right'],
        },
        {
          title: 'Rincian Saldo Kas & Bank Saat Ini',
          head: [['Akun Kas / Bank', 'Saldo']],
          body: [
            ['Saldo Kas Tunai (1101)', formatRupiah(cf.saldoKas, { accountingNegative: true })],
            ['Saldo Rekening Bank (1102)', formatRupiah(cf.saldoBank, { accountingNegative: true })],
          ],
          foot: [
            [
              'Total Saldo Kas + Bank',
              formatRupiah(cf.saldoKasDanBank, { accountingNegative: true }),
            ],
          ],
          columnAlignments: ['left', 'right'],
        },
      ];
    }
  }
}

function renderReportPage(
  doc: jsPDF,
  reportType: Exclude<PdfReportType, 'semua'>,
  state: AppState,
  reports: FinancialReports,
  addNewPage: boolean
): void {
  if (addNewPage) {
    doc.addPage();
  }

  const businessName = (state.settings.businessName || 'FAZA').toUpperCase();
  const periodLabel = getPeriodLabel(state);
  const printedLabel = `Dicetak: ${formatDateID(getTodayISO())} · ${reports.filteredEntriesCount} transaksi`;
  const sections = buildPdfSections(reportType, reports);

  // Header Kop
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...NAVY_RGB);
  doc.text(businessName, 14, 16);

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(sections[0].title.replace(/ — .+$/, ''), 14, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`${periodLabel}   |   ${printedLabel}`, 14, 29);

  doc.setDrawColor(...NAVY_RGB);
  doc.setLineWidth(0.7);
  doc.line(14, 32, 196, 32);

  let currentY = 37;

  sections.forEach((sec, idx) => {
    if (sec.statusLine) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...NAVY_RGB);
      doc.text(sec.statusLine, 14, currentY);
      currentY += 5;
    } else if (idx > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(sec.title, 14, currentY);
      currentY += 4;
    }

    const columnStyles: Record<number, { halign: 'left' | 'right' | 'center' }> = {};
    sec.columnAlignments.forEach((align, colIdx) => {
      columnStyles[colIdx] = { halign: align };
    });

    autoTable(doc, {
      startY: currentY,
      head: sec.head,
      body: sec.body,
      foot: sec.foot,
      theme: 'grid',
      margin: { left: 14, right: 14 },
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: 3,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: NAVY_RGB,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      footStyles: {
        fillColor: LIGHT_NAVY_RGB,
        textColor: NAVY_RGB,
        fontStyle: 'bold',
      },
      columnStyles,
      didParseCell: (data) => {
        if (data.section === 'foot' || data.section === 'head') {
          const align = sec.columnAlignments[data.column.index];
          if (align) {
            data.cell.styles.halign = align;
          }
        }
      },
    });

    const lastAutoTable = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable;
    currentY = (lastAutoTable?.finalY ?? currentY + 20) + 10;
  });
}

const REPORT_FILE_SLUGS: Record<PdfReportType, string> = {
  'neraca-saldo': 'Neraca_Saldo',
  'laba-rugi': 'Laba_Rugi',
  'perubahan-modal': 'Perubahan_Modal',
  neraca: 'Neraca',
  'arus-kas': 'Arus_Kas',
  semua: 'Semua_Laporan_Keuangan',
};

export function exportReportToPdf(
  reportType: PdfReportType,
  state: AppState,
  reports: FinancialReports
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  if (reportType === 'semua') {
    const order: Array<Exclude<PdfReportType, 'semua'>> = [
      'neraca-saldo',
      'laba-rugi',
      'perubahan-modal',
      'neraca',
      'arus-kas',
    ];
    order.forEach((type, idx) => {
      renderReportPage(doc, type, state, reports, idx > 0);
    });
  } else {
    renderReportPage(doc, reportType, state, reports, false);
  }

  const safeBusiness = (state.settings.businessName || 'FAZA')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const today = getTodayISO();
  const slug = REPORT_FILE_SLUGS[reportType];
  doc.save(`Laporan_${slug}_${safeBusiness || 'FAZA'}_${today}.pdf`);
}
