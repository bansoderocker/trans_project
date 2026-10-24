import { dataBranch } from "@/common/constant/constant";
import { DailyEntry, DailyEntryInput } from "@/interface/dailyEntry";
import { child, get, push, ref, remove, update } from "firebase/database";
import { db } from "@/config/firebase";

const entriesRef = () => ref(db, dataBranch.dailyEntry);

export const fetchDailyEntries = async (): Promise<DailyEntry[]> => {
  const snapshot = await get(entriesRef());
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val()).map(([id, value]) => ({
    id,
    ...(value as Omit<DailyEntry, "id">),
    otherExpenses: (value as DailyEntry).otherExpenses ?? [],
  }));
};

export const fetchDailyEntry = async (id: string): Promise<DailyEntry | null> => {
  const snapshot = await get(child(entriesRef(), id));
  return snapshot.exists() ? { id, ...snapshot.val() } as DailyEntry : null;
};

export const createDailyEntry = async (entry: DailyEntryInput) => push(entriesRef(), { ...entry, createdAt: Date.now() });
export const updateDailyEntry = async (id: string, entry: DailyEntryInput) => update(child(entriesRef(), id), entry);
export const deleteDailyEntry = async (id: string) => remove(child(entriesRef(), id));

