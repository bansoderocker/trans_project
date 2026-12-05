export interface OtherExpense {
  description: string;
  amount: number;
}

export interface DailyEntry {
  id: string;
  date: string;
  truckNumber: string;
  party: string;
  from: string;
  to: string;
  weight: number;
  billAmount: number;
  driverEntry: number;
  toll: number;
  diesel: number;
  otherExpenses: OtherExpense[];
  createdAt?: number;
}

export type DailyEntryInput = Omit<DailyEntry, "id" | "createdAt">;
export interface DailyEntrySummary { totalIncome: number; totalExpense: number; balance: number }

