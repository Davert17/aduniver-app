import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AdAccountsSummary from "@/components/ad-accounts/ad-accounts-summary";
import AppHeader from "@/components/layout/app-header";
import UserEditor from "@/components/users/user-editor";
import { getAdAccountsRows } from "@/lib/ad-accounts-server";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { canManageCustomers } from "@/lib/users-management";
import { User } from "@/models/User";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditCustomerPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canManageCustomers(session.user.role)) {
    redirect("/dashboard");
  }

  const { id } = await params;
  await connectToDatabase();
  const [user, googleAccounts, facebookAccounts] = await Promise.all([
    User.findById(id).lean(),
    getAdAccountsRows("google_ads", session.user.role, { ownerUserId: id }),
    getAdAccountsRows("facebook", session.user.role, { ownerUserId: id }),
  ]);
  if (!user || user.role !== "client") {
    redirect("/users/customers");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Редагування замовника" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування замовника</Typography>
          <UserEditor
            mode="edit"
            scope="customers"
            userId={id}
            initialData={{
              name: user.name,
              email: user.email,
              password: "",
              role: "developer",
              company: user.company || "",
              isActive: Boolean(user.isActive),
            }}
          />
          <Typography variant="h6">Акаунти замовника</Typography>
          <Stack spacing={1.5}>
            <AdAccountsSummary provider="google_ads" rows={googleAccounts} ownerUserId={id} />
            <AdAccountsSummary provider="facebook" rows={facebookAccounts} ownerUserId={id} />
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
