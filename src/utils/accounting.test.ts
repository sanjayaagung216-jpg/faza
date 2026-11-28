import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_ACCOUNTS,
  createSampleJournalEntries,
} from '../constants/initialData';
import {
  buildCashInJournalEntry,
  buildCashOutJournalEntry,
  buildDocumentJournalEntry,
  buildPurchaseJournalEntry,
  buildSaleJournalEntry,
  computeDocumentTotals,
  computeFinancialReports,
  getEntryTotals,
} from './accounting';
import { formatDateID, formatRupiah } from './formatters';

test('formatters produce Indonesian Rupiah and dd/mm/yyyy formats', () => {
  assert.equal(formatRupiah(1234567), 'Rp 1.234.567');
  assert.equal(formatRupiah(-500000, { accountingNegative: true }), '(Rp 500.000)');
  assert.equal(formatDateID('2026-11-27'), '27/11/2026');
});

test('acceptance test: 5 sample transactions produce exact expected reports', () => {
  const entries = createSampleJournalEntries('2026-11-01');
  const reports = computeFinancialReports(INITIAL_ACCOUNTS, entries, { dateFrom: '', dateTo: '' }, 0);

  // Neraca Saldo seimbang
  assert.equal(reports.trialBalance.isBalanced, true);
  assert.equal(reports.trialBalance.difference, 0);

  // Neraca
  assert.equal(reports.balanceSheet.kas, 52000000);
  assert.equal(reports.balanceSheet.persediaan, 3000000);
  assert.equal(reports.balanceSheet.totalAset, 55000000);
  assert.equal(reports.balanceSheet.modalAkhir, 55000000);
  assert.equal(reports.balanceSheet.totalUtangDanModal, 55000000);
  assert.equal(reports.balanceSheet.isBalanced, true);

  // Laba Rugi (pastikan HPP 5101 tidak terhitung dua kali di beban operasional)
  assert.equal(reports.incomeStatement.penjualan, 12000000);
  assert.equal(reports.incomeStatement.hpp, 5000000);
  assert.equal(reports.incomeStatement.labaKotor, 7000000);
  assert.equal(reports.incomeStatement.totalBebanOperasional, 2000000);
  assert.equal(reports.incomeStatement.labaBersih, 5000000);

  // Perubahan Modal
  assert.equal(reports.equityStatement.modalAwal, 50000000);
  assert.equal(reports.equityStatement.modalAkhir, 55000000);

  // Arus Kas
  assert.equal(reports.cashFlow.kasMasuk, 62000000);
  assert.equal(reports.cashFlow.kasKeluar, 10000000);
  assert.equal(reports.cashFlow.kenaikanKas, 52000000);
  assert.equal(reports.cashFlow.saldoKas, 52000000);
});

test('period filter, custom 5xxx/6xxx accounts, contra asset, prive, and tambahanModal', () => {
  const accounts = [
    ...INITIAL_ACCOUNTS,
    { code: '5102', name: 'HPP Tenaga Sablon', group: 'Beban' as const, normalBalance: 'Debit' as const },
    { code: '6107', name: 'Beban Internet', group: 'Beban' as const, normalBalance: 'Debit' as const },
  ];

  const entries = [
    ...createSampleJournalEntries('2026-11-01'),
    {
      id: 'extra-1',
      date: '2026-11-20',
      voucherNo: 'JU-006',
      description: 'Beli peralatan & penyusutan + prive + beban internet + HPP sablon',
      createdAt: '2026-11-20T00:00:00Z',
      lines: [
        { id: 'l1', accountCode: '1105', debit: 10000000, credit: 0 },
        { id: 'l2', accountCode: '2101', debit: 0, credit: 10000000 },
        { id: 'l3', accountCode: '6106', debit: 1000000, credit: 0 },
        { id: 'l4', accountCode: '1106', debit: 0, credit: 1000000 },
        { id: 'l5', accountCode: '3102', debit: 500000, credit: 0 },
        { id: 'l6', accountCode: '1101', debit: 0, credit: 500000 },
        { id: 'l7', accountCode: '5102', debit: 1500000, credit: 0 },
        { id: 'l8', accountCode: '1101', debit: 0, credit: 1500000 },
        { id: 'l9', accountCode: '6107', debit: 300000, credit: 0 },
        { id: 'l10', accountCode: '1101', debit: 0, credit: 300000 },
      ],
    },
  ];

  const fullReports = computeFinancialReports(accounts, entries, { dateFrom: '', dateTo: '' }, 0);
  assert.equal(fullReports.incomeStatement.totalHpp, 6500000); // 5jt + 1.5jt
  assert.equal(fullReports.incomeStatement.labaKotor, 5500000); // 12jt - 6.5jt
  assert.equal(fullReports.incomeStatement.totalBebanOperasional, 3300000); // 2jt + 1jt + 300rb
  assert.equal(fullReports.incomeStatement.labaBersih, 2200000);
  assert.equal(fullReports.equityStatement.modalAkhir, 51700000); // 50jt + 0 + 2.2jt - 500rb
  assert.equal(fullReports.balanceSheet.peralatanBersih, 9000000); // 10jt - 1jt
  assert.equal(fullReports.balanceSheet.utangUsaha, 10000000);
  assert.equal(fullReports.balanceSheet.isBalanced, true);

  // Manual tambahanModal increases modalAkhir in Perubahan Modal
  const withTambahan = computeFinancialReports(accounts, entries, { dateFrom: '', dateTo: '' }, 2000000);
  assert.equal(withTambahan.equityStatement.modalAkhir, 53700000); // 50jt + 2jt + 2.2jt - 500rb

  // Filter hanya tanggal 2026-11-01 s/d 2026-11-15
  const filtered = computeFinancialReports(accounts, entries, { dateFrom: '2026-11-01', dateTo: '2026-11-15' }, 0);
  assert.equal(filtered.filteredEntriesCount, 5);
  assert.equal(filtered.balanceSheet.kas, 52000000);
});

