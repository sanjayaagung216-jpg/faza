export type AccountGroup =
  | 'Aset'
  | 'Kontra Aset'
  | 'Liabilitas'
  | 'Ekuitas'
  | 'Pendapatan'
  | 'Beban';

export type NormalBalance = 'Debit' | 'Kredit';

export interface Account {
  code: string;
  name: string;
  group: AccountGroup;
  normalBalance: NormalBalance;
}

export interface JournalLine {
  id: string;
  accountCode: string;
  debit: number;
  credit: number;
}

export type LinkedSourceType = 'purchase' | 'sale' | 'cash_in' | 'cash_out' | 'document';

export interface LinkedSource {
  type: LinkedSourceType;
  id: string;
}

export interface JournalEntry {
  id: string;
  date: string; // ISO YYYY-MM-DD
  voucherNo: string;
  description: string;
  lines: JournalLine[];
  linkedSource?: LinkedSource;
  createdAt: string;
}

export type PurchasePaymentMethod = 'Tunai' | 'Transfer' | 'Kredit';

export interface PurchaseRecord {
  id: string;
  date: string;
  invoiceNo: string;
  itemName: string;
  supplier: string;
  qty: number;
  unitPrice: number;
  total: number;
  paymentMethod: PurchasePaymentMethod;
  autoJournal: boolean;
  debitAccountCode: string;
  creditAccountCode: string;
}

export type SalePaymentMethod = 'Tunai' | 'Transfer' | 'Piutang';

export interface SaleRecord {
  id: string;
  date: string;
  noteNo: string;
  productName: string;
  customer: string;
  qty: number;
  unitPrice: number;
  total: number;
  paymentMethod: SalePaymentMethod;
  autoJournal: boolean;
  debitAccountCode: string;
  creditAccountCode: string;
}

export interface CashInRecord {
  id: string;
  date: string;
  voucherNo: string;
  description: string;
  source: string;
  cashAmount: number;
  transferAmount: number;
  total: number;
  autoJournal: boolean;
  counterAccountCode: string;
}

export type CashOutCategory =
  | 'Gaji'
  | 'Listrik & Air'
  | 'Sewa'
  | 'Transportasi'
  | 'Operasional Lainnya'
  | 'Prive'
  | 'Bayar Utang'
  | 'Beli Peralatan';

export interface CashOutRecord {
  id: string;
  date: string;
  voucherNo: string;
  description: string;
  category: CashOutCategory;
  cashAmount: number;
  transferAmount: number;
  total: number;
  autoJournal: boolean;
  counterAccountCode: string;
}

export type DocumentKind = 'invoice' | 'faktur';
export type DocumentFlow = 'penjualan' | 'pembelian';
export type DocumentPaymentStatus = 'Belum Lunas' | 'Sebagian' | 'Lunas';
export type DocumentPaymentChannel = 'Tunai' | 'Transfer';

export interface DocumentLineItem {
  id: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export interface BusinessDocument {
  id: string;
  kind: DocumentKind;
  flow: DocumentFlow;
  docNo: string;
  date: string;
  dueDate: string;
  partyName: string;
  partyContact: string;
  items: DocumentLineItem[];
  subtotal: number;
  discount: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: DocumentPaymentStatus;
  paymentChannel: DocumentPaymentChannel;
  notes: string;
  autoJournal: boolean;
  primaryAccountCode: string;
  receivablePayableAccountCode: string;
  createdAt: string;
}

export interface PeriodFilter {
  dateFrom: string; // ISO YYYY-MM-DD or ''
  dateTo: string;   // ISO YYYY-MM-DD or ''
}

export interface AppSettings {
  businessName: string;
  businessAddress?: string;
  businessPhone?: string;
  bankAccountInfo?: string;
  period: PeriodFilter;
  tambahanModal: number;
}

export interface AppState {
  accounts: Account[];
  journalEntries: JournalEntry[];
  purchases: PurchaseRecord[];
  sales: SaleRecord[];
  cashIns: CashInRecord[];
  cashOuts: CashOutRecord[];
  documents: BusinessDocument[];
  settings: AppSettings;
}

export type PageId =
  | 'dashboard'
  | 'petunjuk'
  | 'daftar-akun'
  | 'jurnal-umum'
  | 'pembelian'
  | 'penjualan'
  | 'kas-masuk'
  | 'kas-keluar'
  | 'invoice-faktur'
  | 'neraca-saldo'
  | 'laba-rugi'
  | 'perubahan-modal'
  | 'neraca'
  | 'arus-kas'
  | 'pengaturan';

export interface TrialBalanceRow {
  code: string;
  name: string;
  group: AccountGroup;
  normalBalance: NormalBalance;
  rawDebit: number;
  rawCredit: number;
  debit: number;
  credit: number;
}

export interface TrialBalanceReport {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  difference: number;
}

export interface ReportLineItem {
  code: string;
  name: string;
  amount: number;
}

export interface IncomeStatementReport {
  penjualan: number;
  pendapatanLain: number;
  additionalRevenueItems: ReportLineItem[];
  totalPendapatan: number;
  hpp: number;
  additionalHppItems: ReportLineItem[];
  totalHpp: number;
  labaKotor: number;
  operatingExpenses: ReportLineItem[];
  totalBebanOperasional: number;
  labaBersih: number;
}

export interface EquityStatementReport {
  modalAwal: number;
  tambahanModal: number;
  labaBersih: number;
  prive: number;
  modalAkhir: number;
}

export interface BalanceSheetReport {
  kas: number;
  bank: number;
  piutangUsaha: number;
  persediaan: number;
  peralatan: number;
  akumulasiPenyusutan: number;
  peralatanBersih: number;
  additionalAssets: ReportLineItem[];
  totalAset: number;
  utangUsaha: number;
  utangLainnya: number;
  additionalLiabilities: ReportLineItem[];
  totalLiabilitas: number;
  modalAkhir: number;
  totalUtangDanModal: number;
  isBalanced: boolean;
  difference: number;
}

export interface CashFlowReport {
  kasMasuk: number;
  kasKeluar: number;
  kenaikanKas: number;
  saldoKas: number;
  saldoBank: number;
  saldoKasDanBank: number;
}

export interface MonthlyChartDatum {
  monthKey: string;
  monthLabel: string;
  penjualan: number;
  beban: number;
}

export interface FinancialReports {
  filteredEntriesCount: number;
  unbalancedEntryIds: string[];
  trialBalance: TrialBalanceReport;
  incomeStatement: IncomeStatementReport;
  equityStatement: EquityStatementReport;
  balanceSheet: BalanceSheetReport;
  cashFlow: CashFlowReport;
  monthlyChart: MonthlyChartDatum[];
}
