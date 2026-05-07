"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { AdAccountProvider } from "@/lib/ad-accounts";
import { canManageAllAdAccounts, canViewAdAccountCredentials, getAdAccountProviderLabel } from "@/lib/ad-accounts";
import type { UserRole } from "@/lib/constants/roles";
import type { OwnerUserOption } from "@/lib/owner-options";

type FormData = {
  ownerUserId: string;
  accountName: string;
  customerId: string;
  managerCustomerId: string;
  developerToken: string;
  refreshToken: string;
  accessToken: string;
  adAccountId: string;
  businessManagerId: string;
  pageId: string;
  pixelId: string;
  tokenExpiresAt: string;
  currencyCode: string;
  timeZone: string;
  login: string;
  password: string;
  isTechnical: boolean;
  notes: string;
};

type Props = {
  mode: "create" | "edit";
  provider: AdAccountProvider;
  userRole: UserRole;
  backHref: string;
  ownerOptions: OwnerUserOption[];
  accountId?: string;
  initialData?: Partial<FormData>;
};

const defaultData: FormData = {
  ownerUserId: "",
  accountName: "",
  customerId: "",
  managerCustomerId: "",
  developerToken: "",
  refreshToken: "",
  accessToken: "",
  adAccountId: "",
  businessManagerId: "",
  pageId: "",
  pixelId: "",
  tokenExpiresAt: "",
  currencyCode: "",
  timeZone: "",
  login: "",
  password: "",
  isTechnical: false,
  notes: "",
};

