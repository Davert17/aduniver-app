import type { UserRole } from "@/lib/constants/roles";

export const TECHNICAL_ROLES = ["admin", "manager", "developer", "designer"] as const;

export type TechnicalRole = (typeof TECHNICAL_ROLES)[number];

export type UsersScope = "customers" | "staff";

export function canManageCustomers(userRole: UserRole) {
  return userRole === "admin" || userRole === "manager";
}

export function canManageStaff(userRole: UserRole) {
  return userRole === "admin";
}

export function canAccessUsersScope(userRole: UserRole, scope: UsersScope) {
  if (scope === "customers") {
    return canManageCustomers(userRole);
  }
  return canManageStaff(userRole);
}
