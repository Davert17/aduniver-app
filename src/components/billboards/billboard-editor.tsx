"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import BillboardMap from "@/components/maps/billboard-map";

type BillboardFormData = {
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
  mode: "create" | "edit";
  billboardId?: string;
  initialData?: BillboardFormData;
};

const defaultData: BillboardFormData = {
  code: "",
  title: "",
  city: "",
  address: "",
  dayPrice: 1000,
  ipAddress: "",
  accessToken: "",
  latitude: 50.4501,
  longitude: 30.5234,
  isActive: true,
};

export default function BillboardEditor({ mode, billboardId, initialData }: Props) {
  const router = useRouter();
  const [formData, setFormData] = useState<BillboardFormData>(initialData || defaultData);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const mapMarkers = [
    {
      id: "preview",
      label: formData.code || "Нова точка",
      latitude: formData.latitude,
      longitude: formData.longitude,
    },
  ];

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);

    const response =
      mode === "create"
        ? await fetch("/api/billboards", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
          })
        : await fetch("/api/billboards", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: billboardId, changes: formData }),
          });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти білборд."));
      setIsSaving(false);
      return;
    }

    router.push("/billboards");
    router.refresh();
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 860, mx: "auto", bgcolor: "rgba(255,255,255,0.94)", backdropFilter: "blur(6px)" }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
        <Typography variant="h6">{mode === "create" ? "Новий білборд" : "Редагування білборда"}</Typography>
        {error ? <Alert severity="error">{error}</Alert> : null}

        <TextField
          label="Код екрана"
          value={formData.code}
          onChange={(event) => setFormData((prev) => ({ ...prev, code: event.target.value.toUpperCase() }))}
          required
        />
        <TextField
          label="Назва"
          value={formData.title}
          onChange={(event) => setFormData((prev) => ({ ...prev, title: event.target.value }))}
          required
        />
        <TextField
          label="Місто"
          value={formData.city}
          onChange={(event) => setFormData((prev) => ({ ...prev, city: event.target.value }))}
          required
        />
        <TextField
          label="Адреса"
          value={formData.address}
          onChange={(event) => setFormData((prev) => ({ ...prev, address: event.target.value }))}
          required
        />
        <TextField
          label="Ціна за день публікації"
          type="number"
          value={formData.dayPrice}
          onChange={(event) => setFormData((prev) => ({ ...prev, dayPrice: Number(event.target.value) }))}
          slotProps={{ htmlInput: { min: 0, step: 1 } }}
          required
        />
        <TextField
          label="IP адреса"
          value={formData.ipAddress}
          onChange={(event) => setFormData((prev) => ({ ...prev, ipAddress: event.target.value }))}
          placeholder="192.168.10.12"
          required
        />
        <TextField
          label="Токен доступу"
          value={formData.accessToken}
          onChange={(event) => setFormData((prev) => ({ ...prev, accessToken: event.target.value }))}
          required
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField
            label="Широта (lat)"
            type="number"
            value={formData.latitude}
            onChange={(event) => setFormData((prev) => ({ ...prev, latitude: Number(event.target.value) }))}
            slotProps={{ htmlInput: { step: "0.000001", min: -90, max: 90 } }}
            required
            fullWidth
          />
          <TextField
            label="Довгота (lng)"
            type="number"
            value={formData.longitude}
            onChange={(event) => setFormData((prev) => ({ ...prev, longitude: Number(event.target.value) }))}
            slotProps={{ htmlInput: { step: "0.000001", min: -180, max: 180 } }}
            required
            fullWidth
          />
        </Stack>
        <TextField
          label="Стан"
          value={formData.isActive ? "active" : "disabled"}
          onChange={(event) => setFormData((prev) => ({ ...prev, isActive: event.target.value === "active" }))}
          select
        >
          <MenuItem value="active">Активний</MenuItem>
          <MenuItem value="disabled">Вимкнений</MenuItem>
        </TextField>

        <Stack spacing={1}>
          <Typography variant="subtitle2">Локація на мапі</Typography>
          <BillboardMap markers={mapMarkers} activeMarkerId="preview" height={300} />
        </Stack>

        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={isSaving}>
            {isSaving ? "Збереження..." : mode === "create" ? "Створити" : "Зберегти"}
          </Button>
          <Button type="button" onClick={() => router.push("/billboards")}>
            Скасувати
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

async function readError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message || fallback;
  } catch {
    return fallback;
  }
}