export default function AdAccountEditor({ mode, provider, userRole, backHref, ownerOptions, accountId, initialData }: Props) {
  const router = useRouter();
  const canManageAll = canManageAllAdAccounts(userRole);
  const canViewCredentials = canViewAdAccountCredentials(userRole);
  const [formData, setFormData] = useState<FormData>({
    ...defaultData,
    ...initialData,
    ownerUserId: initialData?.ownerUserId || ownerOptions[0]?.id || "",
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);

    const payload = {
      ownerUserId: canManageAll ? formData.ownerUserId : undefined,
      accountName: formData.accountName,
      customerId: provider === "google_ads" ? formData.customerId : undefined,
      managerCustomerId: provider === "google_ads" ? formData.managerCustomerId : undefined,
      developerToken: provider === "google_ads" ? formData.developerToken : undefined,
      refreshToken: provider === "google_ads" ? formData.refreshToken : undefined,
      adAccountId: provider === "facebook" ? formData.adAccountId : undefined,
      businessManagerId: provider === "facebook" ? formData.businessManagerId : undefined,
      pageId: provider === "facebook" ? formData.pageId : undefined,
      pixelId: provider === "facebook" ? formData.pixelId : undefined,
      accessToken: formData.accessToken,
      tokenExpiresAt: formData.tokenExpiresAt || undefined,
      currencyCode: formData.currencyCode,
      timeZone: formData.timeZone,
      login: canViewCredentials ? formData.login : undefined,
      password: canViewCredentials ? formData.password : undefined,
      isTechnical: canManageAll ? formData.isTechnical : undefined,
      notes: formData.notes,
    };

    const response = await fetch(`/api/ad-accounts/${provider}`, {
      method: mode === "create" ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "create" ? payload : { id: accountId, changes: payload }),
    });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти акаунт."));
      setIsSaving(false);
      return;
    }

    router.push(backHref);
    router.refresh();
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 860, mx: "auto", bgcolor: "rgba(255,255,255,0.9)", backdropFilter: "blur(6px)" }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
        <Typography variant="h6">
          {mode === "create" ? "Додавання" : "Редагування"} акаунту: {getAdAccountProviderLabel(provider)}
        </Typography>
        {error ? <Alert severity="error">{error}</Alert> : null}

        {canManageAll ? (
          <TextField
            label="Замовник"
            value={formData.ownerUserId}
            onChange={(event) => setFormData((prev) => ({ ...prev, ownerUserId: event.target.value }))}
            required
            select
          >
            {ownerOptions.map((owner) => (
              <MenuItem key={owner.id} value={owner.id}>
                {owner.label}
              </MenuItem>
            ))}
          </TextField>
        ) : null}

        <TextField
          label="Назва акаунту"
          value={formData.accountName}
          onChange={(event) => setFormData((prev) => ({ ...prev, accountName: event.target.value }))}
          required
        />

        {provider === "google_ads" ? (
          <>
            <TextField
              label="Google Customer ID"
              value={formData.customerId}
              onChange={(event) => setFormData((prev) => ({ ...prev, customerId: event.target.value }))}
              required
            />
            <TextField
              label="Google MCC ID"
              value={formData.managerCustomerId}
              onChange={(event) => setFormData((prev) => ({ ...prev, managerCustomerId: event.target.value }))}
            />
            <TextField
              label="Developer Token"
              value={formData.developerToken}
              onChange={(event) => setFormData((prev) => ({ ...prev, developerToken: event.target.value }))}
            />
            <TextField
              label="Refresh Token"
              value={formData.refreshToken}
              onChange={(event) => setFormData((prev) => ({ ...prev, refreshToken: event.target.value }))}
            />
          </>
        ) : (
          <>
            <TextField
              label="Facebook Ad Account ID"
              value={formData.adAccountId}
              onChange={(event) => setFormData((prev) => ({ ...prev, adAccountId: event.target.value }))}
              required
            />
            <TextField
              label="Business Manager ID"
              value={formData.businessManagerId}
              onChange={(event) => setFormData((prev) => ({ ...prev, businessManagerId: event.target.value }))}
            />
            <TextField
              label="Page ID"
              value={formData.pageId}
              onChange={(event) => setFormData((prev) => ({ ...prev, pageId: event.target.value }))}
            />
            <TextField
              label="Pixel ID"
              value={formData.pixelId}
              onChange={(event) => setFormData((prev) => ({ ...prev, pixelId: event.target.value }))}
            />
          </>
        )}

        <TextField
          label="Access Token"
          value={formData.accessToken}
          onChange={(event) => setFormData((prev) => ({ ...prev, accessToken: event.target.value }))}
        />
        <TextField
          label="Token Expires At"
          type="datetime-local"
          value={formData.tokenExpiresAt}
          onChange={(event) => setFormData((prev) => ({ ...prev, tokenExpiresAt: event.target.value }))}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Currency"
          value={formData.currencyCode}
          onChange={(event) => setFormData((prev) => ({ ...prev, currencyCode: event.target.value }))}
        />
        <TextField
          label="Time Zone"
          value={formData.timeZone}
          onChange={(event) => setFormData((prev) => ({ ...prev, timeZone: event.target.value }))}
        />

        {canViewCredentials ? (
          <>
            <TextField
              label="Логін"
              value={formData.login}
              onChange={(event) => setFormData((prev) => ({ ...prev, login: event.target.value }))}
            />
            <TextField
              label="Пароль"
              value={formData.password}
              onChange={(event) => setFormData((prev) => ({ ...prev, password: event.target.value }))}
            />
          </>
        ) : null}

        {canManageAll ? (
          <FormControlLabel
            control={
              <Checkbox
                checked={formData.isTechnical}
                onChange={(event) => setFormData((prev) => ({ ...prev, isTechnical: event.target.checked }))}
              />
            }
            label="Технічний акаунт"
          />
        ) : null}

        <TextField
          label="Нотатки"
          value={formData.notes}
          onChange={(event) => setFormData((prev) => ({ ...prev, notes: event.target.value }))}
          multiline
          minRows={3}
        />

        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={isSaving}>
            {isSaving ? "Збереження..." : mode === "create" ? "Створити" : "Зберегти"}
          </Button>
          <Button type="button" onClick={() => router.push(backHref)}>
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
