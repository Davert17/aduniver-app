import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import LandingSiteEditor from "@/components/ads/forms/landing-site-editor";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { getClientOwnerOptions } from "@/lib/owner-options";
import { ADS_PAGE_BG, CREATE_ALLOWED_ROLES } from "@/lib/ads-permissions";

export default async function NewLandingSitePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!CREATE_ALLOWED_ROLES.has(session.user.role)) {
    redirect("/ads/landing-sites");
  }
  const ownerOptions = await getClientOwnerOptions();

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Новий лендінг" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">{session.user.role === "client" ? "Створення заявки: Лендінг" : "Створення реклами: Лендінг"}</Typography>
          <LandingSiteEditor
            mode="create"
            userRole={session.user.role}
            userEmail={session.user.email || ""}
            ownerOptions={ownerOptions}
          />
        </Stack>
      </Container>
    </Box>
  );
}
