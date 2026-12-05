"use client";

import { Box, Paper, Typography, TextField, Button } from "@mui/material";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { InputAdornment, IconButton } from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { useFirebaseAuth } from "@/hook/auth/useFirebaseAuth";
import { toast } from "react-toastify";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const req = {
    email,
    password,
    userName: "", // not needed for login, but required by type
  };
  const authenticate = useFirebaseAuth(req, true);

  const handleLogin = async () => {
    const missingEmail = !email.trim();
    const missingPassword = !password;

    if (missingEmail || missingPassword) {
      const missingFields = [
        ...(missingEmail ? ["email"] : []),
        ...(missingPassword ? ["password"] : []),
      ];
      toast.error(
        `Please fill in the required field${missingFields.length > 1 ? "s" : ""}: ${missingFields.join(" and ")}.`,
      );
      return;
    }

    await authenticate();
  };

  const [showPassword, setShowPassword] = useState(false);

  const handleTogglePassword = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
        background: "linear-gradient(135deg, #eef2f3, #dfe9f3)",
      }}
    >
      <Paper
        elevation={6}
        sx={{
          p: 5,
          width: 420,
          borderRadius: 3,
          textAlign: "center",
        }}
      >
        <Typography variant="h4" gutterBottom sx={{ fontWeight: "bold" }}>
          {" "}
          TMS Login
        </Typography>

        <Typography variant="body2" sx={{ mb: 3, color: "text.secondary" }}>
          Sign in to continue
        </Typography>

        <TextField
          fullWidth
          label="Email"
          variant="outlined"
          margin="normal"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <TextField
          fullWidth
          label="Password"
          type={showPassword ? "text" : "password"}
          variant="outlined"
          margin="normal"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={handleTogglePassword} edge="end">
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />

        <Button
          fullWidth
          variant="contained"
          size="large"
          sx={{ mt: 3, mb: 2 }}
          onClick={handleLogin}
        >
          Login
        </Button>

        <Button size="small" onClick={() => router.push("/")}>
          Contact Admin
        </Button>
      </Paper>
    </Box>
  );
}
