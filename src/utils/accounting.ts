import { CASH_OUT_CATEGORY_MAP } from '../constants/initialData';
import type {
  Account,
  BusinessDocument,
  CashInRecord,
  CashOutRecord,
  DocumentLineItem,
  DocumentPaymentStatus,
  FinancialReports,
  JournalEntry,
  JournalLine,
  MonthlyChartDatum,
  PeriodFilter,
  PurchasePaymentMethod,
  PurchaseRecord,
  ReportLineItem,
  SalePaymentMethod,
  SaleRecord,
  TrialBalanceRow,
} from '../types/accounting';
import { createId } from './formatters';

export function filterJournalEntriesByPeriod(
  entries: JournalEntry[],
  period: PeriodFilter
): JournalEntry[] {
  const { dateFrom, dateTo } = period;
  return entries.filter((entry) => {
    if (dateFrom && entry.date < dateFrom) return false;
    if (dateTo && entry.date > dateTo) return false;
    return true;
  });
}

export function getEntryTotals(lines: JournalLine[]): {
  totalDebit: number;
  totalCredit: number;
  difference: number;
  isBalanced: boolean;
  hasDebitLine: boolean;
  hasCreditLine: boolean;
  hasInvalidBothSides: boolean;
} {
  let totalDebit = 0;
  let totalCredit = 0;
  let hasDebitLine = false;
  let hasCreditLine = false;
  let hasInvalidBothSides = false;

  for (const line of lines) {
    const d = Math.round(line.debit || 0);
    const c = Math.round(line.credit || 0);
    if (d > 0 && c > 0) {
      hasInvalidBothSides = true;
    }
    if (d > 0) hasDebitLine = true;
    if (c > 0) hasCreditLine = true;
    totalDebit += d;
    totalCredit += c;
  }

  const difference = Math.abs(totalDebit - totalCredit);
  const isBalanced =
    totalDebit > 0 &&
    totalDebit === totalCredit &&
    hasDebitLine &&
    hasCreditLine &&
    !hasInvalidBothSides;

  return {
    totalDebit,
    totalCredit,
    difference,
    isBalanced,
    hasDebitLine,
    hasCreditLine,
    hasInvalidBothSides,
  };
}

export function isJournalEntryBalanced(entry: JournalEntry): boolean {
  const { totalDebit, totalCredit, hasDebitLine, hasCreditLine } = getEntryTotals(entry.lines);
  return entry.lines.length >= 2 && totalDebit === totalCredit && totalDebit > 0 && hasDebitLine && hasCreditLine;
}

const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const [, year, monthStr] = match;
  const idx = Number.parseInt(monthStr, 10) - 1;
  return `${MONTH_NAMES_ID[idx] ?? monthStr} ${year}`;
}

/**
 * Fungsi tunggal pusat perhitungan seluruh laporan keuangan berdasarkan Jurnal Umum.
 * Semua laporan (Neraca Saldo, Laba Rugi, Perubahan Modal, Neraca, Arus Kas, Grafik Dashboard)
 * bersumber langsung dari fungsi ini agar konsisten dan bebas duplikasi logika.
 */
