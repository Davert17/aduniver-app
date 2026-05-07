"use client";

import Button from "@mui/material/Button";
import { signOut } from "next-auth/react";

export default function LogoutButton() {
  return (
    <Button
      variant="outlined"
      color="primary"
      size="small"
      sx={{ px: 2 }}
      onClick={() => {
        void signOut({ callbackUrl: "/login" });
      }}
    >
      Вийти
    </Button>
  );
}
