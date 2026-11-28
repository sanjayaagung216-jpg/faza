import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  BarChart3,
  BookOpen,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Scale,
  Settings,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useAccounting } from '../store/AccountingContext';
import type { PageId } from '../types/accounting';
import { formatDateID } from '../utils/formatters';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Master',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'petunjuk', label: 'Petunjuk', icon: HelpCircle },
      { id: 'daftar-akun', label: 'Daftar Akun', icon: ListOrdered },
    ],
  },
  {
    title: 'Input Transaksi',
    items: [
      { id: 'jurnal-umum', label: 'Jurnal Umum', icon: BookOpen },
      { id: 'pembelian', label: 'Pembelian', icon: ShoppingCart },
      { id: 'penjualan', label: 'Penjualan', icon: ShoppingBag },
      { id: 'kas-masuk', label: 'Kas Masuk', icon: ArrowDownCircle },
      { id: 'kas-keluar', label: 'Kas Keluar', icon: ArrowUpCircle },
      { id: 'invoice-faktur', label: 'Invoice & Faktur', icon: FileText },
    ],
  },
  {
    title: 'Laporan',
    items: [
      { id: 'neraca-saldo', label: 'Neraca Saldo', icon: Scale },
      { id: 'laba-rugi', label: 'Laba Rugi', icon: TrendingUp },
      { id: 'perubahan-modal', label: 'Perubahan Modal', icon: Wallet },
      { id: 'neraca', label: 'Neraca', icon: BarChart3 },
      { id: 'arus-kas', label: 'Arus Kas', icon: ArrowLeftRight },
    ],
  },
];

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  petunjuk: 'Petunjuk Pembukuan',
  'daftar-akun': 'Daftar Akun (Chart of Accounts)',
  'jurnal-umum': 'Jurnal Umum',
  pembelian: 'Jurnal Pembelian',
  penjualan: 'Jurnal Penjualan',
  'kas-masuk': 'Jurnal Kas Masuk',
  'kas-keluar': 'Jurnal Kas Keluar',
  'invoice-faktur': 'Invoice & Faktur',
  'neraca-saldo': 'Laporan Neraca Saldo',
  'laba-rugi': 'Laporan Laba Rugi',
  'perubahan-modal': 'Laporan Perubahan Modal',
  neraca: 'Laporan Posisi Keuangan (Neraca)',
  'arus-kas': 'Laporan Arus Kas',
  pengaturan: 'Pengaturan & Data',
};

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  children: React.ReactNode;
}

export function Layout({ activePage, onNavigate, children }: LayoutProps) {
  const { state } = useAccounting();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { businessName, period } = state.settings;
  const periodLabel =
    period.dateFrom || period.dateTo
      ? `${period.dateFrom ? formatDateID(period.dateFrom) : '...'} - ${
          period.dateTo ? formatDateID(period.dateTo) : '...'
        }`
      : 'Semua Periode';

  const handleSelectPage = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#1F4E78] text-white">
      <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-white/90" aria-hidden="true" />
            <span className="truncate text-base font-bold tracking-tight text-white">
              {businessName || 'FAZA'}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-white/70">Pembukuan &amp; Laporan</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
          className="rounded-md p-1.5 text-white/80 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Navigasi Utama">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-white/60 uppercase">
              {group.title}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-white font-semibold text-[#1F4E78]'
                          : 'text-white/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/15 p-3">
        <button
          type="button"
          onClick={() => handleSelectPage('pengaturan')}
          aria-current={activePage === 'pengaturan' ? 'page' : undefined}
          className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors whitespace-nowrap ${
            activePage === 'pengaturan'
              ? 'bg-white font-semibold text-[#1F4E78]'
              : 'text-white/85 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Pengaturan</span>
        </button>
        <p className="mt-2 px-3 text-[11px] text-white/60">by: Mr. Ss</p>
      </div>
    </div>
  );

  return (
    <div className="app-shell flex min-h-screen bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[80vw] shadow-xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-bold text-[#1F4E78] sm:text-lg">
              {PAGE_TITLES[activePage]}
            </h1>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 shrink-0">
            <span className="hidden sm:inline">{businessName || 'FAZA'}</span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => handleSelectPage('pengaturan')}
              className="font-medium text-slate-700 hover:text-[#1F4E78] hover:underline whitespace-nowrap shrink-0"
              title="Ubah filter periode di Pengaturan"
            >
              {periodLabel}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>

        <footer className="no-print border-t border-slate-200 bg-white/70 px-4 py-3 text-center text-xs text-slate-500 lg:px-8">
          {businessName || 'FAZA'} · Pembukuan &amp; Laporan Keuangan · by: Mr. Ss
        </footer>
      </div>
    </div>
  );
}
