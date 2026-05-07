"use client";

import { useEffect, useState } from "react";
import AddCardIcon from "@mui/icons-material/AddCard";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { emitClientBalanceUpdated } from "@/lib/client/balance-events";
import type { UserRole } from "@/lib/constants/roles";

type Props = {
  userRole: UserRole;
};

type CardOption = {
  holderName: string;
  brand: string;
  last4: string;
  expiry: string;
};

export default function HeaderTopUpButton({ userRole }: Props) {
  const [open, setOpen] = useState(false);
  const [cards, setCards] = useState<CardOption[]>([]);
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState<number>(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open || userRole !== "client") {
      return;
    }
    let cancelled = false;

    async function loadData() {
      setIsLoading(true);
      setError("");
      const response = await fetch("/api/account", { cache: "no-store" });
      if (!response.ok) {
        if (!cancelled) {
          setError("Не вдалося завантажити дані балансу.");
          setIsLoading(false);
        }
        return;
      }
      const payload = (await response.json()) as {
        balance?: number;
        paymentCards?: CardOption[];
      };
      if (cancelled) {
        return;
      }
      setCards(Array.isArray(payload.paymentCards) ? payload.paymentCards : []);
      setBalance(Number(payload.balance || 0));
      setCardIndex(0);
      setAmount(0);
      setIsLoading(false);
    }

    void loadData();
    return () => {
      cancelled = true;
    };
  }, [open, userRole]);

  if (userRole !== "client") {
    return null;
  }

  async function handleTopUp() {
    setError("");
    if (!amount || amount <= 0) {
      setError("Вкажіть суму поповнення.");
      return;
    }
    if (cards.length === 0) {
      setError("Додайте картку в кабінеті перед поповненням.");
      return;
    }

    setIsSaving(true);
    const response = await fetch("/api/balance/topups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, cardIndex }),
    });
    if (!response.ok) {
      setError(await readError(response, "Не вдалося поповнити баланс."));
      setIsSaving(false);
      return;
    }

    const payload = (await response.json()) as { balance?: number };
    const nextBalance = Number(payload.balance || balance);
    setBalance(nextBalance);
    emitClientBalanceUpdated(nextBalance);
    setIsSaving(false);
    setOpen(false);
  }

  return (
    <>
      <Button size="small" variant="text" startIcon={<AddCardIcon />} onClick={() => setOpen(true)}>
        Поповнити
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Поповнення балансу</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {isLoading ? <Typography color="text.secondary">Завантаження...</Typography> : null}
            {!isLoading ? (
              <>
                <Typography variant="body2">Поточний баланс: {balance}</Typography>
                <TextField
                  label="Сума поповнення"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(Number(event.target.value))}
                  slotProps={{ htmlInput: { min: 1, step: 1 } }}
                />
                <TextField
                  label="Картка"
                  value={cards.length > 0 ? String(cardIndex) : ""}
                  onChange={(event) => setCardIndex(Number(event.target.value))}
                  disabled={cards.length === 0}
                  helperText={cards.length === 0 ? "Немає карток у профілі." : "Оберіть картку для мок-оплати."}
                  select
                >
                  {cards.map((card, index) => (
                    <MenuItem key={`${card.last4}-${index}`} value={String(index)}>
                      {`${card.brand} •••• ${card.last4} · ${card.expiry} · ${card.holderName}`}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Скасувати</Button>
          <Button variant="contained" onClick={handleTopUp} disabled={isLoading || isSaving}>
            {isSaving ? "Оплата..." : "Поповнити"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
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
