import 'server-only';
import { and, eq, isNotNull, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { slugify } from '@/lib/format';

type Producer = typeof schema.producers.$inferSelect;

// Clients can see a stylist only once an admin has approved the page and hasn't rejected it since.
// Same rule twice: one for loaded rows, one for queries.
export const isPublic = (p: Pick<Producer, 'approvedAt' | 'verification'>) => p.approvedAt != null && p.verification !== 'rejected';
export const publicProducer = and(isNotNull(schema.producers.approvedAt), ne(schema.producers.verification, 'rejected'));

// The stylist and admins can open a page that isn't public yet, to check it.
export const canPreview = (p: Pick<Producer, 'userId'>, user: { id: string; role: string | null } | null) =>
  !!user && (user.id === p.userId || user.role === 'admin');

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
