import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import { type RequestStatus, REQUEST_AD_TYPE_LABELS, REQUEST_STATUS_LABELS } from "@/lib/ad-requests";
import { type AdType } from "@/lib/ads-permissions";
import { ROLE_LABELS, type UserRole } from "@/lib/constants/roles";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { AdRequest } from "@/models/AdRequest";
import { User } from "@/models/User";
import { PublicationBooking } from "@/models/PublicationBooking";
import { Click } from "@/models/Click";
import { LandingSiteAd } from "@/models/LandingSiteAd";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { SocialBannerAd } from "@/models/SocialBannerAd";

type StatCard = {
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
};

type DashboardRequestRow = {
  id: string;
  adType: AdType;
  status: RequestStatus;
  description: string;
  ownerEmail: string;
  assigneeEmail: string;
  updatedAt: Date;
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    redirect("/login");
  }

  const userRole = session.user.role;
  const userId = session.user.id;
  const userEmail = (session.user.email || "").toLowerCase();
  await connectToDatabase();

  const [cards, recentRequests] = await Promise.all([
    getRoleCards(userRole, userId, userEmail),
    getRecentRequests(userRole, userId),
  ]);

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppHeader title="Dashboard" roleLabel={ROLE_LABELS[userRole]} userRole={userRole} />

      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Stack spacing={2.5}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", xl: "repeat(4, minmax(0, 1fr))" },
              gap: 2,
            }}
          >
            {cards.map((card, index) => (
              <Card key={index} sx={card.highlight ? { bgcolor: "primary.main", color: "#fff" } : undefined}>
                <CardContent>
                  <Typography variant="body2" color={card.highlight ? "inherit" : "text.secondary"} sx={card.highlight ? { opacity: 0.9 } : undefined}>
                    {card.label}
                  </Typography>
                  <Typography variant="h5">{card.value}</Typography>
                  <Typography variant="caption" color={card.highlight ? "inherit" : "text.secondary"} sx={card.highlight ? { opacity: 0.9 } : undefined}>
                    {card.hint}
                  </Typography>
                </CardContent>
              </Card>
            ))}
          </Box>

          <Paper sx={{ p: 2.5, minHeight: 560 }}>
            <Stack spacing={2}>
              <Box>
                <Typography variant="h6">Останні заявки</Typography>
                <Typography variant="body2" color="text.secondary">
                  Стан останніх запитів у роботі.
                </Typography>
              </Box>
              <Divider />
              <Stack spacing={1.25}>
                {recentRequests.length > 0 ? (
                  recentRequests.map((request) => (
                    <Paper key={request.id} variant="outlined" sx={{ p: 1.5 }}>
                      <Stack spacing={1}>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                          <Typography variant="subtitle2">
                            {REQUEST_AD_TYPE_LABELS[request.adType]}
                          </Typography>
                          <Chip
                            size="small"
                            label={REQUEST_STATUS_LABELS[request.status]}
                            color={getStatusColor(request.status)}
                            variant={request.status === "ready" ? "filled" : "outlined"}
                          />
                        </Stack>
                        <Typography variant="body2">
                          {request.description || "Без опису"}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Замовник: {request.ownerEmail} · Виконавець: {request.assigneeEmail || "Не призначено"} · Оновлено:{" "}
                          {new Date(request.updatedAt).toLocaleString("uk-UA")}
                        </Typography>
                        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
                          <Button href={`/requests/${request.id}`} size="small">
                            Відкрити
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  ))
                ) : (
                  <Typography color="text.secondary">Заявок ще немає.</Typography>
                )}
              </Stack>
            </Stack>
          </Paper>
        </Stack>
      </Container>
    </Box>
  );
}

async function getRecentRequests(userRole: UserRole, userId: string): Promise<DashboardRequestRow[]> {
  const query = userRole === "client" ? { ownerUserId: userId } : {};
  const rows = await AdRequest.find(query)
    .sort({ updatedAt: -1 })
    .limit(6)
    .select({ adType: 1, status: 1, description: 1, ownerEmail: 1, assigneeEmail: 1, updatedAt: 1 })
    .lean();

  return rows.map((row) => ({
    id: row._id.toString(),
    adType: row.adType,
    status: row.status,
    description: String(row.description || ""),
    ownerEmail: String(row.ownerEmail || ""),
    assigneeEmail: String(row.assigneeEmail || ""),
    updatedAt: new Date(row.updatedAt),
  }));
}

