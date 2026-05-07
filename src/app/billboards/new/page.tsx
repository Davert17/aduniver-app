import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import BillboardEditor from "@/components/billboards/billboard-editor";
import AppHeader from "@/components/layout/app-header";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { canManageBillboards } from "@/lib/billboards";
import { ROLE_LABELS } from "@/lib/constants/roles";

export default async function NewBillboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canManageBillboards(session.user.role)) {
    redirect("/billboards");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Новий білборд" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Створення фізичного екрана</Typography>
          <BillboardEditor mode="create" />
        </Stack>
      </Container>
    </Box>
  );
}
