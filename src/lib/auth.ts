import 'server-only';
import { auth, currentUser } from '@clerk/nextjs/server';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db, schema } from '@/db';

export type Role = 'client' | 'producer' | 'admin';

// Returns the app user row for the signed-in Clerk user, creating it on first visit.
export async function getAppUser() {
  const { userId } = await auth();
  if (!userId) return null;
  const existing = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
  if (existing) return existing;
  const cu = await currentUser();
  const [row] = await db.insert(schema.users).values({
    id: userId,
    email: cu?.primaryEmailAddress?.emailAddress ?? null,
    name: [cu?.firstName, cu?.lastName].filter(Boolean).join(' ') || null,
  }).onConflictDoNothing().returning();
  return row ?? (await db.query.users.findFirst({ where: eq(schema.users.id, userId) }))!;
}

// Use in server components and actions. Redirects instead of rendering for the wrong role.
export async function requireUser(roles?: Role[]) {
  const user = await getAppUser();
  if (!user) redirect('/sign-in');
  if (!user.role) redirect('/onboarding');
  if (roles && !roles.includes(user.role)) redirect('/');
  return user as typeof user & { role: Role };
}

// Admins are named by email in ADMIN_EMAILS (comma separated); nobody can self-select admin.
export const adminEmails = () => (process.env.ADMIN_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
export function isAdminEmail(email: string | null | undefined) {
  return !!email && adminEmails().includes(email.toLowerCase());
}
