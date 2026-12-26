'use server';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { deletePhotos } from '@/lib/deletion';
import { track } from '@/lib/events';

export async function removeFromBook(fd: FormData) {
  const user = await requireUser();
  const id = z.uuid().parse(fd.get('removeId'));
  const [row] = await db.delete(schema.looqbookEntries)
    .where(and(eq(schema.looqbookEntries.id, id), eq(schema.looqbookEntries.userId, user.id))).returning();
  if (row) await track('looqbook_removed', user.id, { tryonId: row.tryonId });
  revalidatePath('/book');
}

// Deletes every photo of the person, including ones they shared after an appointment.
export async function deleteMyImages() {
  const user = await requireUser();
  await deletePhotos(user.id);
  revalidatePath('/book');
  revalidatePath('/account');
}
