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
import { ROLE_LABELS } from "@/lib/constants/roles";
import { TECHNICAL_ROLES, type TechnicalRole, type UsersScope } from "@/lib/users-management";

type UserFormData = {
  name: string;
  email: string;
  password: string;
  role: TechnicalRole;
  company: string;
  isActive: boolean;
};

type Props = {
  mode: "create" | "edit";
  scope: UsersScope;
  userId?: string;
  initialData?: UserFormData;
};

const defaultData: UserFormData = {
  name: "",
  email: "",
  password: "",
  role: "developer",
  company: "",
  isActive: true,
};

export default function UserEditor({ mode, scope, userId, initialData }: Props) {
  const router = useRouter();
  const [formData, setFormData] = useState<UserFormData>(initialData || defaultData);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);

    const payload =
      mode === "create"
        ? {
            scope,
            data: {
              name: formData.name,
              email: formData.email,
              password: formData.password,
              role: scope === "staff" ? formData.role : undefined,
              company: scope === "customers" ? formData.company : undefined,
              isActive: formData.isActive,
            },
          }
        : {
            scope,
            id: userId,
            changes: {
              name: formData.name,
              email: formData.email,
              password: formData.password || undefined,
              role: scope === "staff" ? formData.role : undefined,
              company: scope === "customers" ? formData.company : undefined,
              isActive: formData.isActive,
            },
          };

    const response = await fetch("/api/users", {
      method: mode === "create" ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти користувача."));
      setIsSaving(false);
      return;
    }

    router.push(scope === "customers" ? "/users/customers" : "/users/staff");
    router.refresh();
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 760, mx: "auto", bgcolor: "rgba(255,255,255,0.9)", backdropFilter: "blur(6px)" }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
        <Typography variant="h6">
          {mode === "create"
            ? scope === "customers"
              ? "Створення замовника"
              : "Створення співробітника"
            : scope === "customers"
            ? "Редагування замовника"
            : "Редагування співробітника"}
        </Typography>
        {error ? <Alert severity="error">{error}</Alert> : null}

        <TextField
          label="Ім'я"
          value={formData.name}
          onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))}
          required
        />
        <TextField
          label="Email"
          type="email"
          value={formData.email}
          onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))}
          required
        />
        <TextField
          label={mode === "create" ? "Пароль" : "Новий пароль (необов'язково)"}
          type="password"
          value={formData.password}
          onChange={(event) => setFormData((prev) => ({ ...prev, password: event.target.value }))}
          required={mode === "create"}
        />

        {scope === "customers" ? (
          <TextField
            label="Компанія"
            value={formData.company}
            onChange={(event) => setFormData((prev) => ({ ...prev, company: event.target.value }))}
          />
        ) : (
          <TextField
            label="Роль"
            value={formData.role}
            onChange={(event) => setFormData((prev) => ({ ...prev, role: event.target.value as TechnicalRole }))}
            select
            required
          >
            {TECHNICAL_ROLES.map((role) => (
              <MenuItem key={role} value={role}>
                {ROLE_LABELS[role]}
              </MenuItem>
            ))}
          </TextField>
        )}

        <TextField
          label="Статус"
          value={formData.isActive ? "active" : "inactive"}
          onChange={(event) => setFormData((prev) => ({ ...prev, isActive: event.target.value === "active" }))}
          select
        >
          <MenuItem value="active">Активний</MenuItem>
          <MenuItem value="inactive">Неактивний</MenuItem>
        </TextField>

        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={isSaving}>
            {isSaving ? "Збереження..." : mode === "create" ? "Створити" : "Зберегти"}
          </Button>
          <Button type="button" onClick={() => router.push(scope === "customers" ? "/users/customers" : "/users/staff")}>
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
