import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import TopUpsTable, { type TopUpRow } from "@/components/account/topups-table";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { BalanceTopUp } from "@/models/BalanceTopUp";

export default async function TopUpsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (session.user.role !== "admin" && session.user.role !== "manager") {
    redirect("/dashboard");
  }

  await connectToDatabase();
  const topups = await BalanceTopUp.find().sort({ createdAt: -1 }).lean();
  const rows: TopUpRow[] = topups.map((record) => ({
    id: record._id.toString(),
    clientName: record.clientName,
    clientEmail: record.clientEmail,
    amount: record.amount,
    cardBrand: record.cardBrand,
    cardLast4: record.cardLast4,
    cardHolderName: record.cardHolderName,
    createdAt: record.createdAt,
  }));

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppHeader title="Поповнення балансу" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">Історія поповнень клієнтів</Typography>
          <TopUpsTable rows={rows} />
        </Stack>
      </Container>
    </Box>
  );
}