export function computeFinancialReports(
  accounts: Account[],
  journalEntries: JournalEntry[],
  period: PeriodFilter = { dateFrom: '', dateTo: '' },
  tambahanModal = 0
): FinancialReports {
  const filteredEntries = filterJournalEntriesByPeriod(journalEntries, period);
  const sortedAccounts = [...accounts].sort((a, b) => a.code.localeCompare(b.code));
  const accountMap = new Map<string, Account>(sortedAccounts.map((acc) => [acc.code, acc]));

  const rawTotals = new Map<string, { debit: number; credit: number }>();
  for (const acc of sortedAccounts) {
    rawTotals.set(acc.code, { debit: 0, credit: 0 });
  }

  const unbalancedEntryIds: string[] = [];
  const monthlyMap = new Map<string, { penjualan: number; beban: number }>();

  for (const entry of filteredEntries) {
    if (!isJournalEntryBalanced(entry)) {
      unbalancedEntryIds.push(entry.id);
    }

    const monthKey = entry.date.slice(0, 7);
    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, { penjualan: 0, beban: 0 });
    }
    const monthBucket = monthlyMap.get(monthKey)!;

    for (const line of entry.lines) {
      const code = line.accountCode.trim();
      const debit = Math.round(line.debit || 0);
      const credit = Math.round(line.credit || 0);

      const existing = rawTotals.get(code) ?? { debit: 0, credit: 0 };
      existing.debit += debit;
      existing.credit += credit;
      rawTotals.set(code, existing);

      const acc = accountMap.get(code);
      // Grafik bulanan: Penjualan (akun Pendapatan 4xxx, net kredit-debit) & Beban (akun Beban 5xxx/6xxx, net debit-kredit)
      if (acc?.group === 'Pendapatan' || code.startsWith('4')) {
        monthBucket.penjualan += credit - debit;
      } else if (acc?.group === 'Beban' || code.startsWith('5') || code.startsWith('6')) {
        monthBucket.beban += debit - credit;
      }
    }
  }

  // 1. Neraca Saldo (Trial Balance)
  const trialBalanceRows: TrialBalanceRow[] = sortedAccounts.map((acc) => {
    const totals = rawTotals.get(acc.code) ?? { debit: 0, credit: 0 };
    const debit = Math.max(totals.debit - totals.credit, 0);
    const credit = Math.max(totals.credit - totals.debit, 0);
    return {
      code: acc.code,
      name: acc.name,
      group: acc.group,
      normalBalance: acc.normalBalance,
      rawDebit: totals.debit,
      rawCredit: totals.credit,
      debit,
      credit,
    };
  });

  const tbTotalDebit = trialBalanceRows.reduce((sum, r) => sum + r.debit, 0);
  const tbTotalCredit = trialBalanceRows.reduce((sum, r) => sum + r.credit, 0);
  const tbDiff = Math.abs(tbTotalDebit - tbTotalCredit);

  const getNetDebit = (code: string): number => {
    const t = rawTotals.get(code);
    return t ? t.debit - t.credit : 0;
  };
  const getNetCredit = (code: string): number => {
    const t = rawTotals.get(code);
    return t ? t.credit - t.debit : 0;
  };

  // 2. Laba Rugi (Income Statement)
  const penjualan = getNetCredit('4101');
  const pendapatanLain = getNetCredit('4102');
  const additionalRevenueItems: ReportLineItem[] = [];
  for (const acc of sortedAccounts) {
    if (acc.code !== '4101' && acc.code !== '4102' && (acc.group === 'Pendapatan' || acc.code.startsWith('4'))) {
      const amount = getNetCredit(acc.code);
      if (amount !== 0) {
        additionalRevenueItems.push({ code: acc.code, name: acc.name, amount });
      }
    }
  }
  const totalPendapatan =
    penjualan +
    pendapatanLain +
    additionalRevenueItems.reduce((sum, item) => sum + item.amount, 0);

  // HPP: 5101 + akun Beban berawalan 5xxx lainnya
  const hpp = getNetDebit('5101');
  const additionalHppItems: ReportLineItem[] = [];
  for (const acc of sortedAccounts) {
    if (acc.code !== '5101' && acc.code.startsWith('5')) {
      const amount = getNetDebit(acc.code);
      if (amount !== 0) {
        additionalHppItems.push({ code: acc.code, name: acc.name, amount });
      }
    }
  }
  const totalHpp = hpp + additionalHppItems.reduce((sum, item) => sum + item.amount, 0);
  const labaKotor = totalPendapatan - totalHpp;

  // Beban Operasional: HANYA akun 6101..6106 serta akun Beban tambahan 6xxx (atau Beban non-5xxx)
  // PENTING: Jangan pernah memasukkan HPP 5xxx atau akun Pendapatan 4xxx ke sini!
  const operatingExpenses: ReportLineItem[] = [];
  for (const acc of sortedAccounts) {
    const isHppAccount = acc.code.startsWith('5');
    const isRevenueAccount = acc.group === 'Pendapatan' || acc.code.startsWith('4');
    const isOperatingExpense =
      !isHppAccount &&
      !isRevenueAccount &&
      (acc.code.startsWith('6') || acc.group === 'Beban');

    if (isOperatingExpense) {
      operatingExpenses.push({
        code: acc.code,
        name: acc.name,
        amount: getNetDebit(acc.code),
      });
    }
  }
  const totalBebanOperasional = operatingExpenses.reduce((sum, item) => sum + item.amount, 0);
  const labaBersih = labaKotor - totalBebanOperasional;

  // 3. Perubahan Modal (Statement of Changes in Equity)
  let modalAwal = getNetCredit('3101');
  for (const acc of sortedAccounts) {
    if (acc.code !== '3101' && acc.code !== '3102' && acc.group === 'Ekuitas') {
      modalAwal += acc.normalBalance === 'Kredit' ? getNetCredit(acc.code) : -getNetDebit(acc.code);
    }
  }
  const cleanTambahanModal = Math.round(tambahanModal || 0);
  const prive = getNetDebit('3102');
  const modalAkhir = modalAwal + cleanTambahanModal + labaBersih - prive;

  // 4. Neraca (Balance Sheet)
  const kas = getNetDebit('1101');
  const bank = getNetDebit('1102');
  const piutangUsaha = getNetDebit('1103');
  const persediaan = getNetDebit('1104');
  const peralatan = getNetDebit('1105');
  const akumulasiPenyusutan = getNetCredit('1106');
  const peralatanBersih = peralatan - akumulasiPenyusutan;

  const standardAssetCodes = new Set(['1101', '1102', '1103', '1104', '1105', '1106']);
  const additionalAssets: ReportLineItem[] = [];
  for (const acc of sortedAccounts) {
    if (!standardAssetCodes.has(acc.code) && (acc.group === 'Aset' || acc.group === 'Kontra Aset')) {
      const amount = acc.group === 'Kontra Aset' ? -getNetCredit(acc.code) : getNetDebit(acc.code);
      if (amount !== 0) {
        additionalAssets.push({ code: acc.code, name: acc.name, amount });
      }
    }
  }
  const totalAset =
    kas +
    bank +
    piutangUsaha +
    persediaan +
    peralatanBersih +
    additionalAssets.reduce((sum, item) => sum + item.amount, 0);

  const utangUsaha = getNetCredit('2101');
  const utangLainnya = getNetCredit('2102');
  const standardLiabilityCodes = new Set(['2101', '2102']);
  const additionalLiabilities: ReportLineItem[] = [];
  for (const acc of sortedAccounts) {
    if (!standardLiabilityCodes.has(acc.code) && acc.group === 'Liabilitas') {
      const amount = getNetCredit(acc.code);
      if (amount !== 0) {
        additionalLiabilities.push({ code: acc.code, name: acc.name, amount });
      }
    }
  }
  const totalLiabilitas =
    utangUsaha +
    utangLainnya +
    additionalLiabilities.reduce((sum, item) => sum + item.amount, 0);
  const totalUtangDanModal = totalLiabilitas + modalAkhir;
  const bsDiff = totalAset - totalUtangDanModal;

  // 5. Arus Kas (Sederhana)
  const rawKas = rawTotals.get('1101') ?? { debit: 0, credit: 0 };
  const rawBank = rawTotals.get('1102') ?? { debit: 0, credit: 0 };
  const kasMasuk = rawKas.debit + rawBank.debit;
  const kasKeluar = rawKas.credit + rawBank.credit;
  const kenaikanKas = kasMasuk - kasKeluar;

  // 6. Grafik Bulanan
  const monthlyChart: MonthlyChartDatum[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, vals]) => ({
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      penjualan: vals.penjualan,
      beban: vals.beban,
    }));

  return {
    filteredEntriesCount: filteredEntries.length,
    unbalancedEntryIds,
    trialBalance: {
      rows: trialBalanceRows,
      totalDebit: tbTotalDebit,
      totalCredit: tbTotalCredit,
      isBalanced: tbTotalDebit === tbTotalCredit && unbalancedEntryIds.length === 0,
      difference: tbDiff,
    },
    incomeStatement: {
      penjualan,
      pendapatanLain,
      additionalRevenueItems,
      totalPendapatan,
      hpp,
      additionalHppItems,
      totalHpp,
      labaKotor,
      operatingExpenses,
      totalBebanOperasional,
      labaBersih,
    },
    equityStatement: {
      modalAwal,
      tambahanModal: cleanTambahanModal,
      labaBersih,
      prive,
      modalAkhir,
    },
    balanceSheet: {
      kas,
      bank,
      piutangUsaha,
      persediaan,
      peralatan,
      akumulasiPenyusutan,
      peralatanBersih,
      additionalAssets,
      totalAset,
      utangUsaha,
      utangLainnya,
      additionalLiabilities,
      totalLiabilitas,
      modalAkhir,
      totalUtangDanModal,
      isBalanced: bsDiff === 0,
      difference: Math.abs(bsDiff),
    },
    cashFlow: {
      kasMasuk,
      kasKeluar,
      kenaikanKas,
      saldoKas: kas,
      saldoBank: bank,
      saldoKasDanBank: kas + bank,
    },
    monthlyChart,
  };
}

