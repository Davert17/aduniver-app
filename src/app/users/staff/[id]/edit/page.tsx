import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import UserEditor from "@/components/users/user-editor";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { TECHNICAL_ROLES, canManageStaff, type TechnicalRole } from "@/lib/users-management";
import { User } from "@/models/User";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditStaffPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canManageStaff(session.user.role)) {
    redirect("/dashboard");
  }

  const { id } = await params;
  await connectToDatabase();
  const user = await User.findById(id).lean();
  const userRole = user?.role as TechnicalRole | undefined;
  if (!user || !userRole || !TECHNICAL_ROLES.includes(userRole)) {
    redirect("/users/staff");
  }

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Редагування співробітника" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Редагування співробітника</Typography>
          <UserEditor
            mode="edit"
            scope="staff"
            userId={id}
            initialData={{
              name: user.name,
              email: user.email,
              password: "",
              role: userRole,
              company: "",
              isActive: Boolean(user.isActive),
            }}
          />
        </Stack>
      </Container>
    </Box>
  );
}
