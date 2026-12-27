'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';

// For people who email us to leave the list.
export async function removeSignup(fd: FormData) {
  await requireUser(['admin']);
  await db.delete(schema.waitlist).where(eq(schema.waitlist.id, z.uuid().parse(fd.get('id'))));
  revalidatePath('/admin/waitlist');
}