export function getDefaultPurchaseCreditAccount(method: PurchasePaymentMethod): string {
  switch (method) {
    case 'Tunai':
      return '1101';
    case 'Transfer':
      return '1102';
    case 'Kredit':
      return '2101';
  }
}

export function getDefaultSaleDebitAccount(method: SalePaymentMethod): string {
  switch (method) {
    case 'Tunai':
      return '1101';
    case 'Transfer':
      return '1102';
    case 'Piutang':
      return '1103';
  }
}

export function buildPurchaseJournalEntry(record: PurchaseRecord): JournalEntry {
  return {
    id: `ju-purchase-${record.id}`,
    date: record.date,
    voucherNo: record.invoiceNo,
    description: `Pembelian ${record.itemName}${record.supplier ? ` (${record.supplier})` : ''}`,
    linkedSource: { type: 'purchase', id: record.id },
    createdAt: new Date().toISOString(),
    lines: [
      {
        id: createId('jl'),
        accountCode: record.debitAccountCode || '1104',
        debit: Math.round(record.total),
        credit: 0,
      },
      {
        id: createId('jl'),
        accountCode: record.creditAccountCode || getDefaultPurchaseCreditAccount(record.paymentMethod),
        debit: 0,
        credit: Math.round(record.total),
      },
    ],
  };
}

