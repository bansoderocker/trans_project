import { useEffect, useState } from "react";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import LogoutIcon from "@mui/icons-material/Logout";
import {
  Box,
  Typography,
  IconButton,
  Drawer,
  Button,
  Avatar,
  useMediaQuery,
} from "@mui/material";
import { auth, logout } from "@/config/firebase";
import MasterForm from "@/pages/master/MasterEntryPage";
import { getUserData } from "@/common/constant/constant";
import { User } from "firebase/auth";
import { RightPanel } from "./RightPanel";
import BillEntryPage from "@/pages/billEntry/_billEntryPage";
import BillEntryList from "@/pages/billEntry/billEntryList";
import BankTransactionList from "@/common/component/wallet/bankTransactions/BankTransactionList";
import IncomeDetailsPage from "@/pages/income/IncomeDetailsPage";
import { WalletDashboard } from "@/common/component/wallet/dashboard";
import DailyEntryPage from "@/common/component/dailyEntry";
import PartyDetailsPage from "@/pages/party/PartyDetailsPage";
import LogsPage from "@/pages/logs/LogsPage";
import DeleteAccountPage from "@/pages/account/DeleteAccountPage";

const pageNames = [
  { name: "Wallet" },
  { name: "Bill" },
  { name: "Bill Entry" },
  { name: "Master" },
  { name: "Party" },
  { name: "Income" },
  { name: "Logs" },
  { name: "Bank Transactions" },
  { name: "Daily Entry" },
  { name: "Delete Account" },
];

export default function SideNavBar() {
  const [selectedPage, setSelectedPage] = useState<number>(0);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const isDesktop = useMediaQuery("(min-width:900px)", { noSsr: true });

  const openBillEditor = (billId?: string) => {
    setEditingBillId(billId ?? null);
    setSelectedPage(2); // BillEntryPage
  };

  // ðŸ”§ Fixed: only call getUserData when user exists
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        setUserData(getUserData());
      } else {
        setUserData(null);
        console.warn("No user logged in.");
      }
    });
    return () => unsubscribe();
  }, []);

  const handlePageChange = (index: number) => {
    if (index === 2) setEditingBillId(null);
    if (selectedPage !== index) {
      setSelectedPage(index);
    }
    setIsMenuOpen(false);
  };

  const renderPage = () => {
    switch (selectedPage) {
      case 0:
        return (
          <RightPanel>
            <WalletDashboard />
          </RightPanel>
        );
      case 1:
        return (
          <RightPanel>
            <BillEntryList
              onEdit={openBillEditor}
              onAdd={() => openBillEditor()}
            />
          </RightPanel>
        );
      case 2:
        return (
          <RightPanel>
            <BillEntryPage
              billId={editingBillId}
              onBack={() => {
                setEditingBillId(null);
                setSelectedPage(1);
              }}
            />
          </RightPanel>
        );
      case 3:
        return (
          <RightPanel>
            <MasterForm uid={userData?.uid ?? ""} />
          </RightPanel>
        );
      case 4:
        return (
          <RightPanel>
            <PartyDetailsPage uid={userData?.uid ?? ""} />
          </RightPanel>
        );
      case 5:
        return (
          <RightPanel>
            <IncomeDetailsPage uid={userData?.uid ?? ""} />
          </RightPanel>
        );
      case 6:
        return (
          <RightPanel>
            <LogsPage />
          </RightPanel>
        );
      case 7:
        return (
          <RightPanel>
            <BankTransactionList />
          </RightPanel>
        );
      case 8:
        return (
          <RightPanel>
            <DailyEntryPage />
          </RightPanel>
        );
      case 9:
        return <DeleteAccountPage />;
      default:
        return <RightPanel>Default Page</RightPanel>;
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100dvh", minHeight: 0 }}>
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          backgroundColor: "black",
          color: "white",
          padding: "10px 20px",
          gap: 2,
        }}
      >
        <IconButton
          onClick={() => {
            if (isDesktop) setIsDesktopSidebarOpen((open) => !open);
            else setIsMenuOpen((open) => !open);
          }}
          aria-label={
            (isDesktop ? isDesktopSidebarOpen : isMenuOpen)
              ? "Hide sidebar"
              : "Show sidebar"
          }
          sx={{ color: "white" }}
        >
          {(isDesktop ? isDesktopSidebarOpen : isMenuOpen) ? (
            <CloseIcon />
          ) : (
            <MenuIcon />
          )}
        </IconButton>
        <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: "bold" }}>
          vTrans Dashboard
        </Typography>
      </Box>

      {/* Sidebar sits below the header on desktop and uses a drawer on mobile. */}
      <Box sx={{ display: "flex", flex: 1, minHeight: 0 }}>
      <Drawer
        anchor="left"
        variant={isDesktop ? "permanent" : "temporary"}
        open={isDesktop ? isDesktopSidebarOpen : isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        sx={{
          width: isDesktop && isDesktopSidebarOpen ? 250 : 0,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: isDesktop ? (isDesktopSidebarOpen ? 250 : 0) : 250,
            boxSizing: "border-box",
            overflowX: "hidden",
            transition: "width 200ms ease",
            paddingTop: 2,
            ...(isDesktop
              ? { position: "relative", height: "100%" }
              : { height: "100dvh" }),
          },
        }}
      >
        <SidebarContent
          userData={userData}
          handlePageChange={handlePageChange}
          selectedPage={selectedPage}
        />
      </Drawer>

      {/* Main Page Content */}
      <Box sx={{ flexGrow: 1, minWidth: 0, minHeight: 0, overflowY: "auto", padding: { xs: "8px", sm: "16px" } }}>
        {renderPage()}
      </Box>
      </Box>
    </Box>
  );
}

// ðŸ§© Sidebar Content
const SidebarContent = ({
  userData,
  handlePageChange,
  selectedPage,
}: {
  userData: User | null;
  handlePageChange: (index: number) => void;
  selectedPage: number;
}) => {
  return (
    <Box sx={{ textAlign: "center", width: "100%", paddingX: 2 }}>
      {/* Profile */}
      <Avatar
        src={userData?.photoURL || "https://via.placeholder.com/50"}
        alt="Profile"
        sx={{
          width: 60,
          height: 60,
          margin: "10px auto",
          border: "2px solid white",
          boxShadow: 2,
        }}
      />
      <Typography sx={{ fontWeight: "bold", marginBottom: "10px" }}>
        {userData?.displayName || "Guest User"}
      </Typography>

      {/* Navigation */}
      {pageNames.map((link, index) => (
        <Box
          key={index}
          onClick={() => handlePageChange(index)}
          sx={{
            cursor: "pointer",
            padding: "10px",
            backgroundColor: selectedPage === index ? "gray" : "Gainsboro",
            color: selectedPage === index ? "white" : "text.primary",
            "&:hover": {
              backgroundColor: "lightgray",
              color: "black",
            },
            borderRadius: "4px",
            marginBottom: "5px",
          }}
        >
          <Typography>{link.name}</Typography>
        </Box>
      ))}

      {/* Logout */}
      <Button
        onClick={logout}
        variant="contained"
        color="error"
        startIcon={<LogoutIcon />}
        fullWidth
        sx={{ marginTop: 2 }}
      >
        Logout
      </Button>
    </Box>
  );
};



