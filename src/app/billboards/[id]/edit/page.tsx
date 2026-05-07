import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import BillboardEditor from "@/components/billboards/billboard-editor";
import AppHeader from "@/components/layout/app-header";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { canManageBillboards } from "@/lib/billboards";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { Billboard } from "@/models/Billboard";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditBillboardPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canManageBillboards(session.user.role)) {
    redirect("/billboards");
  }

  const { id } = await params;
  await connectToDatabase();
  const record = await Billboard.findById(id).lean();
  if (!record) {
    redirect("/billboards");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Редагування білборда" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування фізичного екрана</Typography>
          <BillboardEditor
            mode="edit"
            billboardId={id}
            initialData={{
              code: record.code,
              title: record.title,
              city: record.city,
              address: record.address,
              dayPrice: Number(record.dayPrice || 0),
              ipAddress: record.ipAddress,
              accessToken: record.accessToken,
              latitude: Number(record.latitude),
              longitude: Number(record.longitude),
              isActive: Boolean(record.isActive),
            }}
          />
        </Stack>
      </Container>
    </Box>
  );
}
