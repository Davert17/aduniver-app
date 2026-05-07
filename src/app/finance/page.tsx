import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import FinancialStatisticsCharts from "@/components/finance/financial-statistics-charts";
import AppHeader from "@/components/layout/app-header";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { BalanceTopUp } from "@/models/BalanceTopUp";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { PublicationBooking } from "@/models/PublicationBooking";

export default async function FinancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (session.user.role !== "admin") {
    redirect("/dashboard");
  }

  await connectToDatabase();
  const [topups, bookings, outdoorAds] = await Promise.all([
    BalanceTopUp.find().lean(),
    PublicationBooking.find().lean(),
    OutdoorScreenAd.find().select({ _id: 1, campaignName: 1 }).lean(),
  ]);

  const outdoorById = new Map(outdoorAds.map((record) => [record._id.toString(), record.campaignName]));
  const scheduledBookings = bookings.filter((booking) => booking.status === "scheduled");

  const monthlyTopUps = new Map<string, number>();
  const monthlyDeductions = new Map<string, number>();
  const timelineMonths = new Set<string>();

  for (const topup of topups) {
    const monthKey = toMonthKey(topup.createdAt);
    timelineMonths.add(monthKey);
    monthlyTopUps.set(monthKey, (monthlyTopUps.get(monthKey) || 0) + Number(topup.amount || 0));
  }

  for (const booking of scheduledBookings) {
    const monthKey = toMonthKey(booking.createdAt);
    timelineMonths.add(monthKey);
    monthlyDeductions.set(monthKey, (monthlyDeductions.get(monthKey) || 0) + Number(booking.totalPrice || 0));
  }

  const timelineLabels = Array.from(timelineMonths).sort();
  const timelineTopUps = timelineLabels.map((month) => Number(monthlyTopUps.get(month) || 0));
  const timelineDeductions = timelineLabels.map((month) => Number(monthlyDeductions.get(month) || 0));

  const spentByClientMap = new Map<string, { total: number; count: number }>();
  const spentByCampaignMap = new Map<string, number>();

  for (const booking of scheduledBookings) {
    const clientKey = `${booking.clientName} (${booking.clientEmail})`;
    const currentClient = spentByClientMap.get(clientKey) || { total: 0, count: 0 };
    currentClient.total += Number(booking.totalPrice || 0);
    currentClient.count += 1;
    spentByClientMap.set(clientKey, currentClient);

    const campaignName = outdoorById.get(booking.outdoorScreenAdId.toString()) || "Невідома кампанія";
    spentByCampaignMap.set(campaignName, (spentByCampaignMap.get(campaignName) || 0) + Number(booking.totalPrice || 0));
  }

  const spentByClientSorted = Array.from(spentByClientMap.entries()).sort((a, b) => b[1].total - a[1].total);
  const frequencyByClientSorted = Array.from(spentByClientMap.entries()).sort((a, b) => b[1].count - a[1].count);
  const spentByCampaignSorted = Array.from(spentByCampaignMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppHeader title="Фінансова статистика" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <FinancialStatisticsCharts
          timelineLabels={timelineLabels}
          timelineTopUps={timelineTopUps}
          timelineDeductions={timelineDeductions}
          spentByClientLabels={spentByClientSorted.map(([label]) => label)}
          spentByClientValues={spentByClientSorted.map(([, value]) => value.total)}
          frequencyByClientLabels={frequencyByClientSorted.map(([label]) => label)}
          frequencyByClientValues={frequencyByClientSorted.map(([, value]) => value.count)}
          spentByCampaignLabels={spentByCampaignSorted.map(([label]) => label)}
          spentByCampaignValues={spentByCampaignSorted.map(([, value]) => value)}
        />
      </Container>
    </Box>
  );
}

function toMonthKey(value: Date) {
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}
