import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import OutdoorScreensTable, { type OutdoorScreenRow } from "@/components/ads/outdoor-screens-table";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { Billboard } from "@/models/Billboard";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { User } from "@/models/User";

export default async function OutdoorScreensPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  await connectToDatabase();
  const ownerEmail = (session.user.email || "").toLowerCase();
  const recordsQuery = session.user.role === "client" ? (ownerEmail ? { owner: ownerEmail } : { _id: null }) : {};
  const [records, billboards, currentUser] = await Promise.all([
    OutdoorScreenAd.find(recordsQuery).sort({ createdAt: -1 }).lean(),
    Billboard.find().select({ _id: 1, code: 1, city: 1, title: 1, dayPrice: 1 }).lean(),
    User.findById(session.user.id).select({ balance: 1, email: 1 }).lean(),
  ]);
  const billboardById = new Map(
    billboards.map((billboard) => [
      billboard._id.toString(),
      { code: billboard.code, city: billboard.city, title: billboard.title, dayPrice: Number(billboard.dayPrice || 0) },
    ])
  );
  const rows: OutdoorScreenRow[] = records.map((record) => ({
    id: record._id.toString(),
    campaignName: record.campaignName,
    billboardId: toObjectIdString(record.billboardId),
    billboardLabel: resolveBillboardLabel(record.billboardId, billboardById),
    billboardDayPrice: resolveBillboardDayPrice(record.billboardId, billboardById),
    city: record.city,
    screenCode: record.screenCode,
    bannerUrl: record.bannerUrl || "",
    owner: record.owner,
    status: record.status,
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Вуличні екрани" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">Тип 2: Вулична реклама (електронні екрани)</Typography>
            <Box sx={{ height: 560 }}>
              <OutdoorScreensTable
                rows={rows}
                userRole={session.user.role}
                currentUserEmail={session.user.email || currentUser?.email || ""}
                clientBalance={session.user.role === "client" ? Number(currentUser?.balance || 0) : 0}
              />
            </Box>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

type BillboardLabel = {
  code: string;
  city: string;
  title: string;
  dayPrice: number;
};

function resolveBillboardLabel(billboardId: unknown, billboardById: Map<string, BillboardLabel>) {
  const id = toObjectIdString(billboardId);
  if (!id) {
    return "—";
  }
  const record = billboardById.get(id);
  if (!record) {
    return "—";
  }
  return `${record.code} · ${record.city} · ${record.title}`;
}

function resolveBillboardDayPrice(billboardId: unknown, billboardById: Map<string, BillboardLabel>) {
  const id = toObjectIdString(billboardId);
  if (!id) {
    return 0;
  }
  return Number(billboardById.get(id)?.dayPrice || 0);
}

function toObjectIdString(value: unknown) {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "object" && value && "toString" in value) {
    return (value as { toString: () => string }).toString();
  }
  return "";
}
