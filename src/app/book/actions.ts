'use server';
import { and, eq, isNotNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { track } from '@/lib/events';

export async function removeFromBook(fd: FormData) {
  const user = await requireUser();
  const id = z.uuid().parse(fd.get('removeId'));
  const [row] = await db.delete(schema.looqbookEntries)
    .where(and(eq(schema.looqbookEntries.id, id), eq(schema.looqbookEntries.userId, user.id))).returning();
  if (row) await track('looqbook_removed', user.id, { tryonId: row.tryonId });
  revalidatePath('/book');
}

// Deletes the person's photos and every generated result image (manuscript ch. 13: clear deletion controls).
// Rows stay, without images, so funnel counts remain accurate.
export async function deleteMyImages() {
  const user = await requireUser();
  const selfies = await db.query.selfies.findMany({ where: and(eq(schema.selfies.userId, user.id), isNotNull(schema.selfies.imageKey)) });
  const results = await db.query.tryons.findMany({ where: and(eq(schema.tryons.userId, user.id), isNotNull(schema.tryons.resultKey)) });
  await Promise.all([...selfies.map((s) => storage.remove(s.imageKey!)), ...results.map((t) => storage.remove(t.resultKey!))]);
  await db.update(schema.selfies).set({ imageKey: null, deletedAt: new Date() }).where(eq(schema.selfies.userId, user.id));
  await db.update(schema.tryons).set({ resultKey: null }).where(eq(schema.tryons.userId, user.id));
  await db.delete(schema.looqbookEntries).where(eq(schema.looqbookEntries.userId, user.id));
  revalidatePath('/book');
}
