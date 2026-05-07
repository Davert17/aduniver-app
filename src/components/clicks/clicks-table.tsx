"use client";

import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import type { UserRole } from "@/lib/constants/roles";

export type ClickRow = {
  id: string;
  ad_id: string;
  ad_type: string;
  owner_email: string;
  platform: string;
  ip: string;
  is_bot: boolean;
  created_at: string;
  target_url: string;
  user_agent: string;
  referer: string;
};

type Props = {
  rows: ClickRow[];
  userRole: UserRole;
};

export default function ClicksTable({ rows, userRole }: Props) {
  const columns = getColumns(userRole);
  return <AdsGrid rows={rows} columns={columns} />;
}

function getColumns(userRole: UserRole): GridColDef<ClickRow>[] {
  const columns: GridColDef<ClickRow>[] = [
    { field: "created_at", headerName: "Час", minWidth: 170 },
    { field: "ad_type", headerName: "Тип реклами", minWidth: 140 },
    { field: "ad_id", headerName: "Ad ID", minWidth: 160 },
    { field: "platform", headerName: "Платформа", minWidth: 120 },
    { field: "ip", headerName: "IP", minWidth: 140 },
    {
      field: "is_bot",
      headerName: "Bot",
      minWidth: 80,
      renderCell: ({ row }) => <Typography variant="body2">{row.is_bot ? "Так" : "Ні"}</Typography>,
    },
    {
      field: "target_url",
      headerName: "Цільовий URL",
      flex: 1,
      minWidth: 220,
      renderCell: ({ row }) =>
        row.target_url ? (
          <Button component="a" href={row.target_url} target="_blank" size="small">
            Відкрити
          </Button>
        ) : (
          <Typography variant="body2" color="text.secondary">
            -
          </Typography>
        ),
    },
    {
      field: "referer",
      headerName: "Referer",
      flex: 1,
      minWidth: 200,
      renderCell: ({ row }) => <Typography variant="body2">{row.referer || "-"}</Typography>,
    },
    {
      field: "user_agent",
      headerName: "User-Agent",
      flex: 1,
      minWidth: 260,
      renderCell: ({ row }) => <Typography variant="body2">{row.user_agent || "-"}</Typography>,
    },
  ];

  if (userRole !== "client") {
    columns.splice(3, 0, { field: "owner_email", headerName: "Замовник", minWidth: 210 });
  }

  return columns;
}
