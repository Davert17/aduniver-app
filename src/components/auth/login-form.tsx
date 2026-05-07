"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { ROLE_LABELS, type UserRole } from "@/lib/constants/roles";

const demoCredentials = [
  { role: "admin" as const, email: "admin@aduniver.local", password: "Admin12345!" },
  { role: "client" as const, email: "client@aduniver.local", password: "client12345!" },
  { role: "client" as const, email: "client2@aduniver.local", password: "client212345!" },
  { role: "manager" as const, email: "manager@aduniver.local", password: "manager12345!" },
  { role: "developer" as const, email: "developer@aduniver.local", password: "developer12345!" },
  { role: "designer" as const, email: "designer@aduniver.local", password: "designer12345!" },
];

const roleAccess: Record<UserRole, string> = {
  admin: "Повний доступ до всіх модулів, редагування та призначення задач.",
  client: "Створення реклами, перегляд/оновлення власних даних, створення і коментарі в заявках.",
  manager: "Керування рекламними проєктами, редагування, призначення виконавців у заявках.",
  developer: "Робота з технічними полями реклами та обробка призначених заявок.",
  designer: "Робота з креативами/статусами та обробка призначених заявок.",
};

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@aduniver.local");
  const [password, setPassword] = useState("Admin12345!");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      setErrorMessage("Невірний email або пароль.");
      setIsLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Paper
      elevation={3}
      sx={{
        width: "100%",
        maxWidth: 480,
        p: { xs: 3, sm: 5 },
        textAlign: "center",
        border: "1px solid rgba(34, 160, 107, 0.22)",
      }}
    >
      <Stack spacing={3.5}>
        <Box>
          <Typography variant="h4" gutterBottom>
            Увійти
          </Typography>
          <Typography variant="body2" color="text.secondary">
            AdUniver CRM
          </Typography>
        </Box>
        {errorMessage ? <Alert severity="error">{errorMessage}</Alert> : null}
        <Stack component="form" spacing={2.5} onSubmit={handleSubmit}>
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            fullWidth
            autoComplete="email"
            placeholder="name@company.com"
          />
          <TextField
            label="Пароль"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            fullWidth
            autoComplete="current-password"
          />
          <Button type="submit" variant="contained" size="large" fullWidth disabled={isLoading}>
            {isLoading ? "Вхід..." : "Увійти"}
          </Button>
        </Stack>

        <Stack spacing={1}>
          <Typography variant="subtitle2">Тестові користувачі</Typography>
          {demoCredentials.map((item) => (
            <Stack
              key={item.email}
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              sx={{ alignItems: { xs: "flex-start", sm: "center" }, justifyContent: "space-between" }}
            >
              <Box>
                <Typography variant="body2" color="text.secondary">
                  {ROLE_LABELS[item.role]}: {item.email} / {item.password}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Доступ: {roleAccess[item.role]}
                </Typography>
              </Box>
              <Button
                size="small"
                sx={{minWidth:100}}
                variant="outlined"
                onClick={() => {
                  setEmail(item.email);
                  setPassword(item.password);
                }}
              >
                Заповнити
              </Button>
            </Stack>
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
}
