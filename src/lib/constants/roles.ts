export const ROLES = ["admin", "client", "manager", "developer", "designer"] as const;

export type UserRole = (typeof ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Адмін",
  client: "Замовник",
  manager: "Менеджер",
  developer: "Розробник",
  designer: "Дизайнер",
};
