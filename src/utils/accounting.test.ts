import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_ACCOUNTS,
  createSampleJournalEntries,
} from '../constants/initialData';
import {
  buildCashInJournalEntry,
  buildCashOutJournalEntry,
  buildPurchaseJournalEntry,
  buildSaleJournalEntry,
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
import { buildPdfSections } from './pdf';

test('website backup serialize and parse preserve full state and validate structure', () => {
  const entries = createSampleJournalEntries('2026-11-01');
  const sampleState = {
    accounts: INITIAL_ACCOUNTS,
    journalEntries: entries,
    purchases: [],
    sales: [],
    cashIns: [],
    cashOuts: [],
    settings: {
      businessName: 'FAZA Sablon & Kemasan',
      period: { dateFrom: '2026-11-01', dateTo: '2026-11-30' },
      tambahanModal: 1500000,
    },
  };

  const json = serializeWebsiteBackup(sampleState);
  const parsed = parseWebsiteBackup(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.state?.settings.businessName, 'FAZA Sablon & Kemasan');
  assert.equal(parsed.state?.settings.tambahanModal, 1500000);
  assert.equal(parsed.summary?.journalEntriesCount, 5);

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
