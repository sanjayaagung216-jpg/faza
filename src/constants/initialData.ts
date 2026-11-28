import type {
  Account,
  AppSettings,
  AppState,
  CashOutCategory,
  JournalEntry,
} from '../types/accounting';

export const INITIAL_ACCOUNTS: Account[] = [
  { code: '1101', name: 'Kas', group: 'Aset', normalBalance: 'Debit' },
  { code: '1102', name: 'Bank', group: 'Aset', normalBalance: 'Debit' },
  { code: '1103', name: 'Piutang Usaha', group: 'Aset', normalBalance: 'Debit' },
  { code: '1104', name: 'Persediaan Bahan/Barang', group: 'Aset', normalBalance: 'Debit' },
  { code: '1105', name: 'Peralatan', group: 'Aset', normalBalance: 'Debit' },
  { code: '1106', name: 'Akumulasi Penyusutan', group: 'Kontra Aset', normalBalance: 'Kredit' },
  { code: '2101', name: 'Utang Usaha', group: 'Liabilitas', normalBalance: 'Kredit' },
  { code: '2102', name: 'Utang Lainnya', group: 'Liabilitas', normalBalance: 'Kredit' },
  { code: '3101', name: 'Modal Pemilik', group: 'Ekuitas', normalBalance: 'Kredit' },
  { code: '3102', name: 'Prive', group: 'Ekuitas', normalBalance: 'Debit' },
  { code: '4101', name: 'Penjualan', group: 'Pendapatan', normalBalance: 'Kredit' },
  { code: '4102', name: 'Pendapatan Lain-lain', group: 'Pendapatan', normalBalance: 'Kredit' },
  { code: '5101', name: 'Harga Pokok Penjualan (HPP)', group: 'Beban', normalBalance: 'Debit' },
  { code: '6101', name: 'Beban Gaji', group: 'Beban', normalBalance: 'Debit' },
  { code: '6102', name: 'Beban Listrik & Air', group: 'Beban', normalBalance: 'Debit' },
  { code: '6103', name: 'Beban Sewa', group: 'Beban', normalBalance: 'Debit' },
  { code: '6104', name: 'Beban Transportasi', group: 'Beban', normalBalance: 'Debit' },
  { code: '6105', name: 'Beban Operasional Lainnya', group: 'Beban', normalBalance: 'Debit' },
  { code: '6106', name: 'Beban Penyusutan', group: 'Beban', normalBalance: 'Debit' },
];

export const INITIAL_SETTINGS: AppSettings = {
  businessName: 'FAZA',
  businessAddress: '',
  businessPhone: '',
  bankAccountInfo: '',
  period: {
    dateFrom: '',
    dateTo: '',
  },
  tambahanModal: 0,
};

export const INITIAL_APP_STATE: AppState = {
  accounts: INITIAL_ACCOUNTS,
  journalEntries: [],
  purchases: [],
  sales: [],
  cashIns: [],
  cashOuts: [],
  documents: [],
  settings: INITIAL_SETTINGS,
};

export const PETUNJUK_ITEMS: Array<{ title: string; body: string }> = [
  {
    title: 'Mulai dari Jurnal Umum',
    body: 'Mulai dari Jurnal Umum; tiap transaksi minimal satu baris debit dan satu baris kredit.',
  },
  {
    title: 'Keseimbangan Debit & Kredit',
    body: 'Total debit dan kredit tiap transaksi harus sama; gunakan kode akun dari Daftar Akun.',
  },
  {
    title: 'Laporan Otomatis',
    body: 'Laporan (Neraca Saldo, Laba Rugi, Perubahan Modal, Neraca, Arus Kas) otomatis mengambil data dari Jurnal Umum.',
  },
  {
    title: 'Jurnal Pembantu Operasional',
    body: 'Jurnal pembantu (Pembelian, Penjualan, Kas Masuk, Kas Keluar) adalah catatan rincian operasional; jangan memasukkan transaksi yang sama ke Jurnal Umum lebih dari sekali.',
  },
  {
    title: 'Filter Periode Laporan',
    body: 'Periode: laporan menghitung semua transaksi yang dimasukkan; ada filter periode opsional.',
  },
  {
    title: 'Persediaan & HPP Akhir Periode',
    body: 'Persediaan & HPP: catat penyesuaian persediaan dan HPP di akhir periode.',
  },
  {
    title: 'Pencatatan Saldo Awal',
    body: 'Saldo awal dimasukkan sebagai transaksi pembukaan di Jurnal Umum dengan debit dan kredit seimbang.',
  },
  {
    title: 'Batasan Penggunaan',
    body: 'Catatan: alat bantu pembukuan sederhana, bukan pengganti pemeriksaan akuntan atau kewajiban pajak.',
  },
];

export const CASH_IN_COUNTER_ACCOUNT_OPTIONS = ['4101', '1103', '3101', '4102', '2102'];

export const CASH_OUT_CATEGORY_MAP: Record<CashOutCategory, string> = {
  Gaji: '6101',
  'Listrik & Air': '6102',
  Sewa: '6103',
  Transportasi: '6104',
  'Operasional Lainnya': '6105',
  Prive: '3102',
  'Bayar Utang': '2101',
  'Beli Peralatan': '1105',
};

export function createSampleJournalEntries(baseDate = '2026-11-01'): JournalEntry[] {
  const yearMonth = baseDate.slice(0, 7);
  const now = new Date().toISOString();
  return [
    {
      id: 'sample-ju-1',
      date: `${yearMonth}-01`,
      voucherNo: 'JU-001',
      description: 'Setoran modal awal pemilik usaha',
      createdAt: now,
      lines: [
        { id: 'sample-1-d', accountCode: '1101', debit: 50000000, credit: 0 },
        { id: 'sample-1-k', accountCode: '3101', debit: 0, credit: 50000000 },
      ],
    },
    {
      id: 'sample-ju-2',
      date: `${yearMonth}-03`,
      voucherNo: 'JU-002',
      description: 'Beli kertas dan tinta tunai',
      createdAt: now,
      lines: [
        { id: 'sample-2-d', accountCode: '1104', debit: 8000000, credit: 0 },
        { id: 'sample-2-k', accountCode: '1101', debit: 0, credit: 8000000 },
      ],
    },
    {
      id: 'sample-ju-3',
      date: `${yearMonth}-05`,
      voucherNo: 'JU-003',
      description: 'Jual cetak brosur tunai',
      createdAt: now,
      lines: [
        { id: 'sample-3-d', accountCode: '1101', debit: 12000000, credit: 0 },
        { id: 'sample-3-k', accountCode: '4101', debit: 0, credit: 12000000 },
      ],
    },
    {
      id: 'sample-ju-4',
      date: `${yearMonth}-10`,
      voucherNo: 'JU-004',
      description: 'Bayar sewa tempat usaha',
      createdAt: now,
      lines: [
        { id: 'sample-4-d', accountCode: '6103', debit: 2000000, credit: 0 },
        { id: 'sample-4-k', accountCode: '1101', debit: 0, credit: 2000000 },
      ],
    },
    {
      id: 'sample-ju-5',
      date: `${yearMonth}-15`,
      voucherNo: 'JU-005',
      description: 'HPP pemakaian bahan cetak',
      createdAt: now,
      lines: [
        { id: 'sample-5-d', accountCode: '5101', debit: 5000000, credit: 0 },
        { id: 'sample-5-k', accountCode: '1104', debit: 0, credit: 5000000 },
      ],
    },
  ];
}
