"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import { DataGrid, GridCellParams, GridColDef, GridRowModesModel } from "@mui/x-data-grid";

type Props<T extends { id: string | number }> = {
  rows: T[];
  columns: GridColDef<T>[];
  processRowUpdate?: (newRow: T, oldRow: T) => Promise<T> | T;
  onProcessRowUpdateError?: (error: Error) => void;
  isCellEditable?: (params: GridCellParams<T>) => boolean;
  rowModesModel?: GridRowModesModel;
  onRowModesModelChange?: (newModel: GridRowModesModel) => void;
};

export default function AdsGrid<T extends { id: string | number }>({
  rows,
  columns,
  processRowUpdate,
  onProcessRowUpdateError,
  isCellEditable,
  rowModesModel,
  onRowModesModelChange,
}: Props<T>) {
  return (
    <Paper sx={{ height: "100%", width: "100%" }}>
      <Box sx={{ height: "100%", width: "100%" }}>
        <DataGrid
          rows={rows}
          columns={columns}
          editMode="row"
          disableRowSelectionOnClick
          processRowUpdate={processRowUpdate}
          onProcessRowUpdateError={onProcessRowUpdateError}
          isCellEditable={isCellEditable}
          rowModesModel={rowModesModel}
          onRowModesModelChange={onRowModesModelChange}
          pageSizeOptions={[5, 10]}
          initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
        />
      </Box>
    </Paper>
  );
}
