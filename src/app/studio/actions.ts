'use server';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, schema } from '@/db';
import { adminEmails, requireUser } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { appUrl } from '@/lib/url';
import { getProducerForUser, requireProducerFor, uniqueSlug } from '@/lib/producers';
import { setLookService, setServiceLooks } from '@/lib/look-services';
import { readImage } from '@/lib/images';
import { storage } from '@/lib/storage';
import { labelToMinutes, LOOK_ATTRIBUTES } from '@/lib/format';
import type { ActionState } from '@/components/action-form';

const opt = z.string().trim().max(500).optional().transform((v) => v || null);

async function producerUser() {
  return requireUser(['producer', 'admin']);
}
function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? 'Please check the form.' };
  if (e instanceof Error && !('digest' in e)) return { error: e.message };
  throw e; // redirects and framework errors
}
const done = (): ActionState => { revalidatePath('/studio'); return { ok: true }; };

// The page isn't public until an admin approves it, so tell them there is one to look at.
async function notifyAdminsOfNewStylist(p: typeof schema.producers.$inferSelect, email: string | null) {
  const url = await appUrl();
  const text = [
    `${p.displayName} joined LOOQSY as a stylist. Their page is hidden until you approve it.`,
    [`Email: ${email ?? 'not given'}`, `Where they work: ${p.serviceArea ?? 'not given'}`, `Instagram: ${p.instagram ?? 'not given'}`,
      `License: ${[p.licenseJurisdiction, p.licenseNumber].filter(Boolean).join(' ') || 'not given'}`].join('\n'),
    'They have only just made their profile, so their looks may not be there yet.',
    `See their page: ${url}/s/${p.slug}\nApprove or reject: ${url}/admin#stylists`,
  ].join('\n\n');
  await Promise.all(adminEmails().map((to) => sendEmail(to, `New stylist: ${p.displayName}`, text)));
}

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Add your name or business name.').max(80),
  bio: opt, serviceArea: opt, instagram: opt, licenseJurisdiction: opt, licenseNumber: opt,
});

export async function saveProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await producerUser();
    const data = profileSchema.parse(Object.fromEntries(fd));
    const existing = await getProducerForUser(user.id);
    if (existing) {
      // Changing license details resets verification to self-reported until an admin re-checks.
      const licenseChanged = existing.licenseNumber !== data.licenseNumber || existing.licenseJurisdiction !== data.licenseJurisdiction;
      await db.update(schema.producers).set({
        ...data,
        slug: existing.displayName === data.displayName ? existing.slug : await uniqueSlug(data.displayName, existing.id),
        ...(licenseChanged && existing.verification === 'verified' ? { verification: 'self_reported' as const } : {}),
      }).where(eq(schema.producers.id, existing.id));
    } else {
      const [p] = await db.insert(schema.producers).values({ ...data, userId: user.id, slug: await uniqueSlug(data.displayName) }).returning();
      await notifyAdminsOfNewStylist(p, user.email);
    }
    return done();
  } catch (e) { return fail(e); }
}

const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Name the service.').max(80),
  description: opt,
  category: z.enum(LOOK_ATTRIBUTES.styleFamily).optional(),
  price: z.coerce.number().min(0, 'Price can’t be negative.').max(10000),
  durationMinutes: z.coerce.number().int().min(15, 'Duration must be at least 15 minutes.').max(12 * 60),
});

export async function addService(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await producerUser();
    const p = await requireProducerFor(user.id);
    const d = serviceSchema.parse(Object.fromEntries([...fd].filter(([, v]) => v !== '')));
    await db.insert(schema.services).values({
      producerId: p.id, name: d.name, description: d.description, category: d.category ?? null,
      priceCents: Math.round(d.price * 100), durationMinutes: d.durationMinutes,
    });
    return done();
  } catch (e) { return fail(e); }
}

export async function toggleService(fd: FormData) {
  const user = await producerUser();
  const p = await requireProducerFor(user.id);
  const id = z.uuid().parse(fd.get('id'));
  const s = await db.query.services.findFirst({ where: and(eq(schema.services.id, id), eq(schema.services.producerId, p.id)) });
  if (s) await db.update(schema.services).set({ active: !s.active }).where(eq(schema.services.id, id));
  revalidatePath('/studio');
}

