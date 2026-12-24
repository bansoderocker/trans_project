import { auth } from "@/config/firebase";

export const getUserData = () => {
  if (typeof window === "undefined") return null; // Server-side

  return auth.currentUser;
};
export const MAX_AMOUNT = 10000000; // 1 Crore
// const masterTypes = [
//   { value: "party", label: "Party" },
//   { value: "truck", label: "Truck" },
//   { value: "location", label: "Location" },
//   { value: "IncomeType", label: "Income Type" },
// ];

export const DBCollection = {
  monthlyIncome: "incomeTransaction",
};

export const vTransApiEndPoint = {
  getBillList: "getBillList",
};

// wallet Condtants
export const walletPageNames = [
  { name: "Dashboard" },
  { name: "Transactions" },
  { name: "Add/Edit Transaction" },
  { name: "Reports Page" },
  { name: "Settings Page" },
  { name: "Profile Page" },
];

export const TransactionType = {
  credit: "credit",
  debit: "debit",
};

export enum MasterType {
  Party = "party",
  Truck = "truck",
  Location = "location",
  IncomeType = "incomeType",
  ExpenseType = "expenseType",
  Proprietor = "proprietor",
}

export const masterTypes = [
  { value: MasterType.Truck, label: "Truck" },
  { value: MasterType.Location, label: "Location" },
  { value: MasterType.IncomeType, label: "Income Type" },
  { value: MasterType.ExpenseType, label: "Expense Type" },
  { value: MasterType.Proprietor, label: "Proprietor" },
];

import { companyPath } from "@/services/companyScope";

export const dataBranch = {
  get master() { return companyPath("wallet/masters"); },
  get party() { return companyPath("party"); },
  get proprietor() { return companyPath("proprietor"); },
  get logs() { return companyPath("logs"); },
  get bill() { return companyPath("wallet/bills"); },
  get income() { return companyPath("wallet/incomes"); },
  get bankTransaction() { return companyPath("wallet/BankTransaction"); },
  get dailyEntry() { return companyPath("wallet/dailyEntries"); },
};



