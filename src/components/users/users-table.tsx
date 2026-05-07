"use client";

import Link from "next/link";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import { ROLE_LABELS, type UserRole } from "@/lib/constants/roles";
import type { UsersScope } from "@/lib/users-management";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  company: string;
  isActive: boolean;
  createdAt: string;
};

type Props = {
  rows: UserRow[];
  scope: UsersScope;
  canCreate: boolean;
};

export default function UsersTable({ rows, scope, canCreate }: Props) {
  const columns = getColumns(scope);
  const createPath = scope === "customers" ? "/users/customers/new" : "/users/staff/new";
  const createLabel = scope === "customers" ? "Створити замовника" : "Створити співробітника";

  return (
    <>
      {canCreate ? (
        <Button component={Link} href={createPath} variant="contained" sx={{ mb: 1.5 }}>
          {createLabel}
        </Button>
      ) : null}
      <AdsGrid rows={rows} columns={columns} />
    </>
  );
}

function getColumns(scope: UsersScope): GridColDef<UserRow>[] {
  const base: GridColDef<UserRow>[] = [
    { field: "name", headerName: "Ім'я", flex: 1, minWidth: 180 },
    { field: "email", headerName: "Email", flex: 1, minWidth: 220 },
  ];

  if (scope === "customers") {
    base.push({ field: "company", headerName: "Компанія", flex: 1, minWidth: 180 });
  } else {
    base.push({
      field: "role",
      headerName: "Роль",
      minWidth: 150,
      renderCell: ({ row }) => <Typography variant="body2">{ROLE_LABELS[row.role]}</Typography>,
    });
  }

  base.push(
    {
      field: "isActive",
      headerName: "Статус",
      minWidth: 120,
      renderCell: ({ row }) =>
        row.isActive ? <Chip size="small" label="Активний" color="success" /> : <Chip size="small" label="Неактивний" />,
    },
    { field: "createdAt", headerName: "Створено", minWidth: 170 },
    {
      field: "actions",
      headerName: "Дії",
      minWidth: 140,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Button
          component={Link}
          href={scope === "customers" ? `/users/customers/${row.id}/edit` : `/users/staff/${row.id}/edit`}
          size="small"
        >
          Редагувати
        </Button>
      ),
    }
  );

  return base;
}
