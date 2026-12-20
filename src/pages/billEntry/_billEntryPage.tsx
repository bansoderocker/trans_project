"use client";

import React, { useEffect, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import { useMasterData } from "@/hook/useMasterData";
import { MasterEntry } from "@/interface";
import {
  dataBranch,
  getUserData,
  MasterType,
} from "@/common/constant/constant";
import { User } from "firebase/auth";
import { get, push, ref, update } from "firebase/database";
import { db } from "@/config/firebase";
import { Autocomplete, TextField } from "@mui/material";
import { toast } from "react-toastify";
import styles from "./BillEntryPage.module.css";

interface SearchableSelectProps {
  options: MasterEntry[];
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

const SearchableSelect = ({
  options,
  value,
  placeholder,
  onChange,
}: SearchableSelectProps) => (
  <Autocomplete<MasterEntry, false, false, true>
    className={styles.searchableSelect}
    disablePortal
    freeSolo
    clearOnBlur={false}
    options={options}
    value={options.find((option) => option.id === value) ?? (value || null)}
    getOptionLabel={(option) =>
      typeof option === "string" ? option : option.name
    }
    isOptionEqualToValue={(option, selected) =>
      typeof selected !== "string" && option.id === selected.id
    }
    onChange={(_, option) =>
      onChange(typeof option === "string" ? option : option?.id ?? "")
    }
    onInputChange={(_, inputValue, reason) => {
      if (reason === "input" || reason === "clear") onChange(inputValue);
    }}
    renderInput={(params) => (
      <TextField {...params} required placeholder={placeholder} size="small" />
    )}
  />
);

// One income line (Income Type + Amount) inside a trip record
interface IncomeLine {
  uid: string;
  IncomeType: string;
  amount: string;
}

interface ExpenseLine {
  uid: string;
  ExpenseType: string;
  amount: string;
}

// One trip record: Vehicle No / From / To + multiple income lines
interface TripParticular {
  uid: string;
  particularDate: string;
  vehicleNo: string;
  fromLocation: string;
  toLocation: string;
  incomes: IncomeLine[];
  expenses: ExpenseLine[];
}
export interface BillHeader {
  proprietor: string;
  party: string;
  billNo: string;
  date: string;

  createdBy?: string;
  createdOn?: string;
  modifiedBy?: string;
  modifiedOn?: string;
}
const makeUid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const newIncomeLine = (IncomeType = ""): IncomeLine => ({
  uid: makeUid(),
  IncomeType,
  amount: "",
});

const newExpenseLine = (ExpenseType = ""): ExpenseLine => ({
  uid: makeUid(),
  ExpenseType,
  amount: "",
});

const newTripParticular = (defaultIncomeType = ""): TripParticular => ({
  uid: makeUid(),
  particularDate: "",
  vehicleNo: "",
  fromLocation: "",
  toLocation: "",
  incomes: [newIncomeLine(defaultIncomeType)],
  expenses: [],
});

// Header no longer carries createdBy/createdOn — those are stamped at submit time
const initialHeader: BillHeader = {
  proprietor: "",
  party: "",
  billNo: "",
  date: "",
};
interface Props {
  billId?: string | null;
  onBack: () => void;
}
export default function BillEntryPage({ billId, onBack }: Props) {


  
  // Multiple trip particulars, each with its own income lines
  const [particular, setParticulars] = useState<TripParticular[]>([
    newTripParticular(),
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [masterTrigger, setMasterTrigger] = useState(false);
  const [saveAction, setSaveAction] = useState<"list" | "clear">("list");

  const { entries } = useMasterData(masterTrigger);

  const [lstProprietor, setLstProprietor] = useState<MasterEntry[]>([]);
  const [lstParty, setLstParty] = useState<MasterEntry[]>([]);
  const [lstTruck, setLstTruck] = useState<MasterEntry[]>([]);
  const [lstLocation, setLstLocation] = useState<MasterEntry[]>([]);
  const [lstIncomeType, setLstIncomeType] = useState<MasterEntry[]>([]);
  const [lstExpenseType, setLstExpenseType] = useState<MasterEntry[]>([]);

  const sortAZ = (a: MasterEntry, b: MasterEntry) =>
  a.name.trim().localeCompare(
    b.name.trim(),
    undefined,
    {
      numeric: true,
      sensitivity: "base",
    }
  );

  useEffect(() => {
    setLstProprietor(entries.filter((x) => x.type === MasterType.Proprietor).sort(sortAZ));
    setLstParty(entries.filter((x) => x.type === MasterType.Party).sort(sortAZ));
    setLstTruck(entries.filter((x) => x.type === MasterType.Truck).sort(sortAZ));
    setLstLocation(entries.filter((x) => x.type === MasterType.Location).sort(sortAZ));
    setLstIncomeType(entries.filter((x) => x.type === MasterType.IncomeType).sort(sortAZ));
    setLstExpenseType(entries.filter((x) => x.type === MasterType.ExpenseType).sort(sortAZ));
  }, [entries,submitSuccess]);

  useEffect(() => {
    const defaultIncomeType = lstIncomeType[0]?.id;
    if (!defaultIncomeType) return;

    setParticulars((prev) =>
      prev.map((record) => ({
        ...record,
        incomes: record.incomes.map((income) =>
          income.IncomeType ? income : { ...income, IncomeType: defaultIncomeType },
        ),
      })),
    );
  }, [lstIncomeType]);

  useEffect(() => {
    const defaultExpenseType = lstExpenseType[0]?.id;
    if (!defaultExpenseType) return;

    setParticulars((prev) => prev.map((record) => ({
      ...record,
      expenses: (record.expenses ?? [newExpenseLine()]).map((expense) =>
        expense.ExpenseType ? expense : { ...expense, ExpenseType: defaultExpenseType },
      ),
    })));
  }, [lstExpenseType]);

  useEffect(() => {
    if (!billId) return;

    const billRef = ref(db, `${dataBranch.bill}/${billId}`);

    get(billRef).then((snapshot) => {
      if (!snapshot.exists()) return;

      const bill = snapshot.val();

      setHeader({
        proprietor: bill.proprietor ?? "",
        party: bill.party ?? "",
        billNo: bill.billNo ?? "",
        date: bill.date ?? "",
        createdBy: bill.createdBy ?? "",
        createdOn: bill.createdOn ?? "",
      });

      setParticulars((bill.particular ?? []).map((record: TripParticular) => ({
        ...record,
        incomes: record.incomes ?? [newIncomeLine(lstIncomeType[0]?.id ?? "")],
        expenses: record.expenses ?? [],
      })));
    });
  }, [billId]);

  const userData: User | null = getUserData();
  // Header-level fields (shared across the bill)

  const [header, setHeader] = useState(initialHeader);

  const displayDate = (date?: string | null): string => {
    if (!date) return "";

    return new Date(date)
      .toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      .replace(/ /g, "-");
  };


  const handleHeaderChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setHeader((prev) => ({ ...prev, [name]: value }));
    if (name === "date") {
      setParticulars((prev) =>
        prev.map((record) => ({ ...record, particularDate: value })),
      );
    }
  };

  const normalizeProprietor = (value: string) => {
    const normalizedValue = value.trim().toLowerCase();
    const existingProprietor = entries.find(
      (entry) =>
        entry.type === MasterType.Proprietor &&
        (entry.id === value || entry.name.trim().toLowerCase() === normalizedValue),
    );
    return existingProprietor?.id ?? normalizedValue;
  };

  const validateBillNumber = async (proprietor: string, billNo: string) => {
    const normalizedBillNo = billNo.trim().toLowerCase();
    if (!proprietor.trim() || !normalizedBillNo) {
      return false;
    }

    const snapshot = await get(ref(db, dataBranch.bill));
    const duplicate = snapshot.exists() && Object.entries(
      snapshot.val() as Record<string, { proprietor?: string; billNo?: string }>,
    ).some(([existingBillId, existingBill]) =>
      existingBillId !== billId &&
      normalizeProprietor(String(existingBill.proprietor ?? "")) === normalizeProprietor(proprietor) &&
      String(existingBill.billNo ?? "").trim().toLowerCase() === normalizedBillNo,
    );

    return duplicate;
  };

  const handleBillNoBlur = async () => {
    try {
      const duplicate = await validateBillNumber(header.proprietor, header.billNo);
      if (duplicate) {
        toast.error(`Bill No "${header.billNo.trim()}" already exists for this proprietor.`);
      }
    } catch (error) {
      console.error("Failed to validate bill number:", error);
      toast.error("Could not check this bill number. Please try again.");
    }
  };

  // ---- Particular-level handlers ----
  const handleParticularChange = (
    recordUid: string,
    field: "vehicleNo" | "fromLocation" | "toLocation" | "particularDate",
    value: string,
  ) => {
    setParticulars((prev) =>
      prev.map((r) => (r.uid === recordUid ? { ...r, [field]: value } : r)),
    );
  };

  const addParticular = () => {
    setParticulars((prev) => [
      ...prev,
      newTripParticular(lstIncomeType[0]?.id ?? ""),
    ]);
  };

  const removeParticular = (recordUid: string) => {
    setParticulars((prev) =>
      prev.length > 1 ? prev.filter((r) => r.uid !== recordUid) : prev,
    );
  };

  const cloneParticular = (recordUid: string) => {
    setParticulars((prev) => {
      const recordIndex = prev.findIndex((record) => record.uid === recordUid);
      if (recordIndex === -1) return prev;

      const record = prev[recordIndex];
      const clone: TripParticular = {
        ...record,
        uid: makeUid(),
        incomes: record.incomes.map((income) => ({
          ...income,
          uid: makeUid(),
        })),
        expenses: (record.expenses ?? []).map((expense) => ({
          ...expense,
          uid: makeUid(),
        })),
      };

      return [
        ...prev.slice(0, recordIndex + 1),
        clone,
        ...prev.slice(recordIndex + 1),
      ];
    });
  };

  // ---- Income-line-level handlers (nested inside a record) ----
  const handleIncomeChange = (
    recordUid: string,
    incomeUid: string,
    field: "IncomeType" | "amount",
    value: string,
  ) => {
    setParticulars((prev) =>
      prev.map((r) =>
        r.uid === recordUid
          ? {
              ...r,
              incomes: r.incomes.map((ex) =>
                ex.uid === incomeUid ? { ...ex, [field]: value } : ex,
              ),
            }
          : r,
      ),
    );
  };

  const addIncomeLine = (recordUid: string) => {
    setParticulars((prev) =>
      prev.map((r) =>
        r.uid === recordUid
          ? {
              ...r,
              incomes: [...r.incomes, newIncomeLine(lstIncomeType[0]?.id ?? "")],
            }
          : r,
      ),
    );
  };

  const removeIncomeLine = (recordUid: string, incomeUid: string) => {
    setParticulars((prev) =>
      prev.map((r) =>
        r.uid === recordUid
          ? {
              ...r,
              incomes:
                r.incomes.length > 1
                  ? r.incomes.filter((ex) => ex.uid !== incomeUid)
                  : r.incomes,
            }
          : r,
      ),
    );
  };

  const handleExpenseChange = (recordUid: string, expenseUid: string, field: "ExpenseType" | "amount", value: string) => {
    setParticulars((prev) => prev.map((record) => record.uid === recordUid
      ? { ...record, expenses: (record.expenses ?? []).map((expense) => expense.uid === expenseUid ? { ...expense, [field]: value } : expense) }
      : record));
  };

  const addExpenseLine = (recordUid: string) => {
    setParticulars((prev) => prev.map((record) => record.uid === recordUid
      ? { ...record, expenses: [...(record.expenses ?? []), newExpenseLine(lstExpenseType[0]?.id ?? "")] }
      : record));
  };

  const removeExpenseLine = (recordUid: string, expenseUid: string) => {
    setParticulars((prev) => prev.map((record) => record.uid === recordUid
      ? { ...record, expenses: (record.expenses ?? []).filter((expense) => expense.uid !== expenseUid) }
      : record));
  };

  // Grand total across every record and every income line
  const grandTotal = (particular ?? []).reduce(
    (recSum, r) =>
      recSum +
      (r.incomes ?? []).reduce(
        (exSum, ex) => exSum + (parseFloat(ex.amount) || 0),
        0,
      ),
    0,
  );
  const grandExpenseTotal = (particular ?? []).reduce((sum, record) =>
    sum + (record.expenses ?? []).reduce((expenseSum, expense) => expenseSum + (parseFloat(expense.amount) || 0), 0), 0);

  const particularKey = (record: TripParticular) => {
    const normalizeMasterValue = (value: string, type: MasterType) => {
      const normalizedName = value.trim().toLowerCase();
      const entry = entries.find(
        (candidate) =>
          candidate.type === type &&
          (candidate.id === value ||
            candidate.name.trim().toLowerCase() === normalizedName),
      );

      return entry?.id ?? normalizedName;
    };

    const incomes = record.incomes
      .map((income) => [
        normalizeMasterValue(income.IncomeType, MasterType.IncomeType),
        Number(income.amount),
      ])
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const expenses = (record.expenses ?? [])
      .map((expense) => [normalizeMasterValue(expense.ExpenseType, MasterType.ExpenseType), Number(expense.amount)])
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

    return JSON.stringify([
      record.particularDate,
      normalizeMasterValue(record.vehicleNo, MasterType.Truck),
      normalizeMasterValue(record.fromLocation, MasterType.Location),
      normalizeMasterValue(record.toLocation, MasterType.Location),
      incomes,
      expenses,
    ]);
  };

  const resolveMasterId = (
    value: string,
    type: MasterType,
    pendingEntries: Map<string, Promise<string>>,
  ): Promise<string> => {
    const name = value.trim();
    if (!name) return Promise.reject(new Error("A dropdown value is required."));

    const cacheKey = `${type}:${name.toLowerCase()}`;
    const pendingEntry = pendingEntries.get(cacheKey);
    if (pendingEntry) return pendingEntry;

    const operation = (async () => {
      const existingEntry = entries.find(
        (entry) =>
          entry.type === type &&
          (entry.id === value || entry.name.trim().toLowerCase() === name.toLowerCase()),
      );

      if (existingEntry) return existingEntry.id;

      const newEntry = await push(ref(db, dataBranch.master), {
        name,
        type,
        createdBy: userData?.uid ?? null,
      });

      if (!newEntry.key) throw new Error(`Unable to create ${type} master entry.`);
      setMasterTrigger(!masterTrigger);
      return newEntry.key;
    })();

    pendingEntries.set(cacheKey, operation);
    return operation;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (submitting) return; // guard against double-submit
    setSubmitSuccess(false);

    const hasIncompleteExpense = particular.some((record) =>
      (record.expenses ?? []).some((expense) => {
        const hasType = Boolean(expense.ExpenseType?.trim());
        const hasAmount = Boolean(expense.amount?.trim());
        return hasType !== hasAmount;
      }),
    );
    if (hasIncompleteExpense) {
      toast.error("Complete both the expense type and amount, or remove the blank expense row.");
      return;
    }

    const seenParticulars = new Set<string>();
    const duplicateIndex = particular.findIndex((record) => {
      const key = particularKey(record);
      if (seenParticulars.has(key)) return true;
      seenParticulars.add(key);
      return false;
    });
    if (duplicateIndex !== -1) {
      toast.error(
        `Particular #${duplicateIndex + 1} is identical to another particular. Edit it or remove it before saving.`,
      );
      return;
    }

    setSubmitting(true);

    try {
      if (await validateBillNumber(header.proprietor, header.billNo)) {
        toast.error(`Bill No "${header.billNo.trim()}" already exists for this proprietor.`);
        return;
      }

      const pendingEntries = new Map<string, Promise<string>>();
      const savedHeader = {
        ...header,
        proprietor: await resolveMasterId(
          header.proprietor,
          MasterType.Proprietor,
          pendingEntries,
        ),
        party: await resolveMasterId(
          header.party,
          MasterType.Party,
          pendingEntries,
        ),
      };
      const savedParticulars = await Promise.all(
        particular.map(async (record) => ({
          ...record,
          vehicleNo: await resolveMasterId(
            record.vehicleNo,
            MasterType.Truck,
            pendingEntries,
          ),
          fromLocation: await resolveMasterId(
            record.fromLocation,
            MasterType.Location,
            pendingEntries,
          ),
          toLocation: await resolveMasterId(
            record.toLocation,
            MasterType.Location,
            pendingEntries,
          ),
          incomes: await Promise.all(
            record.incomes.map(async (income) => ({
              ...income,
              IncomeType: await resolveMasterId(
                income.IncomeType,
                MasterType.IncomeType,
                pendingEntries,
              ),
            })),
          ),
          expenses: await Promise.all(
            (record.expenses ?? [])
              .filter((expense) => expense.ExpenseType?.trim() && expense.amount?.trim())
              .map(async (expense) => ({
              ...expense,
              ExpenseType: await resolveMasterId(expense.ExpenseType, MasterType.ExpenseType, pendingEntries),
              })),
          ),
        })),
      );

      if (billId) {
        const payload = {
          ...savedHeader,
          particular: savedParticulars,
          modifiedBy: userData?.uid ?? null,
          modifiedDate: new Date().toISOString(),
        };

        await update(ref(db, `${dataBranch.bill}/${billId}`), payload);
      } else {
        const payload = {
          ...savedHeader,
          particular: savedParticulars,
          createdBy: userData?.uid ?? null,
          createdOn: new Date().toISOString(),
        };

        await push(ref(db, dataBranch.bill), payload);
      }

      if (saveAction === "list") onBack();
      setHeader((prev) =>
        saveAction === "clear"
          ? {
              ...initialHeader,
              proprietor: prev.proprietor,
              party: prev.party,
            }
          : initialHeader,
      );
      setParticulars([newTripParticular(lstIncomeType[0]?.id ?? "")]);
      setSubmitSuccess(true);
    } catch (err) {
      console.error("Failed to save bill entry:", err);
      toast.error("Something went wrong while saving. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`container ${styles.page}`}>
      <div className={`card shadow-sm ${styles.card}`}>
        <div className={styles.cardBody}>
          <h3 className={`mb-3 ${styles.title}`}>Bill Entry</h3>

          {submitSuccess && (
            <div className="alert alert-success" role="alert">
              Bill saved successfully.
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* ---------- Header fields ---------- */}
            <div className="row g-3 mb-4">
              <div className="col-12 col-sm-6 col-xl-3">
                <label className="form-label" htmlFor="proprietor">
                  Select Proprietor
                </label>
                <SearchableSelect
                  options={lstProprietor}
                  value={header.proprietor}
                  placeholder="Select Proprietor"
                  onChange={(value) =>
                    setHeader((prev) => ({ ...prev, proprietor: value }))
                  }
                />
              </div>

              <div className="col-12 col-sm-6 col-xl-3">
                <label className="form-label" htmlFor="party">
                  Select Party
                </label>
                <SearchableSelect
                  options={lstParty}
                  value={header.party}
                  placeholder="Select Party"
                  onChange={(value) =>
                    setHeader((prev) => ({ ...prev, party: value }))
                  }
                />
              </div>

              <div className="col-12 col-sm-6 col-xl-3">
                <label className="form-label" htmlFor="billNo">
                  Bill No
                </label>
                <input
                  id="billNo"
                  type="text"
                  className="form-control"
                  name="billNo"
                  value={header?.billNo}
                  onChange={handleHeaderChange}
                  onBlur={handleBillNoBlur}
                  required
                />
              </div>

              <div className="col-12 col-sm-6 col-xl-3">
                <label className="form-label" htmlFor="date">
                  Date {displayDate(header?.date)}
                </label>
                <input
                  id="date"
                  type="date"
                  className="form-control"
                  name="date"
                  value={header?.date}
                  onChange={handleHeaderChange}
                  required
                />
              </div>
            </div>

            <hr />

            {/* ---------- Trip particular (Vehicle / From / To + Incomes) ---------- */}
            {particular.map((record, recordIndex) => {
              const recordSubtotal = (record.incomes ?? []).reduce(
                (sum, ex) => sum + (parseFloat(ex.amount) || 0),
                0,
              );
              const expenseSubtotal = (record.expenses ?? []).reduce(
                (sum, expense) => sum + (parseFloat(expense.amount) || 0), 0,
              );

              return (
                <div
                  key={record.uid}
                  className={`${styles.tripCard} mb-3`}
                >
                  <div
                    className={`d-flex justify-content-between align-items-center mb-3 ${styles.tripHeader}`}
                  >
                    <h6 className="mb-0">Particular #{recordIndex + 1}</h6>

                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => cloneParticular(record.uid)}
                      >
                        Clone Particular
                      </button>
                      {particular.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => removeParticular(record.uid)}
                        >
                          Remove Particular
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="row g-3">
                    {/*Particular Date*/}
                    <div className="col-12 col-sm-6 col-xl-3">
                      <label className="form-label" htmlFor="date">
                        Particular Date {displayDate(record.particularDate)}
                      </label>
                      <input
                        id="date"
                        type="date"
                        className="form-control"
                        name="date"
                        value={record.particularDate}
                        onChange={(e) =>
                          handleParticularChange(
                            record.uid,
                            "particularDate",
                            e.target.value,
                          )
                        }
                        required
                      />
                    </div>

                    {/* Vehicle */}
                    <div className="col-12 col-sm-6 col-xl-3">
                      <label className="form-label">Vehicle No</label>
                      <SearchableSelect
                        options={lstTruck}
                        value={record.vehicleNo}
                        placeholder="Select Vehicle"
                        onChange={(value) =>
                          handleParticularChange(record.uid, "vehicleNo", value)
                        }
                      />
                    </div>

                    {/* From */}
                    <div className="col-12 col-sm-6 col-xl-3">
                      <label className="form-label">From Location</label>
                      <SearchableSelect
                        options={lstLocation}
                        value={record.fromLocation}
                        placeholder="Select From Location"
                        onChange={(value) =>
                          handleParticularChange(record.uid, "fromLocation", value)
                        }
                      />
                    </div>

                    {/* To */}
                    <div className="col-12 col-sm-6 col-xl-3">
                      <label className="form-label">To Location</label>
                      <SearchableSelect
                        options={lstLocation}
                        value={record.toLocation}
                        placeholder="Select To Location"
                        onChange={(value) =>
                          handleParticularChange(record.uid, "toLocation", value)
                        }
                      />
                    </div>
                  </div>

                  {/* ---------- Income lines for this record ---------- */}
                  <div className={styles.incomeSection}>
                    <div className={styles.incomeHeader}>
                      <label className="form-label fw-semibold mb-0">
                        Incomes
                      </label>
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => addIncomeLine(record.uid)}
                      >
                        + Add Income
                      </button>
                    </div>
                    {record.incomes.map((income, incomeIndex) => (
                      <div
                        className="row g-2 align-items-end mb-2"
                        key={income.uid}
                      >
                        <div className="col-12 col-md-5">
                          {incomeIndex === 0 && (
                            <label className="form-label small">
                              Income Type
                            </label>
                          )}
                          <SearchableSelect
                            options={lstIncomeType}
                            value={income.IncomeType}
                            placeholder="Select Income Type"
                            onChange={(value) =>
                              handleIncomeChange(
                                record.uid,
                                income.uid,
                                "IncomeType",
                                value,
                              )
                            }
                          />
                        </div>

                        <div className="col-12 col-md-5">
                          {incomeIndex === 0 && (
                            <label className="form-label small">Amount</label>
                          )}
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="form-control"
                            placeholder="Amount"
                            aria-label="Income amount"
                            value={income.amount}
                            onChange={(e) =>
                              handleIncomeChange(
                                record.uid,
                                income.uid,
                                "amount",
                                e.target.value,
                              )
                            }
                            required
                          />
                        </div>

                        <div className="col-12 col-md-2">
                          {record.incomes.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger w-100"
                              onClick={() =>
                                removeIncomeLine(record.uid, income.uid)
                              }
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    <div className={`text-end small text-muted ${styles.subtotal}`}>
                      Particular Subtotal: {recordSubtotal.toFixed(2)}
                    </div>
                  </div>

                  {/* ---------- Expense lines for this record ---------- */}
                  <div className={styles.incomeSection}>
                    <div className={styles.incomeHeader}>
                      <label className="form-label fw-semibold mb-0">Expenses</label>
                      <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => addExpenseLine(record.uid)}>
                        + Add Expense
                      </button>
                    </div>
                    {(record.expenses ?? []).map((expense, expenseIndex) => (
                      <div className="row g-2 align-items-end mb-2" key={expense.uid}>
                        <div className="col-12 col-md-5">
                          {expenseIndex === 0 && <label className="form-label small">Expense Type</label>}
                          <SearchableSelect
                            options={lstExpenseType}
                            value={expense.ExpenseType}
                            placeholder="Select Expense Type"
                            onChange={(value) => handleExpenseChange(record.uid, expense.uid, "ExpenseType", value)}
                          />
                        </div>
                        <div className="col-12 col-md-5">
                          {expenseIndex === 0 && <label className="form-label small">Amount</label>}
                          <input type="number" min="0" step="0.01" className="form-control" placeholder="Amount" aria-label="Expense amount" value={expense.amount}
                            onChange={(e) => handleExpenseChange(record.uid, expense.uid, "amount", e.target.value)} required={Boolean(expense.ExpenseType?.trim())} />
                        </div>
                        <div className="col-12 col-md-2">
                          <button type="button" className="btn btn-sm btn-outline-danger w-100" onClick={() => removeExpenseLine(record.uid, expense.uid)}>Remove</button>
                        </div>
                      </div>
                    ))}
                    <div className={`text-end small text-muted ${styles.subtotal}`}>Expense Subtotal: {expenseSubtotal.toFixed(2)}</div>
                  </div>
                </div>
              );
            })}

            <div
              className={`d-flex justify-content-between align-items-center mb-3 ${styles.formActions}`}
            >
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={addParticular}
              >
                + Add Particular
              </button>

              <div className={`d-flex align-items-center ${styles.saveGroup}`}>
                <h6 className={`mb-0 ${styles.total}`}>
                  Income Total: <strong>{grandTotal.toFixed(2)}</strong>
                  <span className="ms-3">Expense Total: <strong>{grandExpenseTotal.toFixed(2)}</strong></span>
                </h6>

                <div className="d-flex gap-2" role="group" aria-label="Save options">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                    onClick={() => setSaveAction("list")}
                  >
                    {submitting ? "Saving..." : "Save & Return to List"}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-outline-primary"
                    disabled={submitting}
                    onClick={() => setSaveAction("clear")}
                  >
                    {submitting ? "Saving..." : "Save & New Entry"}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Preview */}
          {/* <pre className="mt-4 bg-light p-3 rounded">
            {JSON.stringify({ ...header, particular }, null, 2)}
          </pre> */}
        </div>
      </div>
    </div>
  );
}
