"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import HeaderTopUpButton from "@/components/account/header-topup-button";
import LogoutButton from "@/components/dashboard/logout-button";
import RoleIcon from "@/components/shared/role-icon";
import { canViewBillboards } from "@/lib/billboards";
import { subscribeClientBalanceUpdated } from "@/lib/client/balance-events";
import { canViewClicks } from "@/lib/clicks";
import type { UserRole } from "@/lib/constants/roles";
import { canViewSimulator } from "@/lib/simulator";
import { canManageCustomers, canManageStaff } from "@/lib/users-management";

type Props = {
  title: string;
  roleLabel: string;
  userRole: UserRole;
};

const navLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/requests", label: "Заявки" },
];

const adsLinks = [
  { href: "/ads/landing-sites", label: "Лендінги" },
  { href: "/ads/outdoor-screens", label: "Екрани" },
  { href: "/ads/social-banners", label: "Соц-банери" },
];

export default function AppHeader({ title, roleLabel, userRole }: Props) {
  const [adsAnchorEl, setAdsAnchorEl] = useState<null | HTMLElement>(null);
  const [usersAnchorEl, setUsersAnchorEl] = useState<null | HTMLElement>(null);
  const [clientBalance, setClientBalance] = useState<number | null>(null);
  const isAdsMenuOpen = Boolean(adsAnchorEl);
  const isUsersMenuOpen = Boolean(usersAnchorEl);
  const canViewCustomers = canManageCustomers(userRole);
  const canViewStaff = canManageStaff(userRole);

  useEffect(() => {
    if (userRole !== "client") {
      return;
    }
    let cancelled = false;

    async function loadBalance() {
      const response = await fetch("/api/account", { cache: "no-store" });
      if (!response.ok) {
        return;
      }
      const payload = (await response.json()) as { balance?: number };
      if (!cancelled) {
        setClientBalance(Number(payload.balance || 0));
      }
    }

    void loadBalance();
    const unsubscribe = subscribeClientBalanceUpdated((balance) => {
      setClientBalance(balance);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [userRole]);

  return (
    <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Toolbar sx={{ gap: 2, flexWrap: "wrap", py: 1 }}>
        <Typography variant="h6">{title}</Typography>
        <Box sx={{ flexGrow: 1, display: "flex", flexWrap: "wrap", gap: 1 }}>
          {navLinks.map((link) => (
            <Button key={link.href} component={Link} href={link.href} size="small" variant="text">
              {link.label}
            </Button>
          ))}
          {canViewBillboards(userRole) ? (
            <Button component={Link} href="/billboards" size="small" variant="text">
              Білборди
            </Button>
          ) : null}
          {canViewSimulator(userRole) ? (
            <Button component={Link} href="/simulator" size="small" variant="text">
              Симулятор
            </Button>
          ) : null}
          {canViewClicks(userRole) ? (
            <Button component={Link} href="/clicks" size="small" variant="text">
              Кліки
            </Button>
          ) : null}
          <Button
            size="small"
            variant="text"
            endIcon={<ExpandMoreIcon />}
            onClick={(event) => setAdsAnchorEl(event.currentTarget)}
          >
            Реклама
          </Button>
          <Menu anchorEl={adsAnchorEl} open={isAdsMenuOpen} onClose={() => setAdsAnchorEl(null)}>
            {adsLinks.map((link) => (
              <MenuItem key={link.href} component={Link} href={link.href} onClick={() => setAdsAnchorEl(null)}>
                {link.label}
              </MenuItem>
            ))}
          </Menu>
          {canViewCustomers || canViewStaff ? (
            <>
              <Button
                size="small"
                variant="text"
                endIcon={<ExpandMoreIcon />}
                onClick={(event) => setUsersAnchorEl(event.currentTarget)}
              >
                Користувачі
              </Button>
              <Menu anchorEl={usersAnchorEl} open={isUsersMenuOpen} onClose={() => setUsersAnchorEl(null)}>
                {canViewCustomers ? (
                  <MenuItem component={Link} href="/users/customers" onClick={() => setUsersAnchorEl(null)}>
                    Замовники
                  </MenuItem>
                ) : null}
                {canViewStaff ? (
                  <MenuItem component={Link} href="/users/staff" onClick={() => setUsersAnchorEl(null)}>
                    Персонал
                  </MenuItem>
                ) : null}
              </Menu>
            </>
          ) : null}
          {(userRole === "admin" || userRole === "manager") ? (
            <Button component={Link} href="/topups" size="small" variant="text">
              Поповнення
            </Button>
          ) : null}
          {userRole === "admin" ? (
            <Button component={Link} href="/finance" size="small" variant="text">
              Фінстат
            </Button>
          ) : null}
          {userRole === "admin" ? (
            <Button component={Link} href="/deductions" size="small" variant="text">
              Списання
            </Button>
          ) : null}
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Chip label={roleLabel} size="small" />
          {userRole === "client" ? <Chip label={`Баланс: ${clientBalance ?? "..."}`} color="primary" size="small" /> : null}
          <HeaderTopUpButton userRole={userRole} />
          <Button component={Link} href="/account" size="small" variant="text" startIcon={<RoleIcon role={userRole} />}>
            Кабінет
          </Button>
          <LogoutButton />
        </Stack>
      </Toolbar>
    </AppBar>
  );
}
