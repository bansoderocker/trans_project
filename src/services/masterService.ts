import { dataBranch } from "@/common/constant/constant";
import { db } from "@/config/firebase";
import {
  ref,
  push,
  get,
  remove,
  update,
  child,
  set,
} from "firebase/database";

const PATH = dataBranch.master;

export const getMasterRef = () => ref(db, PATH);

export const fetchMasters = async () => {
  const snapshot = await get(getMasterRef());

  if (!snapshot.exists()) return [];

  const data = snapshot.val();

  return Object.keys(data).map((key) => ({
    id: key,
    ...data[key],
  }));
};

export const addMaster = async (data: any) => {
  return push(getMasterRef(), data);
};

export const updateMaster = async (id: string, data: any) => {
  return update(child(getMasterRef(), id), data);
};

export const deleteMaster = async (id: string) => {
  return remove(ref(db, `${PATH}/${id}`));
};

/** Copy proprietor masters to the root proprietor branch without changing master IDs. */
// export const syncProprietorMastersToRoot = async () => {
//   const snapshot = await get(getMasterRef());
//   if (!snapshot.exists()) return;

//   const writes: Promise<void>[] = [];
//   snapshot.forEach((childSnapshot) => {
//     const master = childSnapshot.val();
//     const name = typeof master?.name === "string" ? master.name.trim() : "";
//     if (master?.type !== "proprietor" || !name) return;

//     writes.push(
//       update(ref(db, `proprietor/${childSnapshot.key}`), {
//         key: childSnapshot.key,
//         proprietorName: name,
//         createdOn: master.createdOn || "",
//       }),
//     );
//   });
//   await Promise.all(writes);
// };

/** Replace the Android truck branch with the current web truck masters. */
// export const replaceTruckMastersAtRoot = async () => {
//   const masters = await fetchMasters();
//   const truckRecords: Record<string, object> = {};
//   const legacyTruckIds: string[] = [];
//   for (const master of masters) {
//     if (master.type !== "truck" || !master.id) continue;
//     legacyTruckIds.push(master.id);
//     if (!String(master.name || "").trim()) continue;
//     const name = String(master.name).trim();
//     truckRecords[master.id] = {
//       key: master.id,
//       name,
//       truckNumber: name,
//       TruckNumber: name,
//       remark: "",
//       selfOwned: false,
//     };
//   }
//   // After migration, /wallet/masters has no truck rows. Leave the migrated
//   // /truck data intact instead of replacing it with an empty object.
//   // if (legacyTruckIds.length === 0) return;
//   // await set(ref(db, "truck"), truckRecords);
//   // await Promise.all(legacyTruckIds.map((id) => remove(ref(db, `${PATH}/${id}`))));
// };

/** Replace Android expense types from web income/expense masters, preserving their IDs. */
// export const replaceIncomeExpenseMastersAtRoot = async () => {
//   const masters = await fetchMasters();
//   const records: Record<string, object> = {};
//   const legacyIds: string[] = [];
//   for (const master of masters) {
//     if (master.type !== "incomeType" && master.type !== "expenseType") continue;
//     if (!master.id) continue;
//     legacyIds.push(master.id);
//     const name = String(master.name || "").trim();
//     if (!name) continue;
//     const type = master.type === "incomeType" ? "Credit" : "Debit";
//     records[master.id] = { Key: master.id, Text: name, Type: type, CreatedOn: master.createdOn || "" };
//   }
//   await set(ref(db, "expenseType"), records);
//   await Promise.all(legacyIds.map((id) => remove(ref(db, `${PATH}/${id}`))));
// };

// export const migratePartyMastersToRoot = async (fallbackCreatedBy = "") => {
//   const masters = await fetchMasters();
//   const masterParties = masters.filter((entry) => entry.type === "party");
//   if (!masterParties.length) return;

//   const partySnapshot = await get(ref(db, dataBranch.party));
//   const rootParties = partySnapshot.exists() ? partySnapshot.val() : {};

//   for (const master of masterParties) {
//     const masterName = String(master.name || "").trim();
//     if (!masterName) continue;

//     const masterPages = Array.isArray(master.pageNumbers)
//       ? master.pageNumbers.map(String).map((page: string) => page.trim()).filter(Boolean)
//       : typeof master.pageNumber === "string"
//         ? master.pageNumber.split(",").map((page: string) => page.trim()).filter(Boolean)
//         : [];

//     const existingId = Object.keys(rootParties).find((key) =>
//       String(rootParties[key]?.partyName || rootParties[key]?.name || "").trim().toLowerCase() ===
//       masterName.toLowerCase(),
//     );
//     const existing = existingId ? rootParties[existingId] : {};
//     const existingPages = Array.isArray(existing.pageNumbers)
//       ? existing.pageNumbers.map(String).map((page: string) => page.trim()).filter(Boolean)
//       : typeof existing.pageNumber === "string"
//         ? existing.pageNumber.split(",").map((page: string) => page.trim()).filter(Boolean)
//         : [];
//     const mergedPages = Array.from(new Set([...existingPages, ...masterPages]));
//     const targetId = existingId || master.id;

//     await set(ref(db, `${dataBranch.party}/${targetId}`), {
//       ...existing,
//       key: targetId,
//       partyName: masterName,
//       name: masterName,
//       type: "party",
//       pageNumbers: mergedPages,
//       pageNumber: mergedPages.join(", "),
//       createdBy: existing.createdBy || master.createdBy || fallbackCreatedBy,
//       createdOn: existing.createdOn || master.createdOn || "",
//       remark: existing.remark || "",
//     });
//     await remove(ref(db, `${PATH}/${master.id}`));
//   }
// };
