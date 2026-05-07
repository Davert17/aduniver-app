"use client";

import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { ROLE_LABELS, type UserRole } from "@/lib/constants/roles";

type ModuleRow = {
  id: number;
  module: string;
  description: string;
  status: "Планується" | "В роботі" | "Готово";
  ownerRole: UserRole;
};

const columns: GridColDef<ModuleRow>[] = [
  { field: "module", headerName: "Модуль", flex: 1, minWidth: 160 },
  { field: "description", headerName: "Опис", flex: 1.5, minWidth: 220 },
  {
    field: "status",
    headerName: "Статус",
    flex: 1,
    minWidth: 120,
    renderCell: ({ row }) => {
      const color = row.status === "В роботі" ? "primary" : row.status === "Готово" ? "success" : "default";
      return <Chip size="small" label={row.status} color={color} variant={color === "default" ? "outlined" : "filled"} />;
    },
  },
  {
    field: "ownerRole",
    headerName: "Відповідальна роль",
    flex: 1,
    minWidth: 150,
    valueGetter: (_value, row) => ROLE_LABELS[row.ownerRole],
  },
];

type Props = {
  rows: ModuleRow[];
};

export default function DashboardTable({ rows }: Props) {
  return (
    <Paper sx={{ width: "100%", height: "100%" }}>
      <Box sx={{ height: "100%", width: "100%" }}>
        <DataGrid
          rows={rows}
          columns={columns}
          disableRowSelectionOnClick
          pageSizeOptions={[5, 10]}
          initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
          sx={{
            "& .MuiDataGrid-row:hover": {
              backgroundColor: "rgba(34,160,107,0.08)",
            },
          }}
        />
      </Box>
    </Paper>
  );
}
