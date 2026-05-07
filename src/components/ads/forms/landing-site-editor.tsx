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
import type { UserRole } from "@/lib/constants/roles";
import { EDITABLE_FIELDS_BY_ROLE } from "@/lib/ads-permissions";
import type { OwnerOption } from "@/lib/owner-options";
import { buildTrackingPath } from "@/lib/tracking";

type LandingSiteFormData = {
  projectName: string;
  domain: string;
  adLink: string;
  trackingToken: string;
  codeArchiveData: string;
  codeArchiveName: string;
  owner: string;
  budget: number;
  status: string;
  description: string;
};

type Props = {
  mode: "create" | "edit";
  userRole: UserRole;
  userEmail: string;
  ownerOptions: OwnerOption[];
  adId?: string;
  initialData?: LandingSiteFormData;
};

const defaultData: LandingSiteFormData = {
  projectName: "",
  domain: "",
  adLink: "",
  trackingToken: "",
  codeArchiveData: "",
  codeArchiveName: "",
  owner: "",
  budget: 0,
  status: "Draft",
  description: "",
};

const ARCHIVE_ACCEPT = ".zip,.rar,.7z,.tar,.gz,.tgz,.tar.gz,application/zip,application/x-rar-compressed,application/x-7z-compressed,application/gzip";

export default function LandingSiteEditor({ mode, userRole, userEmail, ownerOptions, adId, initialData }: Props) {
  const router = useRouter();
  const [formData, setFormData] = useState<LandingSiteFormData>(() => {
    if (initialData) {
      return initialData;
    }
    return {
      ...defaultData,
      owner: userRole === "client" ? userEmail : ownerOptions[0]?.email || "",
    };
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const editableFields = new Set(EDITABLE_FIELDS_BY_ROLE["landing-sites"][userRole]);
  const canEditArchive = mode === "create" || (mode === "edit" && editableFields.has("codeArchiveData"));
  const selectedOwnerValue = userRole === "client" ? userEmail : formData.owner;
  const ownerSelectOptions = mergeOwnerOptions(ownerOptions, selectedOwnerValue);

  async function handleArchiveUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    try {
      const dataUrl = await readAsDataUrl(file);
      setFormData((prev) => ({
        ...prev,
        codeArchiveData: dataUrl,
        codeArchiveName: file.name,
      }));
    } catch {
      setError("Не вдалося завантажити архів.");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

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
              adType: "landing-sites",
              description: formData.description,
              data: {
                projectName: formData.projectName,
                domain: formData.domain,
                adLink: formData.adLink.trim() || undefined,
                budget: formData.budget,
                codeArchiveData: formData.codeArchiveData,
                codeArchiveName: formData.codeArchiveName,
              },
            }),
          })
        : mode === "create"
        ? await fetch("/api/ads/landing-sites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
          })
        : await fetch("/api/ads/landing-sites", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: adId, changes: formData }),
          });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти зміни."));
      setIsSaving(false);
      return;
    }

    router.push(mode === "create" && userRole === "client" ? "/requests" : "/ads/landing-sites");
    router.refresh();
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 760, mx: "auto", bgcolor: "rgba(255,255,255,0.9)", backdropFilter: "blur(6px)" }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
        <Typography variant="h6">
          {mode === "create" ? (userRole === "client" ? "Створення заявки на лендінг" : "Створення лендінгу") : "Редагування лендінгу"}
        </Typography>
        {error ? <Alert severity="error">{error}</Alert> : null}

        <TextField
          label="Проєкт"
          value={formData.projectName}
          onChange={(event) => setFormData((prev) => ({ ...prev, projectName: event.target.value }))}
          disabled={mode === "edit" && !editableFields.has("projectName")}
          required
        />
        <TextField
          label="Домен"
          value={formData.domain}
          onChange={(event) => setFormData((prev) => ({ ...prev, domain: event.target.value }))}
          disabled={mode === "edit" && !editableFields.has("domain")}
          required
        />
        <TextField
          label="Рекламне посилання"
          value={formData.adLink}
          onChange={(event) => setFormData((prev) => ({ ...prev, adLink: event.target.value }))}
          disabled={mode === "edit" && !editableFields.has("adLink")}
        />
        {formData.trackingToken ? (
          <TextField
            label="Трекінгове посилання"
            value={buildTrackingPath(formData.trackingToken)}
            slotProps={{ input: { readOnly: true } }}
            helperText="Посилання для відстеження кліків."
          />
        ) : null}
        <Stack spacing={1}>
          <Typography variant="subtitle2">Архів коду лендінга</Typography>
          <Box
            sx={{
              border: "1px dashed",
              borderColor: "divider",
              borderRadius: 1.5,
              px: 1.5,
              py: 1.25,
              bgcolor: "background.paper",
            }}
          >
            <Typography variant="body2" color={formData.codeArchiveData ? "text.primary" : "text.secondary"}>
              {formData.codeArchiveData ? formData.codeArchiveName || "Архів завантажено" : "Архів ще не завантажено."}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button component="label" variant="outlined" disabled={!canEditArchive}>
              Завантажити архів
              <input hidden type="file" accept={ARCHIVE_ACCEPT} onChange={handleArchiveUpload} />
            </Button>
            {formData.codeArchiveData ? (
              <Button
                component="a"
                href={formData.codeArchiveData}
                download={formData.codeArchiveName || "landing-code-archive.zip"}
                variant="text"
              >
                Завантажити файл
              </Button>
            ) : null}
            {formData.codeArchiveData ? (
              <Button
                variant="text"
                disabled={!canEditArchive}
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    codeArchiveData: "",
                    codeArchiveName: "",
                  }))
                }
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
          label="Бюджет"
          type="number"
          value={formData.budget}
          onChange={(event) => setFormData((prev) => ({ ...prev, budget: Number(event.target.value) }))}
          disabled={mode === "edit" && !editableFields.has("budget")}
          required
        />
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
        <TextField
          label="Статус"
          value={formData.status}
          onChange={(event) => setFormData((prev) => ({ ...prev, status: event.target.value }))}
          disabled={mode === "create" || (mode === "edit" && !editableFields.has("status"))}
          select
        >
          <MenuItem value="Draft">Draft</MenuItem>
          <MenuItem value="In Progress">In Progress</MenuItem>
          <MenuItem value="Published">Published</MenuItem>
        </TextField>

        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={isSaving || (userRole !== "client" && ownerOptions.length === 0)}>
            {isSaving ? "Збереження..." : mode === "create" ? (userRole === "client" ? "Створити заявку" : "Створити") : "Зберегти"}
          </Button>
          <Button type="button" onClick={() => router.push("/ads/landing-sites")}>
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
