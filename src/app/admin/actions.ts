'use server';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';

export async function setVerification(fd: FormData) {
  await requireUser(['admin']);
  const id = z.uuid().parse(fd.get('id'));
  const state = z.enum(['self_reported', 'verified', 'rejected']).parse(fd.get('state'));
  await db.update(schema.producers).set({ verification: state }).where(eq(schema.producers.id, id));
  revalidatePath('/admin');
}

export async function setLookHidden(fd: FormData) {
  await requireUser(['admin']);
  const id = z.uuid().parse(fd.get('id'));
  await db.update(schema.looks).set({ hidden: fd.get('hidden') === 'true' }).where(eq(schema.looks.id, id));
  revalidatePath('/admin');
}
