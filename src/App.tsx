import { useState } from 'react';
import type { NavPage } from './types/dairy';
import { DairyProvider } from './context/DairyContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { MilkEntriesPage } from './pages/MilkEntriesPage';
import { BillsPage } from './pages/BillsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function AppShell() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [paymentCustomerId, setPaymentCustomerId] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');

  const handleQuickCollectPayment = (customerId: string) => {
    setPaymentCustomerId(customerId);
    setActivePage('payments');
  };

  const handleNavigate = (page: NavPage) => {
    if (page !== 'payments') {
      setPaymentCustomerId(null);
    }
    setActivePage(page);
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={handleNavigate}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          onNavigate={handleNavigate}
          onQuickCollectPayment={handleQuickCollectPayment}
        />
      )}
      {activePage === 'customers' && (
        <CustomersPage
          externalSearch={globalSearch}
          onQuickCollectPayment={handleQuickCollectPayment}
        />
      )}
      {activePage === 'milk-entries' && <MilkEntriesPage onNavigate={handleNavigate} />}
      {activePage === 'bills' && <BillsPage />}
      {activePage === 'payments' && (
        <PaymentsPage preselectedCustomerId={paymentCustomerId} />
      )}
      {activePage === 'reports' && <ReportsPage />}
      {activePage === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <DairyProvider>
      <AppShell />
    </DairyProvider>
  );
}
