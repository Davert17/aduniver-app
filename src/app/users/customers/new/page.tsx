import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import UserEditor from "@/components/users/user-editor";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { canManageCustomers } from "@/lib/users-management";

export default async function NewCustomerPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canManageCustomers(session.user.role)) {
    redirect("/dashboard");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Новий замовник" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Створення замовника</Typography>
          <UserEditor mode="create" scope="customers" />
        </Stack>
      </Container>
    </Box>
  );
}