test('sub-ledger auto journal builders produce balanced entries', () => {
  const purchaseEntry = buildPurchaseJournalEntry({
    id: 'p1',
    date: '2026-11-02',
    invoiceNo: 'PB-001',
    itemName: 'Kaos Polos',
    supplier: 'CV Tekstil',
    qty: 100,
    unitPrice: 35000,
    total: 3500000,
    paymentMethod: 'Kredit',
    autoJournal: true,
    debitAccountCode: '1104',
    creditAccountCode: '2101',
  });
  assert.equal(getEntryTotals(purchaseEntry.lines).isBalanced, true);
  assert.equal(purchaseEntry.lines[1].accountCode, '2101');

  const saleEntry = buildSaleJournalEntry({
    id: 's1',
    date: '2026-11-03',
    noteNo: 'PJ-001',
    productName: 'Sablon Kaos Custom',
    customer: 'Komunitas Maju',
    qty: 50,
    unitPrice: 75000,
    total: 3750000,
    paymentMethod: 'Transfer',
    autoJournal: true,
    debitAccountCode: '1102',
    creditAccountCode: '4101',
  });
  assert.equal(getEntryTotals(saleEntry.lines).isBalanced, true);
  assert.equal(saleEntry.lines[0].accountCode, '1102');

  const cashInEntry = buildCashInJournalEntry({
    id: 'km1',
    date: '2026-11-04',
    voucherNo: 'KM-001',
    description: 'Pelunasan invoice',
    source: 'Toko Jaya',
    cashAmount: 500000,
    transferAmount: 1500000,
    total: 2000000,
    autoJournal: true,
    counterAccountCode: '1103',
  });
  assert.equal(getEntryTotals(cashInEntry.lines).isBalanced, true);
  assert.equal(cashInEntry.lines.length, 3);

  const cashOutEntry = buildCashOutJournalEntry({
    id: 'kk1',
    date: '2026-11-05',
    voucherNo: 'KK-001',
    description: 'Bayar token listrik',
    category: 'Listrik & Air',
    cashAmount: 300000,
    transferAmount: 200000,
    total: 500000,
    autoJournal: true,
    counterAccountCode: '6102',
  });
  assert.equal(getEntryTotals(cashOutEntry.lines).isBalanced, true);
  assert.equal(cashOutEntry.lines[0].accountCode, '6102');
});

import { parseWebsiteBackup, serializeWebsiteBackup } from './backup';
import { buildPdfSections, createDocumentListPdf, createDocumentPdf } from './pdf';

