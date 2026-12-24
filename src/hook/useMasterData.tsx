import { dataBranch } from "@/common/constant/constant";
import { db } from "@/config/firebase";
import { MasterEntry } from "@/interface";
import { get, ref } from "firebase/database";
import { companyPath } from "@/services/companyScope";
import { useCallback, useEffect, useState } from "react";

export const useMasterData = (masterTrigger: boolean) => {
  const [entries, setEntries] = useState<MasterEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchEntries = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // await migratePartyMastersToRoot();
      const [masterSnapshot, partySnapshot, proprietorSnapshot, truckSnapshot, expenseTypeSnapshot, locationSnapshot] = await Promise.all([
        get(ref(db, dataBranch.master)),
        get(ref(db, dataBranch.party)),
        get(ref(db, dataBranch.proprietor)),
        get(ref(db, companyPath("truck"))),
        get(ref(db, companyPath("expenseType"))),
        get(ref(db, companyPath("location"))),
      ]);

      const masterEntries: MasterEntry[] = masterSnapshot.exists()
        ? Object.keys(masterSnapshot.val())
            .map((key) => ({ id: key, ...masterSnapshot.val()[key] }))
            .filter((entry) => Number(entry.isdelete ?? 0) !== 1)
            .filter((entry) => !["party", "proprietor", "truck", "incomeType", "expenseType", "location"].includes(entry.type))
        : [];

      const partyEntries: MasterEntry[] = partySnapshot.exists()
        ? Object.keys(partySnapshot.val()).map((key) => {
            const party = partySnapshot.val()[key];
            const pageNumbers = Array.isArray(party.pageNumbers)
              ? party.pageNumbers
              : typeof party.pageNumber === "string"
                ? party.pageNumber.split(",").map((page: string) => page.trim()).filter(Boolean)
                : [];
            return {
              id: key,
              name: party.partyName || party.name || "",
              type: "party",
              pageNumbers,
              pageNumber: pageNumbers.join(", "),
              createdBy: party.createdBy,
            };
          })
        : [];

      const proprietorEntries: MasterEntry[] = proprietorSnapshot.exists()
        ? Object.keys(proprietorSnapshot.val()).filter((key) => Number(proprietorSnapshot.val()[key].isdelete ?? 0) !== 1).map((key) => {
            const proprietor = proprietorSnapshot.val()[key];
            return {
              id: key,
              name: proprietor.proprietorName || proprietor.name || "",
              type: "proprietor",
              createdBy: proprietor.createdBy,
            };
          })
        : [];

      const truckEntries: MasterEntry[] = truckSnapshot.exists()
        ? Object.keys(truckSnapshot.val()).filter((key) => Number(truckSnapshot.val()[key].isdelete ?? 0) !== 1).map((key) => {
            const truck = truckSnapshot.val()[key];
            return {
              id: key,
              name: truck.truckNumber || truck.TruckNumber || truck.name || "",
              type: "truck",
              createdBy: truck.createdBy,
            };
          })
        : [];

      const expenseEntries: MasterEntry[] = expenseTypeSnapshot.exists()
        ? Object.keys(expenseTypeSnapshot.val()).filter((key) => Number(expenseTypeSnapshot.val()[key].isdelete ?? 0) !== 1).map((key) => {
            const item = expenseTypeSnapshot.val()[key];
            return { id: key, name: item.Text || item.text || "", type: item.Type === "Credit" ? "incomeType" : "expenseType" };
          })
        : [];

      const locationEntries: MasterEntry[] = locationSnapshot.exists()
        ? Object.keys(locationSnapshot.val()).filter((key) => Number(locationSnapshot.val()[key].isdelete ?? 0) !== 1).map((key) => {
            const item = locationSnapshot.val()[key];
            return { id: key, name: item.name || item.locationName || "", type: "location" };
          })
        : [];

      setEntries([...masterEntries, ...partyEntries, ...proprietorEntries, ...truckEntries, ...expenseEntries, ...locationEntries]);
    } catch (err) {
      console.error("Error fetching master data:", err);
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries, masterTrigger]);

  return {
    entries,
    loading,
    error,
    refresh: fetchEntries,
  };
};
