import 'server-only';
import { and, count, eq, inArray, ne } from 'drizzle-orm';
import { db, schema } from '@/db';

// How many times each look has been tried on, for the public count on look photos.
// Every finished try-on counts, including repeats by one person. Failed or unfinished ones don't, and
// neither do the stylist's own, so a stylist can't raise the count on their own work.
// Looks with no try-ons are missing from the map.
export async function triedOnCounts(lookIds: string[]) {
  if (lookIds.length === 0) return new Map<string, number>();
  const rows = await db.select({ lookId: schema.tryons.lookId, n: count() })
    .from(schema.tryons)
    .innerJoin(schema.looks, eq(schema.tryons.lookId, schema.looks.id))
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(
      inArray(schema.tryons.lookId, lookIds),
      eq(schema.tryons.status, 'succeeded'),
      ne(schema.tryons.userId, schema.producers.userId),
    ))
    .groupBy(schema.tryons.lookId);
  return new Map(rows.map((r) => [r.lookId, r.n]));
}
