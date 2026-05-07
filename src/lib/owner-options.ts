import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";

export type OwnerOption = {
  email: string;
  label: string;
};

export type OwnerUserOption = {
  id: string;
  email: string;
  label: string;
};

export async function getClientOwnerOptions() {
  await connectToDatabase();
  const users = await User.find({ role: "client", isActive: true })
    .sort({ name: 1, email: 1 })
    .select({ email: 1, name: 1, company: 1 })
    .lean();

  return users.map((user) => ({
    email: user.email,
    label: user.company ? `${user.name} (${user.company}) · ${user.email}` : `${user.name} · ${user.email}`,
  }));
}

export async function getClientOwnerUserOptions() {
  await connectToDatabase();
  const users = await User.find({ role: "client", isActive: true })
    .sort({ name: 1, email: 1 })
    .select({ _id: 1, email: 1, name: 1, company: 1 })
    .lean();

  return users.map((user) => ({
    id: user._id.toString(),
    email: user.email,
    label: user.company ? `${user.name} (${user.company}) · ${user.email}` : `${user.name} · ${user.email}`,
  }));
}
