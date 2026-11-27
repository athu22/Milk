import type { DairyDataSnapshot, DairySettings } from '../types/dairy';
import { getCurrentMonthISO, getTodayISO, round2, shiftDateISO } from './format';
import { buildBillsForMonth } from './accounting';

export const DEFAULT_SETTINGS: DairySettings = {
  dairyName: 'GreenMeadow Dairy',
  ownerName: 'Dairy Admin',
  phone: '9876543210',
  address: '14 Market Road, Near City Park',
  currency: '₹',
  defaultCowRate: 60,
  defaultBuffaloRate: 72,
  defaultMixedRate: 65,
  upiId: 'greenmeadow@upi',
  invoiceNote: 'Thank you for choosing fresh daily milk. Please settle bills by the 5th of every month.',
};

export function createSampleData(): DairyDataSnapshot {
  const today = getTodayISO();
  const yesterday = shiftDateISO(today, -1);
  const twoDaysAgo = shiftDateISO(today, -2);
  const threeDaysAgo = shiftDateISO(today, -3);
  const currentMonth = getCurrentMonthISO();
  const nowISO = new Date().toISOString();

  const customers = [
    {
      id: 'cust_1001',
      name: 'Rajesh Sharma',
      mobile: '9820112233',
      milkType: 'Buffalo' as const,
      defaultMorningQty: 1.5,
      defaultEveningQty: 0.5,
      rate: 72,
      openingBalance: 0,
      status: 'Active' as const,
      address: 'A-12 Rose Apartments',
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'cust_1002',
      name: 'Anita Patel',
      mobile: '9820445566',
      milkType: 'Cow' as const,
      defaultMorningQty: 1,
      defaultEveningQty: 0,
      rate: 60,
      openingBalance: 0,
      status: 'Active' as const,
      address: 'B-4 Maple Street',
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'cust_1003',
      name: 'Vikram Verma',
      mobile: '9820778899',
      milkType: 'Buffalo' as const,
      defaultMorningQty: 2,
      defaultEveningQty: 1,
      rate: 72,
      openingBalance: 450,
      status: 'Active' as const,
      address: '22 Oak Residency',
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'cust_1004',
      name: 'Meera Nair',
      mobile: '9821001122',
      milkType: 'Cow' as const,
      defaultMorningQty: 1,
      defaultEveningQty: 0.5,
      rate: 60,
      openingBalance: 0,
      status: 'Active' as const,
      address: '8 Green Park Lane',
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'cust_1005',
      name: 'David Fernandes',
      mobile: '9821334455',
      milkType: 'Mixed' as const,
      defaultMorningQty: 1.5,
      defaultEveningQty: 0,
      rate: 65,
      openingBalance: 0,
      status: 'Active' as const,
      address: '19 Hill View Villa',
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'cust_1006',
      name: 'Priya Menon',
      mobile: '9821667788',
      milkType: 'Cow' as const,
      defaultMorningQty: 0.75,
      defaultEveningQty: 0,
      rate: 60,
      openingBalance: 0,
      status: 'Paused' as const,
      address: '302 Sunbeam Towers',
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  const dates = [threeDaysAgo, twoDaysAgo, yesterday, today];
  const milkEntries = [];

  for (const date of dates) {
    for (const c of customers) {
      if (c.status === 'Paused') continue;
      // Leave today's entry ready for active customers except a couple already entered
      if (date === today && (c.id === 'cust_1004' || c.id === 'cust_1005')) {
        continue;
      }
      const morningQty = c.defaultMorningQty;
      const eveningQty = date === today ? 0 : c.defaultEveningQty;
      const totalQty = round2(morningQty + eveningQty);
      const amount = round2(totalQty * c.rate);
      milkEntries.push({
        id: `${date}_${c.id}`,
        date,
        customerId: c.id,
        morningQty,
        eveningQty,
        totalQty,
        rate: c.rate,
        amount,
        updatedAt: nowISO,
      });
    }
  }

  const payments = [
    {
      id: 'pay_2001',
      customerId: 'cust_1001',
      amount: 500,
      method: 'UPI' as const,
      date: today,
      note: 'Morning UPI payment',
      createdAt: nowISO,
    },
    {
      id: 'pay_2002',
      customerId: 'cust_1002',
      amount: 240,
      method: 'Cash' as const,
      date: today,
      note: 'Weekly cash settled',
      createdAt: nowISO,
    },
    {
      id: 'pay_2003',
      customerId: 'cust_1003',
      amount: 450,
      method: 'Bank Transfer' as const,
      date: yesterday,
      note: 'Previous balance cleared',
      createdAt: nowISO,
    },
  ];

  const bills = buildBillsForMonth(currentMonth, customers, milkEntries, payments, []);

  return {
    customers,
    milkEntries,
    payments,
    bills,
    settings: DEFAULT_SETTINGS,
  };
}
