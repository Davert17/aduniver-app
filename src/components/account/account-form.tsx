"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import CreditCardIcon from "@mui/icons-material/CreditCard";

type TopUpRow = {
  id: string;
  amount: number;
  cardBrand: string;
  cardLast4: string;
  createdAt: Date;
};

type Props = {
  user: {
    name: string;
    email: string;
    role: string;
    balance: number;
    company: string;
    paymentCards: Array<{
      holderName: string;
      brand: string;
      last4: string;
      expiry: string;
    }>;
    topUps: Array<{
      id: string;
      amount: number;
      cardBrand: string;
      cardLast4: string;
      createdAt: Date;
    }>;
  };
};

const topUpColumns: GridColDef<TopUpRow>[] = [
  { field: "amount", headerName: "Сума", type: "number", flex: 0.7, minWidth: 100 },
  {
    field: "card",
    headerName: "Картка",
    flex: 1,
    minWidth: 160,
    valueGetter: (_, row) => `${row.cardBrand} •••• ${row.cardLast4}`,
  },
  {
    field: "createdAt",
    headerName: "Дата",
    flex: 1,
    minWidth: 170,
    valueGetter: (_, row) => new Date(row.createdAt).toLocaleString("uk-UA"),
  },
];

export default function AccountForm({ user }: Props) {
  const isClient = user.role === "client";
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState(user.company);
  const [balance, setBalance] = useState(user.balance);
  const [paymentCards, setPaymentCards] = useState(user.paymentCards);
  const [cardHolderName, setCardHolderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusMessage("");
    setIsError(false);
    setIsSaving(true);

    const payload: {
      name: string;
      email: string;
      password?: string;
      company?: string;
      paymentCards?: Array<{ holderName: string; brand: string; last4: string; expiry: string }>;
    } = { name, email };

    if (password.trim().length > 0) {
      payload.password = password.trim();
    }

    if (isClient) {
      payload.company = company;
      payload.paymentCards = paymentCards;
    }

    const response = await fetch("/api/account", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorMessage = "Не вдалося зберегти дані.";
      try {
        const errorPayload = (await response.json()) as { message?: string };
        errorMessage = response.status === 409 ? "Цей email уже зайнятий." : errorPayload.message || errorMessage;
      } catch {
        errorMessage = response.status === 409 ? "Цей email уже зайнятий." : errorMessage;
      }
      setIsError(true);
      setStatusMessage(errorMessage);
      setIsSaving(false);
      return;
    }

    const savedPayload = (await response.json()) as {
      name: string;
      email: string;
      balance?: number;
      company?: string;
      paymentCards?: Array<{ holderName: string; brand: string; last4: string; expiry: string }>;
    };
    setName(savedPayload.name);
    setEmail(savedPayload.email);
    setBalance(Number(savedPayload.balance || balance));
    if (isClient) {
      setCompany(savedPayload.company || "");
      setPaymentCards(Array.isArray(savedPayload.paymentCards) ? savedPayload.paymentCards : []);
    }
    setStatusMessage("Дані профілю оновлено.");
    setPassword("");
    setIsSaving(false);
  }

  function handleAddCard() {
    const normalizedCardNumber = cardNumber.replace(/\D/g, "").slice(0, 16);
    const normalizedExpiry = formatExpiry(cardExpiry);
    if (cardHolderName.trim().length < 2 || normalizedCardNumber.length !== 16 || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(normalizedExpiry)) {
      setIsError(true);
      setStatusMessage("Перевірте дані картки: ПІБ, 16 цифр номера та строк MM/YY.");
      return;
    }

    const nextCard = {
      holderName: cardHolderName.trim(),
      brand: getCardBrand(normalizedCardNumber),
      last4: normalizedCardNumber.slice(-4),
      expiry: normalizedExpiry,
    };

    setPaymentCards((prev) => [...prev, nextCard].slice(0, 5));
    setCardHolderName("");
    setCardNumber("");
    setCardExpiry("");
    setIsError(false);
    setStatusMessage("");
  }

  function handleRemoveCard(index: number) {
    setPaymentCards((prev) => prev.filter((_item, currentIndex) => currentIndex !== index));
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSave}>
        <Box>
          <Typography variant="h6">Кабінет користувача</Typography>
          <Typography variant="body2" color="text.secondary">
            Роль: {user.role}
          </Typography>
        </Box>

        {statusMessage ? <Alert severity={isError ? "error" : "success"}>{statusMessage}</Alert> : null}

        <TextField label="Ім'я" fullWidth value={name} onChange={(event) => setName(event.target.value)} />

        <TextField label="Пошта" type="email" fullWidth value={email} onChange={(event) => setEmail(event.target.value)} />

        <TextField
          label="Пароль (необов'язково)"
          type="password"
          fullWidth
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          helperText="Якщо залишити порожнім, пароль не зміниться."
        />

        {isClient ? (
          <>
            <Divider />
            <TextField
              label="Назва компанії"
              fullWidth
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              placeholder="Наприклад: Acme LLC"
            />

            <Paper sx={{ p: 2, bgcolor: "action.hover" }}>
              <Typography variant="subtitle2" color="text.secondary">
                Баланс клієнта
              </Typography>
              <Typography variant="h5">{balance}</Typography>
            </Paper>

            <Stack spacing={1}>
              <Typography variant="subtitle1">Способи оплати (картки)</Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  label="Ім'я на картці"
                  fullWidth
                  value={cardHolderName}
                  onChange={(event) => setCardHolderName(event.target.value)}
                />
                <TextField
                  label="Номер картки"
                  fullWidth
                  value={formatCardNumber(cardNumber)}
                  onChange={(event) => setCardNumber(event.target.value)}
                  placeholder="0000 0000 0000 0000"
                />
                <TextField
                  label="MM/YY"
                  fullWidth
                  value={cardExpiry}
                  onChange={(event) => setCardExpiry(event.target.value)}
                  placeholder="09/29"
                />
                <Button type="button" variant="outlined" onClick={handleAddCard}>
                  Додати
                </Button>
              </Stack>
            </Stack>

            <Stack spacing={1.5}>
              {paymentCards.length === 0 ? (
                <Typography color="text.secondary">Картки ще не додані.</Typography>
              ) : (
                paymentCards.map((card, index) => (
                  <Paper
                    key={`${card.last4}-${index}`}
                    sx={{
                      p: 2,
                      color: "common.white",
                      background: card.brand === "Visa"
                        ? "linear-gradient(135deg, #0c4a6e 0%, #0284c7 100%)"
                        : "linear-gradient(135deg, #7c2d12 0%, #ea580c 100%)",
                    }}
                  >
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                      <Stack spacing={0.5}>
                        <Chip
                          icon={<CreditCardIcon />}
                          label={card.brand}
                          size="small"
                          sx={{ width: "fit-content", bgcolor: "rgba(255,255,255,0.18)", color: "common.white" }}
                        />
                        <Typography variant="h6">•••• •••• •••• {card.last4}</Typography>
                        <Typography variant="body2">{card.holderName}</Typography>
                      </Stack>
                      <Stack sx={{ alignItems: "flex-end" }}>
                        <Typography variant="body2">Exp: {card.expiry}</Typography>
                        <IconButton type="button" onClick={() => handleRemoveCard(index)} sx={{ color: "common.white" }}>
                          <DeleteOutlineIcon />
                        </IconButton>
                      </Stack>
                    </Stack>
                  </Paper>
                ))
              )}
            </Stack>

            <Stack spacing={1}>
              <Typography variant="subtitle1">Історія поповнень</Typography>
              <Paper sx={{ height: 280, width: "100%" }}>
                <DataGrid
                  rows={user.topUps}
                  columns={topUpColumns}
                  disableRowSelectionOnClick
                  pageSizeOptions={[5, 10]}
                  initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
                />
              </Paper>
            </Stack>
          </>
        ) : null}

        <Button type="submit" variant="contained" disabled={isSaving}>
          {isSaving ? "Збереження..." : "Зберегти"}
        </Button>
      </Stack>
    </Paper>
  );
}

function formatCardNumber(rawValue: string) {
  const digitsOnly = rawValue.replace(/\D/g, "").slice(0, 16);
  return digitsOnly.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

function formatExpiry(rawValue: string) {
  const digitsOnly = rawValue.replace(/\D/g, "").slice(0, 4);
  if (digitsOnly.length < 3) {
    return digitsOnly;
  }
  return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}`;
}

function getCardBrand(cardNumber: string) {
  if (cardNumber.startsWith("4")) {
    return "Visa";
  }
  if (/^5[1-5]/.test(cardNumber)) {
    return "Mastercard";
  }
  return "Card";
}
