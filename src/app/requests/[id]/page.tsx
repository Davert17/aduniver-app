import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AppHeader from "@/components/layout/app-header";
import RequestEditor from "@/components/requests/request-editor";
import { getAllAdAccountOptionsForRole } from "@/lib/ad-accounts-server";
import { ADS_PAGE_BG, type AdType } from "@/lib/ads-permissions";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { ROLE_LABELS, type UserRole } from "@/lib/constants/roles";
import { type RequestStatus } from "@/lib/ad-requests";
import { AdRequest } from "@/models/AdRequest";
import { AdRequestMessage } from "@/models/AdRequestMessage";
import { User } from "@/models/User";

type Props = {
  params: Promise<{ id: string }>;
};

type LeanRequestRecord = {
  _id: { toString: () => string };
  adType: AdType;
  ownerUserId: { toString: () => string };
  ownerEmail: string;
  description: string;
  status: RequestStatus;
  assigneeUserId?: { toString: () => string };
  assigneeEmail?: string;
  payload: Record<string, unknown>;
  createdAdId?: string;
};

type LeanMessageRecord = {
  _id: { toString: () => string };
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: Date;
};

type LeanAssigneeRecord = {
  _id: { toString: () => string };
  name: string;
  email: string;
  role: "developer" | "designer" | "manager";
};

export default async function RequestDetailsPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    redirect("/login");
  }

  const { id } = await params;
  await connectToDatabase();

  const request = (await AdRequest.findById(id).lean()) as LeanRequestRecord | null;
  if (!request) {
    redirect("/requests");
  }
  if (session.user.role === "client" && request.ownerUserId.toString() !== session.user.id) {
    redirect("/requests");
  }

  const [messages, assigneeOptions, accountOptions] = await Promise.all([
    AdRequestMessage.find({ requestId: id }).sort({ createdAt: 1 }).lean() as unknown as Promise<LeanMessageRecord[]>,
    User.find({
      role: { $in: ["developer", "designer", "manager"] },
      isActive: true,
    })
      .sort({ name: 1, email: 1 })
      .select({ name: 1, email: 1, role: 1 })
      .lean() as unknown as Promise<LeanAssigneeRecord[]>,
    getAllAdAccountOptionsForRole(session.user.role, session.user.id),
  ]);

  return (
    <Box sx={{ minHeight: "100dvh", background: ADS_PAGE_BG }}>
      <AppHeader title="Заявка" roleLabel={ROLE_LABELS[session.user.role]} userRole={session.user.role} />
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Stack spacing={2.5}>
          <Typography variant="h5">Деталі заявки</Typography>
          <RequestEditor
            request={{
              id: request._id.toString(),
              adType: request.adType,
              ownerUserId: request.ownerUserId.toString(),
              ownerEmail: request.ownerEmail,
              description: request.description,
              status: request.status,
              assigneeUserId: request.assigneeUserId ? request.assigneeUserId.toString() : null,
              assigneeEmail: request.assigneeEmail || "",
              payload: sanitizePayloadForRole(request.payload || {}, session.user.role),
              createdAdId: request.createdAdId || "",
            }}
            messages={messages.map((message) => ({
              id: message._id.toString(),
              authorName: message.authorName,
              authorRole: message.authorRole,
              text: message.text,
              createdAt: message.createdAt.toISOString(),
            }))}
            currentUser={{
              id: session.user.id,
              role: session.user.role,
            }}
            assigneeOptions={assigneeOptions.map((assignee) => ({
              id: assignee._id.toString(),
              name: assignee.name,
              email: assignee.email,
              role: assignee.role,
            }))}
            accountOptions={accountOptions}
          />
        </Stack>
      </Container>
    </Box>
  );
}

function sanitizePayloadForRole(payload: Record<string, unknown>, role: UserRole) {
  if (role !== "client") {
    return payload;
  }
  if (payload.assignedAccountScope !== "technical") {
    return payload;
  }
  return {
    ...payload,
    assignedAccountId: "",
    assignedAccountProvider: "",
    assignedAccountLabel: "Технічний",
    assignedAccountOwnerEmail: "",
  };
}
