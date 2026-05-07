"use client";

import Link from "next/link";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import type { UserRole } from "@/lib/constants/roles";
import { CREATE_ALLOWED_ROLES } from "@/lib/ads-permissions";
import { buildTrackingPath } from "@/lib/tracking";

export type LandingSiteRow = {
  id: string;
  projectName: string;
  domain: string;
  adLink: string;
  trackingToken: string;
  codeArchiveData: string;
  codeArchiveName: string;
  owner: string;
  budget: number;
  status: string;
};

type Props = {
  rows: LandingSiteRow[];
  userRole: UserRole;
};

const columns: GridColDef<LandingSiteRow>[] = [
  { field: "projectName", headerName: "Проєкт", flex: 1, minWidth: 190 },
  { field: "domain", headerName: "Домен", flex: 1, minWidth: 180 },
  {
    field: "adLink",
    headerName: "Рекламне посилання",
    flex: 1,
    minWidth: 230,
    renderCell: ({ row }) =>
      row.adLink ? (
        <Typography variant="body2" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {row.adLink}
        </Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          -
        </Typography>
      ),
  },
  {
    field: "trackingToken",
    headerName: "Трекінг",
    flex: 1,
    minWidth: 210,
    renderCell: ({ row }) =>
      row.trackingToken ? (
        <Button component={Link} href={buildTrackingPath(row.trackingToken)} target="_blank" size="small">
          {buildTrackingPath(row.trackingToken)}
        </Button>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Немає
        </Typography>
      ),
  },
  {
    field: "codeArchiveName",
    headerName: "Архів коду",
    flex: 1,
    minWidth: 220,
    sortable: false,
    filterable: false,
    renderCell: ({ row }) =>
      row.codeArchiveData ? (
        <Button component="a" href={row.codeArchiveData} download={row.codeArchiveName || "landing-code-archive.zip"} size="small">
          {row.codeArchiveName || "Завантажити"}
        </Button>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Не завантажено
        </Typography>
      ),
  },
  { field: "owner", headerName: "Власник (client)", flex: 1, minWidth: 200 },
  { field: "budget", headerName: "Бюджет", type: "number", flex: 0.7, minWidth: 120 },
  { field: "status", headerName: "Статус", flex: 0.8, minWidth: 130 },
  {
    field: "actions",
    headerName: "Дії",
    minWidth: 140,
    sortable: false,
    filterable: false,
    renderCell: (params) => (
      <Button component={Link} href={`/ads/landing-sites/${params.row.id}/edit`} size="small">
        Редагувати
      </Button>
    ),
  },
];

export default function LandingSitesTable({ rows, userRole }: Props) {
  return (
    <Stack spacing={1.5} sx={{ height: "100%" }}>
      {CREATE_ALLOWED_ROLES.has(userRole) ? (
        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
          <Button component={Link} href="/ads/landing-sites/new" variant="contained">
            {userRole === "client" ? "Створити заявку" : "Створити рекламу"}
          </Button>
        </Stack>
      ) : null}
      <AdsGrid rows={rows} columns={columns} />
    </Stack>
  );
}
