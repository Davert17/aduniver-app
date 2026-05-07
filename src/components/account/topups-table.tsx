"use client";

import Paper from "@mui/material/Paper";
import { DataGrid, GridColDef } from "@mui/x-data-grid";

export type TopUpRow = {
  id: string;
  clientName: string;
  clientEmail: string;
  amount: number;
  cardBrand: string;
  cardLast4: string;
  cardHolderName: string;
  createdAt: Date | string;
};

type Props = {
  rows: TopUpRow[];
};

const columns: GridColDef<TopUpRow>[] = [
  { field: "clientName", headerName: "Клієнт", flex: 1, minWidth: 160 },
  { field: "clientEmail", headerName: "Email", flex: 1.2, minWidth: 220 },
  { field: "amount", headerName: "Сума", type: "number", flex: 0.7, minWidth: 110 },
  {
    field: "card",
    headerName: "Картка",
    flex: 1,
    minWidth: 180,
    valueGetter: (_, row) => `${row.cardBrand} •••• ${row.cardLast4}`,
  },
  { field: "cardHolderName", headerName: "Власник картки", flex: 1, minWidth: 180 },
  {
    field: "createdAt",
    headerName: "Дата",
    flex: 0.9,
    minWidth: 170,
    valueGetter: (_, row) => new Date(row.createdAt).toLocaleString("uk-UA"),
  },
];

export default function TopUpsTable({ rows }: Props) {
  return (
    <Paper sx={{ height: 620, width: "100%" }}>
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
