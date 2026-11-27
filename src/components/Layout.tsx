import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  CreditCard,
  Droplets,
  FileText,
  LayoutDashboard,
  Milk,
  MoreHorizontal,
  Search,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import type { NavPage } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import { formatCurrency, getTodayISO } from '../lib/format';
import { AlertBanner } from './ui';

interface NavItem {
  id: NavPage;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', shortLabel: 'Customers', icon: Users },
  { id: 'milk-entries', label: 'Milk Entries', shortLabel: 'Milk', icon: Milk },
  { id: 'bills', label: 'Bills', shortLabel: 'Bills', icon: FileText },
  { id: 'payments', label: 'Payments', shortLabel: 'Payments', icon: CreditCard },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const MOBILE_TABS: {
  id: NavPage | 'more';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'milk-entries', label: 'Milk', icon: Milk },
  { id: 'bills', label: 'Bills', icon: FileText },
  { id: 'more', label: 'More', icon: MoreHorizontal },
];

export const Layout: React.FC<{
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  globalSearch?: string;
  onGlobalSearchChange?: (val: string) => void;
  children: React.ReactNode;
}> = ({ activePage, onNavigate, globalSearch = '', onGlobalSearchChange, children }) => {
  const {
    customers,
    milkEntries,
    bills,
    settings,
    storageMode,
    storageWarning,
    error,
    clearError,
    toast,
    clearToast,
  } = useDairy();

  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const today = getTodayISO();

  const alerts = useMemo(() => {
    const activeCustomers = customers.filter((c) => c.status === 'Active').length;
    const enteredToday = milkEntries.filter((e) => e.date === today).length;
    const pendingEntries = Math.max(0, activeCustomers - enteredToday);
    const unpaidBills = bills.filter((b) => b.status !== 'Paid' && b.pendingAmount > 0);
    const unpaidTotal = unpaidBills.reduce((s, b) => s + b.pendingAmount, 0);

    return {
      pendingEntries,
      unpaidCount: unpaidBills.length,
      unpaidTotal,
      totalCount: (pendingEntries > 0 ? 1 : 0) + (unpaidBills.length > 0 ? 1 : 0),
    };
  }, [customers, milkEntries, bills, today]);

  const isMoreActive =
    activePage === 'payments' || activePage === 'reports' || activePage === 'settings';

  const handleMobileNav = (tabId: NavPage | 'more') => {
    if (tabId === 'more') {
      setMoreOpen((v) => !v);
    } else {
      setMoreOpen(false);
      onNavigate(tabId);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7F6] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/90 no-print">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-green-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Droplets className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">
              {settings.dairyName || 'GreenMeadow Dairy'}
            </p>
            <p className="text-[11px] text-slate-500">Milk Billing Software</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-green-700 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-green-50/70 hover:text-green-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4">
          <div className="rounded-xl bg-green-50/70 border border-green-100 p-3.5 text-center space-y-1.5">
            <div className="flex items-center justify-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  storageMode === 'firebase' ? 'bg-green-600' : 'bg-amber-500'
                }`}
              />
              <span className="text-xs font-semibold text-slate-800">
                {storageMode === 'firebase' ? 'Firebase Synced' : 'Local Storage'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {storageMode === 'firebase'
                ? 'Cloud Firestore Active'
                : 'Simple Dairy Management'}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Top Utility Bar */}
        <header className="hidden lg:flex sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-8 items-center justify-between gap-4 no-print">
          <div className="relative w-full max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => {
                onGlobalSearchChange?.(e.target.value);
                if (e.target.value.trim() && activePage === 'dashboard') {
                  onNavigate('customers');
                }
              }}
              placeholder="Search customer (Name / Mobile)..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 bg-slate-50/70 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>

          <div className="flex items-center gap-2.5 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {alerts.totalCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="w-10 h-10 rounded-xl bg-green-50 border border-green-100 text-green-800 flex items-center justify-center hover:bg-green-100 cursor-pointer"
              aria-label="Dairy Profile & Settings"
              title={settings.ownerName || 'Dairy Profile'}
            >
              <User className="w-4 h-4" />
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-72 bg-white rounded-xl border border-slate-200 shadow-lg p-3.5 z-40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900">Quick Reminders</p>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {alerts.totalCount === 0 ? (
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 py-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    All daily entries and bills are up to date.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {alerts.pendingEntries > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('milk-entries');
                        }}
                        className="w-full text-left p-2.5 rounded-lg bg-green-50/70 hover:bg-green-50 border border-green-100 cursor-pointer"
                      >
                        <p className="font-semibold text-green-900">
                          {alerts.pendingEntries} customer(s) left for today&apos;s milk
                        </p>
                        <p className="text-green-700 mt-0.5">Tap to enter daily milk →</p>
                      </button>
                    )}
                    {alerts.unpaidCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('bills');
                        }}
                        className="w-full text-left p-2.5 rounded-lg bg-amber-50/80 hover:bg-amber-50 border border-amber-100 cursor-pointer"
                      >
                        <p className="font-semibold text-amber-900">
                          {alerts.unpaidCount} pending bill(s) (
                          {formatCurrency(alerts.unpaidTotal, settings.currency)})
                        </p>
                        <p className="text-amber-700 mt-0.5">Tap to view bills →</p>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Mobile Clean Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200/80 px-4 h-14 flex items-center justify-between no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-green-700 text-white flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" />
            </div>
            <span className="text-base font-bold text-slate-900 truncate">
              {settings.dairyName || 'GreenMeadow Dairy'}
            </span>
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
              aria-label="Reminders"
            >
              <Bell className="w-5 h-5" />
              {alerts.totalCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 w-72 bg-white rounded-xl border border-slate-200 shadow-lg p-3.5 z-40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900">Quick Reminders</p>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {alerts.totalCount === 0 ? (
                  <p className="text-xs text-slate-500 py-1">Everything is up to date.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {alerts.pendingEntries > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('milk-entries');
                        }}
                        className="w-full text-left p-2.5 rounded-lg bg-green-50 border border-green-100"
                      >
                        <p className="font-semibold text-green-900">
                          {alerts.pendingEntries} customer(s) left for today
                        </p>
                      </button>
                    )}
                    {alerts.unpaidCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onNavigate('bills');
                        }}
                        className="w-full text-left p-2.5 rounded-lg bg-amber-50 border border-amber-100"
                      >
                        <p className="font-semibold text-amber-900">
                          {alerts.unpaidCount} pending bill(s) (
                          {formatCurrency(alerts.unpaidTotal, settings.currency)})
                        </p>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto space-y-4 sm:space-y-5">
          {storageWarning && (
            <div className="no-print">
              <AlertBanner type="warning" message={storageWarning} />
            </div>
          )}
          {error && (
            <div className="no-print">
              <AlertBanner type="error" message={error} onDismiss={clearError} />
            </div>
          )}
          {toast && (
            <div className="no-print">
              <AlertBanner type={toast.type} message={toast.text} onDismiss={clearToast} />
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Mobile "More" Drawer Sheet (Payments, Reports, Settings) */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/35 flex items-end no-print"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl border-t border-slate-200 p-4 pb-24 space-y-2 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-900">More Options</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {[
              {
                id: 'payments' as NavPage,
                label: 'Collect Payments',
                desc: 'Record Cash, UPI, or Bank payments',
                icon: CreditCard,
              },
              {
                id: 'reports' as NavPage,
                label: 'Monthly Reports',
                desc: 'View totals and export CSV',
                icon: BarChart3,
              },
              {
                id: 'settings' as NavPage,
                label: 'Dairy Settings',
                desc: 'Rates, business profile & Firebase sync',
                icon: Settings,
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigate(item.id);
                  }}
                  className={`w-full flex items-center gap-3.5 p-3.5 rounded-xl border text-left cursor-pointer ${
                    active
                      ? 'bg-green-50 border-green-200 text-green-900'
                      : 'bg-white border-slate-200/80 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-green-700 text-white' : 'bg-green-50 text-green-700'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (Home | Customers | Milk | Bills | More) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1 no-print"
        aria-label="Mobile navigation"
      >
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.id === 'more' ? moreOpen || isMoreActive : activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleMobileNav(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-green-700 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 ${active ? 'text-white' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
