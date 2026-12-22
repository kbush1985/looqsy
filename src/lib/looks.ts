import 'server-only';
import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { db, schema } from '@/db';

// Looks visible to clients: not hidden, and the stylist isn't rejected.
export async function visibleLooks(filter: { styleFamily?: string } = {}) {
  return db.select({ look: schema.looks, producer: schema.producers })
    .from(schema.looks)
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(
      eq(schema.looks.hidden, false),
      ne(schema.producers.verification, 'rejected'),
      filter.styleFamily ? sql`${schema.looks.attributes}->>'styleFamily' = ${filter.styleFamily}` : undefined,
    ))
    .orderBy(desc(schema.looks.createdAt))
    .limit(120);
}

export async function visibleLook(id: string) {
  const [row] = await db.select({ look: schema.looks, producer: schema.producers })
    .from(schema.looks)
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(eq(schema.looks.id, id), eq(schema.looks.hidden, false), ne(schema.producers.verification, 'rejected')));
  return row ?? null;
}

export async function currentSelfie(userId: string) {
  return db.query.selfies.findFirst({
    where: and(eq(schema.selfies.userId, userId), sql`${schema.selfies.deletedAt} is null`),
    orderBy: desc(schema.selfies.createdAt),
  });
}
