import type { UserRole } from "@/lib/constants/roles";

export const BILLBOARD_VIEW_ROLES = new Set<UserRole>(["admin", "manager", "developer", "designer"]);
export const BILLBOARD_MANAGE_ROLES = new Set<UserRole>(["admin", "manager"]);

export type BillboardOption = {
  id: string;
  code: string;
  title: string;
  city: string;
  address: string;
  dayPrice: number;
  latitude: number;
  longitude: number;
};

export function canViewBillboards(userRole: UserRole) {
  return BILLBOARD_VIEW_ROLES.has(userRole);
}

export function canManageBillboards(userRole: UserRole) {
  return BILLBOARD_MANAGE_ROLES.has(userRole);
}
