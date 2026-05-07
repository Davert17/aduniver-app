"use client";

import dynamic from "next/dynamic";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { BillboardMapMarker } from "@/components/maps/billboard-map-canvas";

type Props = {
  markers: BillboardMapMarker[];
  activeMarkerId?: string;
  onMarkerSelect?: (id: string) => void;
  height?: number;
  emptyMessage?: string;
};

type CanvasProps = {
  markers: BillboardMapMarker[];
  activeMarkerId?: string;
  onMarkerSelect?: (id: string) => void;
  height: number;
};

const BillboardMapCanvas = dynamic<CanvasProps>(() => import("./billboard-map-canvas"), {
  ssr: false,
  loading: () => (
    <Box
      sx={{
        height: 320,
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        display: "grid",
        placeItems: "center",
        bgcolor: "background.paper",
      }}
    >
      <Typography color="text.secondary">Завантаження мапи...</Typography>
    </Box>
  ),
});

export default function BillboardMap({
  markers,
  activeMarkerId,
  onMarkerSelect,
  height = 320,
  emptyMessage = "Немає координат для відображення.",
}: Props) {
  if (markers.length === 0) {
    return (
      <Box
        sx={{
          height,
          borderRadius: 2,
          border: "1px dashed",
          borderColor: "divider",
          display: "grid",
          placeItems: "center",
          bgcolor: "background.paper",
          px: 2,
          textAlign: "center",
        }}
      >
        <Typography color="text.secondary">{emptyMessage}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ borderRadius: 2, overflow: "hidden", border: "1px solid", borderColor: "divider" }}>
      <BillboardMapCanvas markers={markers} activeMarkerId={activeMarkerId} onMarkerSelect={onMarkerSelect} height={height} />
    </Box>
  );
}
