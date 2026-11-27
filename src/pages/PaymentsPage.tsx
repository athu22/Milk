import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Search,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { Payment, PaymentMethod } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import { formatCurrency, formatShortDate, getTodayISO, round2 } from '../lib/format';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LoadingState,
} from '../components/ui';

interface PaymentsPageProps {
  preselectedCustomerId?: string | null;
}

const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Cash', label: 'Cash', icon: Banknote },
  { id: 'UPI', label: 'UPI', icon: Smartphone },
  { id: 'Bank Transfer', label: 'Bank Transfer', icon: Building2 },
];

export const PaymentsPage: React.FC<PaymentsPageProps> = ({ preselectedCustomerId }) => {
  const {
    customers,
    payments,
    settings,
    customerBalances,
    recordPayment,
    removePayment,
    loading,
    saving,
  } = useDairy();

  const [customerId, setCustomerId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [justSavedSummary, setJustSavedSummary] = useState<{
    customerName: string;
    paid: number;
    newBalance: number;
  } | null>(null);

  const [historySearch, setHistorySearch] = useState('');
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);

  const sortedCustomers = useMemo(
    () => [...customers].sort((a, b) => a.name.localeCompare(b.name)),
    [customers]
  );

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers]
  );

  useEffect(() => {
    if (preselectedCustomerId && customerMap.has(preselectedCustomerId)) {
      setCustomerId(preselectedCustomerId);
      const bal = customerBalances.get(preselectedCustomerId)?.outstandingBalance || 0;
      if (bal > 0) setAmount(String(bal));
    } else if (!customerId && sortedCustomers.length > 0) {
      const withPending = sortedCustomers.find(
        (c) => (customerBalances.get(c.id)?.outstandingBalance || 0) > 0
      );
      setCustomerId(withPending?.id || sortedCustomers[0].id);
    }
  }, [preselectedCustomerId, customerMap, sortedCustomers, customerBalances, customerId]);

  const selectedCustomer = customerId ? customerMap.get(customerId) : undefined;
  const currentOutstanding = selectedCustomer
    ? customerBalances.get(selectedCustomer.id)?.outstandingBalance || 0
    : 0;
  const parsedAmount = Math.max(0, Number(amount) || 0);
  const projectedBalance = round2(Math.max(0, currentOutstanding - parsedAmount));

  const filteredPayments = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return [...payments]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .filter((p) => {
        if (!q) return true;
        const name = customerMap.get(p.customerId)?.name.toLowerCase() || '';
        return name.includes(q) || p.method.toLowerCase().includes(q);
      });
  }, [payments, historySearch, customerMap]);

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setJustSavedSummary(null);

    if (!customerId) {
      setFormError('Please select a customer.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a payment amount greater than 0.');
      return;
    }

    const expectedNewBalance = projectedBalance;
    const targetName = selectedCustomer?.name || 'Customer';

    await recordPayment({
      customerId,
      amount: parsedAmount,
      method,
      date,
      note,
    });

    setJustSavedSummary({
      customerName: targetName,
      paid: parsedAmount,
      newBalance: expectedNewBalance,
    });
    setAmount('');
    setNote('');
  };

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Payments</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Record customer payments in seconds and update balances immediately.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Collect Payment Card */}
        <Card className="lg:col-span-5 p-4 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Collect Payment</h2>

          {justSavedSummary && (
            <div className="mb-4 p-3.5 rounded-xl bg-green-50 border border-green-200 text-sm text-green-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-green-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Saved {formatCurrency(justSavedSummary.paid, settings.currency)} from{' '}
                  {justSavedSummary.customerName}
                </p>
                <p className="text-xs text-green-800 mt-0.5">
                  Updated Outstanding Balance:{' '}
                  <span className="font-bold tabular-nums">
                    {formatCurrency(justSavedSummary.newBalance, settings.currency)}
                  </span>
                </p>
              </div>
            </div>
          )}

          {formError && (
            <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {formError}
            </div>
          )}

          <form onSubmit={handleSavePayment} className="space-y-4">
            {/* Step 1: Select Customer */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                1. Select Customer
              </label>
              <select
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setJustSavedSummary(null);
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
              >
                <option value="">Choose a customer...</option>
                {sortedCustomers.map((c) => {
                  const bal = customerBalances.get(c.id)?.outstandingBalance || 0;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name} — Due: {formatCurrency(bal, settings.currency)}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedCustomer && (
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                <span className="text-slate-600">Current Outstanding Balance</span>
                <span className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatCurrency(currentOutstanding, settings.currency)}
                </span>
              </div>
            )}

            {/* Step 2: Enter Amount */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  2. Amount Received ({settings.currency})
                </label>
                {currentOutstanding > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String(currentOutstanding))}
                    className="text-xs font-semibold text-green-700 hover:text-green-800 cursor-pointer"
                  >
                    Fill Full ({formatCurrency(currentOutstanding, settings.currency)})
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount received"
                className="w-full h-12 px-3.5 rounded-xl border border-slate-200 text-base font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
              />
              {selectedCustomer && parsedAmount > 0 && (
                <p className="text-xs text-slate-500 mt-1.5">
                  Balance after payment:{' '}
                  <span className="font-semibold text-green-700 tabular-nums">
                    {formatCurrency(projectedBalance, settings.currency)}
                  </span>
                </p>
              )}
            </div>

            {/* Step 3: Payment Method */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                3. Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((m) => {
                  const Icon = m.icon;
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m.id)}
                      className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-green-700 text-white border-green-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Monthly bill"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
                />
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={saving || customers.length === 0}
            >
              {saving ? 'Saving...' : 'Save Payment'}
            </Button>
          </form>
        </Card>

        {/* Payment History */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Payment History</h2>
              <p className="text-xs text-slate-500 mt-0.5">All recorded customer payments</p>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search customer..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="w-5 h-5" />}
              title="No payments recorded"
              description="Use the Collect Payment form to record cash, UPI, or bank transfers."
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-green-50/80 text-left text-xs font-semibold text-slate-600 border-b border-slate-100">
                      <th className="py-2.5 px-5">Customer</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPayments.map((payment) => {
                      const customer = customerMap.get(payment.customerId);
                      return (
                        <tr key={payment.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5">
                            <p className="font-medium text-slate-900">
                              {customer?.name || 'Customer'}
                            </p>
                            {payment.note && (
                              <p className="text-xs text-slate-500 mt-0.5">{payment.note}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-600 text-xs">
                            {formatShortDate(payment.date)}
                          </td>
                          <td className="py-3 px-4">
                            <Badge tone="slate">{payment.method}</Badge>
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-green-700 tabular-nums">
                            {formatCurrency(payment.amount, settings.currency)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setDeletingPayment(payment)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              aria-label="Delete payment"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Clean Cards */}
              <div className="divide-y divide-slate-100 sm:hidden">
                {filteredPayments.map((payment) => {
                  const customer = customerMap.get(payment.customerId);
                  return (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between px-4 py-3.5 gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {customer?.name || 'Customer'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatShortDate(payment.date)} • {payment.method}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-green-50 text-green-800 text-xs font-bold tabular-nums">
                          {formatCurrency(payment.amount, settings.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeletingPayment(payment)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                          aria-label="Delete payment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deletingPayment)}
        onClose={() => setDeletingPayment(null)}
        title="Delete Payment Entry"
        message={`Are you sure you want to delete this ${
          deletingPayment ? formatCurrency(deletingPayment.amount, settings.currency) : ''
        } payment? The customer's balance will be recalculated.`}
        confirmLabel="Delete Payment"
        onConfirm={() => {
          if (deletingPayment) {
            void removePayment(deletingPayment.id);
          }
        }}
      />
    </div>
  );
};
