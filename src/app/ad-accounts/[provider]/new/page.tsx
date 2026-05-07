import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AdAccountEditor from "@/components/ad-accounts/ad-account-editor";
import AppHeader from "@/components/layout/app-header";
import { type AdAccountProvider, canAccessAdAccounts, canManageAllAdAccounts, getAdAccountProviderLabel } from "@/lib/ad-accounts";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { getClientOwnerUserOptions } from "@/lib/owner-options";

type Props = {
  params: Promise<{ provider: string }>;
  searchParams: Promise<{ ownerUserId?: string }>;
};

export default async function NewAdAccountPage({ params, searchParams }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    redirect("/login");
  }
  if (!canAccessAdAccounts(session.user.role)) {
    redirect("/dashboard");
  }

  const provider = await resolveProvider(params);
  if (!provider) {
    redirect("/dashboard");
  }

  const paramsQuery = await searchParams;
  const ownerOptions = await getClientOwnerUserOptions();
  const backHref = paramsQuery.ownerUserId
    ? `/ad-accounts/${provider}?ownerUserId=${encodeURIComponent(paramsQuery.ownerUserId)}`
    : `/ad-accounts/${provider}`;
  const defaultOwner = canManageAllAdAccounts(session.user.role) ? paramsQuery.ownerUserId : session.user.id;

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title={`Новий ${getAdAccountProviderLabel(provider)} акаунт`} roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Додавання акаунту</Typography>
          <AdAccountEditor
            mode="create"
            provider={provider}
            userRole={session.user.role}
            ownerOptions={ownerOptions}
            backHref={backHref}
            initialData={{ ownerUserId: defaultOwner || "" }}
          />
        </Stack>
      </Container>
    </Box>
  );
}

async function resolveProvider(paramsPromise: Promise<{ provider: string }>): Promise<AdAccountProvider | null> {
  const { provider } = await paramsPromise;
  if (provider === "google_ads" || provider === "facebook") {
    return provider;
  }
  return null;
}
