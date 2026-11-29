export const ADMIN_EMAIL = "mydulm773@gmail.com";

export function isAdmin(user: {
  email?: string | null;
  app_metadata?: { role?: string };
} | null) {
  return (
    user?.email?.toLowerCase() === ADMIN_EMAIL &&
    user?.app_metadata?.role === "admin"
  );
}
