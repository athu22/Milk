import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  Printer,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import type { Bill, BillStatus, Customer } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import {
  formatCurrency,
  formatLiters,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthISO,
} from '../lib/format';
import { downloadBillPDF } from '../lib/pdfInvoice';
import { Badge, Button, Card, EmptyState, LoadingState, Modal } from '../components/ui';

function statusTone(status: BillStatus): 'green' | 'amber' | 'red' {
  if (status === 'Paid') return 'green';
  if (status === 'Partially Paid') return 'amber';
  return 'red';
}

export const BillsPage: React.FC = () => {
  const {
    customers,
    milkEntries,
    bills,
    settings,
    generateMonthlyBills,
    showToast,
    loading,
    saving,
  } = useDairy();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BillStatus>('All');
  const [showFilters, setShowFilters] = useState(false);
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers]
  );

  const monthBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bills
      .filter((b) => b.month === selectedMonth)
      .filter((b) => {
        const cust = customerMap.get(b.customerId);
        if (q && !(cust?.name.toLowerCase().includes(q) || b.billNumber.toLowerCase().includes(q))) {
          return false;
        }
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const nameA = customerMap.get(a.customerId)?.name || '';
        const nameB = customerMap.get(b.customerId)?.name || '';
        return nameA.localeCompare(nameB);
      });
  }, [bills, selectedMonth, search, statusFilter, customerMap]);

  const monthTotals = useMemo(() => {
    return monthBills.reduce(
      (acc, b) => ({
        milk: acc.milk + b.totalMilk,
        total: acc.total + b.totalAmount,
        paid: acc.paid + b.paidAmount,
        pending: acc.pending + b.pendingAmount,
      }),
      { milk: 0, total: 0, paid: 0, pending: 0 }
    );
  }, [monthBills]);

  const getBillEntries = (bill: Bill) =>
    milkEntries
      .filter((e) => e.customerId === bill.customerId && e.date.startsWith(bill.month))
      .sort((a, b) => a.date.localeCompare(b.date));

  const handlePrintBill = (bill: Bill) => {
    setPreviewBill(bill);
    window.setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleDownloadPDF = (bill: Bill) => {
    const customer = customerMap.get(bill.customerId);
    if (!customer) return;
    downloadBillPDF(bill, customer, getBillEntries(bill), settings);
    showToast(`Downloaded ${bill.billNumber}.pdf`);
  };

  const handleShareBill = async (bill: Bill) => {
    const customer = customerMap.get(bill.customerId);
    if (!customer) return;

    const text = [
      `${settings.dairyName} - Monthly Milk Bill`,
      `Customer: ${customer.name}`,
      `Month: ${formatMonthLabel(bill.month)}`,
      `Invoice: ${bill.billNumber}`,
      `Total Milk: ${formatLiters(bill.totalMilk)}`,
      `Total Bill: ${formatCurrency(bill.totalAmount, settings.currency)}`,
      `Paid: ${formatCurrency(bill.paidAmount, settings.currency)}`,
      `Pending: ${formatCurrency(bill.pendingAmount, settings.currency)}`,
      `Status: ${bill.status}`,
      settings.upiId ? `UPI ID: ${settings.upiId}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Milk Bill - ${customer.name} (${formatMonthLabel(bill.month)})`,
          text,
        });
        return;
      } catch {
        // User cancelled or share unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast('Bill summary copied to clipboard. Ready to paste & share.');
    } catch {
      showToast('Could not copy bill summary.', 'error');
    }
  };

  const previewCustomer: Customer | undefined = previewBill
    ? customerMap.get(previewBill.customerId)
    : undefined;
  const previewEntries = previewBill ? getBillEntries(previewBill) : [];

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Monthly Bills
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Generate monthly bills with one click, print, or download PDF invoices.
          </p>
        </div>

        <Button
          size="lg"
          onClick={() => void generateMonthlyBills(selectedMonth)}
          disabled={saving}
          className="w-full sm:w-auto"
        >
          <RefreshCw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
          Generate Monthly Bills
        </Button>
      </div>

      {/* Filters & Month Selector */}
      <Card className="p-3.5 sm:p-4 space-y-2.5 no-print">
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
            aria-label="Billing Month"
          />

          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer..."
              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`sm:hidden h-11 px-3 rounded-xl border flex items-center justify-center cursor-pointer ${
              showFilters || statusFilter !== 'All'
                ? 'bg-green-50 border-green-300 text-green-800'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
            aria-label="Filter status"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="hidden sm:block h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
            aria-label="Bill status filter"
          >
            <option value="All">Status: All</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>

        {showFilters && (
          <div className="sm:hidden pt-2 border-t border-slate-100">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="All">Status: All</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>
        )}
      </Card>

      {/* Summary Strip */}
      {monthBills.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
          <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3.5">
            <p className="text-[11px] sm:text-xs text-slate-500">Total Milk</p>
            <p className="text-base sm:text-lg font-bold text-slate-900 mt-1 tabular-nums">
              {formatLiters(monthTotals.milk)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-[11px] sm:text-xs text-slate-500">Total Billed</p>
            <p className="text-base sm:text-lg font-bold text-slate-900 mt-1 tabular-nums">
              {formatCurrency(monthTotals.total, settings.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
            <p className="text-[11px] sm:text-xs text-slate-500">Paid Amount</p>
            <p className="text-base sm:text-lg font-bold text-green-700 mt-1 tabular-nums">
              {formatCurrency(monthTotals.paid, settings.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5">
            <p className="text-[11px] sm:text-xs text-slate-500">Pending Amount</p>
            <p className="text-base sm:text-lg font-bold text-amber-700 mt-1 tabular-nums">
              {formatCurrency(monthTotals.pending, settings.currency)}
            </p>
          </div>
        </div>
      )}

      {/* Bills List */}
      {monthBills.length === 0 ? (
        <Card className="no-print">
          <EmptyState
            icon={<FileText className="w-5 h-5" />}
            title={`No bills for ${formatMonthLabel(selectedMonth)}`}
            description="Click Generate Monthly Bills to calculate bills from this month's milk deliveries."
            action={
              <Button onClick={() => void generateMonthlyBills(selectedMonth)} disabled={saving}>
                <RefreshCw className="w-4 h-4" />
                Generate Monthly Bills
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden lg:block overflow-hidden no-print">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-green-50/80 text-left text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <th className="py-3 px-5">Customer Name</th>
                    <th className="py-3 px-4">Billing Month</th>
                    <th className="py-3 px-4 text-right">Total Milk</th>
                    <th className="py-3 px-4 text-right">Total Amount</th>
                    <th className="py-3 px-4 text-right">Paid Amount</th>
                    <th className="py-3 px-4 text-right">Pending Amount</th>
                    <th className="py-3 px-4">Bill Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthBills.map((bill) => {
                    const customer = customerMap.get(bill.customerId);
                    return (
                      <tr key={bill.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-slate-900">
                            {customer?.name || 'Customer'}
                          </p>
                          <p className="text-xs text-slate-500">{bill.billNumber}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {formatMonthLabel(bill.month)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-700 tabular-nums">
                          {formatLiters(bill.totalMilk)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-slate-900 tabular-nums">
                          {formatCurrency(bill.totalAmount, settings.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-green-700 font-medium tabular-nums">
                          {formatCurrency(bill.paidAmount, settings.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums">
                          {formatCurrency(bill.pendingAmount, settings.currency)}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone={statusTone(bill.status)}>{bill.status}</Badge>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPreviewBill(bill)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View Bill
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handlePrintBill(bill)}
                              title="Print Bill"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDownloadPDF(bill)}
                              title="Download PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleShareBill(bill)}
                              title="Share Bill"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Clean Mobile / Tablet Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:hidden no-print">
            {monthBills.map((bill) => {
              const customer = customerMap.get(bill.customerId);
              return (
                <Card key={bill.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {customer?.name || 'Customer'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {formatMonthLabel(bill.month)} • {bill.billNumber}
                      </p>
                    </div>
                    <Badge tone={statusTone(bill.status)}>{bill.status}</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Total Milk</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatLiters(bill.totalMilk)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Total Amount</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(bill.totalAmount, settings.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Paid Amount</span>
                      <span className="font-semibold text-green-700 tabular-nums">
                        {formatCurrency(bill.paidAmount, settings.currency)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Pending Amount</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatCurrency(bill.pendingAmount, settings.currency)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPreviewBill(bill)}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePrintBill(bill)}
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadPDF(bill)}
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void handleShareBill(bill)}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Professional Invoice Preview Modal */}
      <Modal
        open={Boolean(previewBill)}
        onClose={() => setPreviewBill(null)}
        title="Invoice Preview"
        subtitle={
          previewBill ? `${previewBill.billNumber} • ${formatMonthLabel(previewBill.month)}` : ''
        }
        maxWidth="max-w-2xl"
      >
        {previewBill && previewCustomer && (
          <div className="space-y-5">
            <div className="print-invoice-container border border-slate-200 rounded-xl p-5 sm:p-6 bg-white space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="text-xl font-bold text-green-800">{settings.dairyName}</h3>
                  {settings.address && (
                    <p className="text-xs text-slate-500 mt-1">{settings.address}</p>
                  )}
                  {settings.phone && (
                    <p className="text-xs text-slate-500">Phone: {settings.phone}</p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Monthly Milk Invoice
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1">{previewBill.billNumber}</p>
                  <p className="text-xs text-slate-500">
                    Period: {formatMonthLabel(previewBill.month)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Billed To
                  </p>
                  <p className="text-base font-semibold text-slate-900 mt-1">
                    {previewCustomer.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    Mobile: {previewCustomer.mobile} • {previewCustomer.milkType} Milk
                  </p>
                  {previewCustomer.address && (
                    <p className="text-xs text-slate-500">{previewCustomer.address}</p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Status
                  </p>
                  <Badge tone={statusTone(previewBill.status)}>{previewBill.status}</Badge>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-left">Date</th>
                      <th className="py-2 px-3 text-right">Morning</th>
                      <th className="py-2 px-3 text-right">Evening</th>
                      <th className="py-2 px-3 text-right">Total</th>
                      <th className="py-2 px-3 text-right">Rate</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewEntries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-slate-500">
                          No daily entries recorded for this month.
                        </td>
                      </tr>
                    ) : (
                      previewEntries.map((entry) => (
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
                          <td className="py-2 px-3 text-right font-medium tabular-nums">
                            {formatLiters(entry.totalQty)}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {formatCurrency(entry.rate, settings.currency)}
                          </td>
                          <td className="py-2 px-3 text-right font-medium text-slate-900 tabular-nums">
                            {formatCurrency(entry.amount, settings.currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
                <div className="text-xs text-slate-500 space-y-1 max-w-xs">
                  {settings.upiId && (
                    <p>
                      <span className="font-medium text-slate-700">Pay via UPI:</span>{' '}
                      {settings.upiId}
                    </p>
                  )}
                  {settings.invoiceNote && <p>{settings.invoiceNote}</p>}
                </div>

                <div className="w-full sm:w-64 rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Milk</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatLiters(previewBill.totalMilk)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Bill Amount</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(previewBill.totalAmount, settings.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Paid Amount</span>
                    <span className="font-semibold text-green-700 tabular-nums">
                      {formatCurrency(previewBill.paidAmount, settings.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold">
                    <span className="text-slate-900">Pending Amount</span>
                    <span className="text-slate-900 tabular-nums">
                      {formatCurrency(previewBill.pendingAmount, settings.currency)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 no-print">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                Print
              </Button>
              <Button variant="outline" onClick={() => handleDownloadPDF(previewBill)}>
                <Download className="w-4 h-4" />
                Download PDF
              </Button>
              <Button onClick={() => void handleShareBill(previewBill)}>
                <Share2 className="w-4 h-4" />
                Share
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
