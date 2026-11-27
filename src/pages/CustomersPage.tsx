import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Edit2,
  Eye,
  Milk,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import type { Customer, MilkType } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import {
  formatCurrency,
  formatLiters,
  formatShortDate,
  getCurrentMonthISO,
  round2,
} from '../lib/format';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  Modal,
} from '../components/ui';
import { CustomerFormModal } from '../components/CustomerFormModal';

interface CustomersPageProps {
  externalSearch?: string;
  onQuickCollectPayment: (customerId: string) => void;
}

function milkTypeTone(type: MilkType): 'blue' | 'slate' | 'green' {
  if (type === 'Cow') return 'blue';
  if (type === 'Buffalo') return 'slate';
  return 'green';
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  externalSearch = '',
  onQuickCollectPayment,
}) => {
  const {
    customers,
    milkEntries,
    payments,
    settings,
    customerBalances,
    removeCustomer,
    loading,
  } = useDairy();

  const [search, setSearch] = useState(externalSearch);
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Paused'>('All');
  const [milkFilter, setMilkFilter] = useState<'All' | 'Cow' | 'Buffalo' | 'Mixed'>('All');
  const [balanceFilter, setBalanceFilter] = useState<'All' | 'Pending'>('All');

  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

  const effectiveSearch = search || externalSearch;

  const summary = useMemo(() => {
    const activeCount = customers.filter((c) => c.status === 'Active').length;
    let totalOutstanding = 0;
    for (const b of customerBalances.values()) {
      totalOutstanding += b.outstandingBalance;
    }
    const currentMonth = getCurrentMonthISO();
    const collectedThisMonth = payments
      .filter((p) => p.date.startsWith(currentMonth))
      .reduce((s, p) => s + p.amount, 0);

    return {
      totalCustomers: customers.length,
      activeCount,
      totalOutstanding: round2(totalOutstanding),
      collectedThisMonth: round2(collectedThisMonth),
    };
  }, [customers, customerBalances, payments]);

  const filteredCustomers = useMemo(() => {
    const q = effectiveSearch.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (q && !c.name.toLowerCase().includes(q) && !c.mobile.includes(q)) return false;
        if (statusFilter !== 'All' && c.status !== statusFilter) return false;
        if (milkFilter !== 'All' && c.milkType !== milkFilter) return false;
        if (balanceFilter === 'Pending') {
          const bal = customerBalances.get(c.id)?.outstandingBalance || 0;
          if (bal <= 0) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, effectiveSearch, statusFilter, milkFilter, balanceFilter, customerBalances]);

  const viewingDetails = useMemo(() => {
    if (!viewingCustomer) return null;
    const bal = customerBalances.get(viewingCustomer.id) || {
      totalCharges: 0,
      totalPaid: 0,
      outstandingBalance: 0,
    };
    const recentDeliveries = milkEntries
      .filter((e) => e.customerId === viewingCustomer.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 7);
    const recentPays = payments
      .filter((p) => p.customerId === viewingCustomer.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
    return { bal, recentDeliveries, recentPays };
  }, [viewingCustomer, customerBalances, milkEntries, payments]);

  const hasActiveFilters =
    statusFilter !== 'All' || milkFilter !== 'All' || balanceFilter !== 'All';

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Customers
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 hidden sm:block mt-0.5">
            Manage your dairy customers, daily quantity, rates, and balances.
          </p>
        </div>
        <Button
          size="md"
          onClick={() => {
            setEditingCustomer(null);
            setShowForm(true);
          }}
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </Button>
      </div>

      {/* Desktop 4-card Summary Strip */}
      <div className="hidden md:grid grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-white text-green-700 border border-emerald-100 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs text-slate-500">Total Customers</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">
              {summary.totalCustomers}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3.5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-white text-sky-700 border border-sky-100 flex items-center justify-center shrink-0">
            <Milk className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs text-slate-500">Active Customers</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">
              {summary.activeCount}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-white text-amber-700 border border-amber-100 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs text-slate-500">Total Outstanding</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(summary.totalOutstanding, settings.currency)}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-white text-indigo-700 border border-indigo-100 flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs text-slate-500">Collected This Month</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(summary.collectedThisMonth, settings.currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Search & Simple Filters */}
      <Card className="p-3 sm:p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer..."
              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
            />
          </div>

          {/* Mobile compact filter toggle */}
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`md:hidden h-11 px-3.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer ${
              showFilters || hasActiveFilters
                ? 'bg-green-50 border-green-300 text-green-800'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
            aria-label="Toggle filters"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
          </button>

          {/* Desktop inline filters */}
          <div className="hidden md:flex items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
              aria-label="Filter by status"
            >
              <option value="All">Status: All</option>
              <option value="Active">Active Only</option>
              <option value="Paused">Paused Only</option>
            </select>

            <select
              value={milkFilter}
              onChange={(e) => setMilkFilter(e.target.value as typeof milkFilter)}
              className="h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
              aria-label="Filter by milk type"
            >
              <option value="All">Milk Type: All</option>
              <option value="Cow">Cow Milk</option>
              <option value="Buffalo">Buffalo Milk</option>
              <option value="Mixed">Mixed Milk</option>
            </select>

            <select
              value={balanceFilter}
              onChange={(e) => setBalanceFilter(e.target.value as typeof balanceFilter)}
              className="h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
              aria-label="Filter by balance"
            >
              <option value="All">Balance: All</option>
              <option value="Pending">Has Pending Balance</option>
            </select>
          </div>
        </div>

        {/* Mobile expandable filters */}
        {showFilters && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 md:hidden">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-10 px-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
            </select>
            <select
              value={milkFilter}
              onChange={(e) => setMilkFilter(e.target.value as typeof milkFilter)}
              className="h-10 px-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="All">All Milk</option>
              <option value="Cow">Cow</option>
              <option value="Buffalo">Buffalo</option>
              <option value="Mixed">Mixed</option>
            </select>
            <select
              value={balanceFilter}
              onChange={(e) => setBalanceFilter(e.target.value as typeof balanceFilter)}
              className="h-10 px-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="All">All Dues</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
        )}
      </Card>

      {/* Customer List */}
      {filteredCustomers.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title={customers.length === 0 ? 'No customers added yet' : 'No matching customers'}
            description={
              customers.length === 0
                ? 'Add your first milk customer in less than a minute.'
                : 'Try clearing your search or changing the filters.'
            }
            action={
              customers.length === 0 ? (
                <Button
                  onClick={() => {
                    setEditingCustomer(null);
                    setShowForm(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  Add Customer
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('All');
                    setMilkFilter('All');
                    setBalanceFilter('All');
                  }}
                >
                  Reset Filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-green-50/80 text-left text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-5">Customer Name</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Milk Type</th>
                    <th className="py-3 px-4 text-right">Daily Quantity</th>
                    <th className="py-3 px-4 text-right">Rate</th>
                    <th className="py-3 px-4 text-right">Outstanding</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((customer) => {
                    const dailyQty = round2(
                      (customer.defaultMorningQty || 0) + (customer.defaultEveningQty || 0)
                    );
                    const bal = customerBalances.get(customer.id)?.outstandingBalance || 0;

                    return (
                      <tr key={customer.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <span className="w-9 h-9 rounded-full bg-green-50 text-green-700 border border-green-100 flex items-center justify-center shrink-0">
                              <User className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="font-semibold text-slate-900">{customer.name}</p>
                              {customer.address && (
                                <p className="text-xs text-slate-500">{customer.address}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                          {customer.mobile}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone={milkTypeTone(customer.milkType)}>
                            {customer.milkType}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-700 tabular-nums">
                          {formatLiters(dailyQty)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-700 tabular-nums">
                          {formatCurrency(customer.rate, settings.currency)}/L
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                          <span className={bal > 0 ? 'text-amber-600' : 'text-green-700'}>
                            {formatCurrency(bal, settings.currency)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone={customer.status === 'Active' ? 'green' : 'slate'}>
                            {customer.status}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setViewingCustomer(customer)}
                              title="View Customer Details"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingCustomer(customer);
                                setShowForm(true);
                              }}
                              title="Edit Customer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            {bal > 0 && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => onQuickCollectPayment(customer.id)}
                              >
                                Collect
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Clean Mobile Customer Cards */}
          <div className="space-y-3 md:hidden">
            {filteredCustomers.map((customer) => {
              const dailyQty = round2(
                (customer.defaultMorningQty || 0) + (customer.defaultEveningQty || 0)
              );
              const bal = customerBalances.get(customer.id)?.outstandingBalance || 0;

              return (
                <Card key={customer.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-green-50 text-green-700 border border-green-100 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 truncate">
                          {customer.name}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">
                          {customer.address || customer.mobile}
                        </p>
                      </div>
                    </div>
                    <Badge tone={customer.status === 'Active' ? 'green' : 'slate'}>
                      {customer.status}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <span>
                      Qty:{' '}
                      <strong className="text-slate-900 tabular-nums">
                        {formatLiters(dailyQty)}
                      </strong>{' '}
                      ({customer.milkType})
                    </span>
                    <span>
                      Rate:{' '}
                      <strong className="text-slate-900 tabular-nums">
                        {formatCurrency(customer.rate, settings.currency)}/L
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div>
                      <span className="text-xs text-slate-500">Balance: </span>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          bal > 0 ? 'text-amber-600' : 'text-green-700'
                        }`}
                      >
                        {formatCurrency(bal, settings.currency)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewingCustomer(customer)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingCustomer(customer);
                          setShowForm(true);
                        }}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      {bal > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onQuickCollectPayment(customer.id)}
                        >
                          Pay
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Add/Edit Customer Modal */}
      <CustomerFormModal
        open={showForm}
        onClose={() => {
          setShowForm(false);
          setEditingCustomer(null);
        }}
        editingCustomer={editingCustomer}
      />

      {/* View Customer Details Modal */}
      <Modal
        open={Boolean(viewingCustomer)}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer?.name || 'Customer Details'}
        subtitle={
          viewingCustomer
            ? `${viewingCustomer.mobile} • ${viewingCustomer.milkType} Milk (${formatCurrency(
                viewingCustomer.rate,
                settings.currency
              )}/L)`
            : undefined
        }
        maxWidth="max-w-xl"
      >
        {viewingCustomer && viewingDetails && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[11px] text-slate-500">Total Billed</p>
                <p className="text-sm sm:text-base font-bold text-slate-900 mt-1 tabular-nums">
                  {formatCurrency(viewingDetails.bal.totalCharges, settings.currency)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-green-50/70 border border-green-100">
                <p className="text-[11px] text-green-800">Total Paid</p>
                <p className="text-sm sm:text-base font-bold text-green-700 mt-1 tabular-nums">
                  {formatCurrency(viewingDetails.bal.totalPaid, settings.currency)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                <p className="text-[11px] text-amber-800">Balance Due</p>
                <p className="text-sm sm:text-base font-bold text-amber-900 mt-1 tabular-nums">
                  {formatCurrency(viewingDetails.bal.outstandingBalance, settings.currency)}
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3.5 border border-slate-100 space-y-1">
              <p>
                <span className="font-medium text-slate-800">Usual Daily Quantity:</span>{' '}
                Morning {formatLiters(viewingCustomer.defaultMorningQty)} / Evening{' '}
                {formatLiters(viewingCustomer.defaultEveningQty)}
              </p>
              {viewingCustomer.address && (
                <p>
                  <span className="font-medium text-slate-800">Address:</span>{' '}
                  {viewingCustomer.address}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Recent Deliveries
              </h3>
              {viewingDetails.recentDeliveries.length === 0 ? (
                <p className="text-sm text-slate-500">No milk deliveries recorded yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="py-2 px-3 text-left">Date</th>
                        <th className="py-2 px-3 text-right">Morning</th>
                        <th className="py-2 px-3 text-right">Evening</th>
                        <th className="py-2 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {viewingDetails.recentDeliveries.map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-2 px-3 text-slate-700">
                            {formatShortDate(entry.date)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {formatLiters(entry.morningQty)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {formatLiters(entry.eveningQty)}
                          </td>
                          <td className="py-2 px-3 text-right font-medium text-slate-900 tabular-nums">
                            {formatCurrency(entry.amount, settings.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <Button
                size="sm"
                variant="ghost"
                className="text-red-600 hover:bg-red-50"
                onClick={() => setDeletingCustomer(viewingCustomer)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const target = viewingCustomer;
                    setViewingCustomer(null);
                    setEditingCustomer(target);
                    setShowForm(true);
                  }}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const id = viewingCustomer.id;
                    setViewingCustomer(null);
                    onQuickCollectPayment(id);
                  }}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Collect Payment
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        title="Delete Customer"
        message={`Are you sure you want to remove "${deletingCustomer?.name}"? Their historical deliveries and payments will remain for records.`}
        confirmLabel="Delete Customer"
        onConfirm={() => {
          if (deletingCustomer) {
            void removeCustomer(deletingCustomer.id);
            setViewingCustomer(null);
          }
        }}
      />
    </div>
  );
};
