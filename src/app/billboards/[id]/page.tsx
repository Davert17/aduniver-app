import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import BillboardPublicationsTable, { type BillboardPublicationRow } from "@/components/billboards/billboard-publications-table";
import AppHeader from "@/components/layout/app-header";
import BillboardMap from "@/components/maps/billboard-map";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { canManageBillboards, canViewBillboards } from "@/lib/billboards";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { PublicationBooking } from "@/models/PublicationBooking";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function BillboardDetailPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canViewBillboards(session.user.role)) {
    redirect("/dashboard");
  }

  const { id } = await params;
  await connectToDatabase();

  const [billboard, bookings, outdoorAds] = await Promise.all([
    Billboard.findById(id).lean(),
    PublicationBooking.find({ billboardId: id }).sort({ startDate: 1 }).lean(),
    OutdoorScreenAd.find().select({ _id: 1, campaignName: 1, screenCode: 1 }).lean(),
  ]);

  if (!billboard) {
    redirect("/billboards");
  }

  const outdoorMap = new Map(outdoorAds.map((record) => [record._id.toString(), record]));
  const rows: BillboardPublicationRow[] = bookings.map((booking) => {
    const outdoor = outdoorMap.get(booking.outdoorScreenAdId.toString());
    return {
      id: booking._id.toString(),
      campaignName: outdoor?.campaignName || "—",
      screenCode: outdoor?.screenCode || "—",
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      startDate: booking.startDate,
      endDate: booking.endDate,
      days: booking.days,
      dayPrice: booking.dayPrice,
      totalPrice: booking.totalPrice,
      status: booking.status,
    };
  });

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Публікації білборда" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} sx={{ justifyContent: "space-between", gap: 1.5 }}>
            <Box>
              <Typography variant="h6">{`${billboard.code} · ${billboard.city}`}</Typography>
              <Typography color="text.secondary">{billboard.title}</Typography>
              <Typography color="text.secondary">{billboard.address}</Typography>
              <Typography color="text.secondary">{`Ціна за день: ${Number(billboard.dayPrice || 0)}`}</Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button component={Link} href="/billboards" variant="outlined">
                До списку
              </Button>
              {canManageBillboards(session.user.role) ? (
                <Button component={Link} href={`/billboards/${billboard._id.toString()}/edit`} variant="contained">
                  Редагувати
                </Button>
              ) : null}
            </Stack>
          </Stack>

          <BillboardMap
            markers={[
              {
                id: billboard._id.toString(),
                label: `${billboard.code} · ${billboard.city}`,
                latitude: Number(billboard.latitude),
                longitude: Number(billboard.longitude),
              },
            ]}
            activeMarkerId={billboard._id.toString()}
            height={320}
          />

          <Typography variant="subtitle1">Список публікацій на цьому білборді</Typography>
          <BillboardPublicationsTable rows={rows} />
        </Stack>
      </Container>
    </Box>
  );
}
