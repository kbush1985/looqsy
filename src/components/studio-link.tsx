import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';

// Menu link to the studio, for the roles that can open it.
export async function StudioLink() {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, userId), columns: { role: true } });
  return user?.role === 'producer' || user?.role === 'admin' ? <Link href="/studio">Studio</Link> : null;
}