async function getRoleCards(userRole: UserRole, userId: string, userEmail: string): Promise<StatCard[]> {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  if (userRole === "admin") {
    const [activeClients, openRequests, scheduledPublications, clicksLast30d] = await Promise.all([
      User.countDocuments({ role: "client", isActive: true }),
      AdRequest.countDocuments({ status: { $ne: "ready" } }),
      PublicationBooking.countDocuments({ status: "scheduled", endDate: { $gte: todayStart } }),
      Click.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
    ]);
    return [
      { label: "Активні замовники", value: formatNumber(activeClients), hint: "Користувачі ролі client" },
      { label: "Відкриті заявки", value: formatNumber(openRequests), hint: "Статус не «Готово»" },
      { label: "Публікації в плані", value: formatNumber(scheduledPublications), hint: "Scheduled та майбутні" },
      { label: "Кліки за 30 днів", value: formatNumber(clicksLast30d), hint: "Всі трекінгові переходи", highlight: true },
    ];
  }

  if (userRole === "manager") {
    const [openRequests, unassignedRequests, reviewRequests, activeClients] = await Promise.all([
      AdRequest.countDocuments({ status: { $ne: "ready" } }),
      AdRequest.countDocuments({
        status: { $ne: "ready" },
        $or: [{ assigneeUserId: { $exists: false } }, { assigneeUserId: null }],
      }),
      AdRequest.countDocuments({ status: { $in: ["design_review", "review"] } }),
      User.countDocuments({ role: "client", isActive: true }),
    ]);
    return [
      { label: "Відкриті заявки", value: formatNumber(openRequests), hint: "Поточний операційний пул" },
      { label: "Без виконавця", value: formatNumber(unassignedRequests), hint: "Потребують призначення" },
      { label: "На рев’ю", value: formatNumber(reviewRequests), hint: "Очікують перевірки" },
      { label: "Активні замовники", value: formatNumber(activeClients), hint: "Клієнтська база", highlight: true },
    ];
  }

  if (userRole === "developer") {
    const [myOpen, developmentStage, reviewStage, readyDone] = await Promise.all([
      AdRequest.countDocuments({ assigneeUserId: userId, status: { $ne: "ready" } }),
      AdRequest.countDocuments({ assigneeUserId: userId, status: "ad_development" }),
      AdRequest.countDocuments({ assigneeUserId: userId, status: "review" }),
      AdRequest.countDocuments({ assigneeUserId: userId, status: "ready" }),
    ]);
    return [
      { label: "Мої активні заявки", value: formatNumber(myOpen), hint: "Усі, крім «Готово»" },
      { label: "Етап розробки", value: formatNumber(developmentStage), hint: "Статус «Розробка реклами»" },
      { label: "На рев’ю", value: formatNumber(reviewStage), hint: "Очікують перевірки" },
      { label: "Завершені", value: formatNumber(readyDone), hint: "Статус «Готово»", highlight: true },
    ];
  }

  if (userRole === "designer") {
    const [myOpen, designStage, designReview, readyDone] = await Promise.all([
      AdRequest.countDocuments({ assigneeUserId: userId, status: { $ne: "ready" } }),
      AdRequest.countDocuments({ assigneeUserId: userId, status: "design_in_progress" }),
      AdRequest.countDocuments({ assigneeUserId: userId, status: "design_review" }),
      AdRequest.countDocuments({ assigneeUserId: userId, status: "ready" }),
    ]);
    return [
      { label: "Мої активні заявки", value: formatNumber(myOpen), hint: "Усі, крім «Готово»" },
      { label: "Дизайн у роботі", value: formatNumber(designStage), hint: "Статус «Розробка дизайну»" },
      { label: "Дизайн рев’ю", value: formatNumber(designReview), hint: "Очікують перевірки" },
      { label: "Завершені", value: formatNumber(readyDone), hint: "Статус «Готово»", highlight: true },
    ];
  }

  const [clientRecord, myOpenRequests, myActiveCampaigns, clicksLast30d] = await Promise.all([
    User.findById(userId).select({ balance: 1 }).lean(),
    AdRequest.countDocuments({ ownerUserId: userId, status: { $ne: "ready" } }),
    Promise.all([
      LandingSiteAd.countDocuments({ owner: userEmail, status: { $in: ["In Progress", "Published"] } }),
      OutdoorScreenAd.countDocuments({ owner: userEmail, status: { $in: ["Booked", "Live"] } }),
      SocialBannerAd.countDocuments({ owner: userEmail, status: { $in: ["Review", "Published"] } }),
    ]),
    Click.countDocuments({ ownerEmail: userEmail, createdAt: { $gte: thirtyDaysAgo } }),
  ]);

  const activeCampaigns = myActiveCampaigns[0] + myActiveCampaigns[1] + myActiveCampaigns[2];
  return [
    { label: "Баланс", value: `${formatNumber(Number(clientRecord?.balance || 0))} грн`, hint: "Доступно для бронювань", highlight: true },
    { label: "Мої відкриті заявки", value: formatNumber(myOpenRequests), hint: "Статус не «Готово»" },
    { label: "Активні кампанії", value: formatNumber(activeCampaigns), hint: "Лендінги, екрани, соц-банери" },
    { label: "Кліки за 30 днів", value: formatNumber(clicksLast30d), hint: "Переходи по трекінг-посиланнях" },
  ];
}

function getStatusColor(status: RequestStatus): "default" | "warning" | "info" | "success" {
  if (status === "ready") {
    return "success";
  }
  if (status === "design_review" || status === "review") {
    return "warning";
  }
  if (status === "ad_development" || status === "design_in_progress") {
    return "info";
  }
  return "default";
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(Number(value || 0));
}
