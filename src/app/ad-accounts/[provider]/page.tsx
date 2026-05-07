import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AdAccountsTable from "@/components/ad-accounts/ad-accounts-table";
import AppHeader from "@/components/layout/app-header";
import { type AdAccountProvider, getAdAccountProviderLabel } from "@/lib/ad-accounts";
import { canAccessAdAccounts, canManageAllAdAccounts } from "@/lib/ad-accounts";
import { getAdAccountsRows } from "@/lib/ad-accounts-server";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";

type Props = {
  params: Promise<{ provider: string }>;
  searchParams: Promise<{ ownerUserId?: string }>;
};

export default async function AdAccountsProviderPage({ params, searchParams }: Props) {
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

  const queryParams = await searchParams;
  const ownerUserId = canManageAllAdAccounts(session.user.role) ? queryParams.ownerUserId : session.user.id;
  const createdByUserId = canManageAllAdAccounts(session.user.role) ? undefined : session.user.id;

  await connectToDatabase();
  const rows = await getAdAccountsRows(provider, session.user.role, { ownerUserId, createdByUserId });
  const showOwnerColumn = canManageAllAdAccounts(session.user.role) && !ownerUserId;
  const createHref = ownerUserId
    ? `/ad-accounts/${provider}/new?ownerUserId=${encodeURIComponent(ownerUserId)}`
    : `/ad-accounts/${provider}/new`;
  const editHrefBase = `/ad-accounts/${provider}`;

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title={`${getAdAccountProviderLabel(provider)} акаунти`} roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">{getAdAccountProviderLabel(provider)}: список акаунтів</Typography>
            <Box sx={{ height: 620 }}>
              <AdAccountsTable
                provider={provider}
                rows={rows}
                userRole={session.user.role}
                createHref={createHref}
                editHrefBase={editHrefBase}
                ownerUserId={ownerUserId}
                showOwnerColumn={showOwnerColumn}
              />
            </Box>
          </Stack>
        </Paper>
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
