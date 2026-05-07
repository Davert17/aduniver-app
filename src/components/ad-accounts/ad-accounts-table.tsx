"use client";

import Link from "next/link";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { type GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import { canViewAdAccountCredentials, type AdAccountProvider } from "@/lib/ad-accounts";
import type { UserRole } from "@/lib/constants/roles";

export type AdAccountRow = {
  id: string;
  provider: AdAccountProvider;
  ownerUserId: string;
  ownerEmail: string;
  createdByUserId: string;
  createdByEmail: string;
  accountName: string;
  customerId?: string;
  managerCustomerId?: string;
  adAccountId?: string;
  businessManagerId?: string;
  pageId?: string;
  pixelId?: string;
  developerToken?: string;
  refreshToken?: string;
  accessToken?: string;
  tokenExpiresAt: string;
  currencyCode: string;
  timeZone: string;
  login: string;
  password: string;
  isTechnical: boolean;
  notes: string;
  createdAt: string;
};

type Props = {
  provider: AdAccountProvider;
  rows: AdAccountRow[];
  userRole: UserRole;
  createHref: string;
  editHrefBase: string;
  ownerUserId?: string;
  showOwnerColumn?: boolean;
};

export default function AdAccountsTable({
  provider,
  rows,
  userRole,
  createHref,
  editHrefBase,
  ownerUserId,
  showOwnerColumn = false,
}: Props) {
  const columns = getColumns(provider, userRole, editHrefBase, ownerUserId, showOwnerColumn);

  return (
    <>
      {(userRole === "admin" || userRole === "manager" || userRole === "client") ? (
        <Button component={Link} href={createHref} variant="contained" sx={{ mb: 1.5 }}>
          Додати акаунт
        </Button>
      ) : null}
      <AdsGrid rows={rows} columns={columns} />
    </>
  );
}

function getColumns(
  provider: AdAccountProvider,
  userRole: UserRole,
  editHrefBase: string,
  ownerUserId: string | undefined,
  showOwnerColumn: boolean
): GridColDef<AdAccountRow>[] {
  const columns: GridColDef<AdAccountRow>[] = [{ field: "accountName", headerName: "Назва акаунту", flex: 1, minWidth: 220 }];

  if (provider === "google_ads") {
    columns.push(
      { field: "customerId", headerName: "Customer ID", flex: 0.9, minWidth: 150 },
      { field: "managerCustomerId", headerName: "MCC ID", flex: 0.8, minWidth: 130 }
    );
  } else {
    columns.push(
      { field: "adAccountId", headerName: "Ad Account ID", flex: 1, minWidth: 170 },
      { field: "businessManagerId", headerName: "Business Manager ID", flex: 1, minWidth: 180 }
    );
  }

  if (showOwnerColumn) {
    columns.push({ field: "ownerEmail", headerName: "Замовник", flex: 1, minWidth: 220 });
  }

  columns.push({
    field: "isTechnical",
    headerName: "Тип",
    minWidth: 130,
    renderCell: ({ row }) => (row.isTechnical ? <Chip size="small" label="Технічний" color="warning" /> : <Chip size="small" label="Замовника" />),
  });

  if (canViewAdAccountCredentials(userRole)) {
    columns.push(
      { field: "login", headerName: "Логін", flex: 1, minWidth: 170 },
      { field: "password", headerName: "Пароль", flex: 1, minWidth: 170 }
    );
  }

  columns.push(
    {
      field: "createdAt",
      headerName: "Створено",
      flex: 0.9,
      minWidth: 170,
      renderCell: ({ row }) => <Typography variant="body2">{new Date(row.createdAt).toLocaleString("uk-UA")}</Typography>,
    },
    {
      field: "actions",
      headerName: "Дії",
      minWidth: 140,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Button
          component={Link}
          href={`${editHrefBase}/${row.id}/edit${ownerUserId ? `?ownerUserId=${encodeURIComponent(ownerUserId)}` : ""}`}
          size="small"
        >
          Редагувати
        </Button>
      ),
    }
  );

  return columns;
}
