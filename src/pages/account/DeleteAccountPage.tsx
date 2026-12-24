import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Typography,
} from "@mui/material";
import DeleteForeverOutlinedIcon from "@mui/icons-material/DeleteForeverOutlined";
import { serverTimestamp, ref, set } from "firebase/database";
import { auth, db, logout } from "@/config/firebase";

export default function DeleteAccountPage() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [accountLabel, setAccountLabel] = useState("Current account");

  useEffect(() => {
    const user = auth.currentUser;
    if (user) setAccountLabel(user.email ?? user.displayName ?? "Current account");
  }, []);

  const deleteAccount = async () => {
    const user = auth.currentUser;
    if (!user) {
      setError("Please sign in before deleting your account.");
      return;
    }

    setDeleting(true);
    setError("");
    try {
      await set(ref(db, `accountStatus/${user.uid}`), {
        status: "deleted",
        deletedAt: serverTimestamp(),
        email: user.email ?? "",
      });

      localStorage.removeItem("token");
      sessionStorage.removeItem("firebaseToken");
      localStorage.removeItem(`vtrans_active_company_${user.uid}`);
      await logout();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete this account. Please try again.");
      setDeleting(false);
      setConfirmOpen(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 760, mx: "auto", p: { xs: 1, sm: 3 } }}>
      <Paper sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
          <DeleteForeverOutlinedIcon color="error" fontSize="large" />
          <Typography variant="h4" component="h1">Delete Account</Typography>
        </Box>

        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Soft-deleting your account signs you out and blocks future access to the web and Android apps. Your company records are retained.
        </Typography>
        <Typography sx={{ mb: 3 }}>
          Signed in as <strong>{accountLabel}</strong>
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Button
          variant="contained"
          color="error"
          startIcon={deleting ? <CircularProgress size={18} color="inherit" /> : <DeleteForeverOutlinedIcon />}
          disabled={deleting}
          onClick={() => setConfirmOpen(true)}
        >
          {deleting ? "Deleting account…" : "Delete Account"}
        </Button>
      </Paper>

      <Dialog open={confirmOpen} onClose={() => !deleting && setConfirmOpen(false)}>
        <DialogTitle>Confirm account deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This marks your account as deleted and signs you out. Company data will be kept. You will not be able to sign in again with this account. Continue?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={deleting} onClick={() => setConfirmOpen(false)}>Keep Account</Button>
          <Button color="error" variant="contained" disabled={deleting} onClick={() => void deleteAccount()}>
            {deleting ? "Deleting…" : "Delete Account"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
