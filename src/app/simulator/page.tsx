import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import SimulatorDashboard from "@/components/simulator/simulator-dashboard";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { canViewSimulator } from "@/lib/simulator";
import { getSimulatorState } from "@/lib/simulator-state";

export const dynamic = "force-dynamic";

export default async function SimulatorPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canViewSimulator(session.user.role)) {
    redirect("/dashboard");
  }

  const initialState = await getSimulatorState();

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Симулятор публікацій" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.88)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">Емуляція показу кампаній на білбордах</Typography>
            <SimulatorDashboard initialState={initialState} />
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
