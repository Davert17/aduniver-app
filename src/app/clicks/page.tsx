import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ClicksTable, { type ClickRow } from "@/components/clicks/clicks-table";
import AppHeader from "@/components/layout/app-header";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { canViewClicks } from "@/lib/clicks";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { Click } from "@/models/Click";

export default async function ClicksPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    redirect("/login");
  }
  if (!canViewClicks(session.user.role)) {
    redirect("/dashboard");
  }

  await connectToDatabase();
  const ownerEmail = (session.user.email || "").toLowerCase();
  const records =
    session.user.role === "client"
      ? await Click.find({ ownerEmail }).sort({ createdAt: -1 }).limit(1000).lean()
      : await Click.find().sort({ createdAt: -1 }).limit(2000).lean();

  const rows: ClickRow[] = records.map((record) => ({
    id: record._id.toString(),
    ad_id: record.adId,
    ad_type: record.adType || "",
    owner_email: record.ownerEmail || "",
    platform: record.platform || "",
    ip: record.ip,
    is_bot: Boolean(record.isBot),
    created_at: new Date(record.createdAt).toLocaleString("uk-UA"),
    target_url: record.targetUrl || "",
    user_agent: record.userAgent || "",
    referer: record.referer || "",
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Кліки" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">
              {session.user.role === "client" ? "Кліки по вашій рекламі" : "Всі кліки по рекламі"}
            </Typography>
            <Box sx={{ height: 640 }}>
              <ClicksTable rows={rows} userRole={session.user.role} />
            </Box>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