export function buildSaleJournalEntry(record: SaleRecord): JournalEntry {
  return {
    id: `ju-sale-${record.id}`,
    date: record.date,
    voucherNo: record.noteNo,
    description: `Penjualan ${record.productName}${record.customer ? ` (${record.customer})` : ''}`,
    linkedSource: { type: 'sale', id: record.id },
    createdAt: new Date().toISOString(),
    lines: [
      {
        id: createId('jl'),
        accountCode: record.debitAccountCode || getDefaultSaleDebitAccount(record.paymentMethod),
        debit: Math.round(record.total),
        credit: 0,
      },
      {
        id: createId('jl'),
        accountCode: record.creditAccountCode || '4101',
        debit: 0,
        credit: Math.round(record.total),
      },
    ],
  };
}

export function buildCashInJournalEntry(record: CashInRecord): JournalEntry {
  const lines: JournalLine[] = [];
  const cash = Math.round(record.cashAmount || 0);
  const transfer = Math.round(record.transferAmount || 0);
  const total = cash + transfer;

  if (cash > 0) {
    lines.push({ id: createId('jl'), accountCode: '1101', debit: cash, credit: 0 });
  }
  if (transfer > 0) {
    lines.push({ id: createId('jl'), accountCode: '1102', debit: transfer, credit: 0 });
  }
  if (total > 0) {
    lines.push({
      id: createId('jl'),
      accountCode: record.counterAccountCode || '4101',
      debit: 0,
      credit: total,
    });
  }

  return {
    id: `ju-cashin-${record.id}`,
    date: record.date,
    voucherNo: record.voucherNo,
    description: `${record.description}${record.source ? ` — ${record.source}` : ''}`,
    linkedSource: { type: 'cash_in', id: record.id },
    createdAt: new Date().toISOString(),
    lines,
  };
}

