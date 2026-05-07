"use client";

import { useState } from "react";
import Link from "next/link";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import BillboardMap from "@/components/maps/billboard-map";
import { canManageBillboards } from "@/lib/billboards";
import type { UserRole } from "@/lib/constants/roles";

export type BillboardRow = {
  id: string;
  code: string;
  title: string;
  city: string;
  address: string;
  dayPrice: number;
  ipAddress: string;
  accessToken: string;
  latitude: number;
  longitude: number;
  isActive: boolean;
};

type Props = {
  rows: BillboardRow[];
  userRole: UserRole;
};

export default function BillboardsPanel({ rows, userRole }: Props) {
  const [selectedId, setSelectedId] = useState(rows[0]?.id || "");
  const canManage = canManageBillboards(userRole);
  const resolvedSelectedId = rows.some((row) => row.id === selectedId) ? selectedId : rows[0]?.id || "";
  const selectedRow = rows.find((row) => row.id === resolvedSelectedId) ?? null;
  const mapMarkers = rows.map((row) => ({
    id: row.id,
    label: `${row.code} · ${row.city}`,
    latitude: row.latitude,
    longitude: row.longitude,
  }));

  const columns: GridColDef<BillboardRow>[] = [
    { field: "code", headerName: "Код", flex: 0.7, minWidth: 120 },
    { field: "title", headerName: "Назва", flex: 1.1, minWidth: 180 },
    { field: "city", headerName: "Місто", flex: 0.8, minWidth: 130 },
    { field: "address", headerName: "Адреса", flex: 1.4, minWidth: 220 },
    {
      field: "dayPrice",
      headerName: "Ціна/день",
      type: "number",
      flex: 0.8,
      minWidth: 130,
      valueGetter: (_, row) => row.dayPrice,
    },
    { field: "ipAddress", headerName: "IP", flex: 0.8, minWidth: 140 },
    { field: "accessToken", headerName: "Токен доступу", flex: 1.2, minWidth: 180 },
    {
      field: "coordinates",
      headerName: "Координати",
      flex: 1,
      minWidth: 190,
      valueGetter: (_, row) => `${row.latitude.toFixed(6)}, ${row.longitude.toFixed(6)}`,
    },
    {
      field: "isActive",
      headerName: "Стан",
      flex: 0.7,
      minWidth: 120,
      renderCell: (params) => (
        <Chip size="small" color={params.row.isActive ? "success" : "default"} label={params.row.isActive ? "Активний" : "Вимкнений"} />
      ),
    },
    {
      field: "actions",
      headerName: "Дії",
      minWidth: 240,
      sortable: false,
      filterable: false,
      renderCell: (params: { row: BillboardRow }) => (
        <Stack direction="row" spacing={1}>
          <Button component={Link} href={`/billboards/${params.row.id}`} size="small">
            Публікації
          </Button>
          {canManage ? (
            <Button component={Link} href={`/billboards/${params.row.id}/edit`} size="small">
              Редагувати
            </Button>
          ) : null}
        </Stack>
      ),
    },
  ];

  return (
    <Stack spacing={2}>
      {canManage ? (
        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
          <Button component={Link} href="/billboards/new" variant="contained">
            Додати білборд
          </Button>
        </Stack>
      ) : null}

      <Paper sx={{ height: 430, width: "100%" }}>
        <DataGrid
          rows={rows}
          columns={columns}
          disableRowSelectionOnClick
          pageSizeOptions={[5, 10]}
          onRowClick={(params) => setSelectedId(params.row.id)}
          initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
        />
      </Paper>

      <Stack spacing={1.2}>
        <Typography variant="subtitle1">
          {selectedRow ? `Мапа: ${selectedRow.code} · ${selectedRow.city}` : "Мапа білбордів"}
        </Typography>
        <BillboardMap
          markers={mapMarkers}
          activeMarkerId={resolvedSelectedId}
          onMarkerSelect={setSelectedId}
          height={340}
          emptyMessage="Додайте білборд з координатами, щоб побачити точку на мапі."
        />
      </Stack>
    </Stack>
  );
}
