import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import LandingSiteEditor from "@/components/ads/forms/landing-site-editor";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { getClientOwnerOptions } from "@/lib/owner-options";
import { LandingSiteAd } from "@/models/LandingSiteAd";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditLandingSitePage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }

  const { id } = await params;
  await connectToDatabase();
  const [record, ownerOptions] = await Promise.all([LandingSiteAd.findById(id).lean(), getClientOwnerOptions()]);
  if (!record) {
    redirect("/ads/landing-sites");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Редагування лендінгу" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування реклами: Лендінг</Typography>
          <LandingSiteEditor
            mode="edit"
            adId={id}
            userRole={session.user.role}
            userEmail={session.user.email || ""}
            ownerOptions={ownerOptions}
            initialData={{
              projectName: record.projectName,
              domain: record.domain,
              adLink: String(record.adLink || ""),
              trackingToken: String(record.trackingToken || ""),
              codeArchiveData: record.codeArchiveData || "",
              codeArchiveName: record.codeArchiveName || "",
              owner: record.owner,
              budget: record.budget,
              status: record.status,
              description: "",
            }}
          />
        </Stack>
      </Container>
    </Box>
  );
}
