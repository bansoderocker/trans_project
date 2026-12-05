import { DailyEntryInput, DailyEntrySummary } from "@/interface/dailyEntry";

const safeAmount = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

export const calculateDailyEntrySummary = (
  entry: Pick<DailyEntryInput, "billAmount" | "driverEntry" | "toll" | "diesel" | "otherExpenses">,
): DailyEntrySummary => {
  const totalIncome = safeAmount(entry.billAmount);
  const totalExpense = safeAmount(entry.driverEntry) + safeAmount(entry.toll) + safeAmount(entry.diesel) +
    (entry.otherExpenses ?? []).reduce((total, expense) => total + safeAmount(expense.amount), 0);
  return { totalIncome, totalExpense, balance: totalIncome - totalExpense };
};

