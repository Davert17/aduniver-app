import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import SocialBannerEditor from "@/components/ads/forms/social-banner-editor";
import { getAllAdAccountOptionsForRole } from "@/lib/ad-accounts-server";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { getClientOwnerOptions } from "@/lib/owner-options";
import {
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
  type SocialBannerPlacementOption,
  SOCIAL_BANNER_MODES,
  SOCIAL_BANNER_PLATFORMS,
  type SocialBannerMode,
  type SocialBannerPlatform,
} from "@/lib/social-banners";
import { SocialBannerAd } from "@/models/SocialBannerAd";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditSocialBannerPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }

  const { id } = await params;
  await connectToDatabase();
  const [record, ownerOptions, accountOptions] = await Promise.all([
    SocialBannerAd.findById(id).lean(),
    getClientOwnerOptions(),
    getAllAdAccountOptionsForRole(session.user.role, session.user.id),
  ]);
  if (!record) {
    redirect("/ads/social-banners");
  }
  if (session.user.role === "client" && record.owner.toLowerCase() !== (session.user.email || "").toLowerCase()) {
    redirect("/ads/social-banners");
  }
  const hideTechnicalAssignment = session.user.role === "client" && record.assignedAccountScope === "technical";

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Редагування соц-банера" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування реклами: Соц-банер</Typography>
          <SocialBannerEditor
            mode="edit"
            adId={id}
            userRole={session.user.role}
            userEmail={session.user.email || ""}
            ownerOptions={ownerOptions}
            accountOptions={accountOptions}
            initialData={{
              campaignName: record.campaignName,
              bannerMode: normalizeSocialBannerMode(record.bannerMode, record.platform),
              platform: normalizeSocialBannerPlatform(record.platform),
              placementTargets: normalizePlacementTargets(record.placementTargets),
              adLink: String(record.adLink || ""),
              trackingToken: String(record.trackingToken || ""),
              targetAudienceDescription: String(record.targetAudienceDescription || ""),
              assignedAccountScope: hideTechnicalAssignment ? "owner" : record.assignedAccountScope === "technical" ? "technical" : "owner",
              assignedAccountId: hideTechnicalAssignment ? "" : String(record.assignedAccountId || ""),
              bannerUrl: record.bannerUrl || "",
              owner: record.owner,
              status: record.status,
              description: "",
            }}
          />
        </Stack>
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
