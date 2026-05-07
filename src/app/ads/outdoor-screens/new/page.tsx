import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import OutdoorScreenEditor from "@/components/ads/forms/outdoor-screen-editor";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { ADS_PAGE_BG, CREATE_ALLOWED_ROLES } from "@/lib/ads-permissions";
import { connectToDatabase } from "@/lib/db";
import { getClientOwnerOptions } from "@/lib/owner-options";
import { Billboard } from "@/models/Billboard";

export default async function NewOutdoorScreenPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!CREATE_ALLOWED_ROLES.has(session.user.role)) {
    redirect("/ads/outdoor-screens");
  }

  await connectToDatabase();
  const [billboards, ownerOptions] = await Promise.all([
    Billboard.find({ isActive: true })
      .sort({ city: 1, code: 1 })
      .select({ _id: 1, code: 1, title: 1, city: 1, address: 1, dayPrice: 1, latitude: 1, longitude: 1 })
      .lean(),
    getClientOwnerOptions(),
  ]);

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Новий екран" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">
            {session.user.role === "client" ? "Створення заявки: Вуличний екран" : "Створення реклами: Вуличний екран"}
          </Typography>
          <OutdoorScreenEditor
            mode="create"
            userRole={session.user.role}
            userEmail={session.user.email || ""}
            billboardOptions={billboards.map((billboard) => ({
              id: billboard._id.toString(),
              code: billboard.code,
              title: billboard.title,
              city: billboard.city,
              address: billboard.address,
              dayPrice: Number(billboard.dayPrice || 0),
              latitude: Number(billboard.latitude),
              longitude: Number(billboard.longitude),
            }))}
            ownerOptions={ownerOptions}
          />
        </Stack>
      </Container>
    </Box>
  );
}
