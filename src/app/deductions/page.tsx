import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import DeductionsTable, { type DeductionRow } from "@/components/account/deductions-table";
import AppHeader from "@/components/layout/app-header";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { PublicationBooking } from "@/models/PublicationBooking";

export default async function DeductionsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (session.user.role !== "admin") {
    redirect("/dashboard");
  }

  await connectToDatabase();
  const [bookings, outdoorAds, billboards] = await Promise.all([
    PublicationBooking.find().sort({ createdAt: -1 }).lean(),
    OutdoorScreenAd.find().select({ _id: 1, campaignName: 1, screenCode: 1 }).lean(),
    Billboard.find().select({ _id: 1, code: 1 }).lean(),
  ]);

  const outdoorMap = new Map(outdoorAds.map((record) => [record._id.toString(), record]));
  const billboardMap = new Map(billboards.map((record) => [record._id.toString(), record]));

  const rows: DeductionRow[] = bookings.map((booking) => {
    const outdoor = outdoorMap.get(booking.outdoorScreenAdId.toString());
    const billboard = billboardMap.get(booking.billboardId.toString());
    return {
      id: booking._id.toString(),
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      amount: booking.totalPrice,
      campaignName: outdoor?.campaignName || "—",
      screenCode: outdoor?.screenCode || "—",
      billboardCode: billboard?.code || "—",
      periodStart: booking.startDate,
      periodEnd: booking.endDate,
      createdAt: booking.createdAt,
      status: booking.status,
    };
  });

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppHeader title="Списання замовників" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">Журнал списань по публікаціях</Typography>
          <DeductionsTable rows={rows} />
        </Stack>
      </Container>
    </Box>
  );
}
