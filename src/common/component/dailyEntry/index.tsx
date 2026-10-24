import { calculateDailyEntrySummary } from "@/common/util/dailyEntry";
import { DailyEntry, DailyEntryInput } from "@/interface/dailyEntry";
import { createDailyEntry, deleteDailyEntry, fetchDailyEntries, updateDailyEntry } from "@/services/dailyEntryService";
import { dataBranch } from "@/common/constant/constant";
import { db } from "@/config/firebase";
import { DailyEntryDialog } from "./DailyEntryDialog";
import { Add, DeleteOutlined, Edit, Visibility } from "@mui/icons-material";
import { Alert, Box, Button, Card, CardContent, CircularProgress, Dialog, DialogContent, DialogTitle, Grid, IconButton, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { child, get, ref } from "firebase/database";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
const strings = (data: unknown): string[] => data && typeof data === "object" ? Object.values(data as Record<string, { name?: string; type?: string }>).filter((x) => x?.name && x?.type).map((x) => `${x.type}:${x.name}`) : [];
const names = (values: string[], type: string) => values.filter((x) => x.startsWith(`${type}:`)).map((x) => x.slice(type.length + 1));

export default function DailyEntryPage() {
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DailyEntry>();
  const [viewing, setViewing] = useState<DailyEntry>();
  const [masters, setMasters] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [truckFilter, setTruckFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try { setEntries(await fetchDailyEntries()); }
    catch { setLoadError("Could not load daily entries. Please try again."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); void get(ref(db, dataBranch.master)).then((snapshot) => setMasters(snapshot.exists() ? strings(snapshot.val()) : [])).catch(() => setMasters([])); }, [load]);
  const filtered = useMemo(() => entries.filter((entry) => {
    const term = search.trim().toLowerCase();
    return (!term || [entry.truckNumber, entry.party, entry.from, entry.to].some((v) => v.toLowerCase().includes(term))) && (!dateFilter || entry.date === dateFilter) && (!truckFilter || entry.truckNumber === truckFilter) && (!partyFilter || entry.party === partyFilter);
  }), [entries, search, dateFilter, truckFilter, partyFilter]);
  const totals = useMemo(() => filtered.reduce((acc, entry) => { const summary = calculateDailyEntrySummary(entry); return { income: acc.income + summary.totalIncome, expense: acc.expense + summary.totalExpense, balance: acc.balance + summary.balance }; }, { income: 0, expense: 0, balance: 0 }), [filtered]);
  const save = async (input: DailyEntryInput) => {
    try { if (editing) await updateDailyEntry(editing.id, input); else await createDailyEntry(input); toast.success(editing ? "Daily entry updated" : "Daily entry created"); setDialogOpen(false); setEditing(undefined); await load(); }
    catch { toast.error("Could not save the daily entry. Please try again."); }
  };
  const edit = (entry: DailyEntry) => { setEditing(entry); setDialogOpen(true); };
  const removeEntry = async (entry: DailyEntry) => {
    if (!window.confirm("Are you sure you want to delete this daily entry?")) return;
    try { await deleteDailyEntry(entry.id); toast.success("Daily entry deleted"); await load(); } catch { toast.error("Could not delete the daily entry."); }
  };
  const columns: GridColDef[] = [
    { field: "date", headerName: "Date", width: 115 }, { field: "truckNumber", headerName: "Truck Number", width: 140 }, { field: "party", headerName: "Party", minWidth: 150, flex: 1 }, { field: "from", headerName: "From", width: 130 }, { field: "to", headerName: "To", width: 130 }, { field: "weight", headerName: "Weight", width: 100 },
    { field: "billAmount", headerName: "Bill Amount", width: 130, valueFormatter: (value) => money(Number(value) || 0) }, { field: "driverEntry", headerName: "Driver Entry", width: 130, valueFormatter: (value) => money(Number(value) || 0) }, { field: "toll", headerName: "Toll", width: 110, valueFormatter: (value) => money(Number(value) || 0) }, { field: "diesel", headerName: "Diesel", width: 110, valueFormatter: (value) => money(Number(value) || 0) },
    { field: "otherExpense", headerName: "Other Expense", width: 140, valueGetter: (_value, row) => (row.otherExpenses ?? []).reduce((sum: number, expense: { amount: number }) => sum + Number(expense.amount || 0), 0), valueFormatter: (value) => money(Number(value) || 0) },
    { field: "totalExpense", headerName: "Total Expense", width: 140, valueGetter: (_value, row) => calculateDailyEntrySummary(row).totalExpense, valueFormatter: (value) => money(Number(value) || 0) }, { field: "balance", headerName: "Balance", width: 130, valueGetter: (_value, row) => calculateDailyEntrySummary(row).balance, valueFormatter: (value) => money(Number(value) || 0) },
    { field: "actions", headerName: "Actions", width: 130, sortable: false, filterable: false, renderCell: (params) => <Stack direction="row"><Tooltip title="View"><IconButton size="small" onClick={() => setViewing(params.row)}><Visibility fontSize="small" /></IconButton></Tooltip><Tooltip title="Edit"><IconButton size="small" onClick={() => edit(params.row)}><Edit fontSize="small" /></IconButton></Tooltip><Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => void removeEntry(params.row)}><DeleteOutlined fontSize="small" /></IconButton></Tooltip></Stack> },
  ];
  const card = (label: string, value: string) => <Card variant="outlined"><CardContent><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h6" sx={{ fontWeight: 700 }}>{value}</Typography></CardContent></Card>;
  return <Box sx={{ width: "100%", minWidth: 0, p: { xs: 1, sm: 2 } }}><Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 2 }}><Box><Typography variant="h4" sx={{ fontWeight: 700 }}>Daily Entry</Typography><Typography color="text.secondary">Record and track daily truck activity</Typography></Box><Button startIcon={<Add />} variant="contained" onClick={() => { setEditing(undefined); setDialogOpen(true); }}>New Daily Entry</Button></Stack>
    <Grid container spacing={2} sx={{ mb: 2 }}><Grid size={{ xs: 6, md: 3 }}>{card("Total Entries", String(filtered.length))}</Grid><Grid size={{ xs: 6, md: 3 }}>{card("Total Income", money(totals.income))}</Grid><Grid size={{ xs: 6, md: 3 }}>{card("Total Expenses", money(totals.expense))}</Grid><Grid size={{ xs: 6, md: 3 }}>{card("Net Balance", money(totals.balance))}</Grid></Grid>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }}><TextField size="small" label="Search" value={search} onChange={(e) => setSearch(e.target.value)} /><TextField size="small" label="Date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} /><TextField size="small" select label="Truck" value={truckFilter} onChange={(e) => setTruckFilter(e.target.value)} slotProps={{ select: { native: true } }} sx={{ minWidth: 150 }}><option value="">All trucks</option>{names(masters, "truck").map((name) => <option key={name} value={name}>{name}</option>)}</TextField><TextField size="small" select label="Party" value={partyFilter} onChange={(e) => setPartyFilter(e.target.value)} slotProps={{ select: { native: true } }} sx={{ minWidth: 150 }}><option value="">All parties</option>{names(masters, "party").map((name) => <option key={name} value={name}>{name}</option>)}</TextField></Stack>
    {loadError && <Alert severity="error" action={<Button onClick={() => void load()}>Retry</Button>} sx={{ mb: 2 }}>{loadError}</Alert>}
    <Box sx={{ height: { xs: 480, md: 600 }, width: "100%" }}>{loading ? <Stack sx={{ alignItems: "center", justifyContent: "center", height: "100%" }}><CircularProgress /></Stack> : !loadError && entries.length === 0 ? <Card variant="outlined"><CardContent><Typography variant="h6">No daily entries yet</Typography><Typography color="text.secondary" sx={{ mb: 2 }}>Create your first transportation record to get started.</Typography><Button variant="contained" startIcon={<Add />} onClick={() => setDialogOpen(true)}>New Daily Entry</Button></CardContent></Card> : <DataGrid rows={filtered} columns={columns} getRowId={(row) => row.id} pageSizeOptions={[10, 25, 50]} initialState={{ pagination: { paginationModel: { pageSize: 25 } } }} disableRowSelectionOnClick sx={{ bgcolor: "background.paper" }} />}</Box>
    <DailyEntryDialog open={dialogOpen} entry={editing} onClose={() => { setDialogOpen(false); setEditing(undefined); }} onSave={save} trucks={names(masters, "truck")} parties={names(masters, "party")} locations={names(masters, "location")} />
    <Dialog open={!!viewing} onClose={() => setViewing(undefined)} fullWidth maxWidth="sm"><DialogTitle>Daily Entry Details</DialogTitle>{viewing && <DialogContent><Grid container spacing={2}>{[["Date", viewing.date], ["Truck Number", viewing.truckNumber], ["Party", viewing.party], ["Route", `${viewing.from} to ${viewing.to}`], ["Weight", String(viewing.weight)], ["Bill Amount", money(viewing.billAmount)], ["Driver Entry", money(viewing.driverEntry)], ["Toll", money(viewing.toll)], ["Diesel", money(viewing.diesel)], ["Other Expenses", (viewing.otherExpenses ?? []).map((x) => `${x.description}: ${money(x.amount)}`).join(", ") || "—"], ["Total Expenses", money(calculateDailyEntrySummary(viewing).totalExpense)], ["Net Balance", money(calculateDailyEntrySummary(viewing).balance)]].map(([label, value]) => <Grid size={{ xs: 6 }} key={label}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography>{value}</Typography></Grid>)}</Grid></DialogContent>}</Dialog>
  </Box>;
}






