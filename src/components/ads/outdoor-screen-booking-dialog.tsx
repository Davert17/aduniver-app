"use client";

import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { emitClientBalanceUpdated } from "@/lib/client/balance-events";

type Props = {
  outdoorScreenAdId: string;
  campaignName: string;
  screenCode: string;
  billboardLabel: string;
  dayPrice: number;
  currentBalance: number;
  onBooked: (nextBalance: number) => void;
};

export default function OutdoorScreenBookingDialog({
  outdoorScreenAdId,
  campaignName,
  screenCode,
  billboardLabel,
  dayPrice,
  currentBalance,
  onBooked,
}: Props) {
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const days = useMemo(() => calculateInclusiveDays(startDate, endDate), [startDate, endDate]);
  const totalPrice = days > 0 ? days * dayPrice : 0;

  async function handleBook() {
    setError("");
    if (dayPrice <= 0) {
      setError("Для цього білборда не задана ціна за день.");
      return;
    }
    if (days < 1) {
      setError("Дата завершення не може бути раніше дати початку.");
      return;
    }

    setIsSaving(true);
    const response = await fetch("/api/publication-bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outdoorScreenAdId,
        startDate,
        endDate,
      }),
    });
    if (!response.ok) {
      setError(await readError(response, "Не вдалося створити публікацію."));
      setIsSaving(false);
      return;
    }

    const payload = (await response.json()) as { balance?: number };
    const nextBalance = Number(payload.balance || currentBalance);
    onBooked(nextBalance);
    emitClientBalanceUpdated(nextBalance);
    setIsSaving(false);
    setOpen(false);
  }

  return (
    <>
      <Button size="small" variant="outlined" onClick={() => setOpen(true)}>
        Замовити дати
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Замовлення публікації</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <Box>
              <Typography variant="body2"><strong>Кампанія:</strong> {campaignName}</Typography>
              <Typography variant="body2"><strong>Екран:</strong> {screenCode}</Typography>
              <Typography variant="body2"><strong>Білборд:</strong> {billboardLabel}</Typography>
              <Typography variant="body2"><strong>Ціна за день:</strong> {dayPrice}</Typography>
              <Typography variant="body2"><strong>Баланс:</strong> {currentBalance}</Typography>
            </Box>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
              <TextField
                label="Дата початку"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                fullWidth
              />
              <TextField
                label="Дата завершення"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                fullWidth
              />
            </Stack>
            <Alert severity={days > 0 ? "info" : "warning"}>
              {days > 0 ? `До оплати: ${totalPrice} (${days} дн.)` : "Перевірте період публікації."}
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Скасувати</Button>
          <Button variant="contained" onClick={handleBook} disabled={isSaving}>
            {isSaving ? "Оплата..." : "Оплатити і забронювати"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function calculateInclusiveDays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }
  if (end.getTime() < start.getTime()) {
    return 0;
  }
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

async function readError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message || fallback;
  } catch {
    return fallback;
  }
}