const windowSchema = z.object({
  weekday: z.coerce.number().int().min(0).max(6),
  start: z.string(), end: z.string(),
});

export async function addAvailability(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await producerUser();
    const p = await requireProducerFor(user.id);
    const d = windowSchema.parse(Object.fromEntries(fd));
    const startMinute = labelToMinutes(d.start), endMinute = labelToMinutes(d.end);
    if (endMinute <= startMinute) return { error: 'End time must be after start time.' };
    await db.insert(schema.availability).values({ producerId: p.id, weekday: d.weekday, startMinute, endMinute });
    return done();
  } catch (e) { return fail(e); }
}

export async function removeAvailability(fd: FormData) {
  const user = await producerUser();
  const p = await requireProducerFor(user.id);
  const id = z.uuid().parse(fd.get('id'));
  await db.delete(schema.availability).where(and(eq(schema.availability.id, id), eq(schema.availability.producerId, p.id)));
  revalidatePath('/studio');
}

const lookSchema = z.object({
  title: z.string().trim().min(2, 'Give the look a name.').max(80),
  serviceId: z.uuid().optional(),
  styleFamily: z.enum(LOOK_ATTRIBUTES.styleFamily).optional(),
  length: z.enum(LOOK_ATTRIBUTES.length).optional(),
  texture: z.enum(LOOK_ATTRIBUTES.texture).optional(),
  technique: z.string().trim().max(80).optional(),
  color: z.string().trim().max(40).optional(),
  rights: z.literal('on', { error: 'Confirm that this is your own work and you have the client’s permission to show it.' }),
});

export async function addLook(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await producerUser();
    const p = await requireProducerFor(user.id);
    const fields = Object.fromEntries([...fd].filter(([k, v]) => k !== 'photo' && v !== ''));
    const d = lookSchema.parse(fields);
    if (d.serviceId) {
      const s = await db.query.services.findFirst({ where: and(eq(schema.services.id, d.serviceId), eq(schema.services.producerId, p.id)) });
      if (!s) return { error: 'Pick one of your own services.' };
    }
    const img = await readImage(fd.get('photo'));
    const imageKey = await storage.put('looks', img.body, img.contentType);
    await db.insert(schema.looks).values({
      producerId: p.id, title: d.title, serviceId: d.serviceId ?? null, imageKey,
      attributes: { styleFamily: d.styleFamily, length: d.length, texture: d.texture, technique: d.technique, color: d.color },
    });
    return done();
  } catch (e) { return fail(e); }
}

export async function saveLookService(lookId: string, serviceId: string | null): Promise<ActionState> {
  try {
    const user = await producerUser();
    const p = await requireProducerFor(user.id);
    await setLookService(p.id, z.uuid().parse(lookId), z.uuid().nullable().parse(serviceId));
    return done();
  } catch (e) { return fail(e); }
}

export async function saveServiceLooks(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await producerUser();
    const p = await requireProducerFor(user.id);
    await setServiceLooks(p.id, z.uuid().parse(fd.get('serviceId')), z.array(z.uuid()).parse(fd.getAll('lookId')));
    return done();
  } catch (e) { return fail(e); }
}

export async function deleteLook(fd: FormData) {
  const user = await producerUser();
  const p = await requireProducerFor(user.id);
  const id = z.uuid().parse(fd.get('id'));
  const look = await db.query.looks.findFirst({ where: and(eq(schema.looks.id, id), eq(schema.looks.producerId, p.id)) });
  if (!look) return;
  // Looks that clients already tried on are hidden rather than deleted, so their LOOQ BOOK history keeps its reference.
  const used = await db.query.tryons.findFirst({ where: eq(schema.tryons.lookId, id) });
  if (used) await db.update(schema.looks).set({ hidden: true }).where(eq(schema.looks.id, id));
  else { await db.delete(schema.looks).where(eq(schema.looks.id, id)); await storage.remove(look.imageKey); if (look.hairRefKey) await storage.remove(look.hairRefKey); }
  revalidatePath('/studio');
}
