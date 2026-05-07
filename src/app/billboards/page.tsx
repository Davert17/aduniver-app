import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import BillboardsPanel, { type BillboardRow } from "@/components/billboards/billboards-panel";
import AppHeader from "@/components/layout/app-header";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { canViewBillboards } from "@/lib/billboards";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";

export default async function BillboardsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canViewBillboards(session.user.role)) {
    redirect("/dashboard");
  }

  await connectToDatabase();
  const records = await Billboard.find().sort({ createdAt: -1 }).lean();

  const rows: BillboardRow[] = records.map((record) => ({
    id: record._id.toString(),
    code: record.code,
    title: record.title,
    city: record.city,
    address: record.address,
    dayPrice: Number(record.dayPrice || 0),
    ipAddress: record.ipAddress,
    accessToken: record.accessToken,
    latitude: Number(record.latitude),
    longitude: Number(record.longitude),
    isActive: Boolean(record.isActive),
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Білборди" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.88)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">Реєстр фізичних екранів по Україні</Typography>
            <BillboardsPanel rows={rows} userRole={session.user.role} />
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
