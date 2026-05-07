import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import LandingSitesTable, { type LandingSiteRow } from "@/components/ads/landing-sites-table";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { LandingSiteAd } from "@/models/LandingSiteAd";

export default async function LandingSitesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  await connectToDatabase();
  const ownerEmail = (session.user.email || "").toLowerCase();
  const records =
    session.user.role === "client"
      ? await LandingSiteAd.find(ownerEmail ? { owner: ownerEmail } : { _id: null }).sort({ createdAt: -1 }).lean()
      : await LandingSiteAd.find().sort({ createdAt: -1 }).lean();
  const rows: LandingSiteRow[] = records.map((record) => ({
    id: record._id.toString(),
    projectName: record.projectName,
    domain: record.domain,
    adLink: String(record.adLink || ""),
    trackingToken: String(record.trackingToken || ""),
    codeArchiveData: record.codeArchiveData || "",
    codeArchiveName: record.codeArchiveName || "",
    owner: record.owner,
    budget: record.budget,
    status: record.status,
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Лендінги" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">Тип 1: Сайти-лендінги</Typography>
            <Box sx={{ height: 560 }}>
              <LandingSitesTable rows={rows} userRole={session.user.role} />
            </Box>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
