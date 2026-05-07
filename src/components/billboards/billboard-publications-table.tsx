"use client";

import Paper from "@mui/material/Paper";
import { DataGrid, GridColDef } from "@mui/x-data-grid";

export type BillboardPublicationRow = {
  id: string;
  campaignName: string;
  screenCode: string;
  clientName: string;
  clientEmail: string;
  startDate: Date | string;
  endDate: Date | string;
  days: number;
  dayPrice: number;
  totalPrice: number;
  status: string;
};

type Props = {
  rows: BillboardPublicationRow[];
};

const columns: GridColDef<BillboardPublicationRow>[] = [
  { field: "campaignName", headerName: "Кампанія", flex: 1.1, minWidth: 190 },
  { field: "screenCode", headerName: "Екран", flex: 0.7, minWidth: 120 },
  { field: "clientName", headerName: "Клієнт", flex: 0.9, minWidth: 140 },
  { field: "clientEmail", headerName: "Email", flex: 1, minWidth: 200 },
  {
    field: "period",
    headerName: "Період",
    flex: 1.2,
    minWidth: 240,
    valueGetter: (_, row) =>
      `${new Date(row.startDate).toLocaleDateString("uk-UA")} - ${new Date(row.endDate).toLocaleDateString("uk-UA")}`,
  },
  { field: "days", headerName: "Днів", type: "number", flex: 0.5, minWidth: 90 },
  { field: "dayPrice", headerName: "Ціна/день", type: "number", flex: 0.7, minWidth: 110 },
  { field: "totalPrice", headerName: "Сума", type: "number", flex: 0.7, minWidth: 110 },
  { field: "status", headerName: "Статус", flex: 0.7, minWidth: 120 },
];

export default function BillboardPublicationsTable({ rows }: Props) {
  return (
    <Paper sx={{ height: 540, width: "100%" }}>
      <DataGrid
        rows={rows}
        columns={columns}
        disableRowSelectionOnClick
        pageSizeOptions={[10, 25]}
        initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
      />
    </Paper>
  );
}