test('website backup serialize and parse preserve full state and validate structure', () => {
  const entries = createSampleJournalEntries('2026-11-01');
  const sampleState = {
    accounts: INITIAL_ACCOUNTS,
    journalEntries: entries,
    purchases: [],
    sales: [],
    cashIns: [],
    cashOuts: [],
    documents: [
      {
        id: 'doc-1',
        kind: 'invoice' as const,
        flow: 'penjualan' as const,
        docNo: 'INV-001',
        date: '2026-11-27',
        dueDate: '2026-12-04',
        partyName: 'UMKM Kopi Nusantara',
        partyContact: '0812-3456-7890',
        items: [
          {
            id: 'i-1',
            description: 'Standing Pouch Kraft 14x22',
            qty: 500,
            unit: 'pcs',
            unitPrice: 1500,
            total: 750000,
          },
        ],
        subtotal: 750000,
        discount: 50000,
        taxPercent: 0,
        taxAmount: 0,
        grandTotal: 700000,
        paidAmount: 0,
        remainingAmount: 700000,
        paymentStatus: 'Belum Lunas' as const,
        paymentChannel: 'Transfer' as const,
        notes: 'Mohon transfer sebelum jatuh tempo',
        autoJournal: true,
        primaryAccountCode: '4101',
        receivablePayableAccountCode: '1103',
        createdAt: '2026-11-27T00:00:00Z',
      },
    ],
    settings: {
      businessName: 'FAZA Sablon & Kemasan',
      businessAddress: 'Jl. Percetakan No. 18',
      businessPhone: '0812-0000-1111',
      bankAccountInfo: 'BCA 1234567890 a.n. FAZA',
      period: { dateFrom: '2026-11-01', dateTo: '2026-11-30' },
      tambahanModal: 1500000,
    },
  };

  const json = serializeWebsiteBackup(sampleState);
  const parsed = parseWebsiteBackup(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.state?.settings.businessName, 'FAZA Sablon & Kemasan');
  assert.equal(parsed.state?.settings.businessAddress, 'Jl. Percetakan No. 18');
  assert.equal(parsed.state?.settings.tambahanModal, 1500000);
  assert.equal(parsed.summary?.journalEntriesCount, 5);
  assert.equal(parsed.summary?.documentsCount, 1);

  const invalid = parseWebsiteBackup('{"foo": "bar"}');
  assert.equal(invalid.ok, false);
});

test('PDF section builder generates structured sections for all 5 reports', () => {
  const entries = createSampleJournalEntries('2026-11-01');
  const reports = computeFinancialReports(INITIAL_ACCOUNTS, entries, { dateFrom: '', dateTo: '' }, 0);

  const tb = buildPdfSections('neraca-saldo', reports);
  assert.equal((tb[0].foot?.[0] as string[])?.[2], 'Rp 62.000.000');

  const lr = buildPdfSections('laba-rugi', reports);
  assert.equal((lr[0].foot?.[0] as string[])?.[1], 'Rp 5.000.000');

  const pm = buildPdfSections('perubahan-modal', reports);
  assert.equal((pm[0].foot?.[0] as string[])?.[1], 'Rp 55.000.000');

  const nr = buildPdfSections('neraca', reports);
  assert.equal(nr.length, 2);
  assert.equal((nr[0].foot?.[0] as string[])?.[1], 'Rp 55.000.000');
  assert.equal((nr[1].foot?.[0] as string[])?.[1], 'Rp 55.000.000');

  const ak = buildPdfSections('arus-kas', reports);
  assert.equal(ak.length, 2);
  assert.equal((ak[0].foot?.[0] as string[])?.[1], 'Rp 52.000.000');
});

