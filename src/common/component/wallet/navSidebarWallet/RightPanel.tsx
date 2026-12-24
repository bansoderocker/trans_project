import { Box } from "@mui/material";
import { ReactNode } from "react";

interface RightPanelProps {
  children: ReactNode;
}

export const RightPanel: React.FC<RightPanelProps> = ({ children }) => {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        minHeight: "100%",
        width: "100%",
        boxSizing: "border-box",
        "& > *": {
          width: "100%",
          maxWidth: 1440,
          mx: "auto",
        },
      }}
    >
      {children}
    </Box>
  );
};
