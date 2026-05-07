import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { type UserRole } from "@/lib/constants/roles";
import { TECHNICAL_ROLES, type UsersScope, canAccessUsersScope } from "@/lib/users-management";
import { User } from "@/models/User";

const scopeSchema = z.enum(["customers", "staff"]);

const customerCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(120),
  company: z.string().trim().max(120).optional(),
  isActive: z.boolean().optional(),
});

const customerUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(120).optional(),
  company: z.string().trim().max(120).optional(),
  isActive: z.boolean().optional(),
});

const staffCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(120),
  role: z.enum(TECHNICAL_ROLES),
  isActive: z.boolean().optional(),
});

const staffUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(120).optional(),
  role: z.enum(TECHNICAL_ROLES).optional(),
  isActive: z.boolean().optional(),
});

const createUserSchema = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("customers"), data: customerCreateSchema }),
  z.object({ scope: z.literal("staff"), data: staffCreateSchema }),
]);

const updateUserSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.literal("customers"),
    id: z.string().trim().min(1),
    changes: customerUpdateSchema,
  }),
  z.object({
    scope: z.literal("staff"),
    id: z.string().trim().min(1),
    changes: staffUpdateSchema,
  }),
]);

type SessionUser = {
  id: string;
  role: UserRole;
};

export async function GET(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const scopeResult = parseScopeFromRequest(request);
  if (!scopeResult.success) {
    return scopeResult.response;
  }
  const scope = scopeResult.scope;

  if (!canAccessUsersScope(sessionUser.role, scope)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  await connectToDatabase();
  const query = scope === "customers" ? { role: "client" } : { role: { $in: TECHNICAL_ROLES } };
  const users = await User.find(query).sort({ createdAt: -1, name: 1 }).select({
    name: 1,
    email: 1,
    role: 1,
    company: 1,
    isActive: 1,
    createdAt: 1,
  }).lean();

  const rows = users.map((user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    company: user.company || "",
    isActive: Boolean(user.isActive),
    createdAt: new Date(user.createdAt).toISOString(),
  }));

  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  if (!canAccessUsersScope(sessionUser.role, parsed.data.scope)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  await connectToDatabase();
  const normalizedEmail = parsed.data.data.email.toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    return NextResponse.json({ message: "Email already in use" }, { status: 409 });
  }

  const passwordHash = await hash(parsed.data.data.password, 12);
  const created = await User.create({
    name: parsed.data.data.name,
    email: normalizedEmail,
    passwordHash,
    role: parsed.data.scope === "customers" ? "client" : parsed.data.data.role,
    company: parsed.data.scope === "customers" ? parsed.data.data.company || "" : "",
    isActive: parsed.data.data.isActive ?? true,
    balance: 0,
  });

  return NextResponse.json(
    {
      row: {
        id: created._id.toString(),
        name: created.name,
        email: created.email,
        role: created.role,
        company: created.company || "",
        isActive: Boolean(created.isActive),
        createdAt: new Date(created.createdAt).toISOString(),
      },
    },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  if (!canAccessUsersScope(sessionUser.role, parsed.data.scope)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  await connectToDatabase();
  const existing = await User.findById(parsed.data.id).lean();
  if (!existing) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  if (parsed.data.scope === "customers" && existing.role !== "client") {
    return NextResponse.json({ message: "User is not a customer" }, { status: 400 });
  }
  if (parsed.data.scope === "staff" && !TECHNICAL_ROLES.includes(existing.role as (typeof TECHNICAL_ROLES)[number])) {
    return NextResponse.json({ message: "User is not staff" }, { status: 400 });
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsed.data.scope === "customers") {
    const changes = parsed.data.changes;
    if (changes.name !== undefined) {
      updatePayload.name = changes.name;
    }
    if (changes.isActive !== undefined) {
      updatePayload.isActive = changes.isActive;
    }
    if (changes.email !== undefined) {
      const normalizedEmail = changes.email.toLowerCase();
      const emailOwner = await User.findOne({ email: normalizedEmail, _id: { $ne: parsed.data.id } }).lean();
      if (emailOwner) {
        return NextResponse.json({ message: "Email already in use" }, { status: 409 });
      }
      updatePayload.email = normalizedEmail;
    }
    if (changes.password !== undefined && changes.password.length > 0) {
      updatePayload.passwordHash = await hash(changes.password, 12);
    }
    if (changes.company !== undefined) {
      updatePayload.company = changes.company;
    }
  } else {
    const changes = parsed.data.changes;
    if (changes.name !== undefined) {
      updatePayload.name = changes.name;
    }
    if (changes.isActive !== undefined) {
      updatePayload.isActive = changes.isActive;
    }
    if (changes.email !== undefined) {
      const normalizedEmail = changes.email.toLowerCase();
      const emailOwner = await User.findOne({ email: normalizedEmail, _id: { $ne: parsed.data.id } }).lean();
      if (emailOwner) {
        return NextResponse.json({ message: "Email already in use" }, { status: 409 });
      }
      updatePayload.email = normalizedEmail;
    }
    if (changes.password !== undefined && changes.password.length > 0) {
      updatePayload.passwordHash = await hash(changes.password, 12);
    }
    if (changes.role !== undefined) {
      updatePayload.role = changes.role;
    }
  }

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json({ message: "No fields to update" }, { status: 400 });
  }

  const updated = await User.findByIdAndUpdate(parsed.data.id, { $set: updatePayload }, { new: true }).lean();
  if (!updated) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    row: {
      id: updated._id.toString(),
      name: updated.name,
      email: updated.email,
      role: updated.role,
      company: updated.company || "",
      isActive: Boolean(updated.isActive),
      createdAt: new Date(updated.createdAt).toISOString(),
    },
  });
}

async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return null;
  }
  return {
    id: session.user.id,
    role: session.user.role,
  };
}

function parseScopeFromRequest(request: Request): { success: true; scope: UsersScope } | { success: false; response: NextResponse } {
  const url = new URL(request.url);
  const parsedScope = scopeSchema.safeParse(url.searchParams.get("scope"));
  if (!parsedScope.success) {
    return { success: false, response: NextResponse.json({ message: "Invalid scope" }, { status: 400 }) };
  }
  return { success: true, scope: parsedScope.data };
}
