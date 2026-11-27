import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Milk,
  Minus,
  Moon,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import type { Customer, MilkEntry, NavPage } from '../types/dairy';
import { useDairy } from '../context/DairyContext';
import {
  formatCurrency,
  formatDisplayDate,
  formatLiters,
  formatMonthLabel,
  getCurrentMonthISO,
  getTodayISO,
  round2,
  shiftDateISO,
} from '../lib/format';
import { Button, Card, EmptyState, LoadingState, Modal } from '../components/ui';

interface QuickOption {
  label: string;
  value: number;
}

const QUICK_QUANTITIES: QuickOption[] = [
  { label: '250 ml', value: 0.25 },
  { label: '500 ml', value: 0.5 },
  { label: '750 ml', value: 0.75 },
  { label: '1 L', value: 1 },
  { label: '1.5 L', value: 1.5 },
  { label: '2 L', value: 2 },
];

interface DraftRow {
  morning: string;
  evening: string;
}

interface FocusedField {
  customerId: string;
  session: 'morning' | 'evening';
}

function getDaysInMonth(monthISO: string): number {
  const [y, m] = monthISO.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function getFirstWeekdayOfMonth(monthISO: string): number {
  const [y, m] = monthISO.split('-').map(Number);
  return new Date(y, m - 1, 1).getDay(); // 0 = Sun
}

function shiftMonthISO(monthISO: string, delta: number): string {
  const [y, m] = monthISO.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

export const MilkEntriesPage: React.FC<{ onNavigate: (page: NavPage) => void }> = ({
  onNavigate,
}) => {
  const {
    customers,
    milkEntries,
    settings,
    saveDailyEntries,
    saveSingleEntry,
    loading,
    saving,
  } = useDairy();

  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');

  // Daily mode state
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [search, setSearch] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [showPaused, setShowPaused] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [focusedField, setFocusedField] = useState<FocusedField | null>(null);
  const [quickSession, setQuickSession] = useState<'morning' | 'evening'>('morning');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Monthly mode state
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [monthlyCustomerId, setMonthlyCustomerId] = useState('');
  const [editingDayCell, setEditingDayCell] = useState<{
    customer: Customer;
    date: string;
  } | null>(null);
  const [cellMorning, setCellMorning] = useState('');
  const [cellEvening, setCellEvening] = useState('');
  const [cellSession, setCellSession] = useState<'morning' | 'evening'>('morning');

  const visibleCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (!showPaused && c.status !== 'Active') return false;
        if (q && !c.name.toLowerCase().includes(q) && !c.mobile.includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, search, showPaused]);

  useEffect(() => {
    if (!monthlyCustomerId && visibleCustomers.length > 0) {
      setMonthlyCustomerId(visibleCustomers[0].id);
    } else if (
      monthlyCustomerId &&
      visibleCustomers.length > 0 &&
      !visibleCustomers.some((c) => c.id === monthlyCustomerId)
    ) {
      setMonthlyCustomerId(visibleCustomers[0].id);
    }
  }, [visibleCustomers, monthlyCustomerId]);

  useEffect(() => {
    const dayMap = new Map(
      milkEntries.filter((e) => e.date === selectedDate).map((e) => [e.customerId, e])
    );

    const nextDrafts: Record<string, DraftRow> = {};
    const nextSelected = new Set<string>();

    for (const c of customers) {
      const existing = dayMap.get(c.id);
      if (existing) {
        nextDrafts[c.id] = {
          morning: existing.morningQty > 0 ? String(existing.morningQty) : '',
          evening: existing.eveningQty > 0 ? String(existing.eveningQty) : '',
        };
        nextSelected.add(c.id);
      } else {
        nextDrafts[c.id] = { morning: '', evening: '' };
      }
    }

    setDrafts(nextDrafts);
    setSelectedIds(
      nextSelected.size > 0
        ? nextSelected
        : new Set(customers.filter((c) => c.status === 'Active').map((c) => c.id))
    );
    setSavedBanner(null);

    const firstActive = customers.find((c) => c.status === 'Active');
    if (firstActive) {
      setFocusedField({ customerId: firstActive.id, session: 'morning' });
    }
  }, [selectedDate, milkEntries, customers]);

  const allVisibleSelected =
    visibleCustomers.length > 0 && visibleCustomers.every((c) => selectedIds.has(c.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const c of visibleCustomers) next.delete(c.id);
      } else {
        for (const c of visibleCustomers) next.add(c.id);
      }
      return next;
    });
  };

  const toggleCustomerSelect = (customerId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(customerId)) next.delete(customerId);
      else next.add(customerId);
      return next;
    });
  };

  const updateCell = (customerId: string, session: 'morning' | 'evening', value: string) => {
    setSavedBanner(null);
    setDrafts((prev) => ({
      ...prev,
      [customerId]: {
        morning: session === 'morning' ? value : prev[customerId]?.morning || '',
        evening: session === 'evening' ? value : prev[customerId]?.evening || '',
      },
    }));
    const num = Number(value);
    if (num > 0) {
      setSelectedIds((prev) => new Set(prev).add(customerId));
    }
  };

  const stepCell = (customerId: string, session: 'morning' | 'evening', delta: number) => {
    const row = drafts[customerId] || { morning: '', evening: '' };
    const current = Math.max(0, Number(row[session]) || 0);
    const nextVal = round2(Math.max(0, current + delta));
    updateCell(customerId, session, nextVal === 0 ? '' : String(nextVal));
    setFocusedField({ customerId, session });
    setQuickSession(session);
  };

  const setRowUsual = (customer: Customer) => {
    setSavedBanner(null);
    setDrafts((prev) => ({
      ...prev,
      [customer.id]: {
        morning: customer.defaultMorningQty > 0 ? String(customer.defaultMorningQty) : '',
        evening: customer.defaultEveningQty > 0 ? String(customer.defaultEveningQty) : '',
      },
    }));
    setSelectedIds((prev) => new Set(prev).add(customer.id));
  };

  const skipRow = (customerId: string) => {
    setSavedBanner(null);
    setDrafts((prev) => ({
      ...prev,
      [customerId]: { morning: '', evening: '' },
    }));
  };

  const applyQuickQty = (qty: number) => {
    const targetCustomerId = focusedField?.customerId || visibleCustomers[0]?.id;
    if (!targetCustomerId) return;
    const session = focusedField?.session || quickSession;
    updateCell(targetCustomerId, session, qty === 0 ? '' : String(qty));
  };

  const fillUsualQuantities = () => {
    setSavedBanner(null);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const c of visibleCustomers) {
        if (!selectedIds.has(c.id)) continue;
        next[c.id] = {
          morning: c.defaultMorningQty > 0 ? String(c.defaultMorningQty) : '',
          evening: c.defaultEveningQty > 0 ? String(c.defaultEveningQty) : '',
        };
      }
      return next;
    });
  };

  const summaryTotals = useMemo(() => {
    let totalMorning = 0;
    let totalEvening = 0;
    let totalAmount = 0;
    let count = 0;

    for (const c of customers) {
      const row = drafts[c.id];
      if (!row) continue;
      const m = Math.max(0, Number(row.morning) || 0);
      const e = Math.max(0, Number(row.evening) || 0);
      const tot = round2(m + e);
      if (tot > 0) count += 1;
      totalMorning = round2(totalMorning + m);
      totalEvening = round2(totalEvening + e);
      totalAmount = round2(totalAmount + tot * c.rate);
    }

    return {
      count,
      totalMorning,
      totalEvening,
      totalMilk: round2(totalMorning + totalEvening),
      totalAmount,
    };
  }, [customers, drafts]);

  const handleSaveAll = async () => {
    const rows = customers.map((c) => {
      const row = drafts[c.id] || { morning: '', evening: '' };
      return {
        customerId: c.id,
        morningQty: Math.max(0, Number(row.morning) || 0),
        eveningQty: Math.max(0, Number(row.evening) || 0),
        rate: c.rate,
      };
    });

    await saveDailyEntries(selectedDate, rows);
    setSavedBanner(
      `Saved entries for ${formatDisplayDate(selectedDate)} (${formatLiters(
        summaryTotals.totalMilk
      )} total).`
    );
  };

  // Monthly lookup map: `${date}_${customerId}` -> MilkEntry
  const monthEntryMap = useMemo(() => {
    const map = new Map<string, MilkEntry>();
    for (const entry of milkEntries) {
      if (entry.date.startsWith(selectedMonth)) {
        map.set(`${entry.date}_${entry.customerId}`, entry);
      }
    }
    return map;
  }, [milkEntries, selectedMonth]);

  const daysCount = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);
  const firstWeekday = useMemo(() => getFirstWeekdayOfMonth(selectedMonth), [selectedMonth]);
  const daysArray = useMemo(
    () => Array.from({ length: daysCount }, (_, i) => i + 1),
    [daysCount]
  );

  const monthTotalsByCustomer = useMemo(() => {
    const totals = new Map<string, { liters: number; amount: number }>();
    for (const c of visibleCustomers) {
      let liters = 0;
      let amount = 0;
      for (const day of daysArray) {
        const dateISO = `${selectedMonth}-${String(day).padStart(2, '0')}`;
        const entry = monthEntryMap.get(`${dateISO}_${c.id}`);
        if (entry) {
          liters = round2(liters + entry.totalQty);
          amount = round2(amount + entry.amount);
        }
      }
      totals.set(c.id, { liters, amount });
    }
    return totals;
  }, [visibleCustomers, daysArray, selectedMonth, monthEntryMap]);

  const openDayEditor = (customer: Customer, dateISO: string) => {
    const existing = monthEntryMap.get(`${dateISO}_${customer.id}`);
    setEditingDayCell({ customer, date: dateISO });
    setCellMorning(existing && existing.morningQty > 0 ? String(existing.morningQty) : '');
    setCellEvening(existing && existing.eveningQty > 0 ? String(existing.eveningQty) : '');
    setCellSession('morning');
  };

  const handleSaveSingleDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDayCell) return;
    await saveSingleEntry(
      editingDayCell.date,
      editingDayCell.customer.id,
      Math.max(0, Number(cellMorning) || 0),
      Math.max(0, Number(cellEvening) || 0)
    );
    setEditingDayCell(null);
  };

  const activeSession = focusedField?.session || quickSession;
  const focusedCustomer = focusedField
    ? customers.find((c) => c.id === focusedField.customerId)
    : null;
  const activeMonthCustomer =
    visibleCustomers.find((c) => c.id === monthlyCustomerId) || visibleCustomers[0];
  const todayISO = getTodayISO();

  if (loading) {
    return <LoadingState />;
  }

  return (
    <div className={`space-y-3.5 sm:space-y-4 ${viewMode === 'daily' ? 'pb-20 md:pb-0' : ''}`}>
      {/* Header + Daily/Monthly Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Milk Entries
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {viewMode === 'daily'
              ? 'Tap Usual, Skip, or +/- buttons for super fast daily entry.'
              : 'View or tap any date in the month to enter or update milk.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                viewMode === 'daily'
                  ? 'bg-green-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Daily Entry</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                viewMode === 'monthly'
                  ? 'bg-green-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>Monthly View</span>
            </button>
          </div>

          {viewMode === 'daily' && (
            <Button
              size="lg"
              onClick={handleSaveAll}
              disabled={saving || customers.length === 0}
              className="hidden md:inline-flex"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save All Entries'}
            </Button>
          )}
        </div>
      </div>

      {savedBanner && viewMode === 'daily' && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-green-50 border border-green-200 text-xs sm:text-sm font-medium text-green-900">
          <Check className="w-4 h-4 text-green-700 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* ==================== DAILY VIEW ==================== */}
      {viewMode === 'daily' && (
        <>
          <div className="space-y-2.5">
            {/* Row 1: Date & 1-Tap Mark All Usual */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 flex-1 md:flex-none">
                <button
                  type="button"
                  onClick={() => setSelectedDate(shiftDateISO(selectedDate, -1))}
                  aria-label="Previous day"
                  className="h-10 w-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="flex-1 md:w-44 h-10 px-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDate(shiftDateISO(selectedDate, 1))}
                  aria-label="Next day"
                  className="h-10 w-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <Button
                variant="secondary"
                size="md"
                onClick={fillUsualQuantities}
                className="shrink-0 h-10 px-3"
              >
                <Sparkles className="w-4 h-4" />
                <span className="hidden sm:inline">Mark All Usual</span>
                <span className="sm:hidden">All Usual</span>
              </Button>
            </div>

            {/* Row 2: Search + Filter/Options */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search customer..."
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowOptions((v) => !v)}
                className={`md:hidden h-10 px-3 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 ${
                  showOptions
                    ? 'bg-green-50 border-green-300 text-green-800'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
                aria-label="More options"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <div className="hidden md:flex items-center gap-2.5">
                <label className="inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-green-700 rounded"
                  />
                  <span>Select All</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={showPaused}
                    onChange={(e) => setShowPaused(e.target.checked)}
                    className="w-3.5 h-3.5 accent-green-700 rounded"
                  />
                  Show Paused
                </label>
              </div>
            </div>

            {showOptions && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 md:hidden">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-green-700 rounded"
                  />
                  Select All
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={showPaused}
                    onChange={(e) => setShowPaused(e.target.checked)}
                    className="w-3.5 h-3.5 accent-green-700 rounded"
                  />
                  Show Paused
                </label>
                {selectedDate !== todayISO && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayISO)}
                    className="text-xs font-semibold text-green-700"
                  >
                    Today
                  </button>
                )}
              </div>
            )}

            {/* Row 3: Quick Tap Strip */}
            <div className="bg-white border border-slate-200/90 rounded-xl p-2.5 sm:px-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="font-medium">Tap Qty:</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = activeSession === 'morning' ? 'evening' : 'morning';
                    setQuickSession(next);
                    if (focusedField) {
                      setFocusedField({ ...focusedField, session: next });
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-green-700 text-white text-xs font-semibold cursor-pointer capitalize"
                >
                  {activeSession} ▾
                </button>
                {focusedCustomer && (
                  <span className="text-slate-500 truncate max-w-[160px] sm:max-w-xs">
                    • {focusedCustomer.name}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_QUANTITIES.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyQuickQty(opt.value)}
                    className="h-8 px-2.5 rounded-lg border border-green-200 bg-green-50/70 hover:bg-green-100 text-green-900 text-xs font-semibold cursor-pointer active:scale-95"
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyQuickQty(0)}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-medium cursor-pointer"
                >
                  0
                </button>
              </div>
            </div>
          </div>

          {customers.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Milk className="w-5 h-5" />}
                title="No customers yet"
                description="Add customers first so you can record daily morning and evening milk entries."
                action={<Button onClick={() => onNavigate('customers')}>Go to Customers</Button>}
              />
            </Card>
          ) : visibleCustomers.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search className="w-5 h-5" />}
                title="No matching customers"
                description="Try a different name or toggle Show Paused customers."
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
                        <th className="py-3 pl-4 pr-2 w-10">
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={toggleSelectAll}
                            className="w-4 h-4 accent-green-700 rounded"
                            aria-label="Select all customers"
                          />
                        </th>
                        <th className="py-3 px-3">Customer</th>
                        <th className="py-3 px-3 w-44">Morning (L)</th>
                        <th className="py-3 px-3 w-44">Evening (L)</th>
                        <th className="py-3 px-3 text-right">Total</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-right">1-Tap</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleCustomers.map((customer) => {
                        const row = drafts[customer.id] || { morning: '', evening: '' };
                        const morningVal = Math.max(0, Number(row.morning) || 0);
                        const eveningVal = Math.max(0, Number(row.evening) || 0);
                        const totalQty = round2(morningVal + eveningVal);
                        const amount = round2(totalQty * customer.rate);
                        const isMorningFocused =
                          focusedField?.customerId === customer.id &&
                          focusedField.session === 'morning';
                        const isEveningFocused =
                          focusedField?.customerId === customer.id &&
                          focusedField.session === 'evening';

                        return (
                          <tr key={customer.id} className="hover:bg-slate-50/50">
                            <td className="py-2.5 pl-4 pr-2">
                              <input
                                type="checkbox"
                                checked={selectedIds.has(customer.id)}
                                onChange={() => toggleCustomerSelect(customer.id)}
                                className="w-4 h-4 accent-green-700 rounded"
                                aria-label={`Select ${customer.name}`}
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-full bg-green-50 text-green-700 flex items-center justify-center shrink-0">
                                  <User className="w-4 h-4" />
                                </span>
                                <div>
                                  <p className="font-semibold text-slate-900">{customer.name}</p>
                                  <p className="text-xs text-slate-500">
                                    {customer.milkType} •{' '}
                                    {formatCurrency(customer.rate, settings.currency)}/L • Usual:{' '}
                                    {formatLiters(
                                      round2(
                                        customer.defaultMorningQty + customer.defaultEveningQty
                                      )
                                    )}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => stepCell(customer.id, 'morning', -0.25)}
                                  className="w-8 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                                  aria-label="Decrease morning"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  step="0.25"
                                  min="0"
                                  value={row.morning}
                                  onFocus={() => {
                                    setFocusedField({
                                      customerId: customer.id,
                                      session: 'morning',
                                    });
                                    setQuickSession('morning');
                                  }}
                                  onChange={(e) =>
                                    updateCell(customer.id, 'morning', e.target.value)
                                  }
                                  placeholder="0"
                                  className={`w-full h-10 px-2 text-center rounded-lg border text-sm font-semibold tabular-nums focus:outline-none ${
                                    isMorningFocused
                                      ? 'border-green-600 ring-2 ring-green-600/20 bg-green-50/20'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => stepCell(customer.id, 'morning', 0.25)}
                                  className="w-8 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                                  aria-label="Increase morning"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => stepCell(customer.id, 'evening', -0.25)}
                                  className="w-8 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                                  aria-label="Decrease evening"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  step="0.25"
                                  min="0"
                                  value={row.evening}
                                  onFocus={() => {
                                    setFocusedField({
                                      customerId: customer.id,
                                      session: 'evening',
                                    });
                                    setQuickSession('evening');
                                  }}
                                  onChange={(e) =>
                                    updateCell(customer.id, 'evening', e.target.value)
                                  }
                                  placeholder="0"
                                  className={`w-full h-10 px-2 text-center rounded-lg border text-sm font-semibold tabular-nums focus:outline-none ${
                                    isEveningFocused
                                      ? 'border-green-600 ring-2 ring-green-600/20 bg-green-50/20'
                                      : 'border-slate-200 bg-white'
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => stepCell(customer.id, 'evening', 0.25)}
                                  className="w-8 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                                  aria-label="Increase evening"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-green-50 text-green-800 text-xs font-bold tabular-nums">
                                {formatLiters(totalQty)}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-green-700 tabular-nums">
                              {formatCurrency(amount, settings.currency)}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setRowUsual(customer)}
                                  className="px-2.5 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-800 text-xs font-semibold cursor-pointer"
                                >
                                  Usual
                                </button>
                                <button
                                  type="button"
                                  onClick={() => skipRow(customer.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium cursor-pointer"
                                >
                                  Skip
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Clean Mobile Customer Cards with 1-Tap Usual / Skip / Steppers */}
              <div className="space-y-2.5 md:hidden">
                {visibleCustomers.map((customer) => {
                  const row = drafts[customer.id] || { morning: '', evening: '' };
                  const morningVal = Math.max(0, Number(row.morning) || 0);
                  const eveningVal = Math.max(0, Number(row.evening) || 0);
                  const totalQty = round2(morningVal + eveningVal);
                  const amount = round2(totalQty * customer.rate);

                  return (
                    <Card key={customer.id} className="p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {customer.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {customer.milkType} •{' '}
                            {formatCurrency(customer.rate, settings.currency)}/L • Usual:{' '}
                            {formatLiters(
                              round2(customer.defaultMorningQty + customer.defaultEveningQty)
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRowUsual(customer)}
                            className="px-2.5 py-1 rounded-lg bg-green-50 border border-green-200 text-green-800 text-xs font-semibold cursor-pointer active:scale-95"
                          >
                            Usual
                          </button>
                          <button
                            type="button"
                            onClick={() => skipRow(customer.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-xs font-medium cursor-pointer active:scale-95"
                          >
                            Skip
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        {/* Morning stepper */}
                        <div>
                          <span className="block text-[11px] font-medium text-slate-500 mb-1">
                            Morning (L)
                          </span>
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => stepCell(customer.id, 'morning', -0.25)}
                              className="w-9 h-10 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 active:bg-slate-100"
                              aria-label="Decrease morning"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              step="0.25"
                              min="0"
                              value={row.morning}
                              onFocus={() => {
                                setFocusedField({ customerId: customer.id, session: 'morning' });
                                setQuickSession('morning');
                              }}
                              onChange={(e) =>
                                updateCell(customer.id, 'morning', e.target.value)
                              }
                              placeholder="0"
                              className="w-full h-10 px-1 text-center border border-slate-200 text-sm font-bold tabular-nums focus:outline-none focus:border-green-600"
                            />
                            <button
                              type="button"
                              onClick={() => stepCell(customer.id, 'morning', 0.25)}
                              className="w-9 h-10 rounded-r-xl border border-l-0 border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 active:bg-slate-100"
                              aria-label="Increase morning"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Evening stepper */}
                        <div>
                          <span className="block text-[11px] font-medium text-slate-500 mb-1">
                            Evening (L)
                          </span>
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => stepCell(customer.id, 'evening', -0.25)}
                              className="w-9 h-10 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 active:bg-slate-100"
                              aria-label="Decrease evening"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              step="0.25"
                              min="0"
                              value={row.evening}
                              onFocus={() => {
                                setFocusedField({ customerId: customer.id, session: 'evening' });
                                setQuickSession('evening');
                              }}
                              onChange={(e) =>
                                updateCell(customer.id, 'evening', e.target.value)
                              }
                              placeholder="0"
                              className="w-full h-10 px-1 text-center border border-slate-200 text-sm font-bold tabular-nums focus:outline-none focus:border-green-600"
                            />
                            <button
                              type="button"
                              onClick={() => stepCell(customer.id, 'evening', 0.25)}
                              className="w-9 h-10 rounded-r-xl border border-l-0 border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 active:bg-slate-100"
                              aria-label="Increase evening"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-green-50 text-green-800 font-bold tabular-nums">
                          Total: {formatLiters(totalQty)}
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatCurrency(amount, settings.currency)}
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}

          {/* Desktop Bottom Summary Bar */}
          <Card className="hidden md:flex p-4 items-center justify-between gap-4 bg-white">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <div className="flex items-center gap-1.5">
                <User className="w-4 h-4 text-slate-400" />
                <span className="text-slate-500">Customers:</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {summaryTotals.count}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-500" />
                <span className="text-slate-500">Morning:</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatLiters(summaryTotals.totalMorning)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Moon className="w-4 h-4 text-indigo-500" />
                <span className="text-slate-500">Evening:</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatLiters(summaryTotals.totalEvening)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Milk className="w-4 h-4 text-green-700" />
                <span className="text-slate-500">Total Milk:</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatLiters(summaryTotals.totalMilk)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Total Amount: </span>
                <span className="font-bold text-green-700 tabular-nums">
                  {formatCurrency(summaryTotals.totalAmount, settings.currency)}
                </span>
              </div>
            </div>

            <Button
              size="lg"
              onClick={handleSaveAll}
              disabled={saving || customers.length === 0}
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save All Entries'}
            </Button>
          </Card>

          {/* Mobile Docked Save Bar */}
          {customers.length > 0 && (
            <div className="md:hidden fixed bottom-[58px] inset-x-0 z-30 bg-white border-t border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 no-print">
              <div className="flex items-center gap-4 text-xs">
                <div>
                  <p className="text-slate-500">Total Milk</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatLiters(summaryTotals.totalMilk)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Amount</p>
                  <p className="text-sm font-bold text-green-700 tabular-nums">
                    {formatCurrency(summaryTotals.totalAmount, settings.currency)}
                  </p>
                </div>
              </div>

              <Button
                size="md"
                onClick={handleSaveAll}
                disabled={saving}
                className="px-5 shrink-0"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save All'}
              </Button>
            </div>
          )}
        </>
      )}

      {/* ==================== MONTHLY VIEW ==================== */}
      {viewMode === 'monthly' && (
        <div className="space-y-4">
          {/* Month & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedMonth(shiftMonthISO(selectedMonth, -1))}
                aria-label="Previous month"
                className="h-10 w-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="flex-1 sm:w-48 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
              <button
                type="button"
                onClick={() => setSelectedMonth(shiftMonthISO(selectedMonth, 1))}
                aria-label="Next month"
                className="h-10 w-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer..."
                className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>
          </div>

          {visibleCustomers.length === 0 ? (
            <Card>
              <EmptyState
                icon={<CalendarDays className="w-5 h-5" />}
                title="No customers to show"
                description="Add customers or adjust your search to see the monthly register."
              />
            </Card>
          ) : (
            <>
              {/* Desktop Monthly Register Matrix */}
              <Card className="hidden lg:block overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Monthly Register for{' '}
                    <strong className="text-slate-900">{formatMonthLabel(selectedMonth)}</strong>
                    {' — '}Click any cell to edit that day, or click a day number to open Daily Entry.
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-green-50/80 border-b border-slate-200 text-slate-600">
                        <th className="sticky left-0 z-10 bg-green-50 py-2.5 px-3 text-left font-semibold min-w-[155px] border-r border-slate-200">
                          Customer
                        </th>
                        {daysArray.map((day) => {
                          const dateISO = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                          const isToday = dateISO === todayISO;
                          return (
                            <th
                              key={day}
                              className={`py-2 px-1 text-center font-semibold min-w-[34px] ${
                                isToday ? 'bg-green-200/70 text-green-900' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDate(dateISO);
                                  setViewMode('daily');
                                }}
                                title={`Open Daily Entry for ${dateISO}`}
                                className="w-full py-0.5 rounded hover:bg-green-200/60 cursor-pointer tabular-nums"
                              >
                                {day}
                              </button>
                            </th>
                          );
                        })}
                        <th className="py-2.5 px-3 text-right font-semibold border-l border-slate-200 min-w-[70px]">
                          Total L
                        </th>
                        <th className="py-2.5 px-3 text-right font-semibold min-w-[85px]">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleCustomers.map((customer) => {
                        const custTotals = monthTotalsByCustomer.get(customer.id) || {
                          liters: 0,
                          amount: 0,
                        };
                        return (
                          <tr key={customer.id} className="hover:bg-slate-50/70">
                            <td className="sticky left-0 z-10 bg-white py-2.5 px-3 font-medium text-slate-900 border-r border-slate-200 truncate max-w-[165px]">
                              {customer.name}
                            </td>
                            {daysArray.map((day) => {
                              const dateISO = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                              const entry = monthEntryMap.get(`${dateISO}_${customer.id}`);
                              const isToday = dateISO === todayISO;
                              return (
                                <td
                                  key={day}
                                  className={`p-0.5 text-center border-r border-slate-50 ${
                                    isToday ? 'bg-green-50/40' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => openDayEditor(customer, dateISO)}
                                    className={`w-full h-8 rounded text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                                      entry
                                        ? 'bg-green-50 text-green-800 hover:bg-green-100'
                                        : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600'
                                    }`}
                                    title={`${customer.name} • ${dateISO}`}
                                  >
                                    {entry ? entry.totalQty : '·'}
                                  </button>
                                </td>
                              );
                            })}
                            <td className="py-2.5 px-3 text-right font-bold text-slate-900 border-l border-slate-200 tabular-nums">
                              {formatLiters(custTotals.liters)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-green-700 tabular-nums">
                              {formatCurrency(custTotals.amount, settings.currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile & Tablet Clean Monthly Calendar View */}
              <div className="lg:hidden space-y-3">
                {/* Customer Picker + Monthly Total */}
                {activeMonthCustomer && (
                  <Card className="p-3.5 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Select Customer
                      </label>
                      <select
                        value={activeMonthCustomer.id}
                        onChange={(e) => setMonthlyCustomerId(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-green-600/20"
                      >
                        {visibleCustomers.map((c) => {
                          const tot = monthTotalsByCustomer.get(c.id);
                          return (
                            <option key={c.id} value={c.id}>
                              {c.name} ({formatLiters(tot?.liters || 0)})
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-green-50/80 border border-green-100 p-3">
                        <p className="text-[11px] text-slate-600">Month Milk</p>
                        <p className="text-base font-bold text-green-800 tabular-nums mt-0.5">
                          {formatLiters(
                            monthTotalsByCustomer.get(activeMonthCustomer.id)?.liters || 0
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                        <p className="text-[11px] text-slate-600">Month Bill</p>
                        <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                          {formatCurrency(
                            monthTotalsByCustomer.get(activeMonthCustomer.id)?.amount || 0,
                            settings.currency
                          )}
                        </p>
                      </div>
                    </div>
                  </Card>
                )}

                {/* 7-Column Calendar Grid */}
                {activeMonthCustomer && (
                  <Card className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-slate-900">
                        {formatMonthLabel(selectedMonth)} Calendar
                      </h2>
                      <span className="text-[11px] text-slate-500">Tap any date to edit</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 pb-1">
                      <span>Sun</span>
                      <span>Mon</span>
                      <span>Tue</span>
                      <span>Wed</span>
                      <span>Thu</span>
                      <span>Fri</span>
                      <span>Sat</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: firstWeekday }).map((_, idx) => (
                        <div key={`empty-${idx}`} className="h-14" />
                      ))}

                      {daysArray.map((day) => {
                        const dateISO = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                        const entry = monthEntryMap.get(
                          `${dateISO}_${activeMonthCustomer.id}`
                        );
                        const isToday = dateISO === todayISO;

                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => openDayEditor(activeMonthCustomer, dateISO)}
                            className={`h-14 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors active:scale-95 ${
                              entry
                                ? 'bg-green-50 border-green-200 text-green-900'
                                : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50'
                            } ${isToday ? 'ring-2 ring-green-600/40' : ''}`}
                          >
                            <span
                              className={`text-[11px] font-semibold ${
                                isToday ? 'text-green-800' : 'text-slate-500'
                              }`}
                            >
                              {day}
                            </span>
                            <span
                              className={`text-[11px] font-bold tabular-nums ${
                                entry ? 'text-green-800' : 'text-slate-300'
                              }`}
                            >
                              {entry ? `${entry.totalQty}L` : '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Quick Day Cell Editor Modal (Used in Monthly View) */}
      <Modal
        open={Boolean(editingDayCell)}
        onClose={() => setEditingDayCell(null)}
        title={editingDayCell ? editingDayCell.customer.name : 'Edit Milk Entry'}
        subtitle={editingDayCell ? formatDisplayDate(editingDayCell.date) : ''}
        maxWidth="max-w-md"
      >
        {editingDayCell && (
          <form onSubmit={handleSaveSingleDay} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  const c = editingDayCell.customer;
                  setCellMorning(c.defaultMorningQty > 0 ? String(c.defaultMorningQty) : '');
                  setCellEvening(c.defaultEveningQty > 0 ? String(c.defaultEveningQty) : '');
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Use Usual (
                {formatLiters(
                  round2(
                    editingDayCell.customer.defaultMorningQty +
                      editingDayCell.customer.defaultEveningQty
                  )
                )}
                )
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setCellMorning('');
                  setCellEvening('');
                }}
              >
                Skip Day (0)
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Morning (L)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={cellMorning}
                  onFocus={() => setCellSession('morning')}
                  onChange={(e) => setCellMorning(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Evening (L)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={cellEvening}
                  onFocus={() => setCellSession('evening')}
                  onChange={(e) => setCellEvening(e.target.value)}
                  placeholder="0"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-green-600/20 focus:border-green-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>Quick Fill ({cellSession}):</span>
                <button
                  type="button"
                  onClick={() =>
                    setCellSession((s) => (s === 'morning' ? 'evening' : 'morning'))
                  }
                  className="text-green-700 font-semibold cursor-pointer"
                >
                  Switch to {cellSession === 'morning' ? 'Evening' : 'Morning'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_QUANTITIES.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      if (cellSession === 'morning') setCellMorning(String(opt.value));
                      else setCellEvening(String(opt.value));
                    }}
                    className="h-9 px-3 rounded-lg border border-green-200 bg-green-50 text-green-900 text-xs font-semibold cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-sm">
              <span className="text-slate-600">
                Total:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatLiters(
                    round2(
                      Math.max(0, Number(cellMorning) || 0) +
                        Math.max(0, Number(cellEvening) || 0)
                    )
                  )}
                </strong>
              </span>
              <span className="font-bold text-green-700 tabular-nums">
                {formatCurrency(
                  round2(
                    (Math.max(0, Number(cellMorning) || 0) +
                      Math.max(0, Number(cellEvening) || 0)) *
                      editingDayCell.customer.rate
                  ),
                  settings.currency
                )}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingDayCell(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Entry'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
