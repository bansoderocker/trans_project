"use client";

import { useEffect, useState, FormEvent, useCallback } from "react";
import { db } from "../../config/firebase";

import {
  ref,
  push,
  get,
  remove,
  update,
  DatabaseReference,
  child,
} from "firebase/database";

import { MasterEntry, MasterFormData, MasterFormProps } from "@/interface";

import "bootstrap/dist/css/bootstrap.min.css";
import { useMasterData } from "@/hook/useMasterData";
import { dataBranch, masterTypes } from "@/common/constant/constant";
import { allcapitalizeWords } from "@/common/util/customLogic";
import { companyPath } from "@/services/companyScope";

function MasterEntryPage({ uid, title = "Master Manager" }: MasterFormProps) {
  const [formData, setFormData] = useState<MasterFormData>({
    name: "",
    type: "proprietor",
  });

  const [editId, setEditId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"proprietor" | "party" | "truck" | "incomeExpense" | "location">("proprietor");

  // const [entries, setEntries] = useState<MasterEntry[]>([]);
  const [masterRef, setMasterRef] = useState<DatabaseReference>();
const [masterTrigger, setMasterTrigger] = useState(false);

  const { entries, loading, refresh } = useMasterData(masterTrigger);
  const tabTypes = activeTab === "proprietor"
    ? ["proprietor"]
    : activeTab === "party"
      ? ["party"]
      : activeTab === "truck"
        ? ["truck"]
      : activeTab === "incomeExpense"
        ? ["incomeType", "expenseType"]
      : ["location"];
  const visibleEntries = entries.filter((entry) => tabTypes.includes(entry.type));

  useEffect(() => {
    const refPath = dataBranch.master;
    setMasterRef(ref(db, refPath));
    // void replaceTruckMastersAtRoot().catch((syncError) => {
    //   console.error("Unable to replace Android truck data:", syncError);
    // });
    // void replaceIncomeExpenseMastersAtRoot().catch((syncError) => {
    //   console.error("Unable to replace Android income and expense types:", syncError);
    //  });
  }, [uid]);

  // const fetchEntries = useCallback(async () => {
  //   try {
  //     if (masterRef) {
  //       const snapshot = await get(masterRef);

  //       if (snapshot.exists()) {
  //         const data = snapshot.val();

  //         const list = Object.keys(data).map((key) => ({
  //           id: key,
  //           ...data[key],
  //         }));

  //         setEntries(list);
  //       } else {
  //         setEntries([]);
  //       }
  //     }
  //   } catch (err) {
  //     console.error("Error fetching master data:", err);
  //   }
  // }, [masterRef]);

  // useEffect(() => {
  //   fetchEntries();
  // }, [fetchEntries]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError(null);
    setSuccessMessage(null);

    const { name, type } = formData;

    if (!name.trim() || !type) {
      setError("Both name and type are required.");
      return;
    }

    // Duplicate validation
    const normalizedName = name.trim().toLowerCase();

    const duplicate = entries.find(
      (entry) =>
        entry.type === type &&
        entry.name.trim().toLowerCase() === normalizedName &&
        entry.id !== editId,
    );

    if (duplicate) {
      setError(`"${name}" already exists under "${type}".`);
      return;
    }

    try {
      if (type === "proprietor") {
        const proprietorRef = ref(db, `${dataBranch.proprietor}/${editId || ""}`);
        if (editId) {
          await update(proprietorRef, { proprietorName: name.trim() });
        } else {
          const newRef = push(ref(db, dataBranch.proprietor));
          await update(newRef, { key: newRef.key, proprietorName: name.trim(), contactNumber: "", address: "", createdOn: "" });
        }

        setSuccessMessage(editId ? "Proprietor updated successfully" : "Proprietor added successfully");
      } else if (type === "truck") {
        const truckRef = ref(db, `${companyPath("truck")}/${editId || ""}`);
        if (editId) await update(truckRef, { name: name.trim(), truckNumber: name.trim(), TruckNumber: name.trim() });
        else {
          const newRef = push(ref(db, companyPath("truck")));
          await update(newRef, { key: newRef.key, name: name.trim(), truckNumber: name.trim(), TruckNumber: name.trim(), remark: "", selfOwned: false });
        }
        setSuccessMessage(editId ? "Truck updated successfully" : "Truck added successfully");
      } else if (type === "location") {
        if (editId) await update(ref(db, `${companyPath("location")}/${editId}`), { name: name.trim(), locationName: name.trim() });
        else {
          const locationRef = push(ref(db, companyPath("location")));
          await update(locationRef, { key: locationRef.key, name: name.trim(), locationName: name.trim() });
        }
        setSuccessMessage(editId ? "Location updated successfully" : "Location added successfully");
      } else if (type === "incomeType" || type === "expenseType") {
        const expenseType = type === "incomeType" ? "Credit" : "Debit";
        const target = ref(db, `${companyPath("expenseType")}/${editId || ""}`);
        if (editId) await update(target, { Text: name.trim(), Type: expenseType });
        else {
          const newRef = push(ref(db, companyPath("expenseType")));
          await update(newRef, { Key: newRef.key, Text: name.trim(), Type: expenseType, CreatedOn: new Date().toISOString() });
        }
        setSuccessMessage(editId ? "Entry updated successfully" : "Entry added successfully");
      } else if (masterRef) {
        if (editId) {
          await update(child(masterRef, editId), formData);

          setSuccessMessage("Entry updated successfully");
        } else {
          formData.createdBy = uid;

          await push(masterRef, formData);

          setSuccessMessage("Entry added successfully");
        }

        setFormData({
          name: "",
          type: "",
        });

        setEditId(null);

        // fetchEntries();
        refresh();
      } else {
        console.log("masterRef was missing: ", masterRef);
      }
    } catch (e) {
      setError("Error saving entry: " + e);
    }
  };

  const handleEdit = (entry: MasterEntry) => {
    setFormData({
      name: entry.name,
      type: entry.type,
    });

    setEditId(entry.id || null);
  };

  const handleDelete = async (entryId: string) => {
    try {
      const entry = entries.find((item) => item.id === entryId);
      const path = entry?.type === "proprietor" ? dataBranch.proprietor : entry?.type === "truck" ? companyPath("truck") : entry?.type === "location" ? companyPath("location") : entry?.type === "incomeType" || entry?.type === "expenseType" ? companyPath("expenseType") : dataBranch.master;
      await update(ref(db, `${path}/${entryId}`), { isdelete: 1 });


      // fetchEntries();
      refresh();
    } catch (error) {
      console.error("Error deleting entry:", error);
    }
  };

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {
      party: true,
      truck: false,
      location: false,
      incomeType: false,
      expenseType: false,
      proprietor: false,
    },
  );

  const toggleGroup = (type: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [type]: !prev[type],
    }));
  };
  const groupedEntries = entries.reduce(
    (acc, entry) => {
      if (!acc[entry.type]) {
        acc[entry.type] = [];
      }

      acc[entry.type].push(entry);

      return acc;
    },
    {} as Record<string, MasterEntry[]>,
  );

  // Sort each group
  Object.values(groupedEntries).forEach((list) => {
    list.sort((a, b) => a.name.localeCompare(b.name));
  });

  return (
    <div className="container mt-4">
      <h3 className="mb-4">{title}</h3>

      <div className="btn-group mb-4" role="tablist" aria-label="Master categories">
        {([
          ["proprietor", "Proprietor"],
          ["party", "Party"],
          ["truck", "Truck"],
          ["incomeExpense", "Income / Expense"],
          ["location", "Location"],
        ] as const).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={`btn ${activeTab === tab ? "btn-primary" : "btn-outline-primary"}`}
            onClick={() => {
              setActiveTab(tab);
              setEditId(null);
              setFormData({ name: "", type: tab === "proprietor" ? "proprietor" : tab === "party" ? "party" : tab === "truck" ? "truck" : tab === "location" ? "location" : "" });
              setError(null);
              setSuccessMessage(null);
            }}
          >{label}</button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="row g-3 align-items-end">
          {/* Name */}
          <div className="col-12 col-md-4">
            <label className="form-label">Name</label>

            <input
              type="text"
              className="form-control"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  name: (e.target.value),
                }))
              }
              required
            />
          </div>

          {activeTab === "incomeExpense" && <div className="col-12 col-md-4">
            <label className="form-label">Type</label>

            <select
              className="form-select"
              value={formData.type}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  type: e.target.value,
                }))
              }
              required
            >
              <option value="">Select Type</option>

              {(activeTab === "incomeExpense"
                ? [{ value: "incomeType", label: "Income" }, { value: "expenseType", label: "Expense" }]
                : []
              ).map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>}

          {/* Button */}
          <div className="col-12 col-md-4">
            <button type="submit" className="btn btn-primary w-100">
              {editId ? "Update" : "Add"}
            </button>
          </div>
        </div>
      </form>

      {/* Error */}
      {error && <div className="alert alert-danger mt-3">{error}</div>}

      {/* Success */}
      {successMessage && (
        <div className="alert alert-success mt-3">{successMessage}</div>
      )}

      {/* Table */}
      <div className="table-responsive mt-4">
        <table className="table table-bordered table-striped align-middle">
          <thead className="table-dark">
            <tr>
              <th>Name</th>
              <th style={{ width: "150px" }}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {[{ value: "party", label: "Party" }, ...masterTypes]
              .filter(({ value }) => tabTypes.includes(value))
              .map(({ value, label }) => {
              const list = groupedEntries[value] || [];

              if (!list.length) return null;

              const expanded = expandedGroups[value];

              return (
                <>
                  <tr
                    className="table-secondary"
                    style={{ cursor: "pointer" }}
                    onClick={() => toggleGroup(value)}
                  >
                    <td colSpan={2} className="fw-bold">
                      {expanded ? "▼" : "▶"} {label} ({list.length})
                    </td>
                  </tr>

                  {expanded &&
                    list.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          {label === "Truck"
                            ? allcapitalizeWords(entry.name)
                            : (entry.name)}
                        </td>
                        <td>
                          <button
                            className="btn btn-warning btn-sm me-2"
              onClick={() => { handleEdit(entry); if (entry.type === "incomeType" || entry.type === "expenseType") setActiveTab("incomeExpense"); }}
                          >
                            Edit
                          </button>

                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(entry.id!)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default MasterEntryPage;
