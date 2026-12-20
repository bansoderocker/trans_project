"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { child, get, push, ref, remove, set, update } from "firebase/database";
import { db } from "@/config/firebase";
import { dataBranch, MasterType } from "@/common/constant/constant";
import { MasterEntry, MasterFormProps } from "@/interface";

const normalizePageNumbers = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value === "string") {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
};

export default function PartyDetailsPage({
  uid,
  title = "Party",
}: MasterFormProps) {
  const [entries, setEntries] = useState<MasterEntry[]>([]);
  const [name, setName] = useState("");
  const [pageNumbersText, setPageNumbersText] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const nameInputRef = useRef<HTMLInputElement>(null);

  const loadUserNames = useCallback(async () => {
    try {
      const snapshot = await get(ref(db, dataBranch.user));
      if (!snapshot.exists()) return;
      const users = snapshot.val();
      setUserNames(
        Object.keys(users).reduce<Record<string, string>>((result, userId) => {
          result[userId] = users[userId]?.displayName || users[userId]?.email || userId;
          return result;
        }, {}),
      );
    } catch (loadError) {
      console.error("Error fetching users:", loadError);
    }
  }, []);

  const loadParties = useCallback(async () => {
    setLoading(true);
    try {
      // await migratePartyMastersToRoot(uid);
      const snapshot = await get(ref(db, dataBranch.party));
      if (!snapshot.exists()) {
        setEntries([]);
        return;
      }
      const data = snapshot.val();
      setEntries(
        Object.keys(data)
          .map((key) => {
            const party = data[key];
            const pageNumbers = normalizePageNumbers(party.pageNumbers || party.pageNumber);
            return {
              id: key,
              name: String(party.partyName || party.name || ""),
              type: MasterType.Party,
              pageNumbers,
              pageNumber: pageNumbers.join(", "),
              createdBy: party.createdBy,
              createdOn: party.createdOn,
              remark: party.remark,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } catch (loadError) {
      console.error("Error loading parties:", loadError);
      setError("Unable to load parties.");
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    loadParties();
    loadUserNames();
  }, [loadParties, loadUserNames]);

  const resetForm = () => {
    setName("");
    setPageNumbersText("");
    setEditId(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const normalizedName = name.trim();
    if (!normalizedName) {
      setError("Party name is required.");
      return;
    }

    const normalizedPageNumbers = Array.from(new Set(
      pageNumbersText.split(",").map((item) => item.trim()).filter(Boolean),
    ));

    const duplicate = entries.find((entry) =>
      entry.id !== editId &&
      entry.name.trim().toLowerCase() === normalizedName.toLowerCase(),
    );
    if (duplicate) {
      setError("A party with this name already exists.");
      return;
    }

    try {
      if (editId) {
        await update(child(ref(db, dataBranch.party), editId), {
          key: editId,
          partyName: normalizedName,
          name: normalizedName,
          type: MasterType.Party,
          pageNumbers: normalizedPageNumbers,
          pageNumber: normalizedPageNumbers.join(", "),
        });
        setSuccess("Party updated successfully.");
      } else {
        const partyRef = push(ref(db, dataBranch.party));
        await set(partyRef, {
          key: partyRef.key,
          partyName: normalizedName,
          name: normalizedName,
          type: MasterType.Party,
          pageNumbers: normalizedPageNumbers,
          pageNumber: normalizedPageNumbers.join(", "),
          createdBy: uid,
          createdOn: new Date().toISOString(),
          remark: "",
        });
        setSuccess("Party added successfully.");
      }
      resetForm();
      await loadParties();
    } catch (saveError) {
      console.error("Error saving party:", saveError);
      setError("Unable to save party.");
    }
  };

  const handleEdit = (entry: MasterEntry) => {
    setName(entry.name);
    setPageNumbersText(normalizePageNumbers(entry.pageNumbers || entry.pageNumber).join(", "));
    setEditId(entry.id);
    setError(null);
    setSuccess(null);
    nameInputRef.current?.focus();
  };

  const handleDelete = async (entry: MasterEntry) => {
    if (!window.confirm(`Delete party "${entry.name}"?`)) return;
    setError(null);
    setSuccess(null);
    try {
      await remove(ref(db, `${dataBranch.party}/${entry.id}`));
      setSuccess("Party deleted successfully.");
      if (editId === entry.id) resetForm();
      await loadParties();
    } catch (deleteError) {
      console.error("Error deleting party:", deleteError);
      setError("Unable to delete party.");
    }
  };

  const filteredEntries = useMemo(() => {
    const search = searchText.trim().toLowerCase();
    if (!search) return entries;
    return entries.filter((entry) => {
      const createdBy = entry.createdBy
        ? userNames[String(entry.createdBy)] || String(entry.createdBy)
        : "";
      return entry.name.toLowerCase().includes(search) ||
        normalizePageNumbers(entry.pageNumbers || entry.pageNumber).some((page) =>
          page.toLowerCase().includes(search),
        ) ||
        createdBy.toLowerCase().includes(search);
    });
  }, [entries, searchText, userNames]);

  return (
    <div className="container mt-4">
      <h3 className="mb-4">{title}</h3>
      <form onSubmit={handleSubmit}>
        <div className="row g-2 align-items-end">
          <div className="col-12 col-md-4">
            <label className="form-label" htmlFor="party-name">Party name</label>
            <input id="party-name" ref={nameInputRef} className="form-control" value={name}
              onChange={(event) => setName(event.target.value)} required />
          </div>
          <div className="col-12 col-md-5">
            <label className="form-label" htmlFor="party-page-numbers">Page numbers</label>
            <input id="party-page-numbers" className="form-control" value={pageNumbersText}
              onChange={(event) => setPageNumbersText(event.target.value)} placeholder="Example: 12, 18, 24" />
          </div>
          <div className="col-12 col-md-3 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-grow-1">{editId ? "Update" : "Add"}</button>
            {editId && <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>}
          </div>
        </div>
      </form>
      {error && <div className="alert alert-danger mt-3">{error}</div>}
      {success && <div className="alert alert-success mt-3">{success}</div>}
      <div className="mt-4 mb-3">
        <label className="form-label" htmlFor="party-search">Search parties</label>
        <input id="party-search" type="search" className="form-control" value={searchText}
          onChange={(event) => setSearchText(event.target.value)} placeholder="Search party name or page number" />
      </div>
      <div className="table-responsive mt-4">
        <table className="table table-bordered table-striped align-middle">
          <thead className="table-dark"><tr><th>Party name</th><th>Page numbers</th><th>Created by</th><th style={{ width: "180px" }}>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={4} className="text-center">Loading...</td></tr> :
              filteredEntries.length === 0 ? <tr><td colSpan={4} className="text-center">{entries.length === 0 ? "No parties found." : "No matching parties found."}</td></tr> :
              filteredEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.name}</td>
                  <td><div className="d-flex flex-wrap gap-1">
                    {normalizePageNumbers(entry.pageNumbers || entry.pageNumber).map((pageNumber) =>
                      <span className="badge text-bg-primary" key={pageNumber}>{pageNumber}</span>)}
                    {normalizePageNumbers(entry.pageNumbers || entry.pageNumber).length === 0 && <span className="text-muted">—</span>}
                  </div></td>
                  <td>{entry.createdBy ? userNames[String(entry.createdBy)] || String(entry.createdBy) : "—"}</td>
                  <td>
                    <button type="button" className="btn btn-warning btn-sm me-2" onClick={() => handleEdit(entry)}>Edit</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(entry)}>Delete</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
