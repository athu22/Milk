import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  FileText,
  Milk,
  Plus,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import type { NavPage } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import {
  formatCurrency,
  formatDisplayDate,
  formatLiters,
  formatMonthLabel,
  formatShortDate,
  getTodayISO,
} from '../lib/format';
import { Badge, Button, Card, EmptyState, LoadingState } from '../components/ui';
import { CustomerFormModal } from '../components/CustomerFormModal';

interface DashboardPageProps {
  onNavigate: (page: NavPage) => void;
  onQuickCollectPayment: (customerId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onQuickCollectPayment,
}) => {
  const {
    customers,
    milkEntries,
    payments,
    bills,
    settings,
    customerBalances,
    loading,
  } = useDairy();

  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const today = getTodayISO();

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers]
  );

  const todayEntries = useMemo(
    () =>
      milkEntries
        .filter((e) => e.date === today)
        .sort((a, b) => {
          const nameA = customerMap.get(a.customerId)?.name || '';
          const nameB = customerMap.get(b.customerId)?.name || '';
          return nameA.localeCompare(nameB);
        }),
    [milkEntries, today, customerMap]
  );

  const todayMilkTotal = useMemo(
    () => todayEntries.reduce((sum, e) => sum + e.totalQty, 0),
    [todayEntries]
  );

  const todayPaymentsCount = useMemo(
    () => payments.filter((p) => p.date === today).length,
    [payments, today]
  );

  const todayCollection = useMemo(
    () =>
      payments
        .filter((p) => p.date === today)
        .reduce((sum, p) => sum + p.amount, 0),
    [payments, today]
  );

  const { totalPendingPayments, pendingCustomerCount } = useMemo(() => {
    let total = 0;
    let count = 0;
    for (const bal of customerBalances.values()) {
      total += bal.outstandingBalance;
      if (bal.outstandingBalance > 0) count += 1;
    }
    return { totalPendingPayments: total, pendingCustomerCount: count };
  }, [customerBalances]);

  const recentPayments = useMemo(
    () =>
      [...payments]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [payments]
  );

  const pendingBills = useMemo(
    () =>
      bills
        .filter((b) => b.status !== 'Paid' && b.pendingAmount > 0)
        .sort((a, b) => b.pendingAmount - a.pendingAmount)
        .slice(0, 4),
    [bills]
  );

  if (loading) {
    return <LoadingState />;
  }

  const activeCount = customers.filter((c) => c.status === 'Active').length;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Greeting & Primary Actions */}
      <Card className="p-4 sm:p-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Good Morning
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {formatDisplayDate(today)}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
            <Button
              size="lg"
              onClick={() => onNavigate('milk-entries')}
              className="w-full sm:w-auto px-3 sm:px-5 text-xs sm:text-sm"
            >
              <Milk className="w-4 h-4 shrink-0" />
              <span>Add Milk Entry</span>
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setShowAddCustomer(true)}
              className="w-full sm:w-auto px-3 sm:px-5 text-xs sm:text-sm"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Add Customer</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-white text-green-700 border border-emerald-100 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                Total Customers
              </p>
              <p className="text-lg sm:text-2xl font-bold text-slate-900 tabular-nums leading-tight">
                {customers.length}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">{activeCount} Active daily</p>
        </div>

        <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-white text-sky-700 border border-sky-100 flex items-center justify-center shrink-0">
              <Milk className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                Today&apos;s Milk
              </p>
              <p className="text-lg sm:text-2xl font-bold text-slate-900 tabular-nums leading-tight">
                {formatLiters(todayMilkTotal)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            {todayEntries.length} Customer(s)
          </p>
        </div>

        <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-white text-amber-700 border border-amber-100 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                Today&apos;s Collection
              </p>
              <p className="text-lg sm:text-2xl font-bold text-slate-900 tabular-nums leading-tight">
                {formatCurrency(todayCollection, settings.currency)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            {todayPaymentsCount} Payment(s)
          </p>
        </div>

        <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-white text-rose-600 border border-rose-100 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-600 truncate">
                Pending Payments
              </p>
              <p className="text-lg sm:text-2xl font-bold text-slate-900 tabular-nums leading-tight">
                {formatCurrency(totalPendingPayments, settings.currency)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            {pendingCustomerCount} Customer(s)
          </p>
        </div>
      </div>

      {/* Middle Section: Today's Milk Delivery + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Today's Milk Delivery */}
        <Card className="lg:col-span-8 overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              Today&apos;s Milk Delivery
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('milk-entries')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-800 cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayEntries.length === 0 ? (
            <EmptyState
              icon={<Milk className="w-5 h-5" />}
              title="No milk entries recorded today"
              description="Tap Add Milk Entry to enter morning and evening quantities."
              action={
                <Button size="sm" onClick={() => onNavigate('milk-entries')}>
                  Add Milk Entry
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-green-50/70 text-left text-xs font-semibold text-slate-600 border-b border-slate-100">
                      <th className="py-2.5 px-5">#</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3 text-right">Morning</th>
                      <th className="py-2.5 px-3 text-right">Evening</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todayEntries.slice(0, 5).map((entry, idx) => {
                      const customer = customerMap.get(entry.customerId);
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5 text-slate-400 text-xs tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-900">
                            {customer?.name || 'Customer'}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-600 tabular-nums">
                            {entry.morningQty > 0 ? formatLiters(entry.morningQty) : '—'}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-600 tabular-nums">
                            {entry.eveningQty > 0 ? formatLiters(entry.eveningQty) : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                            {formatLiters(entry.totalQty)}
                          </td>
                          <td className="py-3 px-5 text-right font-semibold text-green-700 tabular-nums">
                            {formatCurrency(entry.amount, settings.currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact List */}
              <div className="divide-y divide-slate-100 sm:hidden">
                {todayEntries.slice(0, 5).map((entry) => {
                  const customer = customerMap.get(entry.customerId);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between px-4 py-3 gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-green-50 text-green-700 flex items-center justify-center text-xs font-bold shrink-0">
                          {(customer?.name || 'C').charAt(0).toUpperCase()}
                        </span>
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {customer?.name || 'Customer'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-800 text-xs font-semibold tabular-nums">
                          {formatLiters(entry.totalQty)}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 tabular-nums w-14 text-right">
                          {formatCurrency(entry.amount, settings.currency)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Card>

        {/* Quick Actions (2x2 clean grid on desktop; mobile uses top buttons + bottom nav) */}
        <Card className="hidden lg:block lg:col-span-4 p-4 sm:p-5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900 mb-3">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddCustomer(true)}
              className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/70 border border-emerald-100 text-slate-800 cursor-pointer transition-colors"
            >
              <UserPlus className="w-5 h-5 text-green-700" />
              <span className="text-xs font-semibold text-center">Add Customer</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('milk-entries')}
              className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl bg-sky-50/80 hover:bg-sky-100/70 border border-sky-100 text-slate-800 cursor-pointer transition-colors"
            >
              <Milk className="w-5 h-5 text-sky-700" />
              <span className="text-xs font-semibold text-center">Enter Milk Entry</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/70 border border-indigo-100 text-slate-800 cursor-pointer transition-colors"
            >
              <FileText className="w-5 h-5 text-indigo-700" />
              <span className="text-xs font-semibold text-center">Generate Bills</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl bg-amber-50/80 hover:bg-amber-100/70 border border-amber-100 text-slate-800 cursor-pointer transition-colors"
            >
              <CreditCard className="w-5 h-5 text-amber-700" />
              <span className="text-xs font-semibold text-center">Record Payment</span>
            </button>
          </div>
        </Card>
      </div>

      {/* Bottom 2-column grid: Recent Payments & Pending Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Recent Payments */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              Recent Payments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-800 cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentPayments.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="w-5 h-5" />}
              title="No payments yet"
              description="Recorded customer payments will appear here."
              action={
                <Button size="sm" variant="secondary" onClick={() => onNavigate('payments')}>
                  Record Payment
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPayments.map((payment) => {
                const customer = customerMap.get(payment.customerId);
                return (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between px-4 sm:px-5 py-3 gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {customer?.name || 'Customer'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatShortDate(payment.date)} • {payment.method}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-green-50 text-green-800 text-xs font-bold tabular-nums shrink-0">
                      {formatCurrency(payment.amount, settings.currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Pending Bills */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              Pending Bills
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-800 cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {pendingBills.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-5 h-5" />}
              title="No pending bills"
              description="All generated monthly bills are settled."
              action={
                <Button size="sm" variant="secondary" onClick={() => onNavigate('bills')}>
                  Go to Bills
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingBills.map((bill) => {
                const customer = customerMap.get(bill.customerId);
                return (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between px-4 sm:px-5 py-3 gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {customer?.name || 'Customer'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatMonthLabel(bill.month)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(bill.pendingAmount, settings.currency)}
                      </span>
                      <Badge tone={bill.status === 'Partially Paid' ? 'amber' : 'red'}>
                        {bill.status === 'Partially Paid' ? 'Partial' : 'Unpaid'}
                      </Badge>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onQuickCollectPayment(bill.customerId)}
                      >
                        Collect
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <CustomerFormModal
        open={showAddCustomer}
        onClose={() => setShowAddCustomer(false)}
      />
    </div>
  );
};
