"use client";

import Link from "next/link";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { AdAccountProvider } from "@/lib/ad-accounts";
import { getAdAccountProviderLabel } from "@/lib/ad-accounts";
import type { AdAccountListRow } from "@/lib/ad-accounts-server";

type Props = {
  provider: AdAccountProvider;
  rows: AdAccountListRow[];
  ownerUserId: string;
  basePath?: string;
};

export default function AdAccountsSummary({ provider, rows, ownerUserId, basePath = "/ad-accounts" }: Props) {
  const providerBase = `${basePath}/${provider}`;
  const listHref = `${providerBase}?ownerUserId=${encodeURIComponent(ownerUserId)}`;
  const newHref = `${providerBase}/new?ownerUserId=${encodeURIComponent(ownerUserId)}`;

  return (
    <Paper sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
          <Typography variant="h6">{getAdAccountProviderLabel(provider)}</Typography>
          <Stack direction="row" spacing={1}>
            <Button component={Link} href={listHref} size="small">
              Всі акаунти
            </Button>
            <Button component={Link} href={newHref} variant="contained" size="small">
              Додати
            </Button>
          </Stack>
        </Stack>
        {rows.length === 0 ? (
          <Typography color="text.secondary">Акаунти ще не додані.</Typography>
        ) : (
          rows.slice(0, 6).map((row) => (
            <Stack
              key={row.id}
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid", borderColor: "divider", pb: 0.8 }}
            >
              <Stack>
                <Typography variant="body2">{row.accountName}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {provider === "google_ads" ? row.customerId : row.adAccountId}
                </Typography>
              </Stack>
              <Button component={Link} href={`${providerBase}/${row.id}/edit?ownerUserId=${encodeURIComponent(ownerUserId)}`} size="small">
                Редагувати
              </Button>
            </Stack>
          ))
        )}
      </Stack>
    </Paper>
  );
}
