import { calculateDailyEntrySummary } from "@/common/util/dailyEntry";
import { DailyEntry, DailyEntryInput, OtherExpense } from "@/interface/dailyEntry";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, IconButton, Paper, Stack, TextField, Typography } from "@mui/material";
import { FormEvent, useEffect, useMemo, useState } from "react";

const blank: DailyEntryInput = { date: new Date().toISOString().slice(0, 10), truckNumber: "", party: "", from: "", to: "", weight: 0, billAmount: 0, driverEntry: 0, toll: 0, diesel: 0, otherExpenses: [] };
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

export function DailyEntryDialog({ open, entry, onClose, onSave, trucks, parties, locations }: { open: boolean; entry?: DailyEntry; onClose: () => void; onSave: (input: DailyEntryInput) => Promise<void>; trucks: string[]; parties: string[]; locations: string[] }) {
  const [form, setForm] = useState<DailyEntryInput>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const summary = useMemo(() => calculateDailyEntrySummary(form), [form]);
  useEffect(() => {
    if (open) {
      const values: Partial<DailyEntryInput> = entry ? (({ id: _id, createdAt: _createdAt, ...rest }) => rest)(entry) : blank;
      setForm({ ...blank, ...values, otherExpenses: values.otherExpenses?.map((x) => ({ ...x })) ?? [] });
      setErrors({});
    }
  }, [open, entry]);
  const set = (key: keyof DailyEntryInput, value: string | number) => setForm((prev) => ({ ...prev, [key]: value }));
  const validate = () => {
    const next: Record<string, string> = {};
    (["date", "truckNumber", "party", "from", "to"] as const).forEach((key) => { if (!String(form[key]).trim()) next[key] = "This field is required"; });
    if (!Number.isFinite(Number(form.weight)) || Number(form.weight) <= 0) next.weight = "Enter a weight greater than zero";
    if (!Number.isFinite(Number(form.billAmount)) || Number(form.billAmount) <= 0) next.billAmount = "Enter a bill amount greater than zero";
    (["driverEntry", "toll", "diesel"] as const).forEach((key) => { if (!Number.isFinite(Number(form[key])) || Number(form[key]) < 0) next[key] = "Enter a valid non-negative amount"; });
    form.otherExpenses.forEach((expense, i) => {
      if (!expense.description.trim()) next[`other-${i}-description`] = "Description is required";
      if (!Number.isFinite(Number(expense.amount)) || expense.amount < 0) next[`other-${i}-amount`] = "Enter a valid non-negative amount";
    });
    setErrors(next); return Object.keys(next).length === 0;
  };
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!validate()) return; setSaving(true); try { await onSave({ ...form, weight: Number(form.weight), billAmount: Number(form.billAmount), driverEntry: Number(form.driverEntry), toll: Number(form.toll), diesel: Number(form.diesel), otherExpenses: form.otherExpenses.map((x) => ({ ...x, amount: Number(x.amount) })) }); } finally { setSaving(false); } };
  const text = (key: keyof DailyEntryInput, label: string, type = "text", options?: string[]) => options?.length ? <Autocomplete freeSolo options={options} value={String(form[key] ?? "")} onInputChange={(_, value) => set(key, value)} onChange={(_, value) => set(key, value ?? "")} renderInput={(params) => <TextField {...params} label={label} required error={!!errors[key]} helperText={errors[key]} />} /> : <TextField label={label} type={type} value={form[key] ?? ""} onChange={(e) => set(key, type === "number" ? (e.target.value === "" ? 0 : Number(e.target.value)) : e.target.value)} required slotProps={type === "number" ? { htmlInput: { min: 0, step: "any" } } : undefined} error={!!errors[key]} helperText={errors[key]} fullWidth />;
  const expenseField = (key: "driverEntry" | "toll" | "diesel", label: string) => <TextField fullWidth type="number" label={label} value={form[key]} onChange={(e) => set(key, e.target.value === "" ? 0 : Number(e.target.value))} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} error={!!errors[key]} helperText={errors[key]} />;
  const updateOther = (index: number, values: Partial<OtherExpense>) => setForm((prev) => ({ ...prev, otherExpenses: prev.otherExpenses.map((x, i) => i === index ? { ...x, ...values } : x) }));
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="md"><Box component="form" onSubmit={submit}><DialogTitle>{entry ? "Edit Daily Entry" : "New Daily Entry"}</DialogTitle><DialogContent dividers sx={{ maxHeight: "70vh" }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 700 }} gutterBottom>Daily Transport</Typography><Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField label="Date" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} required fullWidth slotProps={{ inputLabel: { shrink: true } }} error={!!errors.date} helperText={errors.date} /></Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}>{text("truckNumber", "Truck Number", "text", trucks)}</Grid><Grid size={{ xs: 12, sm: 6, md: 4 }}>{text("party", "Party", "text", parties)}</Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}>{text("from", "From", "text", locations)}</Grid><Grid size={{ xs: 12, sm: 6, md: 4 }}>{text("to", "To", "text", locations)}</Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}>{text("weight", "Weight", "number")}</Grid><Grid size={{ xs: 12, sm: 6, md: 4 }}>{text("billAmount", "Bill Amount (INR)", "number")}</Grid></Grid>
    <Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Income</Typography><Stack direction="row" sx={{ display: "flex", justifyContent: "space-between", py: 1 }}><Typography>Transport / Bill Amount</Typography><Typography>{money(summary.totalIncome)}</Typography></Stack><Stack direction="row" sx={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><Typography>Total Income</Typography><Typography>{money(summary.totalIncome)}</Typography></Stack>
    <Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 700 }} gutterBottom>Expenses</Typography><Grid container spacing={2}><Grid size={{ xs: 12, sm: 4 }}>{expenseField("driverEntry", "Driver Entry (INR)")}</Grid><Grid size={{ xs: 12, sm: 4 }}>{expenseField("toll", "Toll (INR)")}</Grid><Grid size={{ xs: 12, sm: 4 }}>{expenseField("diesel", "Diesel (INR)")}</Grid></Grid>
    <Stack spacing={1} sx={{ mt: 2 }}><Typography variant="body2" sx={{ fontWeight: 600 }}>Other Expenses</Typography>{form.otherExpenses.map((expense, i) => <Stack key={i} direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: "flex-start" }}><TextField label="Description" value={expense.description} onChange={(e) => updateOther(i, { description: e.target.value })} error={!!errors[`other-${i}-description`]} helperText={errors[`other-${i}-description`]} fullWidth /><TextField label="Amount (INR)" type="number" value={expense.amount} onChange={(e) => updateOther(i, { amount: e.target.value === "" ? 0 : Number(e.target.value) })} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} error={!!errors[`other-${i}-amount`]} helperText={errors[`other-${i}-amount`]} /><IconButton aria-label="Remove expense" onClick={() => setForm((prev) => ({ ...prev, otherExpenses: prev.otherExpenses.filter((_, index) => index !== i) }))}><DeleteOutlineIcon /></IconButton></Stack>)}<Button startIcon={<AddIcon />} onClick={() => setForm((prev) => ({ ...prev, otherExpenses: [...prev.otherExpenses, { description: "", amount: 0 }] }))} sx={{ alignSelf: "flex-start" }}>Add expense</Button></Stack>
    <Stack direction="row" sx={{ display: "flex", justifyContent: "space-between", mt: 1, fontWeight: 700 }}><Typography>Total Expenses</Typography><Typography>{money(summary.totalExpense)}</Typography></Stack>
    <Paper variant="outlined" sx={{ p: 2, mt: 2, bgcolor: "action.hover" }}><Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Summary</Typography><Stack spacing={1}><Stack direction="row" sx={{ display: "flex", justifyContent: "space-between" }}><Typography>Total Income</Typography><Typography>{money(summary.totalIncome)}</Typography></Stack><Stack direction="row" sx={{ display: "flex", justifyContent: "space-between" }}><Typography>Total Expenses</Typography><Typography>{money(summary.totalExpense)}</Typography></Stack><Stack direction="row" sx={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><Typography>Net Balance</Typography><Typography color={summary.balance < 0 ? "error" : "success.main"}>{money(summary.balance)}</Typography></Stack></Stack></Paper>
  </DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="contained" disabled={saving}>{saving ? "Saving…" : entry ? "Update" : "Save"}</Button></DialogActions></Box></Dialog>;
}