test('invoice & faktur totals and auto-journal entries balance across statuses', () => {
  const totalsPartial = computeDocumentTotals({
    items: [
      { qty: 500, unitPrice: 1500 }, // 750.000
      { qty: 200, unitPrice: 2000 }, // 400.000 -> subtotal 1.150.000
    ],
    discount: 50000, // 1.100.000
    taxPercent: 11, // 121.000 -> grandTotal 1.221.000
    paymentStatus: 'Sebagian',
    paidAmountInput: 500000,
  });

  assert.equal(totalsPartial.subtotal, 1150000);
  assert.equal(totalsPartial.taxAmount, 121000);
  assert.equal(totalsPartial.grandTotal, 1221000);
  assert.equal(totalsPartial.paidAmount, 500000);
  assert.equal(totalsPartial.remainingAmount, 721000);

  const partialEntry = buildDocumentJournalEntry({
    id: 'doc-dp',
    kind: 'invoice',
    flow: 'penjualan',
    docNo: 'INV-001',
    date: '2026-11-27',
    dueDate: '2026-12-04',
    partyName: 'UMKM Kopi',
    partyContact: '',
    items: [],
    ...totalsPartial,
    taxPercent: 11,
    paymentStatus: 'Sebagian',
    paymentChannel: 'Transfer',
    notes: '',
    autoJournal: true,
    primaryAccountCode: '4101',
    receivablePayableAccountCode: '1103',
    createdAt: '2026-11-27T00:00:00Z',
  });

  const dpCheck = getEntryTotals(partialEntry.lines);
  assert.equal(dpCheck.isBalanced, true);
  assert.equal(dpCheck.totalDebit, 1221000);
  assert.equal(dpCheck.totalCredit, 1221000);
  assert.equal(partialEntry.lines.find((l) => l.accountCode === '1102')?.debit, 500000);
  assert.equal(partialEntry.lines.find((l) => l.accountCode === '1103')?.debit, 721000);

  const purchaseFakturEntry = buildDocumentJournalEntry({
    id: 'doc-fkt-beli',
    kind: 'faktur',
    flow: 'pembelian',
    docNo: 'FKT-001',
    date: '2026-11-27',
    dueDate: '',
    partyName: 'CV Kertas Jaya',
    partyContact: '',
    items: [],
    subtotal: 2000000,
    discount: 0,
    taxPercent: 0,
    taxAmount: 0,
    grandTotal: 2000000,
    paidAmount: 0,
    remainingAmount: 2000000,
    paymentStatus: 'Belum Lunas',
    paymentChannel: 'Tunai',
    notes: '',
    autoJournal: true,
    primaryAccountCode: '1104',
    receivablePayableAccountCode: '2101',
    createdAt: '2026-11-27T00:00:00Z',
  });

  const fktCheck = getEntryTotals(purchaseFakturEntry.lines);
  assert.equal(fktCheck.isBalanced, true);
  assert.equal(purchaseFakturEntry.lines.find((l) => l.accountCode === '1104')?.debit, 2000000);
  assert.equal(purchaseFakturEntry.lines.find((l) => l.accountCode === '2101')?.credit, 2000000);
});

test('invoice, faktur, and recap PDF generators produce valid PDF binaries including multi-page overflow', () => {
  const settings = {
    businessName: 'FAZA Sablon & Kemasan',
    businessAddress: 'Jl. Percetakan Raya No. 18, Bandung',
    businessPhone: '0812-3456-7890',
    bankAccountInfo: 'BCA 1234567890 a.n. FAZA Sablon',
    period: { dateFrom: '', dateTo: '' },
    tambahanModal: 0,
  };

  const manyItems = Array.from({ length: 32 }, (_, idx) => ({
    id: `item-${idx + 1}`,
    description: `Cetak Kemasan Standing Pouch Varian ${idx + 1}`,
    qty: 100,
    unit: 'pcs',
    unitPrice: 1500,
    total: 150000,
  }));

  const invoiceDoc = {
    id: 'doc-pdf-1',
    kind: 'invoice' as const,
    flow: 'penjualan' as const,
    docNo: 'INV-009',
    date: '2026-11-27',
    dueDate: '2026-12-07',
    partyName: 'UMKM Kopi Nusantara',
    partyContact: 'Jl. Braga No. 5',
    items: manyItems,
    subtotal: 4800000,
    discount: 100000,
    taxPercent: 11,
    taxAmount: 517000,
    grandTotal: 5217000,
    paidAmount: 2000000,
    remainingAmount: 3217000,
    paymentStatus: 'Sebagian' as const,
    paymentChannel: 'Transfer' as const,
    notes: 'DP 2 juta sudah diterima via transfer.',
    autoJournal: true,
    primaryAccountCode: '4101',
    receivablePayableAccountCode: '1103',
    createdAt: '2026-11-27T00:00:00Z',
  };

  const singlePdf = createDocumentPdf(invoiceDoc, settings);
  assert.ok(singlePdf.getNumberOfPages() >= 2);
  const singleBytes = new Uint8Array(singlePdf.output('arraybuffer'));
  const singleHeader = new TextDecoder().decode(singleBytes.slice(0, 5));
  assert.equal(singleHeader, '%PDF-');

  const recapPdf = createDocumentListPdf([invoiceDoc], settings, 'Daftar Invoice · Sebagian');
  assert.ok(recapPdf.getNumberOfPages() >= 1);
  const recapBytes = new Uint8Array(recapPdf.output('arraybuffer'));
  const recapHeader = new TextDecoder().decode(recapBytes.slice(0, 5));
  assert.equal(recapHeader, '%PDF-');
});
