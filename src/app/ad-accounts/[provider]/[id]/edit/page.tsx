import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AdAccountEditor from "@/components/ad-accounts/ad-account-editor";
import AppHeader from "@/components/layout/app-header";
import { type AdAccountProvider, canAccessAdAccounts, getAdAccountProviderLabel } from "@/lib/ad-accounts";
import { getAdAccountById, canUserAccessAccountRecord } from "@/lib/ad-accounts-server";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { getClientOwnerUserOptions } from "@/lib/owner-options";

type Props = {
  params: Promise<{ provider: string; id: string }>;
  searchParams: Promise<{ ownerUserId?: string }>;
};

export default async function EditAdAccountPage({ params, searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    redirect("/login");
  }
  if (!canAccessAdAccounts(session.user.role)) {
    redirect("/dashboard");
  }

  const { provider, id } = await resolveParams(params);
  if (!provider) {
    redirect("/dashboard");
  }
  const providerValue: AdAccountProvider = provider;

  await connectToDatabase();
  const record = await getAdAccountById(providerValue, id);
  if (!record || !canUserAccessAccountRecord(session.user.role, session.user.id, record)) {
    redirect(`/ad-accounts/${providerValue}`);
  }

  const ownerOptions = await getClientOwnerUserOptions();
  const paramsQuery = await searchParams;
  const backHref = paramsQuery.ownerUserId
    ? `/ad-accounts/${providerValue}?ownerUserId=${encodeURIComponent(paramsQuery.ownerUserId)}`
    : `/ad-accounts/${providerValue}`;

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title={`Редагування ${getAdAccountProviderLabel(providerValue)} акаунту`} roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування акаунту</Typography>
          <AdAccountEditor
            mode="edit"
            provider={providerValue}
            accountId={id}
            userRole={session.user.role}
            ownerOptions={ownerOptions}
            backHref={backHref}
            initialData={{
              ownerUserId: record.ownerUserId.toString(),
              accountName: record.accountName,
              customerId: "customerId" in record ? String(record.customerId || "") : "",
              managerCustomerId: "managerCustomerId" in record ? String(record.managerCustomerId || "") : "",
              developerToken: "developerToken" in record ? String(record.developerToken || "") : "",
              refreshToken: "refreshToken" in record ? String(record.refreshToken || "") : "",
              accessToken: String(record.accessToken || ""),
              adAccountId: "adAccountId" in record ? String(record.adAccountId || "") : "",
              businessManagerId: "businessManagerId" in record ? String(record.businessManagerId || "") : "",
              pageId: "pageId" in record ? String(record.pageId || "") : "",
              pixelId: "pixelId" in record ? String(record.pixelId || "") : "",
              tokenExpiresAt: record.tokenExpiresAt ? new Date(record.tokenExpiresAt).toISOString().slice(0, 16) : "",
              currencyCode: String(record.currencyCode || ""),
              timeZone: String(record.timeZone || ""),
              login: String(record.login || ""),
              password: String(record.password || ""),
              isTechnical: Boolean(record.isTechnical),
              notes: String(record.notes || ""),
            }}
          />
        </Stack>
      </Container>
    </Box>
  );
}

async function resolveParams(
  paramsPromise: Promise<{ provider: string; id: string }>
): Promise<{ provider: AdAccountProvider | null; id: string }> {
  const { provider, id } = await paramsPromise;
  if (provider !== "google_ads" && provider !== "facebook") {
    return { provider: null, id };
  }
  return { provider: provider as AdAccountProvider, id };
}
