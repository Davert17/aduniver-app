"use client";

import Paper from "@mui/material/Paper";
import { DataGrid, GridColDef } from "@mui/x-data-grid";

export type DeductionRow = {
  id: string;
  clientName: string;
  clientEmail: string;
  amount: number;
  campaignName: string;
  screenCode: string;
  billboardCode: string;
  periodStart: Date | string;
  periodEnd: Date | string;
  createdAt: Date | string;
  status: string;
};

type Props = {
  rows: DeductionRow[];
};

const columns: GridColDef<DeductionRow>[] = [
  { field: "clientName", headerName: "Клієнт", flex: 0.9, minWidth: 140 },
  { field: "clientEmail", headerName: "Email", flex: 1.2, minWidth: 220 },
  { field: "amount", headerName: "Списано", type: "number", flex: 0.7, minWidth: 120 },
  { field: "campaignName", headerName: "Кампанія", flex: 1, minWidth: 180 },
  { field: "screenCode", headerName: "Екран", flex: 0.6, minWidth: 110 },
  { field: "billboardCode", headerName: "Білборд", flex: 0.7, minWidth: 120 },
  {
    field: "period",
    headerName: "Період публікації",
    flex: 1.2,
    minWidth: 240,
    valueGetter: (_, row) =>
      `${new Date(row.periodStart).toLocaleDateString("uk-UA")} - ${new Date(row.periodEnd).toLocaleDateString("uk-UA")}`,
  },
  {
    field: "createdAt",
    headerName: "Дата списання",
    flex: 0.9,
    minWidth: 170,
    valueGetter: (_, row) => new Date(row.createdAt).toLocaleString("uk-UA"),
  },
  { field: "status", headerName: "Статус", flex: 0.7, minWidth: 120 },
];

export default function DeductionsTable({ rows }: Props) {
  return (
    <Paper sx={{ height: 640, width: "100%" }}>
      <DataGrid
        rows={rows}
        columns={columns}
        disableRowSelectionOnClick
        pageSizeOptions={[10, 25, 50]}
        initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
      />
    </Paper>
  );
}