export function buildCashOutJournalEntry(record: CashOutRecord): JournalEntry {
  const lines: JournalLine[] = [];
  const cash = Math.round(record.cashAmount || 0);
  const transfer = Math.round(record.transferAmount || 0);
  const total = cash + transfer;
  const counterCode = record.counterAccountCode || CASH_OUT_CATEGORY_MAP[record.category] || '6105';

  if (total > 0) {
    lines.push({
      id: createId('jl'),
      accountCode: counterCode,
      debit: total,
      credit: 0,
    });
  }
  if (cash > 0) {
    lines.push({ id: createId('jl'), accountCode: '1101', debit: 0, credit: cash });
  }
  if (transfer > 0) {
    lines.push({ id: createId('jl'), accountCode: '1102', debit: 0, credit: transfer });
  }

  return {
    id: `ju-cashout-${record.id}`,
    date: record.date,
    voucherNo: record.voucherNo,
    description: `${record.description} (${record.category})`,
    linkedSource: { type: 'cash_out', id: record.id },
    createdAt: new Date().toISOString(),
    lines,
  };
}

export function computeDocumentTotals(params: {
  items: Array<Pick<DocumentLineItem, 'qty' | 'unitPrice'>>;
  discount: number;
  taxPercent: number;
  paymentStatus: DocumentPaymentStatus;
  paidAmountInput: number;
}): {
  subtotal: number;
  discount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  remainingAmount: number;
} {
  const subtotal = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.round((item.qty || 0) * (item.unitPrice || 0))),
    0
  );
  const cleanDiscount = Math.min(subtotal, Math.max(0, Math.round(params.discount || 0)));
  const afterDiscount = Math.max(0, subtotal - cleanDiscount);
  const cleanTaxPercent = Math.max(0, Number(params.taxPercent) || 0);
  const taxAmount = Math.round((afterDiscount * cleanTaxPercent) / 100);
  const grandTotal = afterDiscount + taxAmount;

  let paidAmount = 0;
  if (params.paymentStatus === 'Lunas') {
    paidAmount = grandTotal;
  } else if (params.paymentStatus === 'Sebagian') {
    paidAmount = Math.min(grandTotal, Math.max(0, Math.round(params.paidAmountInput || 0)));
  }

  const remainingAmount = Math.max(0, grandTotal - paidAmount);

  return {
    subtotal,
    discount: cleanDiscount,
    taxAmount,
    grandTotal,
    paidAmount,
    remainingAmount,
  };
}

export function buildDocumentJournalEntry(doc: BusinessDocument): JournalEntry {
  const lines: JournalLine[] = [];
  const total = Math.max(0, Math.round(doc.grandTotal || 0));
  const paid =
    doc.paymentStatus === 'Lunas'
      ? total
      : doc.paymentStatus === 'Belum Lunas'
        ? 0
        : Math.min(total, Math.max(0, Math.round(doc.paidAmount || 0)));
  const remaining = Math.max(0, total - paid);
  const cashOrBankCode = doc.paymentChannel === 'Transfer' ? '1102' : '1101';

  if (total > 0) {
    if (doc.flow === 'penjualan') {
      if (paid > 0) {
        lines.push({ id: createId('jl'), accountCode: cashOrBankCode, debit: paid, credit: 0 });
      }
      if (remaining > 0) {
        lines.push({
          id: createId('jl'),
          accountCode: doc.receivablePayableAccountCode || '1103',
          debit: remaining,
          credit: 0,
        });
      }
      lines.push({
        id: createId('jl'),
        accountCode: doc.primaryAccountCode || '4101',
        debit: 0,
        credit: total,
      });
    } else {
      lines.push({
        id: createId('jl'),
        accountCode: doc.primaryAccountCode || '1104',
        debit: total,
        credit: 0,
      });
      if (paid > 0) {
        lines.push({ id: createId('jl'), accountCode: cashOrBankCode, debit: 0, credit: paid });
      }
      if (remaining > 0) {
        lines.push({
          id: createId('jl'),
          accountCode: doc.receivablePayableAccountCode || '2101',
          debit: 0,
          credit: remaining,
        });
      }
    }
  }

  const kindLabel = doc.kind === 'invoice' ? 'Invoice' : doc.flow === 'pembelian' ? 'Faktur Pembelian' : 'Faktur Penjualan';

  return {
    id: `ju-doc-${doc.id}`,
    date: doc.date,
    voucherNo: doc.docNo,
    description: `${kindLabel}${doc.partyName ? ` — ${doc.partyName}` : ''}`,
    linkedSource: { type: 'document', id: doc.id },
    createdAt: new Date().toISOString(),
    lines,
  };
}
