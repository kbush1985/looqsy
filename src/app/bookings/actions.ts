'use server';
import { and, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { isPublic, requireProducerFor } from '@/lib/producers';
import { openSlots } from '@/lib/booking';
import { sendEmail } from '@/lib/email';
import { track } from '@/lib/events';
import { readImage } from '@/lib/images';
import { personName } from '@/lib/name';
import { storage } from '@/lib/storage';
import { formatWhen } from '@/lib/time';
import { appUrl } from '@/lib/url';
import type { ActionState } from '@/components/action-form';

const requestSchema = z.object({
  entryId: z.uuid(), serviceId: z.uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startsAt: z.string().min(1, 'Pick a time.'),
  name: personName,
  note: z.string().trim().max(1000).optional(),
});

// Client requests a booking with a saved LOOQ attached. The stylist confirms; no payment (confirmed 17 Dec 2026).
export async function requestBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  let bookingId: string;
  try {
    const user = await requireUser();
    const d = requestSchema.parse(Object.fromEntries(fd));
    const [row] = await db.select({ entry: schema.looqbookEntries, look: schema.looks, producer: schema.producers })
      .from(schema.looqbookEntries)
      .innerJoin(schema.tryons, eq(schema.looqbookEntries.tryonId, schema.tryons.id))
      .innerJoin(schema.looks, eq(schema.tryons.lookId, schema.looks.id))
      .innerJoin(schema.producers, eq(schema.looks.producerId, schema.producers.id))
      .where(and(eq(schema.looqbookEntries.id, d.entryId), eq(schema.looqbookEntries.userId, user.id)));
    if (!row || !isPublic(row.producer)) return { error: 'This look can no longer be booked.' };
    if (row.producer.userId === user.id) return { error: 'You can’t book yourself.' };
    const service = await db.query.services.findFirst({
      where: and(eq(schema.services.id, d.serviceId), eq(schema.services.producerId, row.producer.id), eq(schema.services.active, true)),
    });
    if (!service) return { error: 'Pick one of this stylist’s services.' };
    const slots = await openSlots(row.producer.id, service.durationMinutes, d.date);
    const start = slots.find((s) => s.toISOString() === d.startsAt);
    if (!start) return { error: 'That time was just taken. Please pick another.' };
    const [b] = await db.insert(schema.bookings).values({
      clientId: user.id, producerId: row.producer.id, serviceId: service.id, looqbookEntryId: row.entry.id,
      startsAt: start, clientNote: d.note || null,
    }).returning();
    bookingId = b.id;
    if (d.name !== user.name) await db.update(schema.users).set({ name: d.name }).where(eq(schema.users.id, user.id));
    await track('booking_requested', user.id, { bookingId: b.id, producerId: row.producer.id, lookId: row.look.id, tryonId: row.entry.tryonId });
    const stylist = await db.query.users.findFirst({ where: eq(schema.users.id, row.producer.userId) });
    await sendEmail(stylist?.email, `New booking request: ${row.look.title}`,
      `${d.name} requested ${service.name} on ${formatWhen(start)} and attached the look they tried on.\n\nReview it: ${await appUrl()}/bookings`);
  } catch (e) {
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? 'Please check the form.' };
    if (e instanceof Error && !('digest' in e)) return { error: e.message };
    throw e;
  }
  redirect(`/bookings?requested=${bookingId}`);
}

async function stylistBooking(fd: FormData) {
  const user = await requireUser(['producer', 'admin']);
  const p = await requireProducerFor(user.id);
  const id = z.uuid().parse(fd.get('id'));
  const b = await db.query.bookings.findFirst({ where: and(eq(schema.bookings.id, id), eq(schema.bookings.producerId, p.id)) });
  if (!b) throw new Error('Not found');
  return { p, b };
}

