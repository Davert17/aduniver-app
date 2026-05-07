"use client";

import Link from "next/link";
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import OutdoorScreenBookingDialog from "@/components/ads/outdoor-screen-booking-dialog";
import type { UserRole } from "@/lib/constants/roles";
import { CREATE_ALLOWED_ROLES } from "@/lib/ads-permissions";

export type OutdoorScreenRow = {
  id: string;
  campaignName: string;
  billboardId: string;
  billboardLabel: string;
  billboardDayPrice: number;
  city: string;
  screenCode: string;
  bannerUrl: string;
  owner: string;
  status: string;
};

type Props = {
  rows: OutdoorScreenRow[];
  userRole: UserRole;
  currentUserEmail: string;
  clientBalance?: number;
};

const columns: GridColDef<OutdoorScreenRow>[] = [
  { field: "campaignName", headerName: "Кампанія", flex: 1, minWidth: 200 },
  { field: "billboardLabel", headerName: "Білборд", flex: 1.1, minWidth: 220 },
  { field: "city", headerName: "Місто", flex: 0.7, minWidth: 120 },
  { field: "screenCode", headerName: "Код екрана", flex: 0.9, minWidth: 140 },
  {
    field: "bannerUrl",
    headerName: "Банер",
    flex: 1,
    minWidth: 220,
    sortable: false,
    filterable: false,
    renderCell: ({ row }) =>
      row.bannerUrl ? (
        <Box
          component="img"
          src={row.bannerUrl}
          alt={row.campaignName}
          sx={{ width: 140, height: 56, objectFit: "cover", borderRadius: 1, border: "1px solid", borderColor: "divider" }}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          Не завантажено
        </Typography>
      ),
  },
  { field: "owner", headerName: "Власник (client)", flex: 1, minWidth: 200 },
  { field: "status", headerName: "Статус", flex: 0.8, minWidth: 130 },
  {
    field: "editActions",
    headerName: "Дії",
    minWidth: 140,
    sortable: false,
    filterable: false,
    renderCell: (params) => (
      <Button component={Link} href={`/ads/outdoor-screens/${params.row.id}/edit`} size="small">
        Редагувати
      </Button>
    ),
  },
];

export default function OutdoorScreensTable({ rows, userRole, currentUserEmail, clientBalance = 0 }: Props) {
  const [balance, setBalance] = useState(clientBalance);
  const isClient = userRole === "client";
  const actionColumns: GridColDef<OutdoorScreenRow>[] = [
    ...columns,
    ...(isClient
      ? [
          {
            field: "bookingActions",
            headerName: "Публікація",
            minWidth: 200,
            sortable: false,
            filterable: false,
            renderCell: (params: { row: OutdoorScreenRow }) =>
              params.row.owner.toLowerCase() === currentUserEmail.toLowerCase() ? (
                <OutdoorScreenBookingDialog
                  outdoorScreenAdId={params.row.id}
                  campaignName={params.row.campaignName}
                  screenCode={params.row.screenCode}
                  billboardLabel={params.row.billboardLabel}
                  dayPrice={params.row.billboardDayPrice}
                  currentBalance={balance}
                  onBooked={setBalance}
                />
              ) : (
                <Typography variant="caption" color="text.secondary">
                  Недоступно
                </Typography>
              ),
          } as GridColDef<OutdoorScreenRow>,
        ]
      : []),
  ];

  return (
    <Stack spacing={1.5} sx={{ height: "100%" }}>
      {isClient ? (
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <Typography variant="body2" color="text.secondary">
            Для бронювання доступні лише ваші екрани.
          </Typography>
          <Chip label={`Баланс: ${balance}`} color="primary" size="small" />
        </Stack>
      ) : null}
      {CREATE_ALLOWED_ROLES.has(userRole) ? (
        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
          <Button component={Link} href="/ads/outdoor-screens/new" variant="contained">
            {userRole === "client" ? "Створити заявку" : "Створити рекламу"}
          </Button>
        </Stack>
      ) : null}
      <AdsGrid rows={rows} columns={actionColumns} />
    </Stack>
  );
}
