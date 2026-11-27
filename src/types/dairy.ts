export type MilkType = 'Cow' | 'Buffalo' | 'Mixed';
export type CustomerStatus = 'Active' | 'Paused';
export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer';
export type BillStatus = 'Paid' | 'Partially Paid' | 'Unpaid';

export type NavPage =
  | 'dashboard'
  | 'customers'
  | 'milk-entries'
  | 'bills'
  | 'payments'
  | 'reports'
  | 'settings';

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  milkType: MilkType;
  defaultMorningQty: number; // in Liters, e.g. 1.0
  defaultEveningQty: number; // in Liters, e.g. 0.5
  rate: number; // price per Liter
  openingBalance: number;
  status: CustomerStatus;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MilkEntry {
  id: string; // `${date}_${customerId}`
  date: string; // YYYY-MM-DD
  customerId: string;
  morningQty: number; // Liters
  eveningQty: number; // Liters
  totalQty: number; // Liters
  rate: number;
  amount: number;
  updatedAt: string;
}

export interface Payment {
  id: string;
  customerId: string;
  amount: number;
  method: PaymentMethod;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
}

export interface Bill {
  id: string; // `${month}_${customerId}`
  billNumber: string;
  customerId: string;
  month: string; // YYYY-MM
  totalMilk: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: BillStatus;
  generatedAt: string;
}

export interface DairySettings {
  dairyName: string;
  ownerName: string;
  phone: string;
  address: string;
  currency: string;
  defaultCowRate: number;
  defaultBuffaloRate: number;
  defaultMixedRate: number;
  upiId: string;
  invoiceNote: string;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface DairyDataSnapshot {
  customers: Customer[];
  milkEntries: MilkEntry[];
  payments: Payment[];
  bills: Bill[];
  settings: DairySettings;
}
