import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type {
  Bill,
  Customer,
  DairyDataSnapshot,
  DairySettings,
  MilkEntry,
  Payment,
} from '../types/dairy';
import { getFirestoreInstance } from './firebase';
import { createSampleData, DEFAULT_SETTINGS } from './seedData';

const LOCAL_STORAGE_KEY = 'greenmeadow_dairy_data_v1';

const COLLECTIONS = {
  customers: 'customers',
  milkEntries: 'milkEntries',
  payments: 'payments',
  bills: 'bills',
  settings: 'settings',
} as const;

function readLocalSnapshot(): DairyDataSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DairyDataSnapshot>;
      return {
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        milkEntries: Array.isArray(parsed.milkEntries) ? parsed.milkEntries : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      };
    }
  } catch {
    // Fall back to sample seed
  }
  const seeded = createSampleData();
  writeLocalSnapshot(seeded);
  return seeded;
}

function writeLocalSnapshot(data: DairyDataSnapshot): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
}

async function fetchFromFirestore(db: Firestore): Promise<DairyDataSnapshot> {
  const [customersSnap, entriesSnap, paymentsSnap, billsSnap, settingsSnap] =
    await Promise.all([
      getDocs(collection(db, COLLECTIONS.customers)),
      getDocs(collection(db, COLLECTIONS.milkEntries)),
      getDocs(collection(db, COLLECTIONS.payments)),
      getDocs(collection(db, COLLECTIONS.bills)),
      getDoc(doc(db, COLLECTIONS.settings, 'general')),
    ]);

  const customers = customersSnap.docs.map((d) => d.data() as Customer);
  const milkEntries = entriesSnap.docs.map((d) => d.data() as MilkEntry);
  const payments = paymentsSnap.docs.map((d) => d.data() as Payment);
  const bills = billsSnap.docs.map((d) => d.data() as Bill);
  const settings = settingsSnap.exists()
    ? { ...DEFAULT_SETTINGS, ...(settingsSnap.data() as Partial<DairySettings>) }
    : DEFAULT_SETTINGS;

  return { customers, milkEntries, payments, bills, settings };
}

export interface StorageLoadResult {
  data: DairyDataSnapshot;
  mode: 'firebase' | 'local';
  warning?: string;
}

export async function loadDairyData(): Promise<StorageLoadResult> {
  const db = getFirestoreInstance();
  if (!db) {
    return {
      data: readLocalSnapshot(),
      mode: 'local',
    };
  }

  try {
    const data = await fetchFromFirestore(db);
    return { data, mode: 'firebase' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach Firebase Firestore';
    return {
      data: readLocalSnapshot(),
      mode: 'local',
      warning: `Firebase connection failed (${msg}). Using local browser storage.`,
    };
  }
}

export async function saveCustomerRecord(customer: Customer): Promise<void> {
  const local = readLocalSnapshot();
  const idx = local.customers.findIndex((c) => c.id === customer.id);
  if (idx >= 0) {
    local.customers[idx] = customer;
  } else {
    local.customers.push(customer);
  }
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db) {
    await setDoc(doc(db, COLLECTIONS.customers, customer.id), customer);
  }
}

export async function deleteCustomerRecord(customerId: string): Promise<void> {
  const local = readLocalSnapshot();
  local.customers = local.customers.filter((c) => c.id !== customerId);
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db) {
    await deleteDoc(doc(db, COLLECTIONS.customers, customerId));
  }
}

export async function saveMilkEntriesBatch(
  upsertEntries: MilkEntry[],
  deleteEntryIds: string[] = []
): Promise<void> {
  const local = readLocalSnapshot();
  const entryMap = new Map(local.milkEntries.map((e) => [e.id, e]));
  for (const id of deleteEntryIds) {
    entryMap.delete(id);
  }
  for (const entry of upsertEntries) {
    entryMap.set(entry.id, entry);
  }
  local.milkEntries = Array.from(entryMap.values());
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db) {
    const batch = writeBatch(db);
    for (const id of deleteEntryIds) {
      batch.delete(doc(db, COLLECTIONS.milkEntries, id));
    }
    for (const entry of upsertEntries) {
      batch.set(doc(db, COLLECTIONS.milkEntries, entry.id), entry);
    }
    await batch.commit();
  }
}

export async function savePaymentRecord(payment: Payment): Promise<void> {
  const local = readLocalSnapshot();
  const idx = local.payments.findIndex((p) => p.id === payment.id);
  if (idx >= 0) {
    local.payments[idx] = payment;
  } else {
    local.payments.unshift(payment);
  }
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db) {
    await setDoc(doc(db, COLLECTIONS.payments, payment.id), payment);
  }
}

export async function deletePaymentRecord(paymentId: string): Promise<void> {
  const local = readLocalSnapshot();
  local.payments = local.payments.filter((p) => p.id !== paymentId);
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db) {
    await deleteDoc(doc(db, COLLECTIONS.payments, paymentId));
  }
}

export async function saveBillsBatch(bills: Bill[]): Promise<void> {
  const local = readLocalSnapshot();
  const billMap = new Map(local.bills.map((b) => [b.id, b]));
  for (const bill of bills) {
    billMap.set(bill.id, bill);
  }
  local.bills = Array.from(billMap.values());
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db && bills.length > 0) {
    const batch = writeBatch(db);
    for (const bill of bills) {
      batch.set(doc(db, COLLECTIONS.bills, bill.id), bill);
    }
    await batch.commit();
  }
}

export async function saveSettingsRecord(settings: DairySettings): Promise<void> {
  const local = readLocalSnapshot();
  local.settings = settings;
  writeLocalSnapshot(local);

  const db = getFirestoreInstance();
  if (db) {
    await setDoc(doc(db, COLLECTIONS.settings, 'general'), settings);
  }
}

export async function replaceAllData(snapshot: DairyDataSnapshot): Promise<void> {
  writeLocalSnapshot(snapshot);

  const db = getFirestoreInstance();
  if (db) {
    const batch = writeBatch(db);
    for (const c of snapshot.customers) {
      batch.set(doc(db, COLLECTIONS.customers, c.id), c);
    }
    for (const e of snapshot.milkEntries) {
      batch.set(doc(db, COLLECTIONS.milkEntries, e.id), e);
    }
    for (const p of snapshot.payments) {
      batch.set(doc(db, COLLECTIONS.payments, p.id), p);
    }
    for (const b of snapshot.bills) {
      batch.set(doc(db, COLLECTIONS.bills, b.id), b);
    }
    batch.set(doc(db, COLLECTIONS.settings, 'general'), snapshot.settings);
    await batch.commit();
  }
}
