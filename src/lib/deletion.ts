import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, gt, inArray, isNotNull, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { storage } from '@/lib/storage';
import { cancelJob, tryonResultKeys } from '@/lib/jobs';
import { formatWhen } from '@/lib/time';

// Photo and account deletion (manuscript ch. 13). The privacy policy describes exactly what happens
// here, so change src/app/privacy/page.tsx in the same pull request as any change to this file.

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Notice = { to: string | null; subject: string; text: string };

const removeFiles = (keys: (string | null)[]) => Promise.all([...new Set(keys)].filter((k): k is string => !!k).map((k) => storage.remove(k)));

// Stops try-ons that are still being made, so no new preview appears after the person deletes their photos.
// Once a row leaves queued/running, the job code discards any result that still arrives (src/lib/jobs.ts).
async function stopTryons(userId: string) {
  const stopped = await db.update(schema.tryons)
    .set({ status: 'failed', error: 'Photo deleted', finishedAt: new Date() })
    .where(and(eq(schema.tryons.userId, userId), inArray(schema.tryons.status, ['queued', 'running'])))
    .returning({ jobId: schema.tryons.externalJobId });
  await Promise.all(stopped.map((t) => t.jobId && cancelJob(t.jobId)));
}

// Every file with this person in it: selfies, previews (including any left by a retried attempt)
// and photos they shared after an appointment.
async function personalFiles(tx: Tx, userId: string) {
  const [selfies, tryons, outcomes] = await Promise.all([
    tx.query.selfies.findMany({ where: eq(schema.selfies.userId, userId), columns: { imageKey: true } }),
    tx.query.tryons.findMany({ where: eq(schema.tryons.userId, userId), columns: { id: true, attempts: true, resultKey: true } }),
    tx.select({ imageKey: schema.outcomes.imageKey }).from(schema.outcomes)
      .innerJoin(schema.bookings, eq(schema.outcomes.bookingId, schema.bookings.id))
      .where(and(eq(schema.bookings.clientId, userId), isNotNull(schema.outcomes.imageKey))),
  ]);
  return [...selfies.map((s) => s.imageKey), ...tryons.flatMap(tryonResultKeys), ...outcomes.map((o) => o.imageKey)];
}

// Deletes every photo of the person. Rows stay, without images, so funnel counts remain accurate.
// Files go before the rows are committed: if storage fails, the keys are still there for another try.
export async function deletePhotos(userId: string) {
  await stopTryons(userId);
  await db.transaction(async (tx) => {
    const files = await personalFiles(tx, userId);
    await tx.update(schema.selfies).set({ imageKey: null, deletedAt: sql`coalesce(${schema.selfies.deletedAt}, now())` }).where(eq(schema.selfies.userId, userId));
    await tx.update(schema.tryons).set({ resultKey: null }).where(eq(schema.tryons.userId, userId));
    await tx.update(schema.outcomes).set({ imageKey: null }).where(inArray(schema.outcomes.bookingId,
      tx.select({ id: schema.bookings.id }).from(schema.bookings).where(eq(schema.bookings.clientId, userId))));
    await tx.delete(schema.looqbookEntries).where(eq(schema.looqbookEntries.userId, userId));
    await removeFiles(files);
  });
}

const upcoming = () => and(inArray(schema.bookings.status, ['requested', 'confirmed']), gt(schema.bookings.startsAt, new Date()));

