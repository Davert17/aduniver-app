import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AdAccountsSummary from "@/components/ad-accounts/ad-accounts-summary";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { getAdAccountsRows } from "@/lib/ad-accounts-server";
import { BalanceTopUp } from "@/models/BalanceTopUp";
import { User } from "@/models/User";
import AccountForm from "@/components/account/account-form";
import AppHeader from "@/components/layout/app-header";

export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  await connectToDatabase();
  const [user, topups, googleAccounts, facebookAccounts] = await Promise.all([
    User.findById(session.user.id).lean(),
    BalanceTopUp.find({ clientUserId: session.user.id }).sort({ createdAt: -1 }).lean(),
    getAdAccountsRows("google_ads", session.user.role, { ownerUserId: session.user.id, createdByUserId: session.user.id }),
    getAdAccountsRows("facebook", session.user.role, { ownerUserId: session.user.id, createdByUserId: session.user.id }),
  ]);
  if (!user) {
    redirect("/login");
  }

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppHeader title="Кабінет користувача" roleLabel={ROLE_LABELS[user.role]} userRole={user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h5">Профіль</Typography>
            <Typography color="text.secondary">
              {user.role === "client"
                ? "Налаштування акаунту, компанії та способів оплати."
                : "Налаштування акаунту користувача."}
            </Typography>
          </Box>
          <AccountForm
            user={{
              name: user.name,
              email: user.email,
              role: user.role,
              balance: Number(user.balance || 0),
              company: user.company || "",
              paymentCards: Array.isArray(user.paymentCards) ? user.paymentCards : [],
              topUps: topups.map((topup) => ({
                id: topup._id.toString(),
                amount: topup.amount,
                cardBrand: topup.cardBrand,
                cardLast4: topup.cardLast4,
                createdAt: topup.createdAt,
              })),
            }}
          />
          {user.role === "client" ? (
            <Stack spacing={1.5}>
              <Typography variant="h6">Мої акаунти</Typography>
              <AdAccountsSummary provider="google_ads" rows={googleAccounts} ownerUserId={session.user.id} />
              <AdAccountsSummary provider="facebook" rows={facebookAccounts} ownerUserId={session.user.id} />
            </Stack>
          ) : null}
        </Stack>
      </Container>
    </Box>
  );
}
