import {
  pgTable, pgEnum, text, uuid, timestamp, integer, smallint, boolean, jsonb, bigserial, uniqueIndex, index,
} from 'drizzle-orm/pg-core';

// Accounts. `id` is the Clerk user id.
export const roleEnum = pgEnum('role', ['client', 'producer', 'admin']);
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email'),
  name: text('name'),
  role: roleEnum('role'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Producers (stylists). Verification state is visible to clients (manuscript ch. 13).
export const verificationEnum = pgEnum('verification', ['self_reported', 'verified', 'rejected']);
export const producers = pgTable('producers', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  slug: text('slug').notNull(),
  displayName: text('display_name').notNull(),
  bio: text('bio'),
  city: text('city').notNull().default('Atlanta, GA'),
  serviceArea: text('service_area'),
  instagram: text('instagram'),
  licenseJurisdiction: text('license_jurisdiction'),
  licenseNumber: text('license_number'),
  verification: verificationEnum('verification').notNull().default('self_reported'),
  // Null until an admin approves the page. Until then the page, its looks and its photos are not public.
  // Separate from `verification`, which is about the license. Read it through isPublic / publicProducer.
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex('producers_user_idx').on(t.userId), uniqueIndex('producers_slug_idx').on(t.slug)]);

export const services = pgTable('services', {
  id: uuid('id').primaryKey().defaultRandom(),
  producerId: uuid('producer_id').notNull().references(() => producers.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  category: text('category'),
  priceCents: integer('price_cents').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  active: boolean('active').notNull().default(true),
}, (t) => [index('services_producer_idx').on(t.producerId)]);

// Weekly bookable windows, in minutes from midnight local (America/New_York for the Atlanta pilot).
export const availability = pgTable('availability', {
  id: uuid('id').primaryKey().defaultRandom(),
  producerId: uuid('producer_id').notNull().references(() => producers.id, { onDelete: 'cascade' }),
  weekday: smallint('weekday').notNull(), // 0 = Sunday
  startMinute: smallint('start_minute').notNull(),
  endMinute: smallint('end_minute').notNull(),
}, (t) => [index('availability_producer_idx').on(t.producerId)]);

// Portfolio looks. In the MVP every look is a Visual Reference DHA (manuscript ch. 27).
export const readinessEnum = pgEnum('dha_readiness', ['visual_reference', 'multi_view', 'verified_3d']);
export type LookAttributes = {
  length?: string; texture?: string; technique?: string; styleFamily?: string; color?: string;
};
export const looks = pgTable('looks', {
  id: uuid('id').primaryKey().defaultRandom(),
  producerId: uuid('producer_id').notNull().references(() => producers.id, { onDelete: 'cascade' }),
  serviceId: uuid('service_id').references(() => services.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  imageKey: text('image_key').notNull(),
  attributes: jsonb('attributes').$type<LookAttributes>().notNull().default({}),
  readiness: readinessEnum('readiness').notNull().default('visual_reference'),
  hidden: boolean('hidden').notNull().default(false),
  // Try-on setup (decisions 10-12): a hair-only reference made from the photo, checked by a person,
  // plus a checked written description. A look can't be tried on with the RunPod model until approved.
  hairRefKey: text('hair_ref_key'),
  hairRefJobId: text('hair_ref_job_id'),
  hairRefApprovedAt: timestamp('hair_ref_approved_at', { withTimezone: true }),
  tryonDescription: text('tryon_description'),
  tryonExtra: text('tryon_extra'),
  tryonTouchup: boolean('tryon_touchup').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index('looks_producer_idx').on(t.producerId)]);

// Client selfies. Consent is recorded before upload; deletion is soft so the audit trail keeps the row, the image is removed.
export const selfies = pgTable('selfies', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  imageKey: text('image_key'),
  consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
  consentText: text('consent_text'), // the exact wording agreed to; null for selfies uploaded before this was saved
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Try-ons double as the generation job queue.
export const tryonStatusEnum = pgEnum('tryon_status', ['queued', 'running', 'succeeded', 'failed']);
export const tryons = pgTable('tryons', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  selfieId: uuid('selfie_id').notNull().references(() => selfies.id, { onDelete: 'cascade' }),
  lookId: uuid('look_id').notNull().references(() => looks.id, { onDelete: 'cascade' }),
  status: tryonStatusEnum('status').notNull().default('queued'),
  attempts: smallint('attempts').notNull().default(0),
  resultKey: text('result_key'),
  provider: text('provider'),
  model: text('model'),
  error: text('error'),
  externalJobId: text('external_job_id'), // queue-based providers (RunPod) only
  rating: smallint('rating'), // -1 thumbs down, 1 thumbs up
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
}, (t) => [index('tryons_status_idx').on(t.status, t.createdAt), index('tryons_user_idx').on(t.userId)]);

export const looqbookEntries = pgTable('looqbook_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tryonId: uuid('tryon_id').notNull().references(() => tryons.id, { onDelete: 'cascade' }),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex('looqbook_user_tryon_idx').on(t.userId, t.tryonId)]);

// Booking requests: stylist confirms, no payment (confirmed 17 Dec 2026).
export const bookingStatusEnum = pgEnum('booking_status', ['requested', 'confirmed', 'declined', 'cancelled', 'completed']);
export const bookings = pgTable('bookings', {
  id: uuid('id').primaryKey().defaultRandom(),
  clientId: text('client_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  producerId: uuid('producer_id').notNull().references(() => producers.id, { onDelete: 'cascade' }),
  serviceId: uuid('service_id').notNull().references(() => services.id),
  looqbookEntryId: uuid('looqbook_entry_id').references(() => looqbookEntries.id, { onDelete: 'set null' }),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  status: bookingStatusEnum('status').notNull().default('requested'),
  clientNote: text('client_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  respondedAt: timestamp('responded_at', { withTimezone: true }),
}, (t) => [index('bookings_producer_idx').on(t.producerId, t.startsAt), index('bookings_client_idx').on(t.clientId)]);

export const outcomes = pgTable('outcomes', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id').notNull().references(() => bookings.id, { onDelete: 'cascade' }),
  imageKey: text('image_key'),
  rating: smallint('rating'), // 1-5
  comment: text('comment'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex('outcomes_booking_idx').on(t.bookingId)]);

// People who left an email on the landing page while LOOQSY is in development. They don't have accounts.
export const waitlist = pgTable('waitlist', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull(), // lower case
  interest: text('interest', { enum: ['client', 'stylist'] }).notNull(),
  source: text('source'), // where they came from: ?from= on the link they opened
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex('waitlist_email_idx').on(t.email)]);

// Funnel instrumentation (manuscript ch. 15).
export const events = pgTable('events', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  userId: text('user_id'),
  name: text('name').notNull(),
  props: jsonb('props').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index('events_name_idx').on(t.name, t.createdAt)]);

// Inference cost ledger (manuscript ch. 14): one row per generation attempt.
export const generationLedger = pgTable('generation_ledger', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  tryonId: uuid('tryon_id').notNull().references(() => tryons.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  succeeded: boolean('succeeded').notNull(),
  costMicros: integer('cost_micros'), // USD millionths, when the provider reports it
  latencyMs: integer('latency_ms'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
