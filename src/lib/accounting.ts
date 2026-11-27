import type { Bill, BillStatus, Customer, MilkEntry, Payment } from '../types/dairy';
import { round2 } from './format';

export interface CustomerBalanceSummary {
  totalCharges: number;
  totalPaid: number;
  outstandingBalance: number;
}

export function getCustomerBalance(
  customer: Customer,
  milkEntries: MilkEntry[],
  payments: Payment[]
): CustomerBalanceSummary {
  const entryTotal = milkEntries
    .filter((e) => e.customerId === customer.id)
    .reduce((sum, e) => sum + e.amount, 0);

  const totalCharges = round2((customer.openingBalance || 0) + entryTotal);
  const totalPaid = round2(
    payments
      .filter((p) => p.customerId === customer.id)
      .reduce((sum, p) => sum + p.amount, 0)
  );

  const outstandingBalance = round2(Math.max(0, totalCharges - totalPaid));
  return {
    totalCharges,
    totalPaid,
    outstandingBalance,
  };
}

export function getBillStatus(totalAmount: number, paidAmount: number): BillStatus {
  if (totalAmount <= 0 || paidAmount >= totalAmount - 0.01) {
    return 'Paid';
  }
  if (paidAmount > 0.01) {
    return 'Partially Paid';
  }
  return 'Unpaid';
}

/**
 * Generates or refreshes monthly bills for all customers who have milk deliveries
 * in `targetMonth` (YYYY-MM), allocating customer payments chronologically (FIFO)
 * starting from opening balance, then oldest delivery month to newest.
 */
export function buildBillsForMonth(
  targetMonth: string,
  customers: Customer[],
  milkEntries: MilkEntry[],
  payments: Payment[],
  existingBills: Bill[]
): Bill[] {
  const existingMap = new Map<string, Bill>(existingBills.map((b) => [b.id, b]));
  const nowISO = new Date().toISOString();
  const resultBills: Bill[] = [];

  for (const customer of customers) {
    const customerEntries = milkEntries.filter((e) => e.customerId === customer.id);
    const monthEntries = customerEntries.filter((e) => e.date.startsWith(targetMonth));

    const totalMilk = round2(monthEntries.reduce((s, e) => s + e.totalQty, 0));
    const totalAmount = round2(monthEntries.reduce((s, e) => s + e.amount, 0));

    // Skip customers with no deliveries in this month unless a bill already existed
    const billId = `${targetMonth}_${customer.id}`;
    const existing = existingMap.get(billId);
    if (totalMilk <= 0 && !existing) {
      continue;
    }

    // Group all charges by month chronologically to allocate total payments cleanly (FIFO)
    const monthlyTotals = new Map<string, number>();
    for (const entry of customerEntries) {
      const m = entry.date.slice(0, 7);
      monthlyTotals.set(m, round2((monthlyTotals.get(m) || 0) + entry.amount));
    }
    if (!monthlyTotals.has(targetMonth)) {
      monthlyTotals.set(targetMonth, totalAmount);
    }

    const sortedMonths = Array.from(monthlyTotals.keys()).sort();
    let remainingPaid = round2(
      payments
        .filter((p) => p.customerId === customer.id)
        .reduce((s, p) => s + p.amount, 0)
    );

    // First cover opening balance
    if ((customer.openingBalance || 0) > 0) {
      const appliedToOpening = Math.min(remainingPaid, customer.openingBalance);
      remainingPaid = round2(remainingPaid - appliedToOpening);
    }

    let paidForTargetMonth = 0;
    for (const month of sortedMonths) {
      const monthCharge = monthlyTotals.get(month) || 0;
      const allocated = round2(Math.min(remainingPaid, monthCharge));
      remainingPaid = round2(remainingPaid - allocated);
      if (month === targetMonth) {
        paidForTargetMonth = allocated;
        break;
      }
    }

    const pendingAmount = round2(Math.max(0, totalAmount - paidForTargetMonth));
    const status = getBillStatus(totalAmount, paidForTargetMonth);
    const shortMonth = targetMonth.replace('-', '');
    const shortId = customer.id.slice(-4).toUpperCase();

    resultBills.push({
      id: billId,
      billNumber: existing?.billNumber || `INV-${shortMonth}-${shortId}`,
      customerId: customer.id,
      month: targetMonth,
      totalMilk,
      totalAmount,
      paidAmount: paidForTargetMonth,
      pendingAmount,
      status,
      generatedAt: existing?.generatedAt || nowISO,
    });
  }

  return resultBills;
}
