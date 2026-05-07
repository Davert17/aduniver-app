import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import UsersTable, { type UserRow } from "@/components/users/users-table";
import { authOptions } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants/roles";
import { connectToDatabase } from "@/lib/db";
import { ADS_PAGE_BG } from "@/lib/ads-permissions";
import { TECHNICAL_ROLES, canManageStaff } from "@/lib/users-management";
import { User } from "@/models/User";

export default async function StaffPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.role) {
    redirect("/login");
  }
  if (!canManageStaff(session.user.role)) {
    redirect("/dashboard");
  }

  await connectToDatabase();
  const records = await User.find({ role: { $in: TECHNICAL_ROLES } })
    .sort({ createdAt: -1, name: 1 })
    .select({ name: 1, email: 1, role: 1, company: 1, isActive: 1, createdAt: 1 })
    .lean();

  const rows: UserRow[] = records.map((record) => ({
    id: record._id.toString(),
    name: record.name,
    email: record.email,
    role: record.role,
    company: "",
    isActive: Boolean(record.isActive),
    createdAt: new Date(record.createdAt).toLocaleString("uk-UA"),
  }));

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Персонал" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth={false} sx={{ py: 3, px: { xs: 2, md: 3 } }}>
        <Paper sx={{ p: 2.5, backdropFilter: "blur(4px)", bgcolor: "rgba(255,255,255,0.86)" }}>
          <Stack spacing={2}>
            <Typography variant="h6">Список технічних ролей</Typography>
            <Box sx={{ height: 620 }}>
              <UsersTable rows={rows} scope="staff" canCreate />
            </Box>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
