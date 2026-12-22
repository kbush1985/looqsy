'use server';
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { appUrl } from '@/lib/url';

// Makes a stylist's page public, or takes it down. Approving a page says nothing about the license.
export async function setPageApproved(fd: FormData) {
  await requireUser(['admin']);
  const id = z.uuid().parse(fd.get('id'));
  if (fd.get('approve') !== 'true') {
    await db.update(schema.producers).set({ approvedAt: null, verification: 'rejected' }).where(eq(schema.producers.id, id));
    revalidatePath('/admin');
    return;
  }
  // Only a page that isn't public yet matches, so a double click can't send the email twice.
  const [p] = await db.update(schema.producers)
    .set({ approvedAt: new Date(), verification: sql`case when ${schema.producers.verification} = 'rejected' then 'self_reported' else ${schema.producers.verification} end` })
    .where(and(eq(schema.producers.id, id), or(isNull(schema.producers.approvedAt), eq(schema.producers.verification, 'rejected'))))
    .returning();
  if (p) {
    const stylist = await db.query.users.findFirst({ where: eq(schema.users.id, p.userId) });
    const url = await appUrl();
    await sendEmail(stylist?.email, 'Your LOOQSY page is live',
      `Hi ${p.displayName},\n\nYour page is approved and clients can see it: ${url}/s/${p.slug}\n\nWe prepare each look for try-on by hand, so some may not be ready to try yet. Your link and QR code are in your studio: ${url}/studio`);
  }
  revalidatePath('/admin');
}

// License check only. Changing it never makes a page public or takes one down.
export async function setVerification(fd: FormData) {
  await requireUser(['admin']);
  const id = z.uuid().parse(fd.get('id'));
  const state = z.enum(['self_reported', 'verified']).parse(fd.get('state'));
  await db.update(schema.producers).set({ verification: state }).where(and(eq(schema.producers.id, id), ne(schema.producers.verification, 'rejected')));
  revalidatePath('/admin');
}

export async function setLookHidden(fd: FormData) {
  await requireUser(['admin']);
  const id = z.uuid().parse(fd.get('id'));
  await db.update(schema.looks).set({ hidden: fd.get('hidden') === 'true' }).where(eq(schema.looks.id, id));
  revalidatePath('/admin');
}
