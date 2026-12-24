import { auth, db } from "@/config/firebase";
import { companyPath, setScopedCompanyId } from "@/services/companyScope";
import { onAuthStateChanged, User } from "firebase/auth";
import { get, ref } from "firebase/database";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Box, Button, CircularProgress, Paper, Typography } from "@mui/material";

export type CompanyChoice = { id: string; name: string; ownerUid?: string };

type CompanyContextValue = {
  user: User | null;
  companies: CompanyChoice[];
  activeCompany: CompanyChoice | null;
  loading: boolean;
  selectCompany: (companyId: string) => void;
  switchCompany: () => void;
  refreshCompanies: () => Promise<void>;
};

const CompanyContext = createContext<CompanyContextValue | null>(null);
const storageKey = (uid: string) => `vtrans_active_company_${uid}`;

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [companies, setCompanies] = useState<CompanyChoice[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshCompanies = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setCompanies([]);
      setActiveCompanyId(null);
      setScopedCompanyId(null);
      return;
    }

    setLoading(true);
    try {
      const membershipSnapshot = await get(ref(db, `userCompanies/${currentUser.uid}`));
      if (auth.currentUser?.uid !== currentUser.uid) return;
      const companyIds = membershipSnapshot.exists()
        ? Object.entries(membershipSnapshot.val() as Record<string, unknown>)
            .filter(([, value]) => value === true)
            .map(([companyId]) => companyId)
        : [];

      const choices = await Promise.all(companyIds.map(async (id) => {
        const profileSnapshot = await get(ref(db, `companies/${id}/profile`));
        const profile = profileSnapshot.exists() ? profileSnapshot.val() : {};
        return {
          id,
          name: String(profile.companyName || profile.name || `Company ${id}`),
          ownerUid: typeof profile.ownerUid === "string" ? profile.ownerUid : undefined,
        };
      }));

      if (auth.currentUser?.uid !== currentUser.uid) return;

      setCompanies(choices);
      const savedId = localStorage.getItem(storageKey(currentUser.uid));
      const savedChoice = choices.find((company) => company.id === savedId);
      const nextChoice = savedChoice ?? (choices.length === 1 ? choices[0] : null);
      const nextId = nextChoice?.id ?? null;
      setActiveCompanyId(nextId);
      setScopedCompanyId(nextId);
      if (nextId) localStorage.setItem(storageKey(currentUser.uid), nextId);
    } catch (error) {
      if (auth.currentUser?.uid === currentUser.uid) {
        console.error("Unable to load company memberships:", error);
        setCompanies([]);
        setActiveCompanyId(null);
        setScopedCompanyId(null);
      }
    } finally {
      if (auth.currentUser?.uid === currentUser.uid) setLoading(false);
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setActiveCompanyId(null);
    setScopedCompanyId(null);
    if (!nextUser) {
      setUser(null);
      setCompanies([]);
      setLoading(false);
      return;
    }
    setUser(null);
    setLoading(true);
    void get(ref(db, `accountStatus/${nextUser.uid}`)).then(async (statusSnapshot) => {
      if (auth.currentUser?.uid !== nextUser.uid) return;
      if (statusSnapshot.child("status").val() === "deleted") {
        await auth.signOut();
        return;
      }
      setUser(nextUser);
      void refreshCompanies();
    }).catch((error) => {
      if (auth.currentUser?.uid !== nextUser.uid) return;
      console.error("Unable to verify account status:", error);
      setUser(nextUser);
      void refreshCompanies();
    });
  }), [refreshCompanies]);

  const selectCompany = useCallback((companyId: string) => {
    if (!companies.some((company) => company.id === companyId) || !user) return;
    localStorage.setItem(storageKey(user.uid), companyId);
    setActiveCompanyId(companyId);
    setScopedCompanyId(companyId);
  }, [companies, user]);

  const switchCompany = useCallback(() => {
    setActiveCompanyId(null);
    setScopedCompanyId(null);
  }, []);

  const activeCompany = useMemo(
    () => companies.find((company) => company.id === activeCompanyId) ?? null,
    [companies, activeCompanyId],
  );

  const value = useMemo(() => ({ user, companies, activeCompany, loading, selectCompany, switchCompany, refreshCompanies }),
    [user, companies, activeCompany, loading, selectCompany, switchCompany, refreshCompanies]);

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompanyContext() {
  const context = useContext(CompanyContext);
  if (!context) throw new Error("useCompanyContext must be used inside CompanyProvider.");
  return context;
}

export function CompanyGate({ children }: { children: ReactNode }) {
  const { user, companies, activeCompany, loading, selectCompany, switchCompany, refreshCompanies } = useCompanyContext();

  if (!user) return <>{children}</>;
  if (loading) return <Box sx={{ minHeight: "60vh", display: "grid", placeItems: "center" }}><CircularProgress /></Box>;

  if (companies.length === 0) {
    return <Paper sx={{ maxWidth: 560, mx: "auto", mt: 8, p: 4, textAlign: "center" }}>
      <Typography variant="h5" gutterBottom>No companies linked</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>Give this My ID to a company owner so they can add you.</Typography>
      <Typography sx={{ wordBreak: "break-all", mb: 2 }}>{user.uid}</Typography>
      <Button variant="outlined" onClick={() => void navigator.clipboard?.writeText(user.uid)}>Copy My ID</Button>{" "}
      <Button onClick={() => void refreshCompanies()}>Refresh</Button>
    </Paper>;
  }

  if (!activeCompany) {
    return <Box sx={{ minHeight: "70vh", display: "grid", placeItems: "center", p: 2 }}>
      <Paper sx={{ width: "min(100%, 520px)", p: 3 }}>
        <Typography variant="h5" gutterBottom>Select a company</Typography>
        {companies.map((company) => <Button key={company.id} fullWidth variant="outlined" sx={{ mb: 1 }} onClick={() => selectCompany(company.id)}>
          {company.name}
        </Button>)}
      </Paper>
    </Box>;
  }

  return <>
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 1, px: 2, py: 0.5, bgcolor: "#f4f1fa" }}>
      <Typography variant="body2">Company: {activeCompany.name}</Typography>
      {companies.length > 1 && <Button size="small" onClick={switchCompany}>Switch company</Button>}
    </Box>
    <div key={activeCompany.id}>{children}</div>
  </>;
}

export { companyPath };
