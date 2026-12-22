import 'server-only';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { canPreview, isPublic, publicProducer } from '@/lib/producers';

// Looks visible to clients: not hidden, and the stylist's page is approved.
export async function visibleLooks(filter: { styleFamily?: string } = {}) {
  return db.select({ look: schema.looks, producer: schema.producers })
    .from(schema.looks)
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(
      eq(schema.looks.hidden, false),
      publicProducer,
      filter.styleFamily ? sql`${schema.looks.attributes}->>'styleFamily' = ${filter.styleFamily}` : undefined,
    ))
    .orderBy(desc(schema.looks.createdAt))
    .limit(120);
}

export async function visibleLook(id: string) {
  const [row] = await db.select({ look: schema.looks, producer: schema.producers })
    .from(schema.looks)
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(eq(schema.looks.id, id), eq(schema.looks.hidden, false), publicProducer));
  return row ?? null;
}

// For the look page: also lets the stylist and admins see a look that isn't public yet.
export async function lookForViewer(id: string, user: { id: string; role: string | null } | null) {
  const [row] = await db.select({ look: schema.looks, producer: schema.producers })
    .from(schema.looks)
    .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
    .where(and(eq(schema.looks.id, id), eq(schema.looks.hidden, false)));
  if (!row) return null;
  const live = isPublic(row.producer);
  return live || canPreview(row.producer, user) ? { ...row, live } : null;
}

export async function currentSelfie(userId: string) {
  return db.query.selfies.findFirst({
    where: and(eq(schema.selfies.userId, userId), sql`${schema.selfies.deletedAt} is null`),
    orderBy: desc(schema.selfies.createdAt),
  });
}
