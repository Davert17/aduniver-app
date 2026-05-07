import type { UserRole } from "@/lib/constants/roles";

const SIMULATOR_VIEW_ROLES = new Set<UserRole>(["admin", "manager", "developer", "designer"]);

export function canViewSimulator(userRole: UserRole) {
  return SIMULATOR_VIEW_ROLES.has(userRole);
}
