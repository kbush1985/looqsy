import 'server-only';
import { and, eq, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { slugify } from '@/lib/format';

export async function getProducerForUser(userId: string) {
  return db.query.producers.findFirst({ where: eq(schema.producers.userId, userId) });
}

export async function requireProducerFor(userId: string) {
  const p = await getProducerForUser(userId);
  if (!p) throw new Error('Create your stylist profile first.');
  return p;
}

export async function uniqueSlug(name: string, exceptId?: string) {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const clash = await db.query.producers.findFirst({
      where: exceptId ? and(eq(schema.producers.slug, candidate), ne(schema.producers.id, exceptId)) : eq(schema.producers.slug, candidate),
    });
    if (!clash) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}