// Deletes the account and everything in it. `deleteSignIn` removes the Clerk user; it runs last, inside the
// transaction, so if anything fails the person still has a working account and can try again.
// Returns the emails to send to the other side of each upcoming booking, for after the commit.
export async function deleteAccount(userId: string, deleteSignIn: () => Promise<unknown>): Promise<Notice[]> {
  await stopTryons(userId);
  return db.transaction(async (tx) => {
    const files = await personalFiles(tx, userId);
    const notices: Notice[] = [];

    const asClient = await tx.select({ startsAt: schema.bookings.startsAt, email: schema.users.email })
      .from(schema.bookings)
      .innerJoin(schema.producers, eq(schema.bookings.producerId, schema.producers.id))
      .innerJoin(schema.users, eq(schema.producers.userId, schema.users.id))
      .where(and(eq(schema.bookings.clientId, userId), upcoming()));
    for (const b of asClient) {
      notices.push({ to: b.email, subject: 'A booking was cancelled', text: `The client closed their LOOQSY account, so their booking for ${formatWhen(b.startsAt)} is cancelled.` });
    }

    const producer = await tx.query.producers.findFirst({ where: eq(schema.producers.userId, userId) });
    if (producer) {
      const r = await removeStylist(tx, producer);
      files.push(...r.files);
      notices.push(...r.notices);
    }

    // They may have joined the landing page email list before they had an account.
    const user = await tx.query.users.findFirst({ where: eq(schema.users.id, userId), columns: { email: true } });
    if (user?.email) await tx.delete(schema.waitlist).where(eq(schema.waitlist.email, user.email.toLowerCase()));

    // Activity stays in the funnel counts under a random id that isn't linked to anyone.
    await tx.update(schema.events).set({ userId: `deleted_${randomUUID()}` }).where(eq(schema.events.userId, userId));
    // Cascades to selfies, try-ons, LOOQ BOOK, bookings made as a client and their results.
    await tx.delete(schema.users).where(eq(schema.users.id, userId));
    await removeFiles(files);
    await deleteSignIn();
    return notices;
  });
}

// Removes a stylist's profile, license, hours and portfolio photos. Previews that clients already made
// are pictures of those clients, so they stay with them: what they point to is kept as an empty
// "Former stylist" record owned by a placeholder user, and hidden everywhere ('rejected').
async function removeStylist(tx: Tx, p: typeof schema.producers.$inferSelect) {
  const looks = await tx.query.looks.findMany({ where: eq(schema.looks.producerId, p.id), columns: { imageKey: true, hairRefKey: true } });
  const files = looks.flatMap((l) => [l.imageKey, l.hairRefKey]);

  const cancelled = await tx.select({ id: schema.bookings.id, startsAt: schema.bookings.startsAt, email: schema.users.email })
    .from(schema.bookings).innerJoin(schema.users, eq(schema.bookings.clientId, schema.users.id))
    .where(and(eq(schema.bookings.producerId, p.id), upcoming()));
  if (cancelled.length) {
    await tx.update(schema.bookings).set({ status: 'cancelled' }).where(inArray(schema.bookings.id, cancelled.map((b) => b.id)));
  }
  const notices = cancelled.map((b) => ({
    to: b.email, subject: 'Your booking was cancelled',
    text: `${p.displayName} has left LOOQSY, so your booking for ${formatWhen(b.startsAt)} is cancelled. You can find another stylist on LOOQSY.`,
  }));

  const placeholder = `deleted_${randomUUID()}`;
  await tx.insert(schema.users).values({ id: placeholder });
  await tx.update(schema.producers).set({
    userId: placeholder, slug: placeholder.replace('_', '-'), displayName: 'Former stylist', verification: 'rejected', approvedAt: null,
    bio: null, serviceArea: null, instagram: null, licenseJurisdiction: null, licenseNumber: null,
  }).where(eq(schema.producers.id, p.id));
  await tx.delete(schema.availability).where(eq(schema.availability.producerId, p.id));
  // Looks nobody tried and services nobody booked have no client history to protect.
  await tx.delete(schema.looks).where(and(eq(schema.looks.producerId, p.id),
    sql`not exists (select 1 from ${schema.tryons} where ${schema.tryons.lookId} = ${schema.looks.id})`));
  await tx.update(schema.looks).set({
    hidden: true, imageKey: '', hairRefKey: null, hairRefJobId: null, hairRefApprovedAt: null, tryonDescription: null, tryonExtra: null,
  }).where(eq(schema.looks.producerId, p.id));
  await tx.delete(schema.services).where(and(eq(schema.services.producerId, p.id),
    sql`not exists (select 1 from ${schema.bookings} where ${schema.bookings.serviceId} = ${schema.services.id})`));
  await tx.update(schema.services).set({ active: false, description: null }).where(eq(schema.services.producerId, p.id));
  return { files, notices };
}
