import * as XLSX from 'xlsx';
import {
  CASH_OUT_CATEGORY_MAP,
  INITIAL_ACCOUNTS,
  PETUNJUK_ITEMS,
} from '../constants/initialData';
import type {
  Account,
  AccountGroup,
  AppState,
  BusinessDocument,
  CashInRecord,
  CashOutCategory,
  CashOutRecord,
  DocumentFlow,
  DocumentKind,
  DocumentPaymentChannel,
  DocumentPaymentStatus,
  FinancialReports,
  JournalEntry,
  JournalLine,
  NormalBalance,
  PurchasePaymentMethod,
  PurchaseRecord,
  SalePaymentMethod,
  SaleRecord,
} from '../types/accounting';
import {
  createId,
  formatDateID,
  parseFlexibleDateToISO,
  sanitizeInt,
} from './formatters';

export function exportWorkbookToExcel(
  state: AppState,
  reports: FinancialReports
): void {
  const wb = XLSX.utils.book_new();
  const accountMap = new Map(state.accounts.map((a) => [a.code, a]));

  // 1. Petunjuk
  const petunjukRows = PETUNJUK_ITEMS.map((item, idx) => ({
    No: idx + 1,
    Judul: item.title,
    Petunjuk: item.body,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(petunjukRows), 'Petunjuk');

  // 2. Daftar Akun
  const akunRows = [...state.accounts]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((acc) => ({
      'Kode Akun': acc.code,
      'Nama Akun': acc.name,
      Kelompok: acc.group,
      'Saldo Normal': acc.normalBalance,
    }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(akunRows), 'Daftar Akun');

  // 3. Jurnal Umum
  const jurnalRows: Array<Record<string, string | number>> = [];
  const sortedEntries = [...state.journalEntries].sort((a, b) => a.date.localeCompare(b.date));
  for (const entry of sortedEntries) {
    for (const line of entry.lines) {
      const acc = accountMap.get(line.accountCode);
      jurnalRows.push({
        Tanggal: formatDateID(entry.date),
        'No. Bukti': entry.voucherNo,
        Keterangan: entry.description,
        'Kode Akun': line.accountCode,
        'Nama Akun': acc ? acc.name : '-',
        'Debit (Rp)': Math.round(line.debit),
        'Kredit (Rp)': Math.round(line.credit),
      });
    }
  }
  const juSheet = XLSX.utils.json_to_sheet(
    jurnalRows.length > 0
      ? jurnalRows
      : [
          {
            Tanggal: '',
            'No. Bukti': '',
            Keterangan: '',
            'Kode Akun': '',
            'Nama Akun': '',
            'Debit (Rp)': 0,
            'Kredit (Rp)': 0,
          },
        ]
  );
  XLSX.utils.book_append_sheet(wb, juSheet, 'Jurnal Umum');

  // 4. Pembelian
  const pembelianRows = state.purchases.map((p) => ({
    Tanggal: formatDateID(p.date),
    'No. Faktur': p.invoiceNo,
    'Nama Barang': p.itemName,
    Supplier: p.supplier,
    Qty: p.qty,
    'Harga Satuan (Rp)': p.unitPrice,
    'Total (Rp)': p.total,
    'Cara Bayar': p.paymentMethod,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      pembelianRows.length > 0
        ? pembelianRows
        : [
            {
              Tanggal: '',
              'No. Faktur': '',
              'Nama Barang': '',
              Supplier: '',
              Qty: 0,
              'Harga Satuan (Rp)': 0,
              'Total (Rp)': 0,
              'Cara Bayar': '',
            },
          ]
    ),
    'Pembelian'
  );

  // 5. Penjualan
  const penjualanRows = state.sales.map((s) => ({
    Tanggal: formatDateID(s.date),
    'No. Nota': s.noteNo,
    'Nama Produk': s.productName,
    Pelanggan: s.customer,
    Qty: s.qty,
    'Harga Satuan (Rp)': s.unitPrice,
    'Total (Rp)': s.total,
    'Cara Bayar': s.paymentMethod,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      penjualanRows.length > 0
        ? penjualanRows
        : [
            {
              Tanggal: '',
              'No. Nota': '',
              'Nama Produk': '',
              Pelanggan: '',
              Qty: 0,
              'Harga Satuan (Rp)': 0,
              'Total (Rp)': 0,
              'Cara Bayar': '',
            },
          ]
    ),
    'Penjualan'
  );

  // 6. Kas Masuk
  const kasMasukRows = state.cashIns.map((c) => ({
    Tanggal: formatDateID(c.date),
    'No. Bukti': c.voucherNo,
    Keterangan: c.description,
    Sumber: c.source,
    'Tunai (Rp)': c.cashAmount,
    'Transfer (Rp)': c.transferAmount,
    'Total (Rp)': c.total,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      kasMasukRows.length > 0
        ? kasMasukRows
        : [
            {
              Tanggal: '',
              'No. Bukti': '',
              Keterangan: '',
              Sumber: '',
              'Tunai (Rp)': 0,
              'Transfer (Rp)': 0,
              'Total (Rp)': 0,
            },
          ]
    ),
    'Kas Masuk'
  );

  // 7. Kas Keluar
  const kasKeluarRows = state.cashOuts.map((c) => ({
    Tanggal: formatDateID(c.date),
    'No. Bukti': c.voucherNo,
    Keterangan: c.description,
    Kategori: c.category,
    'Tunai (Rp)': c.cashAmount,
    'Transfer (Rp)': c.transferAmount,
    'Total (Rp)': c.total,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      kasKeluarRows.length > 0
        ? kasKeluarRows
        : [
            {
              Tanggal: '',
              'No. Bukti': '',
              Keterangan: '',
              Kategori: '',
              'Tunai (Rp)': 0,
              'Transfer (Rp)': 0,
              'Total (Rp)': 0,
            },
          ]
    ),
    'Kas Keluar'
  );

  // 8. Neraca Saldo
  const neracaSaldoRows = [
    ...reports.trialBalance.rows.map((r) => ({
      'Kode Akun': r.code,
      'Nama Akun': r.name,
      Debit: r.debit,
      Kredit: r.credit,
    })),
    {
      'Kode Akun': '',
      'Nama Akun': 'TOTAL',
      Debit: reports.trialBalance.totalDebit,
      Kredit: reports.trialBalance.totalCredit,
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(neracaSaldoRows), 'Neraca Saldo');

  // 9. Laba Rugi
  const is = reports.incomeStatement;
  const labaRugiRows: Array<{ Keterangan: string; Jumlah: number }> = [
    { Keterangan: 'Penjualan (4101)', Jumlah: is.penjualan },
    { Keterangan: 'Pendapatan Lain-lain (4102)', Jumlah: is.pendapatanLain },
    ...is.additionalRevenueItems.map((i) => ({
      Keterangan: `${i.name} (${i.code})`,
      Jumlah: i.amount,
    })),
    { Keterangan: 'Total Pendapatan', Jumlah: is.totalPendapatan },
    { Keterangan: 'Harga Pokok Penjualan (5101)', Jumlah: is.hpp },
    ...is.additionalHppItems.map((i) => ({
      Keterangan: `${i.name} (${i.code})`,
      Jumlah: i.amount,
    })),
    { Keterangan: 'Laba Kotor', Jumlah: is.labaKotor },
    ...is.operatingExpenses.map((e) => ({
      Keterangan: `${e.name} (${e.code})`,
      Jumlah: e.amount,
    })),
    { Keterangan: 'Total Beban Operasional', Jumlah: is.totalBebanOperasional },
    { Keterangan: 'Laba / (Rugi) Bersih', Jumlah: is.labaBersih },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(labaRugiRows), 'Laba Rugi');

  // 10. Perubahan Modal
  const eq = reports.equityStatement;
  const perubahanModalRows = [
    { Keterangan: 'Modal Awal (3101)', Jumlah: eq.modalAwal },
    { Keterangan: 'Tambahan Modal (Manual)', Jumlah: eq.tambahanModal },
    { Keterangan: 'Laba / (Rugi) Bersih', Jumlah: eq.labaBersih },
    { Keterangan: 'Prive (3102)', Jumlah: eq.prive },
    { Keterangan: 'Modal Akhir', Jumlah: eq.modalAkhir },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(perubahanModalRows), 'Perubahan Modal');

  // 11. Neraca
  const bs = reports.balanceSheet;
  const neracaRows: Array<{ Kelompok: string; Keterangan: string; Jumlah: number }> = [
    { Kelompok: 'ASET', Keterangan: 'Kas (1101)', Jumlah: bs.kas },
    { Kelompok: 'ASET', Keterangan: 'Bank (1102)', Jumlah: bs.bank },
    { Kelompok: 'ASET', Keterangan: 'Piutang Usaha (1103)', Jumlah: bs.piutangUsaha },
    { Kelompok: 'ASET', Keterangan: 'Persediaan Bahan/Barang (1104)', Jumlah: bs.persediaan },
    { Kelompok: 'ASET', Keterangan: 'Peralatan (1105)', Jumlah: bs.peralatan },
    { Kelompok: 'ASET', Keterangan: 'Akumulasi Penyusutan (1106)', Jumlah: -bs.akumulasiPenyusutan },
    { Kelompok: 'ASET', Keterangan: 'Peralatan Bersih', Jumlah: bs.peralatanBersih },
    ...bs.additionalAssets.map((a) => ({
      Kelompok: 'ASET',
      Keterangan: `${a.name} (${a.code})`,
      Jumlah: a.amount,
    })),
    { Kelompok: 'ASET', Keterangan: 'TOTAL ASET', Jumlah: bs.totalAset },
    { Kelompok: 'UTANG + MODAL', Keterangan: 'Utang Usaha (2101)', Jumlah: bs.utangUsaha },
    { Kelompok: 'UTANG + MODAL', Keterangan: 'Utang Lainnya (2102)', Jumlah: bs.utangLainnya },
    ...bs.additionalLiabilities.map((l) => ({
      Kelompok: 'UTANG + MODAL',
      Keterangan: `${l.name} (${l.code})`,
      Jumlah: l.amount,
    })),
    { Kelompok: 'UTANG + MODAL', Keterangan: 'Modal Akhir', Jumlah: bs.modalAkhir },
    { Kelompok: 'UTANG + MODAL', Keterangan: 'TOTAL UTANG + MODAL', Jumlah: bs.totalUtangDanModal },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(neracaRows), 'Neraca');

  // 12. Arus Kas
  const cf = reports.cashFlow;
  const arusKasRows = [
    { Keterangan: 'Kas Masuk (Debit 1101 + 1102)', Jumlah: cf.kasMasuk },
    { Keterangan: 'Kas Keluar (Kredit 1101 + 1102)', Jumlah: cf.kasKeluar },
    { Keterangan: 'Kenaikan / (Penurunan) Kas', Jumlah: cf.kenaikanKas },
    { Keterangan: 'Saldo Kas (1101)', Jumlah: cf.saldoKas },
    { Keterangan: 'Saldo Bank (1102)', Jumlah: cf.saldoBank },
    { Keterangan: 'Total Saldo Kas + Bank', Jumlah: cf.saldoKasDanBank },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(arusKasRows), 'Arus Kas');

  // 13. Invoice & Faktur
  const documentRows = (state.documents ?? []).map((doc) => ({
    Tanggal: formatDateID(doc.date),
    'Jatuh Tempo': doc.dueDate ? formatDateID(doc.dueDate) : '',
    'No. Dokumen': doc.docNo,
    Jenis: doc.kind === 'invoice' ? 'Invoice' : 'Faktur',
    Arus: doc.flow === 'pembelian' ? 'Pembelian' : 'Penjualan',
    'Pelanggan / Supplier': doc.partyName,
    Kontak: doc.partyContact,
    'Subtotal (Rp)': doc.subtotal,
    'Diskon (Rp)': doc.discount,
    'PPN (%)': doc.taxPercent,
    'PPN (Rp)': doc.taxAmount,
    'Total (Rp)': doc.grandTotal,
    'Dibayar (Rp)': doc.paidAmount,
    'Sisa (Rp)': doc.remainingAmount,
    Status: doc.paymentStatus,
    Metode: doc.paymentChannel,
    'Rincian Item': doc.items.map((i) => `${i.description} (${i.qty} ${i.unit} x ${i.unitPrice})`).join('; '),
    Catatan: doc.notes,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      documentRows.length > 0
        ? documentRows
        : [
            {
              Tanggal: '',
              'Jatuh Tempo': '',
              'No. Dokumen': '',
              Jenis: '',
              Arus: '',
              'Pelanggan / Supplier': '',
              Kontak: '',
              'Subtotal (Rp)': 0,
              'Diskon (Rp)': 0,
              'PPN (%)': 0,
              'PPN (Rp)': 0,
              'Total (Rp)': 0,
              'Dibayar (Rp)': 0,
              'Sisa (Rp)': 0,
              Status: '',
              Metode: '',
              'Rincian Item': '',
              Catatan: '',
            },
          ]
    ),
    'Invoice & Faktur'
  );

  const safeBusiness = (state.settings.businessName || 'FAZA')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Pembukuan_${safeBusiness || 'FAZA'}_${today}.xlsx`);
}

function getColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const foundKey = keys.find(
      (k) => k.trim().toLowerCase() === candidate.trim().toLowerCase()
    );
    if (foundKey !== undefined) {
      return row[foundKey];
    }
  }
  return undefined;
}

export async function importJurnalUmumFromExcel(
  file: File,
  accounts: Account[]
): Promise<{ entries: JournalEntry[]; warnings: string[] }> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const sheetName =
    wb.SheetNames.find((name) => name.trim().toLowerCase() === 'jurnal umum') ||
    wb.SheetNames[0];

  if (!sheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error(`Sheet "${sheetName}" kosong.`);
  }

  const validAccountCodes = new Set(accounts.map((a) => a.code));
  const warnings: string[] = [];
  const grouped = new Map<
    string,
    { date: string; voucherNo: string; description: string; lines: JournalLine[] }
  >();

  let rowIdx = 0;
  for (const row of rawRows) {
    rowIdx += 1;
    const rawCode = String(
      getColumnValue(row, ['Kode Akun', 'Kode', 'Account Code', 'kode_akun']) ?? ''
    ).trim();
    const debit = sanitizeInt(getColumnValue(row, ['Debit (Rp)', 'Debit', 'debit']));
    const credit = sanitizeInt(getColumnValue(row, ['Kredit (Rp)', 'Kredit', 'Credit', 'kredit']));

    if (!rawCode && debit === 0 && credit === 0) {
      continue;
    }
    if (!rawCode) {
      warnings.push(`Baris ${rowIdx}: Kode Akun kosong, dilewati.`);
      continue;
    }
    if (!validAccountCodes.has(rawCode)) {
      warnings.push(`Baris ${rowIdx}: Kode Akun "${rawCode}" tidak ditemukan di Daftar Akun (tetap diimpor).`);
    }

    const rawDate = getColumnValue(row, ['Tanggal', 'Date', 'tanggal']);
    let isoDate: string;
    if (typeof rawDate === 'number') {
      const parsed = XLSX.SSF.parse_date_code(rawDate);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        isoDate = `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
      } else {
        isoDate = parseFlexibleDateToISO(String(rawDate));
      }
    } else {
      isoDate = parseFlexibleDateToISO(String(rawDate ?? ''));
    }

    const voucherNo = String(
      getColumnValue(row, ['No. Bukti', 'No Bukti', 'Voucher', 'Bukti']) ?? ''
    ).trim() || `IMP-${String(rowIdx).padStart(3, '0')}`;

    const description = String(
      getColumnValue(row, ['Keterangan', 'Uraian', 'Description']) ?? ''
    ).trim() || 'Transaksi Impor Excel';

    const groupKey = `${isoDate}__${voucherNo}`;
    if (!grouped.has(groupKey)) {
      grouped.set(groupKey, {
        date: isoDate,
        voucherNo,
        description,
        lines: [],
      });
    }

    grouped.get(groupKey)!.lines.push({
      id: createId('jl'),
      accountCode: rawCode,
      debit,
      credit,
    });
  }

  const entries: JournalEntry[] = Array.from(grouped.values()).map((grp) => ({
    id: createId('ju'),
    date: grp.date,
    voucherNo: grp.voucherNo,
    description: grp.description,
    lines: grp.lines,
    createdAt: new Date().toISOString(),
  }));

  return { entries, warnings };
}

function parseExcelDateCell(rawDate: unknown): string {
  if (typeof rawDate === 'number') {
    const parsed = XLSX.SSF.parse_date_code(rawDate);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  return parseFlexibleDateToISO(String(rawDate ?? ''));
}

function findSheetByName(wb: XLSX.WorkBook, target: string): XLSX.WorkSheet | undefined {
  const matched = wb.SheetNames.find((n) => n.trim().toLowerCase() === target.toLowerCase());
  return matched ? wb.Sheets[matched] : undefined;
}

export async function importFullWorkbookFromExcel(
  file: File,
  currentState: AppState
): Promise<{ nextState: AppState; summaryText: string }> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  // 1. Daftar Akun
  let nextAccounts = currentState.accounts;
  const akunSheet = findSheetByName(wb, 'Daftar Akun');
  if (akunSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(akunSheet, { defval: '' });
    const parsedAccounts: Account[] = [];
    for (const row of rows) {
      const code = String(getColumnValue(row, ['Kode Akun', 'Kode']) ?? '').trim();
      const name = String(getColumnValue(row, ['Nama Akun', 'Nama']) ?? '').trim();
      if (!code || !name) continue;
      const group = (String(getColumnValue(row, ['Kelompok']) ?? 'Beban').trim() ||
        'Beban') as AccountGroup;
      const normalBalance = (String(getColumnValue(row, ['Saldo Normal']) ?? 'Debit').trim() ===
      'Kredit'
        ? 'Kredit'
        : 'Debit') as NormalBalance;
      parsedAccounts.push({ code, name, group, normalBalance });
    }
    if (parsedAccounts.length > 0) {
      nextAccounts = parsedAccounts;
    }
  } else if (nextAccounts.length === 0) {
    nextAccounts = INITIAL_ACCOUNTS;
  }

  // 2. Jurnal Umum
  const juSheet = findSheetByName(wb, 'Jurnal Umum');
  if (!juSheet) {
    throw new Error('Sheet "Jurnal Umum" tidak ditemukan di berkas Excel ini.');
  }
  const { entries: nextJournalEntries } = await importJurnalUmumFromExcel(file, nextAccounts);

  // 3. Pembelian
  const nextPurchases: PurchaseRecord[] = [];
  const pbSheet = findSheetByName(wb, 'Pembelian');
  if (pbSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(pbSheet, { defval: '' });
    for (const row of rows) {
      const itemName = String(getColumnValue(row, ['Nama Barang']) ?? '').trim();
      const total = sanitizeInt(getColumnValue(row, ['Total (Rp)', 'Total']));
      if (!itemName && total === 0) continue;
      const methodRaw = String(getColumnValue(row, ['Cara Bayar']) ?? 'Tunai').trim();
      const paymentMethod: PurchasePaymentMethod =
        methodRaw === 'Transfer' || methodRaw === 'Kredit' ? methodRaw : 'Tunai';
      nextPurchases.push({
        id: createId('pb'),
        date: parseExcelDateCell(getColumnValue(row, ['Tanggal'])),
        invoiceNo: String(getColumnValue(row, ['No. Faktur']) ?? '').trim() || 'PB-IMP',
        itemName,
        supplier: String(getColumnValue(row, ['Supplier']) ?? '').trim(),
        qty: Math.max(1, sanitizeInt(getColumnValue(row, ['Qty']))),
        unitPrice: sanitizeInt(getColumnValue(row, ['Harga Satuan (Rp)', 'Harga Satuan'])),
        total,
        paymentMethod,
        autoJournal: true,
        debitAccountCode: '1104',
        creditAccountCode:
          paymentMethod === 'Transfer' ? '1102' : paymentMethod === 'Kredit' ? '2101' : '1101',
      });
    }
  }

  // 4. Penjualan
  const nextSales: SaleRecord[] = [];
  const pjSheet = findSheetByName(wb, 'Penjualan');
  if (pjSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(pjSheet, { defval: '' });
    for (const row of rows) {
      const productName = String(getColumnValue(row, ['Nama Produk']) ?? '').trim();
      const total = sanitizeInt(getColumnValue(row, ['Total (Rp)', 'Total']));
      if (!productName && total === 0) continue;
      const methodRaw = String(getColumnValue(row, ['Cara Bayar']) ?? 'Tunai').trim();
      const paymentMethod: SalePaymentMethod =
        methodRaw === 'Transfer' || methodRaw === 'Piutang' ? methodRaw : 'Tunai';
      nextSales.push({
        id: createId('pj'),
        date: parseExcelDateCell(getColumnValue(row, ['Tanggal'])),
        noteNo: String(getColumnValue(row, ['No. Nota']) ?? '').trim() || 'PJ-IMP',
        productName,
        customer: String(getColumnValue(row, ['Pelanggan']) ?? '').trim(),
        qty: Math.max(1, sanitizeInt(getColumnValue(row, ['Qty']))),
        unitPrice: sanitizeInt(getColumnValue(row, ['Harga Satuan (Rp)', 'Harga Satuan'])),
        total,
        paymentMethod,
        autoJournal: true,
        debitAccountCode:
          paymentMethod === 'Transfer' ? '1102' : paymentMethod === 'Piutang' ? '1103' : '1101',
        creditAccountCode: '4101',
      });
    }
  }

  // 5. Kas Masuk
  const nextCashIns: CashInRecord[] = [];
  const kmSheet = findSheetByName(wb, 'Kas Masuk');
  if (kmSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(kmSheet, { defval: '' });
    for (const row of rows) {
      const description = String(getColumnValue(row, ['Keterangan']) ?? '').trim();
      const cashAmount = sanitizeInt(getColumnValue(row, ['Tunai (Rp)', 'Tunai']));
      const transferAmount = sanitizeInt(getColumnValue(row, ['Transfer (Rp)', 'Transfer']));
      const total = cashAmount + transferAmount;
      if (!description && total === 0) continue;
      nextCashIns.push({
        id: createId('km'),
        date: parseExcelDateCell(getColumnValue(row, ['Tanggal'])),
        voucherNo: String(getColumnValue(row, ['No. Bukti']) ?? '').trim() || 'KM-IMP',
        description,
        source: String(getColumnValue(row, ['Sumber']) ?? '').trim(),
        cashAmount,
        transferAmount,
        total,
        autoJournal: true,
        counterAccountCode: '4101',
      });
    }
  }

  // 6. Kas Keluar
  const nextCashOuts: CashOutRecord[] = [];
  const kkSheet = findSheetByName(wb, 'Kas Keluar');
  if (kkSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(kkSheet, { defval: '' });
    for (const row of rows) {
      const description = String(getColumnValue(row, ['Keterangan']) ?? '').trim();
      const cashAmount = sanitizeInt(getColumnValue(row, ['Tunai (Rp)', 'Tunai']));
      const transferAmount = sanitizeInt(getColumnValue(row, ['Transfer (Rp)', 'Transfer']));
      const total = cashAmount + transferAmount;
      if (!description && total === 0) continue;
      const catRaw = String(getColumnValue(row, ['Kategori']) ?? 'Operasional Lainnya').trim();
      const category: CashOutCategory =
        catRaw in CASH_OUT_CATEGORY_MAP
          ? (catRaw as CashOutCategory)
          : 'Operasional Lainnya';
      nextCashOuts.push({
        id: createId('kk'),
        date: parseExcelDateCell(getColumnValue(row, ['Tanggal'])),
        voucherNo: String(getColumnValue(row, ['No. Bukti']) ?? '').trim() || 'KK-IMP',
        description,
        category,
        cashAmount,
        transferAmount,
        total,
        autoJournal: true,
        counterAccountCode: CASH_OUT_CATEGORY_MAP[category],
      });
    }
  }

  // 7. Invoice & Faktur
  const nextDocuments: BusinessDocument[] = [];
  const docSheet = findSheetByName(wb, 'Invoice & Faktur');
  if (docSheet) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(docSheet, { defval: '' });
    for (const row of rows) {
      const docNo = String(getColumnValue(row, ['No. Dokumen', 'No Dokumen']) ?? '').trim();
      const grandTotal = sanitizeInt(getColumnValue(row, ['Total (Rp)', 'Total']));
      if (!docNo && grandTotal === 0) continue;

      const kindRaw = String(getColumnValue(row, ['Jenis']) ?? 'Invoice').trim().toLowerCase();
      const kind: DocumentKind = kindRaw === 'faktur' ? 'faktur' : 'invoice';
      const flowRaw = String(getColumnValue(row, ['Arus']) ?? 'Penjualan').trim().toLowerCase();
      const flow: DocumentFlow = flowRaw === 'pembelian' ? 'pembelian' : 'penjualan';
      const statusRaw = String(getColumnValue(row, ['Status']) ?? 'Belum Lunas').trim();
      const paymentStatus: DocumentPaymentStatus =
        statusRaw === 'Lunas' || statusRaw === 'Sebagian' ? statusRaw : 'Belum Lunas';
      const channelRaw = String(getColumnValue(row, ['Metode']) ?? 'Transfer').trim();
      const paymentChannel: DocumentPaymentChannel = channelRaw === 'Tunai' ? 'Tunai' : 'Transfer';
      const subtotal = sanitizeInt(getColumnValue(row, ['Subtotal (Rp)', 'Subtotal'])) || grandTotal;
      const discount = sanitizeInt(getColumnValue(row, ['Diskon (Rp)', 'Diskon']));
      const taxPercent = sanitizeInt(getColumnValue(row, ['PPN (%)', 'PPN']));
      const taxAmount = sanitizeInt(getColumnValue(row, ['PPN (Rp)']));
      const paidAmount = sanitizeInt(getColumnValue(row, ['Dibayar (Rp)', 'Dibayar']));
      const remainingAmount = Math.max(0, grandTotal - paidAmount);
      const itemSummary = String(getColumnValue(row, ['Rincian Item']) ?? '').trim();

      nextDocuments.push({
        id: createId('doc'),
        kind,
        flow,
        docNo: docNo || (kind === 'invoice' ? 'INV-IMP' : 'FKT-IMP'),
        date: parseExcelDateCell(getColumnValue(row, ['Tanggal'])),
        dueDate: String(getColumnValue(row, ['Jatuh Tempo']) ?? '').trim()
          ? parseExcelDateCell(getColumnValue(row, ['Jatuh Tempo']))
          : '',
        partyName: String(getColumnValue(row, ['Pelanggan / Supplier']) ?? '').trim(),
        partyContact: String(getColumnValue(row, ['Kontak']) ?? '').trim(),
        items: [
          {
            id: createId('dli'),
            description: itemSummary || 'Item Dokumen Impor',
            qty: 1,
            unit: 'paket',
            unitPrice: subtotal,
            total: subtotal,
          },
        ],
        subtotal,
        discount,
        taxPercent,
        taxAmount,
        grandTotal,
        paidAmount,
        remainingAmount,
        paymentStatus,
        paymentChannel,
        notes: String(getColumnValue(row, ['Catatan']) ?? '').trim(),
        autoJournal: false,
        primaryAccountCode: flow === 'pembelian' ? '1104' : '4101',
        receivablePayableAccountCode: flow === 'pembelian' ? '2101' : '1103',
        createdAt: new Date().toISOString(),
      });
    }
  }

  const nextState: AppState = {
    accounts: nextAccounts,
    journalEntries: nextJournalEntries,
    purchases: nextPurchases,
    sales: nextSales,
    cashIns: nextCashIns,
    cashOuts: nextCashOuts,
    documents: nextDocuments,
    settings: currentState.settings,
  };

  const summaryText = `${nextAccounts.length} akun, ${nextJournalEntries.length} jurnal umum, ${nextPurchases.length} pembelian, ${nextSales.length} penjualan, ${nextCashIns.length} kas masuk, ${nextCashOuts.length} kas keluar, ${nextDocuments.length} invoice/faktur`;

  return { nextState, summaryText };
}

