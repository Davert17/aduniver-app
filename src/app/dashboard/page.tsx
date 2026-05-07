import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import DashboardTable from "@/components/dashboard/dashboard-table";
import AppHeader from "@/components/layout/app-header";
import { ROLE_LABELS, type UserRole } from "@/lib/constants/roles";
import { authOptions } from "@/lib/auth";

type ModuleRow = {
  id: number;
  module: string;
  description: string;
  status: "Планується" | "В роботі" | "Готово";
  ownerRole: UserRole;
};

const moduleRows: ModuleRow[] = [
  { id: 1, module: "CRM Замовлень", description: "Керування брифами і заявками клієнтів", status: "В роботі", ownerRole: "manager" },
  { id: 2, module: "AI-Бриф", description: "Інтеграція ChatGPT для чернеток брифу", status: "Планується", ownerRole: "manager" },
  { id: 3, module: "AI-Креатив", description: "Генерація чернеток макетів перед роботою дизайнера", status: "Планується", ownerRole: "designer" },
  { id: 4, module: "Web Ads", description: "Підготовка та публікація інтернет-реклами", status: "В роботі", ownerRole: "developer" },
  { id: 5, module: "Smart Billboards", description: "Підключені екрани з публікацією через адмін-панель", status: "Планується", ownerRole: "admin" },
];

const visibilityByRole: Record<UserRole, UserRole[]> = {
  admin: ["admin", "client", "manager", "developer", "designer"],
  client: ["client"],
  manager: ["manager", "client"],
  developer: ["developer", "manager"],
  designer: ["designer", "manager"],
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const userRole = session.user.role;
  const allowedOwnerRoles = visibilityByRole[userRole];
  const rows = moduleRows.filter((row) => allowedOwnerRoles.includes(row.ownerRole));
  const inProgress = rows.filter((row) => row.status === "В роботі").length;
  const planned = rows.filter((row) => row.status === "Планується").length;

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppHeader title="Analytics Dashboard" roleLabel={ROLE_LABELS[userRole]} userRole={userRole} />

      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Stack spacing={2.5}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", xl: "repeat(4, minmax(0, 1fr))" },
              gap: 2,
            }}
          >
            <Card>
              <CardContent>
                <Typography variant="body2" color="text.secondary">
                  Активні модулі
                </Typography>
                <Typography variant="h5">{inProgress}</Typography>
                <Typography variant="caption" color="primary.main">
                  +12% за тиждень
                </Typography>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Typography variant="body2" color="text.secondary">
                  Заплановані модулі
                </Typography>
                <Typography variant="h5">{planned}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Розподіл на спринт
                </Typography>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Typography variant="body2" color="text.secondary">
                  Видимі ролі
                </Typography>
                <Typography variant="h5">{allowedOwnerRoles.length}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Поточний доступ
                </Typography>
              </CardContent>
            </Card>
            <Card sx={{ bgcolor: "primary.main", color: "#fff" }}>
              <CardContent>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>
                  AI Draft Health
                </Typography>
                <Typography variant="h5">87%</Typography>
                <Typography variant="caption" sx={{ opacity: 0.9 }}>
                  Чернетки брифів стабільні
                </Typography>
              </CardContent>
            </Card>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1fr) 320px" },
              gap: 2,
              alignItems: "stretch",
            }}
          >
            <Paper sx={{ p: 2.5, minHeight: 560 }}>
              <Stack spacing={2}>
                <Box>
                  <Typography variant="h6">Операційні модулі</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Реєстр модулів CRM та рекламних процесів.
                  </Typography>
                </Box>
                <Divider />
                <Box sx={{ height: 460 }}>
                  <DashboardTable rows={rows} />
                </Box>
              </Stack>
            </Paper>

            <Paper sx={{ p: 2.5 }}>
              <Stack spacing={2}>
                <Typography variant="h6">Зведення</Typography>
                <Divider />
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Користувач
                  </Typography>
                  <Typography>{session.user.name}</Typography>
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Роль
                  </Typography>
                  <Typography>{ROLE_LABELS[userRole]}</Typography>
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    AI-модуль
                  </Typography>
                  <Typography>
                    Інтеграція ChatGPT для генерації чернеток брифів та ідей креативів.
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Наступний крок
                  </Typography>
                  <Typography>
                    Підключення KPI по кампаніях і потоків задач менеджер → дизайнер/розробник.
                  </Typography>
                </Box>
              </Stack>
            </Paper>
          </Box>
        </Stack>
      </Container>
    </Box>
  );
}