export async function respondToBooking(fd: FormData) {
  const { p, b } = await stylistBooking(fd);
  const decision = z.enum(['confirmed', 'declined']).parse(fd.get('decision'));
  if (b.status !== 'requested') return;
  await db.update(schema.bookings).set({ status: decision, respondedAt: new Date() }).where(eq(schema.bookings.id, b.id));
  await track(decision === 'confirmed' ? 'booking_confirmed' : 'booking_declined', p.userId, { bookingId: b.id });
  const client = await db.query.users.findFirst({ where: eq(schema.users.id, b.clientId) });
  await sendEmail(client?.email,
    decision === 'confirmed' ? `${p.displayName} confirmed your booking` : `${p.displayName} can’t take your booking`,
    decision === 'confirmed'
      ? `You're booked for ${formatWhen(b.startsAt)}. Details: ${await appUrl()}/bookings`
      : `${p.displayName} can't do ${formatWhen(b.startsAt)}. You can request another time or another stylist: ${await appUrl()}/book`);
  revalidatePath('/bookings');
  revalidatePath('/studio');
}

export async function markCompleted(fd: FormData) {
  const { p, b } = await stylistBooking(fd);
  if (b.status !== 'confirmed' || b.startsAt > new Date()) return;
  await db.update(schema.bookings).set({ status: 'completed' }).where(eq(schema.bookings.id, b.id));
  await track('booking_completed', p.userId, { bookingId: b.id });
  const client = await db.query.users.findFirst({ where: eq(schema.users.id, b.clientId) });
  await sendEmail(client?.email, `How did your look with ${p.displayName} turn out?`,
    `Share a photo of your finished look and a quick rating: ${await appUrl()}/bookings`);
  revalidatePath('/bookings');
  revalidatePath('/studio');
}

export async function cancelBooking(fd: FormData) {
  const user = await requireUser();
  const id = z.uuid().parse(fd.get('id'));
  const b = await db.query.bookings.findFirst({ where: and(eq(schema.bookings.id, id), eq(schema.bookings.clientId, user.id)) });
  if (!b || (b.status !== 'requested' && b.status !== 'confirmed')) return;
  await db.update(schema.bookings).set({ status: 'cancelled' }).where(eq(schema.bookings.id, b.id));
  const p = await db.query.producers.findFirst({ where: eq(schema.producers.id, b.producerId) });
  const stylist = p && await db.query.users.findFirst({ where: eq(schema.users.id, p.userId) });
  await sendEmail(stylist?.email, 'A booking was cancelled', `${user.name ?? 'The client'} cancelled their booking for ${formatWhen(b.startsAt)}.`);
  revalidatePath('/bookings');
}

const outcomeSchema = z.object({
  id: z.uuid(),
  rating: z.coerce.number().int().min(1, 'Pick a rating.').max(5),
  comment: z.string().trim().max(1000).optional(),
});

// After the appointment the client shares the real result (manuscript ch. 03 step 7: Outcome).
export async function submitOutcome(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const d = outcomeSchema.parse(Object.fromEntries([...fd].filter(([k, v]) => k !== 'photo' && v !== '')));
    const b = await db.query.bookings.findFirst({ where: and(eq(schema.bookings.id, d.id), eq(schema.bookings.clientId, user.id)) });
    if (!b || !(b.status === 'completed' || (b.status === 'confirmed' && b.startsAt <= new Date()))) return { error: 'You can share a result after your appointment.' };
    const photo = fd.get('photo');
    let imageKey: string | null = null;
    if (photo instanceof File && photo.size > 0) {
      const img = await readImage(photo);
      imageKey = await storage.put('outcomes', img.body, img.contentType);
    }
    const [row] = await db.insert(schema.outcomes).values({ bookingId: b.id, imageKey, rating: d.rating, comment: d.comment || null })
      .onConflictDoNothing().returning();
    if (!row && imageKey) await storage.remove(imageKey);
    if (!row) return { error: 'You already shared a result for this booking.' };
    if (b.status === 'confirmed') await db.update(schema.bookings).set({ status: 'completed' }).where(eq(schema.bookings.id, b.id));
    await track('outcome_submitted', user.id, { bookingId: b.id, rating: d.rating, hasPhoto: !!imageKey });
    revalidatePath('/bookings');
    return { ok: true };
  } catch (e) {
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? 'Please check the form.' };
    if (e instanceof Error && !('digest' in e)) return { error: e.message };
    throw e;
  }
}
