import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import SocialBannersTable, { type SocialBannerRow } from "@/components/ads/social-banners-table";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import {
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
  type SocialBannerPlacementOption,
  SOCIAL_BANNER_MODES,
  SOCIAL_BANNER_PLATFORMS,
  type SocialBannerMode,
  type SocialBannerPlatform,
} from "@/lib/social-banners";
import { SocialBannerAd } from "@/models/SocialBannerAd";

export default async function SocialBannersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  await connectToDatabase();
  const ownerEmail = (session.user.email || "").toLowerCase();
  const records =
    session.user.role === "client"
      ? await SocialBannerAd.find(ownerEmail ? { owner: ownerEmail } : { _id: null }).sort({ createdAt: -1 }).lean()
      : await SocialBannerAd.find().sort({ createdAt: -1 }).lean();
  const rows: SocialBannerRow[] = records.map((record) => ({
    id: record._id.toString(),
    campaignName: record.campaignName,
    bannerMode: normalizeSocialBannerMode(record.bannerMode, record.platform),
    platform: normalizeSocialBannerPlatform(record.platform),
    placementTargets: normalizePlacementTargets(record.placementTargets),
    adLink: String(record.adLink || ""),
    trackingToken: String(record.trackingToken || ""),
    targetAudienceDescription: String(record.targetAudienceDescription || ""),
    assignedAccountScope: normalizeAssignedAccountScope(record.assignedAccountScope),
    assignedAccountProvider: String(record.assignedAccountProvider || ""),
    assignedAccountId: String(record.assignedAccountId || ""),
    assignedAccountLabel:
      record.assignedAccountScope === "technical" && session.user.role === "client"
        ? "Технічний"
        : String(record.assignedAccountLabel || ""),
    bannerUrl: record.bannerUrl || "",
    owner: record.owner,
    status: record.status,
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Соц-банери" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">Тип 3: Банери в соцмережах</Typography>
            <Box sx={{ height: 560 }}>
              <SocialBannersTable rows={rows} userRole={session.user.role} />
            </Box>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

function normalizeSocialBannerMode(value: unknown, platformValue: unknown): SocialBannerMode {
  if (typeof value === "string" && SOCIAL_BANNER_MODES.includes(value as SocialBannerMode)) {
    return value as SocialBannerMode;
  }
  if (typeof platformValue === "string" && platformValue.length > 0) {
    return "turnkey";
  }
  return "self_host";
}

function normalizeSocialBannerPlatform(value: unknown): SocialBannerPlatform | "" {
  if (typeof value === "string" && SOCIAL_BANNER_PLATFORMS.includes(value as SocialBannerPlatform)) {
    return value as SocialBannerPlatform;
  }
  return "";
}

function normalizePlacementTargets(value: unknown): SocialBannerPlacementOption[] {
  if (Array.isArray(value)) {
    return value.filter(
      (option): option is SocialBannerPlacementOption =>
        typeof option === "string" && SOCIAL_BANNER_PLACEMENT_OPTIONS.includes(option as SocialBannerPlacementOption)
    );
  }
  return [];
}

function normalizeAssignedAccountScope(value: unknown): "owner" | "technical" | "" {
  if (value === "owner" || value === "technical") {
    return value;
  }
  return "";
}
