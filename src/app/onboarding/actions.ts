'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db, schema } from '@/db';
import { getAppUser, isAdminEmail } from '@/lib/auth';

// A user picks client or producer once. Admin is granted only through ADMIN_EMAILS.
export async function chooseRole(formData: FormData) {
  const user = await getAppUser();
  if (!user) redirect('/sign-in');
  if (user.role) redirect(home(user.role));
  const choice = formData.get('role');
  if (choice !== 'client' && choice !== 'producer') throw new Error('Invalid role');
  const role = isAdminEmail(user.email) ? 'admin' : choice;
  await db.update(schema.users).set({ role }).where(eq(schema.users.id, user.id));
  revalidatePath('/', 'layout'); // the menu depends on the role
  redirect(home(role));
}

function home(role: string) {
  return role === 'producer' ? '/studio' : role === 'admin' ? '/admin' : '/looks';
}
