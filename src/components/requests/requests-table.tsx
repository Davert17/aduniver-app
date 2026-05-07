"use client";

import Link from "next/link";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import { GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import { REQUEST_AD_TYPE_LABELS, REQUEST_STATUS_LABELS, type RequestStatus } from "@/lib/ad-requests";
import type { AdType } from "@/lib/ads-permissions";

export type RequestRow = {
  id: string;
  adType: AdType;
  title: string;
  ownerEmail: string;
  assigneeUserId: string | null;
  assigneeEmail: string;
  status: RequestStatus;
  updatedAt: string;
  createdAdId: string;
};

const columns: GridColDef<RequestRow>[] = [
  {
    field: "adType",
    headerName: "Тип",
    minWidth: 150,
    valueGetter: (_value, row) => REQUEST_AD_TYPE_LABELS[row.adType],
  },
  { field: "title", headerName: "Назва", flex: 1, minWidth: 180 },
  { field: "ownerEmail", headerName: "Замовник", flex: 1, minWidth: 200 },
  { field: "assigneeEmail", headerName: "Відповідальний", flex: 1, minWidth: 200 },
  {
    field: "status",
    headerName: "Статус",
    minWidth: 180,
    renderCell: ({ row }) => {
      const isReady = row.status === "ready";
      return <Chip size="small" label={REQUEST_STATUS_LABELS[row.status]} color={isReady ? "success" : "default"} variant={isReady ? "filled" : "outlined"} />;
    },
  },
  { field: "updatedAt", headerName: "Оновлено", minWidth: 170 },
  {
    field: "createdAdId",
    headerName: "Реклама",
    minWidth: 120,
    renderCell: ({ row }) => (row.createdAdId ? <Chip size="small" color="success" label="Створено" /> : <Chip size="small" label="Очікує" variant="outlined" />),
  },
  {
    field: "actions",
    headerName: "Дії",
    minWidth: 130,
    sortable: false,
    filterable: false,
    renderCell: ({ row }) => (
      <Button component={Link} href={`/requests/${row.id}`} size="small">
        Відкрити
      </Button>
    ),
  },
];

type Props = {
  rows: RequestRow[];
};

export default function RequestsTable({ rows }: Props) {
  return <AdsGrid rows={rows} columns={columns} />;
}
