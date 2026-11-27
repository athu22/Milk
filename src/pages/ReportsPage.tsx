import React, { useMemo, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { useDairy } from '../context/DairyContext';
import {
  formatCurrency,
  formatLiters,
  formatMonthLabel,
  getCurrentMonthISO,
  round2,
} from '../lib/format';
import { Badge, Button, Card, EmptyState, LoadingState } from '../components/ui';

export const ReportsPage: React.FC = () => {
  const { customers, milkEntries, payments, settings, customerBalances, loading } =
    useDairy();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());

  const reportRows = useMemo(() => {
    return customers
      .map((customer) => {
        const monthEntries = milkEntries.filter(
          (e) => e.customerId === customer.id && e.date.startsWith(selectedMonth)
        );
        const monthPayments = payments.filter(
          (p) => p.customerId === customer.id && p.date.startsWith(selectedMonth)
        );
        const totalLiters = round2(monthEntries.reduce((s, e) => s + e.totalQty, 0));
        const billedAmount = round2(monthEntries.reduce((s, e) => s + e.amount, 0));
        const paidInMonth = round2(monthPayments.reduce((s, p) => s + p.amount, 0));
        const currentBalance = customerBalances.get(customer.id)?.outstandingBalance || 0;

        return {
          customer,
          daysDelivered: monthEntries.length,
          totalLiters,
          billedAmount,
          paidInMonth,
          currentBalance,
        };
      })
      .sort((a, b) => b.totalLiters - a.totalLiters || a.customer.name.localeCompare(b.customer.name));
  }, [customers, milkEntries, payments, selectedMonth, customerBalances]);

  const totals = useMemo(() => {
    return reportRows.reduce(
      (acc, r) => ({
        liters: round2(acc.liters + r.totalLiters),
        billed: round2(acc.billed + r.billedAmount),
        paid: round2(acc.paid + r.paidInMonth),
        balance: round2(acc.balance + r.currentBalance),
      }),
      { liters: 0, billed: 0, paid: 0, balance: 0 }
    );
  }, [reportRows]);

  const handleExportCSV = () => {
    const header = [
      'Customer Name',
      'Mobile',
      'Milk Type',
      'Days Delivered',
      'Total Milk (L)',
      'Monthly Amount',
      'Collected in Month',
      'Current Balance Due',
    ];

    const lines = reportRows.map((r) => [
      `"${r.customer.name.replace(/"/g, '""')}"`,
      r.customer.mobile,
      r.customer.milkType,
      r.daysDelivered,
      r.totalLiters,
      r.billedAmount,
      r.paidInMonth,
      r.currentBalance,
    ]);

    const csv = [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dairy-report-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Reports</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monthly summary for {formatMonthLabel(selectedMonth)}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className="flex-1 sm:flex-none h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
          />
          <Button variant="outline" onClick={handleExportCSV} disabled={reportRows.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-slate-500">Milk Delivered</p>
          <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatLiters(totals.liters)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-slate-500">Monthly Billing</p>
          <p className="text-lg sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatCurrency(totals.billed, settings.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-slate-500">Collected This Month</p>
          <p className="text-lg sm:text-xl font-bold text-green-700 mt-1 tabular-nums">
            {formatCurrency(totals.paid, settings.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-slate-500">Total Balance Due</p>
          <p className="text-lg sm:text-xl font-bold text-amber-700 mt-1 tabular-nums">
            {formatCurrency(totals.balance, settings.currency)}
          </p>
        </div>
      </div>

      {/* Customer Breakdown */}
      {reportRows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BarChart3 className="w-5 h-5" />}
            title="No customer data yet"
            description="Add customers and milk entries to see monthly summaries."
          />
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Customer Monthly Summary
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-green-50/80 text-left text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-5">Customer</th>
                    <th className="py-3 px-4">Milk Type</th>
                    <th className="py-3 px-4 text-right">Days</th>
                    <th className="py-3 px-4 text-right">Total Milk</th>
                    <th className="py-3 px-4 text-right">Billed</th>
                    <th className="py-3 px-4 text-right">Paid (Month)</th>
                    <th className="py-3 px-5 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportRows.map((row) => (
                    <tr key={row.customer.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-medium text-slate-900">
                        {row.customer.name}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone="blue">{row.customer.milkType}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right text-slate-600 tabular-nums">
                        {row.daysDelivered}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-slate-900 tabular-nums">
                        {formatLiters(row.totalLiters)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-900 tabular-nums">
                        {formatCurrency(row.billedAmount, settings.currency)}
                      </td>
                      <td className="py-3 px-4 text-right text-green-700 tabular-nums">
                        {formatCurrency(row.paidInMonth, settings.currency)}
                      </td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums">
                        <span
                          className={
                            row.currentBalance > 0 ? 'text-amber-700' : 'text-green-700'
                          }
                        >
                          {formatCurrency(row.currentBalance, settings.currency)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Clean Mobile Summary Cards */}
          <div className="space-y-3 md:hidden">
            {reportRows.map((row) => (
              <Card key={row.customer.id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{row.customer.name}</p>
                    <p className="text-xs text-slate-500">
                      {row.customer.milkType} • {row.daysDelivered} day(s)
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-green-50 text-green-800 text-xs font-bold tabular-nums">
                    {formatLiters(row.totalLiters)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">Billed</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(row.billedAmount, settings.currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Paid</span>
                    <span className="font-semibold text-green-700 tabular-nums">
                      {formatCurrency(row.paidInMonth, settings.currency)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 block">Balance</span>
                    <span
                      className={`font-bold tabular-nums ${
                        row.currentBalance > 0 ? 'text-amber-700' : 'text-green-700'
                      }`}
                    >
                      {formatCurrency(row.currentBalance, settings.currency)}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
