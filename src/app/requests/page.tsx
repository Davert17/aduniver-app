import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import RequestsBoard from "@/components/requests/requests-board";
import RequestsTable, { type RequestRow } from "@/components/requests/requests-table";
import { ADS_PAGE_BG, type AdType } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { AdRequest } from "@/models/AdRequest";

type LeanRequestRecord = {
  _id: { toString: () => string };
  adType: AdType;
  ownerEmail: string;
  assigneeUserId?: { toString: () => string };
  assigneeEmail?: string;
  status: RequestRow["status"];
  payload: Record<string, unknown>;
  updatedAt: Date;
  createdAdId?: string;
};

export default async function RequestsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    redirect("/login");
  }

  await connectToDatabase();
  const query = session.user.role === "client" ? { ownerUserId: session.user.id } : {};
  const requests = (await AdRequest.find(query).sort({ createdAt: -1 }).lean()) as unknown as LeanRequestRecord[];
  const rows: RequestRow[] = requests.map((record) => ({
    id: record._id.toString(),
    adType: record.adType,
    title: getRequestTitle(record.adType, record.payload),
    ownerEmail: record.ownerEmail,
    assigneeUserId: record.assigneeUserId ? record.assigneeUserId.toString() : null,
    assigneeEmail: record.assigneeEmail || "Не призначено",
    status: record.status,
    updatedAt: new Date(record.updatedAt).toLocaleString("uk-UA"),
    createdAdId: record.createdAdId || "",
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Заявки на рекламу" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">
              {session.user.role === "client"
                ? "Ваші заявки. Після статусу \"Готово\" система створює сутність реклами автоматично."
                : "Трекінг заявок по статусах. Перетягніть картку в іншу колонку, щоб оновити етап."}
            </Typography>
            {session.user.role === "client" ? (
              <Box sx={{ height: 620 }}>
                <RequestsTable rows={rows} />
              </Box>
            ) : (
              <RequestsBoard
                rows={rows}
                currentUser={{
                  id: session.user.id,
                  role: session.user.role,
                }}
              />
            )}
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

function getRequestTitle(adType: AdType, payload: Record<string, unknown>) {
  if (adType === "landing-sites") {
    return String(payload.projectName || "Лендінг");
  }
  return String(payload.campaignName || "Рекламна кампанія");
}
