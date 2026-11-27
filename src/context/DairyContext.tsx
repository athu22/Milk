import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  Bill,
  Customer,
  DairySettings,
  MilkEntry,
  Payment,
  PaymentMethod,
} from '../types/dairy';
import {
  deleteCustomerRecord,
  deletePaymentRecord,
  loadDairyData,
  replaceAllData,
  saveBillsBatch,
  saveCustomerRecord,
  saveMilkEntriesBatch,
  savePaymentRecord,
  saveSettingsRecord,
} from '../lib/storage';
import { buildBillsForMonth, getCustomerBalance } from '../lib/accounting';
import { createSampleData, DEFAULT_SETTINGS } from '../lib/seedData';
import { round2 } from '../lib/format';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export interface CustomerFormInput {
  id?: string;
  name: string;
  mobile: string;
  milkType: Customer['milkType'];
  defaultMorningQty: number;
  defaultEveningQty: number;
  rate: number;
  openingBalance: number;
  status: Customer['status'];
  address?: string;
}

export interface MilkRowDraft {
  customerId: string;
  morningQty: number;
  eveningQty: number;
  rate: number;
}

export interface PaymentFormInput {
  customerId: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  note?: string;
}

interface DairyContextValue {
  customers: Customer[];
  milkEntries: MilkEntry[];
  payments: Payment[];
  bills: Bill[];
  settings: DairySettings;
  loading: boolean;
  saving: boolean;
  error: string | null;
  storageMode: 'firebase' | 'local';
  storageWarning?: string;
  toast: ToastMessage | null;
  customerBalances: Map<string, ReturnType<typeof getCustomerBalance>>;
  clearToast: () => void;
  clearError: () => void;
  showToast: (text: string, type?: 'success' | 'error') => void;
  refreshData: () => Promise<void>;
  saveCustomer: (input: CustomerFormInput) => Promise<Customer>;
  removeCustomer: (customerId: string) => Promise<void>;
  saveDailyEntries: (date: string, rows: MilkRowDraft[]) => Promise<void>;
  saveSingleEntry: (
    date: string,
    customerId: string,
    morningQty: number,
    eveningQty: number
  ) => Promise<void>;
  recordPayment: (input: PaymentFormInput) => Promise<Payment>;
  removePayment: (paymentId: string) => Promise<void>;
  generateMonthlyBills: (month: string) => Promise<Bill[]>;
  updateSettings: (next: DairySettings) => Promise<void>;
  resetToSampleData: () => Promise<void>;
  clearAllRecords: () => Promise<void>;
}

const DairyContext = createContext<DairyContextValue | null>(null);

