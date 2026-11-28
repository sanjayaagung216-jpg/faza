import { jsPDF } from 'jspdf';
import autoTable, { type RowInput } from 'jspdf-autotable';
import type {
  AppSettings,
  AppState,
  BusinessDocument,
  FinancialReports,
  PurchaseRecord,
  SaleRecord,
} from '../types/accounting';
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

export function getDocumentHeadingLabel(docData: Pick<BusinessDocument, 'kind' | 'flow'>): string {
  if (docData.kind === 'invoice') {
    return docData.flow === 'pembelian' ? 'INVOICE PEMBELIAN' : 'INVOICE';
  }
  return docData.flow === 'pembelian' ? 'FAKTUR PEMBELIAN' : 'FAKTUR PENJUALAN';
}

export function saleRecordToDocument(sale: SaleRecord): BusinessDocument {
  const isPaid = sale.paymentMethod !== 'Piutang';
  return {
    id: `sale-${sale.id}`,
    kind: 'faktur',
    flow: 'penjualan',
    docNo: sale.noteNo,
    date: sale.date,
    dueDate: '',
    partyName: sale.customer || 'Pelanggan Umum',
    partyContact: '',
    items: [
      {
        id: `${sale.id}-item-1`,
        description: sale.productName,
        qty: sale.qty,
        unit: 'pcs',
        unitPrice: sale.unitPrice,
        total: sale.total,
      },
    ],
    subtotal: sale.total,
    discount: 0,
    taxPercent: 0,
    taxAmount: 0,
    grandTotal: sale.total,
    paidAmount: isPaid ? sale.total : 0,
    remainingAmount: isPaid ? 0 : sale.total,
    paymentStatus: isPaid ? 'Lunas' : 'Belum Lunas',
    paymentChannel: sale.paymentMethod === 'Transfer' ? 'Transfer' : 'Tunai',
    notes: `Cara bayar: ${sale.paymentMethod}`,
    autoJournal: sale.autoJournal,
    primaryAccountCode: sale.creditAccountCode,
    receivablePayableAccountCode: sale.debitAccountCode,
    createdAt: sale.date,
  };
}

export function purchaseRecordToDocument(purchase: PurchaseRecord): BusinessDocument {
  const isPaid = purchase.paymentMethod !== 'Kredit';
  return {
    id: `purchase-${purchase.id}`,
    kind: 'faktur',
    flow: 'pembelian',
    docNo: purchase.invoiceNo,
    date: purchase.date,
    dueDate: '',
    partyName: purchase.supplier || 'Supplier',
    partyContact: '',
    items: [
      {
        id: `${purchase.id}-item-1`,
        description: purchase.itemName,
        qty: purchase.qty,
        unit: 'pcs',
        unitPrice: purchase.unitPrice,
        total: purchase.total,
      },
    ],
    subtotal: purchase.total,
    discount: 0,
    taxPercent: 0,
    taxAmount: 0,
    grandTotal: purchase.total,
    paidAmount: isPaid ? purchase.total : 0,
    remainingAmount: isPaid ? 0 : purchase.total,
    paymentStatus: isPaid ? 'Lunas' : 'Belum Lunas',
    paymentChannel: purchase.paymentMethod === 'Transfer' ? 'Transfer' : 'Tunai',
    notes: `Cara bayar: ${purchase.paymentMethod}`,
    autoJournal: purchase.autoJournal,
    primaryAccountCode: purchase.debitAccountCode,
    receivablePayableAccountCode: purchase.creditAccountCode,
    createdAt: purchase.date,
  };
}

