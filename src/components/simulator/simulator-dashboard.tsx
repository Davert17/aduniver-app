"use client";

import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import BillboardMap from "@/components/maps/billboard-map";
import type { SimulatorBillboardState, SimulatorStatePayload } from "@/lib/simulator-state";

type Props = {
  initialState: SimulatorStatePayload;
};

export default function SimulatorDashboard({ initialState }: Props) {
  const [state, setState] = useState<SimulatorStatePayload>(initialState);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let disposed = false;

    async function refreshState() {
      setIsRefreshing(true);
      try {
        const response = await fetch("/api/simulator/state", { cache: "no-store" });
        if (!response.ok) {
          if (!disposed) {
            setErrorMessage("Не вдалося оновити стан симулятора.");
          }
          return;
        }

        const payload = (await response.json()) as SimulatorStatePayload;
        if (!disposed) {
          setState(payload);
          setErrorMessage("");
        }
      } catch {
        if (!disposed) {
          setErrorMessage("Немає з'єднання з симулятором.");
        }
      } finally {
        if (!disposed) {
          setIsRefreshing(false);
        }
      }
    }

    const interval = window.setInterval(() => {
      void refreshState();
    }, 15_000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
    };
  }, []);

  const mapMarkers = useMemo(
    () =>
      state.billboards
        .filter((billboard) => Number.isFinite(billboard.latitude) && Number.isFinite(billboard.longitude))
        .map((billboard) => ({
          id: billboard.id,
          label: `${billboard.code} · ${billboard.city}`,
          latitude: billboard.latitude,
          longitude: billboard.longitude,
        })),
    [state.billboards]
  );
  const firstActiveBillboardId = state.billboards.find((item) => item.activeBooking)?.id || state.billboards[0]?.id;

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
          <Chip size="small" color="primary" label={`Білбордів: ${state.totals.billboards}`} />
          <Chip size="small" color="success" label={`Онлайн: ${state.totals.onlineBillboards}`} />
          <Chip size="small" color="warning" label={`Активних публікацій: ${state.totals.activePublications}`} />
          <Chip size="small" label={`Заплановано: ${state.totals.upcomingPublications}`} />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {isRefreshing ? "Оновлення..." : `Останнє оновлення: ${new Date(state.generatedAt).toLocaleString("uk-UA")}`}
        </Typography>
      </Stack>

      {errorMessage ? <Alert severity="warning">{errorMessage}</Alert> : null}

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>
          Мапа екранів
        </Typography>
        <BillboardMap markers={mapMarkers} activeMarkerId={firstActiveBillboardId} height={320} />
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
          gap: 2,
        }}
      >
        {state.billboards.map((billboard) => (
          <BillboardSimulatorCard key={billboard.id} billboard={billboard} />
        ))}
      </Box>
    </Stack>
  );
}

function BillboardSimulatorCard({ billboard }: { billboard: SimulatorBillboardState }) {
  const activeBooking = billboard.activeBooking;
  const previewTitle = activeBooking ? activeBooking.campaignName : "Немає активної публікації";
  const previewSubtitle = activeBooking
    ? `${formatDate(activeBooking.startDate)} - ${formatDate(activeBooking.endDate)}`
    : "Очікування наступної кампанії";

  return (
    <Paper sx={{ p: 2 }}>
      <Stack spacing={1.25}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <Box>
            <Typography variant="subtitle1">{`${billboard.code} · ${billboard.city}`}</Typography>
            <Typography variant="body2" color="text.secondary">
              {billboard.title}
            </Typography>
          </Box>
          <Chip size="small" color={billboard.isActive ? "success" : "default"} label={billboard.isActive ? "Екран онлайн" : "Екран офлайн"} />
        </Stack>

        <Box
          sx={{
            borderRadius: 1.5,
            minHeight: 190,
            border: "1px solid",
            borderColor: "divider",
            overflow: "hidden",
            bgcolor: activeBooking?.bannerUrl ? "grey.100" : "grey.50",
            position: "relative",
          }}
        >
          {activeBooking?.bannerUrl ? (
            <Box component="img" src={activeBooking.bannerUrl} alt={activeBooking.campaignName} sx={{ width: "100%", height: 190, objectFit: "cover" }} />
          ) : (
            <Stack
              sx={{
                height: 190,
                alignItems: "center",
                justifyContent: "center",
                px: 2,
                textAlign: "center",
                background: "linear-gradient(120deg, #f3f7ff 0%, #edf7f1 100%)",
              }}
            >
              <Typography variant="subtitle2">{previewTitle}</Typography>
              <Typography variant="body2" color="text.secondary">
                {previewSubtitle}
              </Typography>
            </Stack>
          )}
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between" }}>
          <Box>
            <Typography variant="caption" color="text.secondary">
              IP / Токен
            </Typography>
            <Typography variant="body2">{`${billboard.ipAddress} / ${billboard.accessToken}`}</Typography>
            <Typography variant="caption" color="text.secondary">
              {`${billboard.address} · ${billboard.latitude.toFixed(5)}, ${billboard.longitude.toFixed(5)}`}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Ціна за день
            </Typography>
            <Typography variant="body2">{`${formatMoney(billboard.dayPrice)} грн`}</Typography>
          </Box>
        </Stack>

        <Divider />

        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Поточна публікація
          </Typography>
          {activeBooking ? (
            <Typography variant="body2" color="text.secondary">
              {`${activeBooking.campaignName} · ${activeBooking.screenCode} · ${activeBooking.clientName} (${activeBooking.clientEmail})`}
            </Typography>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Немає активної публікації на поточну дату.
            </Typography>
          )}
        </Box>

        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Наступна публікація
          </Typography>
          {billboard.nextBooking ? (
            <Typography variant="body2" color="text.secondary">
              {`${billboard.nextBooking.campaignName} · ${formatDate(billboard.nextBooking.startDate)} - ${formatDate(
                billboard.nextBooking.endDate
              )}`}
            </Typography>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Не заплановано.
            </Typography>
          )}
        </Box>

        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Черга публікацій
          </Typography>
          {billboard.playlist.length > 0 ? (
            <Stack spacing={0.4}>
              {billboard.playlist.map((item) => (
                <Typography key={item.id} variant="caption" color="text.secondary">
                  {`${item.campaignName} · ${formatDate(item.startDate)} - ${formatDate(item.endDate)} · ${formatMoney(item.totalPrice)} грн`}
                </Typography>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Черга порожня.
            </Typography>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("uk-UA");
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Number(value || 0));
}
