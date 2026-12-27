'use server';
import { z } from 'zod';
import { db, schema } from '@/db';
import type { ActionState } from '@/components/action-form';

const signup = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  interest: z.enum(['client', 'stylist']),
  source: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,40}$/).nullable().catch(null),
});

export async function joinWaitlist(_: ActionState, fd: FormData): Promise<ActionState> {
  // Hidden from people. Bots that fill in every field are told it worked, and nothing is saved.
  if (fd.get('website')) return { ok: true };
  const parsed = signup.safeParse({ email: fd.get('email'), interest: fd.get('interest'), source: fd.get('source') });
  if (!parsed.success) {
    return { error: parsed.error.issues.some((i) => i.path[0] === 'email') ? 'Please check your email address.' : 'Please choose client or stylist.' };
  }
  try {
    // The answer is the same for an address already on the list, so nobody can check who has signed up.
    await db.insert(schema.waitlist).values(parsed.data).onConflictDoNothing({ target: schema.waitlist.email });
  } catch (e) {
    console.error('waitlist signup failed', e);
    return { error: 'We couldn’t save your email. Please try again.' };
  }
  return { ok: true };
}
