import 'server-only';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/db';
import { storage } from '@/lib/storage';

// LOOQ BOOK entries with their try-on, look and stylist, plus signed image URLs.
export async function bookEntries(userId: string, ids?: string[]) {
  const rows = await db.select({ entry: schema.looqbookEntries, tryon: schema.tryons, look: schema.looks, producer: schema.producers })
    .from(schema.looqbookEntries)
    .innerJoin(schema.tryons, eq(schema.looqbookEntries.tryonId, schema.tryons.id))
    .innerJoin(schema.looks, eq(schema.tryons.lookId, schema.looks.id))
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(eq(schema.looqbookEntries.userId, userId), ids ? inArray(schema.looqbookEntries.id, ids) : undefined))
    .orderBy(desc(schema.looqbookEntries.createdAt));
  return Promise.all(rows.map(async (r) => ({
    ...r,
    resultUrl: r.tryon.resultKey ? await storage.signedUrl(r.tryon.resultKey) : null,
    // Empty once the stylist has deleted their account.
    lookUrl: r.look.imageKey ? await storage.signedUrl(r.look.imageKey) : undefined,
  })));
}