export const DairyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [milkEntries, setMilkEntries] = useState<MilkEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [settings, setSettings] = useState<DairySettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<'firebase' | 'local'>('local');
  const [storageWarning, setStorageWarning] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loadDairyData();
      setCustomers(result.data.customers);
      setMilkEntries(result.data.milkEntries);
      setPayments(result.data.payments);
      setBills(result.data.bills);
      setSettings(result.data.settings);
      setStorageMode(result.mode);
      setStorageWarning(result.warning);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dairy records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const customerBalances = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getCustomerBalance>>();
    for (const c of customers) {
      map.set(c.id, getCustomerBalance(c, milkEntries, payments));
    }
    return map;
  }, [customers, milkEntries, payments]);

  const syncMonthsBills = useCallback(
    async (
      months: string[],
      nextCustomers: Customer[],
      nextEntries: MilkEntry[],
      nextPayments: Payment[],
      currentBills: Bill[]
    ) => {
      if (months.length === 0) return;
      const updatedMap = new Map(currentBills.map((b) => [b.id, b]));
      const changedBills: Bill[] = [];

      for (const month of months) {
        const computed = buildBillsForMonth(
          month,
          nextCustomers,
          nextEntries,
          nextPayments,
          Array.from(updatedMap.values())
        );
        for (const bill of computed) {
          updatedMap.set(bill.id, bill);
          changedBills.push(bill);
        }
      }

      if (changedBills.length > 0) {
        await saveBillsBatch(changedBills);
        setBills(Array.from(updatedMap.values()));
      }
    },
    []
  );

  const saveCustomer = useCallback(
    async (input: CustomerFormInput): Promise<Customer> => {
      setSaving(true);
      setError(null);
      try {
        const now = new Date().toISOString();
        const existing = input.id ? customers.find((c) => c.id === input.id) : undefined;
        const customer: Customer = {
          id: existing?.id || `cust_${Date.now()}`,
          name: input.name.trim(),
          mobile: input.mobile.trim(),
          milkType: input.milkType,
          defaultMorningQty: round2(Math.max(0, input.defaultMorningQty)),
          defaultEveningQty: round2(Math.max(0, input.defaultEveningQty)),
          rate: round2(Math.max(0, input.rate)),
          openingBalance: round2(Math.max(0, input.openingBalance || 0)),
          status: input.status,
          address: input.address?.trim() || '',
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        };

        await saveCustomerRecord(customer);
        const nextCustomers = existing
          ? customers.map((c) => (c.id === customer.id ? customer : c))
          : [...customers, customer];
        setCustomers(nextCustomers);
        showToast(existing ? 'Customer details updated.' : 'New customer added.');
        return customer;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not save customer.';
        setError(msg);
        showToast(msg, 'error');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [customers, showToast]
  );

  const removeCustomer = useCallback(
    async (customerId: string) => {
      setSaving(true);
      setError(null);
      try {
        await deleteCustomerRecord(customerId);
        setCustomers((prev) => prev.filter((c) => c.id !== customerId));
        showToast('Customer removed.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not delete customer.';
        setError(msg);
        showToast(msg, 'error');
      } finally {
        setSaving(false);
      }
    },
    [showToast]
  );

  const saveDailyEntries = useCallback(
    async (date: string, rows: MilkRowDraft[]) => {
      setSaving(true);
      setError(null);
      try {
        const now = new Date().toISOString();
        const existingForDate = new Map(
          milkEntries.filter((e) => e.date === date).map((e) => [e.customerId, e])
        );

        const upsertEntries: MilkEntry[] = [];
        const deleteEntryIds: string[] = [];

        for (const row of rows) {
          const morningQty = round2(Math.max(0, row.morningQty || 0));
          const eveningQty = round2(Math.max(0, row.eveningQty || 0));
          const totalQty = round2(morningQty + eveningQty);
          const entryId = `${date}_${row.customerId}`;

          if (totalQty > 0) {
            upsertEntries.push({
              id: entryId,
              date,
              customerId: row.customerId,
              morningQty,
              eveningQty,
              totalQty,
              rate: round2(Math.max(0, row.rate)),
              amount: round2(totalQty * row.rate),
              updatedAt: now,
            });
          } else if (existingForDate.has(row.customerId)) {
            deleteEntryIds.push(entryId);
          }
        }

        await saveMilkEntriesBatch(upsertEntries, deleteEntryIds);

        const entryMap = new Map(milkEntries.map((e) => [e.id, e]));
        for (const id of deleteEntryIds) {
          entryMap.delete(id);
        }
        for (const entry of upsertEntries) {
          entryMap.set(entry.id, entry);
        }
        const nextEntries = Array.from(entryMap.values());
        setMilkEntries(nextEntries);

        const month = date.slice(0, 7);
        const existingMonthBills = bills.some((b) => b.month === month);
        if (existingMonthBills) {
          await syncMonthsBills([month], customers, nextEntries, payments, bills);
        }

        showToast(`Saved milk entries for ${upsertEntries.length} customer(s).`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save milk entries.';
        setError(msg);
        showToast(msg, 'error');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [bills, customers, milkEntries, payments, showToast, syncMonthsBills]
  );

  const saveSingleEntry = useCallback(
    async (date: string, customerId: string, morningQty: number, eveningQty: number) => {
      const customer = customers.find((c) => c.id === customerId);
      if (!customer) return;
      setSaving(true);
      setError(null);
      try {
        const m = round2(Math.max(0, morningQty || 0));
        const e = round2(Math.max(0, eveningQty || 0));
        const totalQty = round2(m + e);
        const entryId = `${date}_${customerId}`;

        const upsertEntries: MilkEntry[] = [];
        const deleteEntryIds: string[] = [];

        if (totalQty > 0) {
          upsertEntries.push({
            id: entryId,
            date,
            customerId,
            morningQty: m,
            eveningQty: e,
            totalQty,
            rate: customer.rate,
            amount: round2(totalQty * customer.rate),
            updatedAt: new Date().toISOString(),
          });
        } else {
          deleteEntryIds.push(entryId);
        }

        await saveMilkEntriesBatch(upsertEntries, deleteEntryIds);

        const entryMap = new Map(milkEntries.map((item) => [item.id, item]));
        for (const id of deleteEntryIds) {
          entryMap.delete(id);
        }
        for (const entry of upsertEntries) {
          entryMap.set(entry.id, entry);
        }
        const nextEntries = Array.from(entryMap.values());
        setMilkEntries(nextEntries);

        const month = date.slice(0, 7);
        if (bills.some((b) => b.month === month)) {
          await syncMonthsBills([month], customers, nextEntries, payments, bills);
        }

        showToast(
          totalQty > 0
            ? `Saved ${totalQty} L for ${customer.name} on ${date}.`
            : `Cleared entry for ${customer.name} on ${date}.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save milk entry.';
        setError(msg);
        showToast(msg, 'error');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [bills, customers, milkEntries, payments, showToast, syncMonthsBills]
  );

  const recordPayment = useCallback(
    async (input: PaymentFormInput): Promise<Payment> => {
      setSaving(true);
      setError(null);
      try {
        const payment: Payment = {
          id: `pay_${Date.now()}`,
          customerId: input.customerId,
          amount: round2(Math.max(0, input.amount)),
          method: input.method,
          date: input.date,
          note: input.note?.trim() || '',
          createdAt: new Date().toISOString(),
        };

        await savePaymentRecord(payment);
        const nextPayments = [payment, ...payments];
        setPayments(nextPayments);

        const affectedMonths = Array.from(
          new Set(bills.filter((b) => b.customerId === input.customerId).map((b) => b.month))
        );
        if (affectedMonths.length > 0) {
          await syncMonthsBills(affectedMonths, customers, milkEntries, nextPayments, bills);
        }

        showToast('Payment saved and customer balance updated.');
        return payment;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save payment.';
        setError(msg);
        showToast(msg, 'error');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [bills, customers, milkEntries, payments, showToast, syncMonthsBills]
  );

  const removePayment = useCallback(
    async (paymentId: string) => {
      setSaving(true);
      setError(null);
      try {
        const target = payments.find((p) => p.id === paymentId);
        await deletePaymentRecord(paymentId);
        const nextPayments = payments.filter((p) => p.id !== paymentId);
        setPayments(nextPayments);

        if (target) {
          const affectedMonths = Array.from(
            new Set(bills.filter((b) => b.customerId === target.customerId).map((b) => b.month))
          );
          if (affectedMonths.length > 0) {
            await syncMonthsBills(affectedMonths, customers, milkEntries, nextPayments, bills);
          }
        }
        showToast('Payment entry deleted.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not delete payment.';
        setError(msg);
        showToast(msg, 'error');
      } finally {
        setSaving(false);
      }
    },
    [bills, customers, milkEntries, payments, showToast, syncMonthsBills]
  );

  const generateMonthlyBills = useCallback(
    async (month: string): Promise<Bill[]> => {
      setSaving(true);
      setError(null);
      try {
        const generated = buildBillsForMonth(month, customers, milkEntries, payments, bills);
        await saveBillsBatch(generated);

        const billMap = new Map(bills.map((b) => [b.id, b]));
        for (const b of generated) {
          billMap.set(b.id, b);
        }
        setBills(Array.from(billMap.values()));

        if (generated.length === 0) {
          showToast('No milk deliveries found for the selected month.', 'error');
        } else {
          showToast(`Generated ${generated.length} monthly bill(s).`);
        }
        return generated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to generate bills.';
        setError(msg);
        showToast(msg, 'error');
        return [];
      } finally {
        setSaving(false);
      }
    },
    [bills, customers, milkEntries, payments, showToast]
  );

  const updateSettings = useCallback(
    async (next: DairySettings) => {
      setSaving(true);
      setError(null);
      try {
        await saveSettingsRecord(next);
        setSettings(next);
        showToast('Settings saved.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not save settings.';
        setError(msg);
        showToast(msg, 'error');
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [showToast]
  );

  const resetToSampleData = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const sample = createSampleData();
      await replaceAllData(sample);
      setCustomers(sample.customers);
      setMilkEntries(sample.milkEntries);
      setPayments(sample.payments);
      setBills(sample.bills);
      setSettings(sample.settings);
      showToast('Sample dairy data loaded.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load sample data.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  }, [showToast]);

  const clearAllRecords = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const empty = {
        customers: [],
        milkEntries: [],
        payments: [],
        bills: [],
        settings,
      };
      await replaceAllData(empty);
      setCustomers([]);
      setMilkEntries([]);
      setPayments([]);
      setBills([]);
      showToast('All customer and billing records cleared.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to clear records.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  }, [settings, showToast]);

  return (
    <DairyContext.Provider
      value={{
        customers,
        milkEntries,
        payments,
        bills,
        settings,
        loading,
        saving,
        error,
        storageMode,
        storageWarning,
        toast,
        customerBalances,
        clearToast: () => setToast(null),
        clearError: () => setError(null),
        showToast,
        refreshData,
        saveCustomer,
        removeCustomer,
        saveDailyEntries,
        saveSingleEntry,
        recordPayment,
        removePayment,
        generateMonthlyBills,
        updateSettings,
        resetToSampleData,
        clearAllRecords,
      }}
    >
      {children}
    </DairyContext.Provider>
  );
};

export function useDairy(): DairyContextValue {
  const ctx = useContext(DairyContext);
  if (!ctx) throw new Error('useDairy must be used within DairyProvider');
  return ctx;
}
