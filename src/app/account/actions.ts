'use server';
import { clerkClient } from '@clerk/nextjs/server';
import { isClerkAPIResponseError } from '@clerk/nextjs/errors';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { deleteAccount } from '@/lib/deletion';
import { sendEmail } from '@/lib/email';
import { personName } from '@/lib/name';
import type { ActionState } from '@/components/action-form';

export async function saveName(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = personName.safeParse(fd.get('name') ?? '');
  if (!name.success) return { error: name.error.issues[0].message };
  await db.update(schema.users).set({ name: name.data }).where(eq(schema.users.id, user.id));
  revalidatePath('/account');
  revalidatePath('/bookings');
  return { ok: true };
}

async function deleteSignIn(userId: string) {
  try {
    await (await clerkClient()).users.deleteUser(userId);
  } catch (e) {
    // Already gone, for example after an earlier try that stopped halfway.
    if (!(isClerkAPIResponseError(e) && e.status === 404)) throw e;
  }
}

export async function deleteMyAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  // An admin's looks and access run the pilot, so a slip here would take it down.
  if (user.role === 'admin') return { error: 'Admin accounts can’t be deleted here.' };
  if (fd.get('confirm') !== 'on') return { error: 'Tick the box to confirm.' };
  try {
    const notices = await deleteAccount(user.id, () => deleteSignIn(user.id));
    after(async () => { for (const n of notices) await sendEmail(n.to, n.subject, n.text); });
    return { ok: true };
  } catch (e) {
    console.error('account deletion failed', e);
    return { error: 'Something went wrong and your account is still open. Please try again.' };
  }
}