export function createDocumentPdf(docData: BusinessDocument, settings: AppSettings): jsPDF {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const businessName = (settings.businessName || 'FAZA').toUpperCase();
  const docTitle = getDocumentHeadingLabel(docData);

  // Header Kop Usaha (kiri)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(...NAVY_RGB);
  pdf.text(businessName, 14, 18);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  let leftY = 23.5;
  if (settings.businessAddress) {
    const addrLines = pdf.splitTextToSize(settings.businessAddress, 95) as string[];
    pdf.text(addrLines, 14, leftY);
    leftY += addrLines.length * 4;
  }
  if (settings.businessPhone) {
    pdf.text(`Telp/WA: ${settings.businessPhone}`, 14, leftY);
    leftY += 4.5;
  }

  // Judul Dokumen (kanan)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(...NAVY_RGB);
  pdf.text(docTitle, 196, 18, { align: 'right' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`No: ${docData.docNo}`, 196, 25, { align: 'right' });
  pdf.text(`Tanggal: ${formatDateID(docData.date)}`, 196, 30, { align: 'right' });
  if (docData.dueDate) {
    pdf.text(`Jatuh Tempo: ${formatDateID(docData.dueDate)}`, 196, 35, { align: 'right' });
  }

  const dividerY = Math.max(leftY + 3, docData.dueDate ? 40 : 35);
  pdf.setDrawColor(...NAVY_RGB);
  pdf.setLineWidth(0.7);
  pdf.line(14, dividerY, 196, dividerY);

  // Pihak Terkait & Status
  const infoY = dividerY + 7;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text(docData.flow === 'pembelian' ? 'DARI SUPPLIER:' : 'KEPADA YTH:', 14, infoY);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text(docData.partyName || '-', 14, infoY + 5);

  let partyEndY = infoY + 9.5;
  if (docData.partyContact) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    const contactLines = pdf.splitTextToSize(docData.partyContact, 105) as string[];
    pdf.text(contactLines, 14, partyEndY);
    partyEndY += contactLines.length * 4;
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text('STATUS PEMBAYARAN:', 196, infoY, { align: 'right' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...NAVY_RGB);
  pdf.text(docData.paymentStatus.toUpperCase(), 196, infoY + 5, { align: 'right' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Metode: ${docData.paymentChannel}`, 196, infoY + 9.5, { align: 'right' });

  // Tabel Item
  const tableStartY = Math.max(partyEndY + 5, infoY + 15);
  autoTable(pdf, {
    startY: tableStartY,
    head: [['No', 'Uraian Barang / Jasa', 'Qty', 'Satuan', 'Harga Satuan (Rp)', 'Jumlah (Rp)']],
    body: docData.items.map((item, idx) => [
      String(idx + 1),
      item.description,
      formatNumberID(item.qty),
      item.unit || 'pcs',
      formatNumberID(item.unitPrice),
      formatNumberID(item.total),
    ]),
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
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'left' },
      2: { halign: 'right', cellWidth: 16 },
      3: { halign: 'center', cellWidth: 20 },
      4: { halign: 'right', cellWidth: 34 },
      5: { halign: 'right', cellWidth: 34 },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index === 0 || data.column.index === 3) data.cell.styles.halign = 'center';
        if (data.column.index === 2 || data.column.index >= 4) data.cell.styles.halign = 'right';
      }
    },
  });

  const lastAutoTable = (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable;
  let afterTableY = (lastAutoTable?.finalY ?? tableStartY + 25) + 7;

  // Guard overflow before summary & notes block
  if (afterTableY + 34 > 282) {
    pdf.addPage();
    afterTableY = 20;
  }

  // Ringkasan Total (kanan) & Catatan/Rekening (kiri)
  const summaryRows: Array<[string, string, boolean?]> = [
    ['Subtotal', formatRupiah(docData.subtotal)],
  ];
  if (docData.discount > 0) {
    summaryRows.push(['Diskon', `-${formatRupiah(docData.discount)}`]);
  }
  if (docData.taxAmount > 0) {
    summaryRows.push([`PPN (${docData.taxPercent}%)`, formatRupiah(docData.taxAmount)]);
  }
  summaryRows.push(['Total Tagihan', formatRupiah(docData.grandTotal), true]);
  if (docData.paidAmount > 0 && docData.paidAmount < docData.grandTotal) {
    summaryRows.push(['Dibayar / DP', formatRupiah(docData.paidAmount)]);
    summaryRows.push(['Sisa Tagihan', formatRupiah(docData.remainingAmount), true]);
  }

  let rightY = afterTableY;
  for (const [label, value, bold] of summaryRows) {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(bold ? 10 : 9);
    pdf.setTextColor(...(bold ? NAVY_RGB : ([51, 65, 85] as [number, number, number])));
    pdf.text(label, 128, rightY);
    pdf.text(value, 196, rightY, { align: 'right' });
    rightY += bold ? 6 : 5;
  }

  let leftNoteY = afterTableY;
  if (docData.flow === 'penjualan' && settings.bankAccountInfo) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('REKENING PEMBAYARAN:', 14, leftNoteY);
    leftNoteY += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(15, 23, 42);
    const bankLines = pdf.splitTextToSize(settings.bankAccountInfo, 98) as string[];
    pdf.text(bankLines, 14, leftNoteY);
    leftNoteY += bankLines.length * 4 + 3;
  }
  if (docData.notes) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('CATATAN:', 14, leftNoteY);
    leftNoteY += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(15, 23, 42);
    const noteLines = pdf.splitTextToSize(docData.notes, 98) as string[];
    pdf.text(noteLines, 14, leftNoteY);
    leftNoteY += noteLines.length * 4;
  }

  // Blok Tanda Tangan dengan overflow guard halaman A4
  let sigY = Math.max(rightY, leftNoteY) + 14;
  if (sigY + 26 > 282) {
    pdf.addPage();
    sigY = 24;
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  pdf.text(docData.flow === 'pembelian' ? 'Supplier / Penjual,' : 'Penerima / Pelanggan,', 40, sigY, {
    align: 'center',
  });
  pdf.text('Hormat Kami,', 166, sigY, { align: 'center' });

  pdf.setDrawColor(148, 163, 184);
  pdf.line(18, sigY + 18, 62, sigY + 18);
  pdf.line(144, sigY + 18, 188, sigY + 18);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(15, 23, 42);
  pdf.text(docData.partyName || '____________________', 40, sigY + 23, { align: 'center' });
  pdf.setTextColor(...NAVY_RGB);
  pdf.text(settings.businessName || 'FAZA', 166, sigY + 23, { align: 'center' });

  return pdf;
}

export function exportDocumentToPdf(docData: BusinessDocument, settings: AppSettings): void {
  const pdf = createDocumentPdf(docData, settings);
  const safeDocNo = (docData.docNo || 'Dokumen').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const safeBusiness = (settings.businessName || 'FAZA')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const prefix = docData.kind === 'invoice' ? 'Invoice' : 'Faktur';
  pdf.save(`${prefix}_${safeDocNo}_${safeBusiness || 'FAZA'}.pdf`);
}

export function createDocumentListPdf(
  documents: BusinessDocument[],
  settings: AppSettings,
  filterLabel = 'Semua Invoice & Faktur'
): jsPDF {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const businessName = (settings.businessName || 'FAZA').toUpperCase();
  const printedLabel = `Dicetak: ${formatDateID(getTodayISO())} · ${documents.length} dokumen`;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(...NAVY_RGB);
  pdf.text(businessName, 14, 15);

  pdf.setFontSize(15);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Rekapitulasi Invoice & Faktur', 14, 22);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`${filterLabel}   |   ${printedLabel}`, 14, 28);

  pdf.setDrawColor(...NAVY_RGB);
  pdf.setLineWidth(0.7);
  pdf.line(14, 31, 283, 31);

  const totalGrand = documents.reduce((sum, d) => sum + d.grandTotal, 0);
  const totalRemaining = documents.reduce((sum, d) => sum + d.remainingAmount, 0);

  autoTable(pdf, {
    startY: 36,
    head: [
      [
        'No',
        'Tanggal',
        'Jatuh Tempo',
        'No. Dokumen',
        'Jenis',
        'Pelanggan / Supplier',
        'Status',
        'Total (Rp)',
        'Sisa (Rp)',
      ],
    ],
    body: documents.map((d, idx) => {
      const kindLabel =
        d.kind === 'invoice'
          ? 'Invoice'
          : d.flow === 'pembelian'
            ? 'Faktur Beli'
            : 'Faktur Jual';
      return [
        String(idx + 1),
        formatDateID(d.date),
        d.dueDate ? formatDateID(d.dueDate) : '-',
        d.docNo,
        kindLabel,
        d.partyName || '-',
        d.paymentStatus,
        formatNumberID(d.grandTotal),
        formatNumberID(d.remainingAmount),
      ];
    }),
    foot: [
      ['', '', '', '', '', 'TOTAL', '', formatRupiah(totalGrand), formatRupiah(totalRemaining)],
    ],
    theme: 'grid',
    margin: { left: 14, right: 14 },
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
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
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', cellWidth: 23 },
      2: { halign: 'left', cellWidth: 23 },
      3: { halign: 'left', cellWidth: 28 },
      4: { halign: 'left', cellWidth: 24 },
      5: { halign: 'left' },
      6: { halign: 'left', cellWidth: 25 },
      7: { halign: 'right', cellWidth: 34 },
      8: { halign: 'right', cellWidth: 34 },
    },
    didParseCell: (data) => {
      if (data.section === 'head' || data.section === 'foot') {
        if (data.column.index === 0) data.cell.styles.halign = 'center';
        if (data.column.index >= 7) data.cell.styles.halign = 'right';
      }
    },
  });

  return pdf;
}

export function exportDocumentListToPdf(
  documents: BusinessDocument[],
  settings: AppSettings,
  filterLabel?: string
): void {
  const pdf = createDocumentListPdf(documents, settings, filterLabel);
  const safeBusiness = (settings.businessName || 'FAZA')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const today = getTodayISO();
  pdf.save(`Rekap_Invoice_Faktur_${safeBusiness || 'FAZA'}_${today}.pdf`);
}
