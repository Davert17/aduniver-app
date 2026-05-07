"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import BillboardMap from "@/components/maps/billboard-map";
import type { UserRole } from "@/lib/constants/roles";
import { EDITABLE_FIELDS_BY_ROLE } from "@/lib/ads-permissions";
import type { BillboardOption } from "@/lib/billboards";
import type { OwnerOption } from "@/lib/owner-options";

type OutdoorScreenFormData = {
  campaignName: string;
  billboardId: string;
  city: string;
  screenCode: string;
  bannerUrl: string;
  owner: string;
  status: string;
  description: string;
};

type Props = {
  mode: "create" | "edit";
  userRole: UserRole;
  userEmail: string;
  billboardOptions: BillboardOption[];
  ownerOptions: OwnerOption[];
  adId?: string;
  initialData?: OutdoorScreenFormData;
};

const defaultData: OutdoorScreenFormData = {
  campaignName: "",
  billboardId: "",
  city: "",
  screenCode: "",
  bannerUrl: "",
  owner: "",
  status: "Draft",
  description: "",
};

export default function OutdoorScreenEditor({
  mode,
  userRole,
  userEmail,
  billboardOptions,
  ownerOptions,
  adId,
  initialData,
}: Props) {
  const router = useRouter();
  const [formData, setFormData] = useState<OutdoorScreenFormData>(() => {
    if (initialData) {
      return initialData;
    }
    const firstBillboard = billboardOptions[0];
    return {
      ...defaultData,
      billboardId: firstBillboard?.id || "",
      city: firstBillboard?.city || "",
      screenCode: firstBillboard?.code || "",
      owner: userRole === "client" ? userEmail : ownerOptions[0]?.email || "",
    };
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const editableFields = new Set(EDITABLE_FIELDS_BY_ROLE["outdoor-screens"][userRole]);
  const selectedBillboard = billboardOptions.find((item) => item.id === formData.billboardId) || null;
  const canEditBillboard = mode === "create" ? true : editableFields.has("billboardId");
  const canEditBanner = mode === "create" || (mode === "edit" && editableFields.has("bannerUrl"));
  const selectedOwnerValue = userRole === "client" ? userEmail : formData.owner;
  const ownerSelectOptions = mergeOwnerOptions(ownerOptions, selectedOwnerValue);

  function handleBillboardChange(nextBillboardId: string) {
    const nextBillboard = billboardOptions.find((item) => item.id === nextBillboardId) || null;
    setFormData((prev) => ({
      ...prev,
      billboardId: nextBillboardId,
      city: nextBillboard ? nextBillboard.city : prev.city,
      screenCode: nextBillboard ? nextBillboard.code : prev.screenCode,
    }));
  }

  async function handleBannerUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Можна завантажити лише зображення або GIF.");
      return;
    }

    try {
      const dataUrl = await readAsDataUrl(file);
      setFormData((prev) => ({ ...prev, bannerUrl: dataUrl }));
    } catch {
      setError("Не вдалося завантажити файл.");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!formData.billboardId) {
      setError("Оберіть білборд зі списку.");
      return;
    }
    if (userRole !== "client" && !formData.owner) {
      setError("Оберіть власника зі списку клієнтів.");
      return;
    }

    setIsSaving(true);

    const response =
      mode === "create" && userRole === "client"
        ? await fetch("/api/ad-requests", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              adType: "outdoor-screens",
              description: formData.description,
              data: {
                campaignName: formData.campaignName,
                billboardId: formData.billboardId,
                city: formData.city,
                screenCode: formData.screenCode,
                bannerUrl: formData.bannerUrl,
              },
            }),
          })
        : mode === "create"
        ? await fetch("/api/ads/outdoor-screens", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
          })
        : await fetch("/api/ads/outdoor-screens", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: adId, changes: formData }),
          });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти зміни."));
      setIsSaving(false);
      return;
    }

    router.push(mode === "create" && userRole === "client" ? "/requests" : "/ads/outdoor-screens");
    router.refresh();
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 760, mx: "auto", bgcolor: "rgba(255,255,255,0.9)", backdropFilter: "blur(6px)" }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
        <Typography variant="h6">
          {mode === "create" ? (userRole === "client" ? "Створення заявки на вуличний екран" : "Створення екрана") : "Редагування екрана"}
        </Typography>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {billboardOptions.length === 0 ? (
          <Alert severity="warning">Немає доступних білбордів. Спочатку додайте хоча б один у розділі «Білборди».</Alert>
        ) : null}

        <TextField
          label="Кампанія"
          value={formData.campaignName}
          onChange={(event) => setFormData((prev) => ({ ...prev, campaignName: event.target.value }))}
          disabled={mode === "edit" && !editableFields.has("campaignName")}
          required
        />
        <TextField
          label="Білборд"
          value={formData.billboardId}
          onChange={(event) => handleBillboardChange(event.target.value)}
          disabled={!canEditBillboard}
          helperText="Вибір фізичного екрана з розділу Білборди."
          required
          select
        >
          {billboardOptions.map((option) => (
            <MenuItem key={option.id} value={option.id}>
              {`${option.code} · ${option.city} · ${option.title}`}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Місто"
          value={formData.city}
          onChange={(event) => setFormData((prev) => ({ ...prev, city: event.target.value }))}
          disabled={Boolean(selectedBillboard) || (mode === "edit" && !editableFields.has("city"))}
          helperText={selectedBillboard ? "Автозаповнення з білборда." : undefined}
          required
        />
        <TextField
          label="Код екрана"
          value={formData.screenCode}
          onChange={(event) => setFormData((prev) => ({ ...prev, screenCode: event.target.value }))}
          disabled={Boolean(selectedBillboard) || (mode === "edit" && !editableFields.has("screenCode"))}
          helperText={selectedBillboard ? "Автозаповнення з білборда." : undefined}
          required
        />
        <Stack spacing={1}>
          <Typography variant="subtitle2">Точка екрана на мапі</Typography>
          <BillboardMap
            markers={
              selectedBillboard
                ? [
                    {
                      id: selectedBillboard.id,
                      label: `${selectedBillboard.code} · ${selectedBillboard.city}`,
                      latitude: selectedBillboard.latitude,
                      longitude: selectedBillboard.longitude,
                    },
                  ]
                : []
            }
            activeMarkerId={selectedBillboard?.id}
            height={280}
            emptyMessage="Оберіть білборд, щоб побачити його точку на мапі."
          />
        </Stack>
        <Stack spacing={1}>
          <Typography variant="subtitle2">Банер для екрана</Typography>
          <Box
            sx={{
              border: "1px dashed",
              borderColor: "divider",
              borderRadius: 1.5,
              p: 1,
              minHeight: 180,
              display: "grid",
              placeItems: "center",
              bgcolor: "background.paper",
            }}
          >
            {formData.bannerUrl ? (
              <Box
                component="img"
                src={formData.bannerUrl}
                alt={formData.campaignName || "Банер"}
                sx={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">
                Банер ще не завантажено.
              </Typography>
            )}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button component="label" variant="outlined" disabled={!canEditBanner}>
              Завантажити банер
              <input hidden type="file" accept="image/*,.gif" onChange={handleBannerUpload} />
            </Button>
            {formData.bannerUrl ? (
              <Button
                variant="text"
                disabled={!canEditBanner}
                onClick={() => setFormData((prev) => ({ ...prev, bannerUrl: "" }))}
              >
                Прибрати
              </Button>
            ) : null}
          </Stack>
        </Stack>
        <TextField
          label="Власник (клієнт)"
          value={selectedOwnerValue}
          onChange={(event) => setFormData((prev) => ({ ...prev, owner: event.target.value }))}
          disabled={userRole === "client" || (mode === "edit" && !editableFields.has("owner"))}
          helperText={userRole !== "client" && ownerOptions.length === 0 ? "Немає активних клієнтів для вибору." : undefined}
          select
          required
        >
          {ownerSelectOptions.map((option) => (
            <MenuItem key={option.email} value={option.email}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Статус"
          value={formData.status}
          onChange={(event) => setFormData((prev) => ({ ...prev, status: event.target.value }))}
          disabled={mode === "create" || (mode === "edit" && !editableFields.has("status"))}
          select
        >
          <MenuItem value="Draft">Draft</MenuItem>
          <MenuItem value="Booked">Booked</MenuItem>
          <MenuItem value="Live">Live</MenuItem>
        </TextField>
        {mode === "create" && userRole === "client" ? (
          <TextField
            label="Опис заявки"
            value={formData.description}
            onChange={(event) => setFormData((prev) => ({ ...prev, description: event.target.value }))}
            required
            multiline
            minRows={3}
          />
        ) : null}

        <Stack direction="row" spacing={1}>
          <Button
            type="submit"
            variant="contained"
            disabled={isSaving || billboardOptions.length === 0 || (userRole !== "client" && ownerOptions.length === 0)}
          >
            {isSaving ? "Збереження..." : mode === "create" ? (userRole === "client" ? "Створити заявку" : "Створити") : "Зберегти"}
          </Button>
          <Button type="button" onClick={() => router.push("/ads/outdoor-screens")}>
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

function mergeOwnerOptions(ownerOptions: OwnerOption[], selectedOwnerValue: string) {
  if (!selectedOwnerValue) {
    return ownerOptions;
  }
  if (ownerOptions.some((option) => option.email === selectedOwnerValue)) {
    return ownerOptions;
  }
  return [...ownerOptions, { email: selectedOwnerValue, label: selectedOwnerValue }];
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Не вдалося прочитати файл."));
    reader.readAsDataURL(file);
  });
}
