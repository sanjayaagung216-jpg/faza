import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { ArusKasPage } from './components/pages/ArusKasPage';
import { DaftarAkunPage } from './components/pages/DaftarAkunPage';
import { DashboardPage } from './components/pages/DashboardPage';
import { InvoiceFakturPage } from './components/pages/InvoiceFakturPage';
import { JurnalUmumPage } from './components/pages/JurnalUmumPage';
import { KasKeluarPage } from './components/pages/KasKeluarPage';
import { KasMasukPage } from './components/pages/KasMasukPage';
import { LabaRugiPage } from './components/pages/LabaRugiPage';
import { NeracaPage } from './components/pages/NeracaPage';
import { NeracaSaldoPage } from './components/pages/NeracaSaldoPage';
import { PembelianPage } from './components/pages/PembelianPage';
import { PengaturanPage } from './components/pages/PengaturanPage';
import { PenjualanPage } from './components/pages/PenjualanPage';
import { PerubahanModalPage } from './components/pages/PerubahanModalPage';
import { PetunjukPage } from './components/pages/PetunjukPage';
import { AccountingProvider } from './store/AccountingContext';
import type { PageId } from './types/accounting';

function PageContent({
  activePage,
  onNavigate,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
}) {
  switch (activePage) {
    case 'dashboard':
      return <DashboardPage onNavigate={onNavigate} />;
    case 'petunjuk':
      return <PetunjukPage />;
    case 'daftar-akun':
      return <DaftarAkunPage />;
    case 'jurnal-umum':
      return <JurnalUmumPage />;
    case 'pembelian':
      return <PembelianPage />;
    case 'penjualan':
      return <PenjualanPage />;
    case 'kas-masuk':
      return <KasMasukPage />;
    case 'kas-keluar':
      return <KasKeluarPage />;
    case 'invoice-faktur':
      return <InvoiceFakturPage />;
    case 'neraca-saldo':
      return <NeracaSaldoPage />;
    case 'laba-rugi':
      return <LabaRugiPage />;
    case 'perubahan-modal':
      return <PerubahanModalPage />;
    case 'neraca':
      return <NeracaPage />;
    case 'arus-kas':
      return <ArusKasPage />;
    case 'pengaturan':
      return <PengaturanPage />;
    default:
      return <DashboardPage onNavigate={onNavigate} />;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');

  return (
    <AccountingProvider>
      <Layout activePage={activePage} onNavigate={setActivePage}>
        <PageContent activePage={activePage} onNavigate={setActivePage} />
      </Layout>
    </AccountingProvider>
  );
}
