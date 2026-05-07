import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import OutdoorScreenEditor from "@/components/ads/forms/outdoor-screen-editor";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { getClientOwnerOptions } from "@/lib/owner-options";
import { Billboard } from "@/models/Billboard";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditOutdoorScreenPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }

  const { id } = await params;
  await connectToDatabase();
  const [record, billboards, ownerOptions] = await Promise.all([
    OutdoorScreenAd.findById(id).lean(),
    Billboard.find({ isActive: true })
      .sort({ city: 1, code: 1 })
      .select({ _id: 1, code: 1, title: 1, city: 1, address: 1, dayPrice: 1, latitude: 1, longitude: 1 })
      .lean(),
    getClientOwnerOptions(),
  ]);
  if (!record) {
    redirect("/ads/outdoor-screens");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Редагування екрана" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування реклами: Вуличний екран</Typography>
          <OutdoorScreenEditor
            mode="edit"
            adId={id}
            userRole={session.user.role}
            userEmail={session.user.email || ""}
            billboardOptions={billboards.map((billboard) => ({
              id: billboard._id.toString(),
              code: billboard.code,
              title: billboard.title,
              city: billboard.city,
              address: billboard.address,
              dayPrice: Number(billboard.dayPrice || 0),
              latitude: Number(billboard.latitude),
              longitude: Number(billboard.longitude),
            }))}
            ownerOptions={ownerOptions}
            initialData={{
              campaignName: record.campaignName,
              billboardId: toObjectIdString(record.billboardId),
              city: record.city,
              screenCode: record.screenCode,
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

function toObjectIdString(value: unknown) {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "object" && value && "toString" in value) {
    return (value as { toString: () => string }).toString();
  }
  return "";
}
