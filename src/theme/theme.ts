"use client";

import { createTheme } from "@mui/material/styles";

export const appTheme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#22a06b" },
    secondary: { main: "#1f7a52" },
    background: {
      default: "#f5f8f7",
      paper: "#ffffff",
    },
  },
  typography: {
    fontFamily: '"IBM Plex Sans", "Helvetica", "Arial", sans-serif',
    h4: { fontWeight: 700, letterSpacing: -0.5 },
    h6: { fontWeight: 600 },
    body2: { lineHeight: 1.6 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 600, borderRadius: 8 },
        sizeLarge: { paddingTop: 12, paddingBottom: 12 },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 2 },
      styleOverrides: {
        root: { borderRadius: 12 },
        elevation3: { boxShadow: "0 8px 26px 0 rgba(22, 70, 46, 0.10)" },
      },
    },
    MuiTextField: {
      defaultProps: { size: "medium" },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500, borderRadius: 6 },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { boxShadow: "0 1px 8px rgba(15, 30, 23, 0.10)" },
      },
    },
    MuiToolbar: {
      styleOverrides: {
        root: { minHeight: 64, paddingLeft: 24, paddingRight: 24 },
      },
    },
    MuiContainer: {
      defaultProps: { maxWidth: "xl" },
    },
  },
});
