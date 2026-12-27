// Smoke test for photo deletion, account deletion and metadata stripping. Uses a throwaway local database.
// Run: npx tsx --conditions=react-server --env-file=.env scripts/smoke-deletion.mts
import assert from 'node:assert/strict';
import { eq, like } from 'drizzle-orm';
import sharp from 'sharp';
import { db, schema as s } from '../src/db/index.ts';
import { storage } from '../src/lib/storage/index.ts';
import { deleteAccount, deletePhotos } from '../src/lib/deletion.ts';
import { stripMetadata } from '../src/lib/images.ts';
import { runQueue, syncTryon } from '../src/lib/jobs.ts';

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? '') || process.env.STORAGE_DRIVER === 's3') {
  throw new Error('This test deletes accounts: run it only against a local database and local storage.');
}
const run = `smoke${Date.now()}`;
const jpg = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#a52' } }).jpeg().toBuffer();
const exists = (key: string) => storage.get(key).then(() => true, () => false);
const put = (f: 'selfies' | 'looks' | 'results' | 'outcomes') => storage.put(f, jpg, 'image/jpeg');
const day = 86_400_000;

async function stylist(name: string) {
  const id = `${run}_${name}`;
  await db.insert(s.users).values({ id, role: 'producer', email: `${id}@test.local` });
  const [p] = await db.insert(s.producers).values({ userId: id, slug: id, displayName: name, licenseNumber: '123', bio: 'bio' }).returning();
  const [service, unusedService] = await db.insert(s.services).values(['Braids', 'Unused'].map((n) => ({ producerId: p.id, name: n, priceCents: 1, durationMinutes: 60 }))).returning();
  const [look, unusedLook] = await db.insert(s.looks).values([
    { producerId: p.id, title: 'Tried', imageKey: await put('looks'), hairRefKey: await put('looks') },
    { producerId: p.id, title: 'Unused', imageKey: await put('looks') },
  ]).returning();
  await db.insert(s.availability).values({ producerId: p.id, weekday: 1, startMinute: 0, endMinute: 60 });
  return { id, p, service, unusedService, look, unusedLook };
}
async function client(name: string, st: Awaited<ReturnType<typeof stylist>>) {
  const id = `${run}_${name}`;
  await db.insert(s.users).values({ id, role: 'client', email: `${id}@test.local` });
  const [selfie] = await db.insert(s.selfies).values({ userId: id, imageKey: await put('selfies'), consentAt: new Date() }).returning();
  const [t] = await db.insert(s.tryons).values({ userId: id, selfieId: selfie.id, lookId: st.look.id, status: 'succeeded', resultKey: await put('results') }).returning();
  const [entry] = await db.insert(s.looqbookEntries).values({ userId: id, tryonId: t.id }).returning();
  const [past, next] = await db.insert(s.bookings).values([-day, day].map((d) => ({
    clientId: id, producerId: st.p.id, serviceId: st.service.id, looqbookEntryId: entry.id,
    startsAt: new Date(Date.now() + d), status: d < 0 ? 'completed' as const : 'confirmed' as const,
  }))).returning();
  const [outcome] = await db.insert(s.outcomes).values({ bookingId: past.id, imageKey: await put('outcomes'), rating: 5 }).returning();
  await db.insert(s.events).values({ userId: id, name: 'looqbook_saved', props: { tryonId: t.id } });
  return { id, t, next, past, outcome, files: [selfie.imageKey!, t.resultKey!, outcome.imageKey!] };
}
const user = (id: string) => db.query.users.findFirst({ where: eq(s.users.id, id) });

// Metadata: GPS, camera and time go; rotation is applied to the pixels first.
const tagged = await sharp(jpg).withExif({ IFD0: { Make: 'TestCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '33/1 44/1 0/1' } }).withMetadata({ orientation: 6 }).toBuffer();
assert.ok((await sharp(tagged).metadata()).exif, 'test photo should start with EXIF');
for (const type of ['jpeg', 'png', 'webp'] as const) {
  const src = await sharp(tagged).keepMetadata().toFormat(type).toBuffer();
  const m = await sharp(await stripMetadata(src, `image/${type}`)).metadata();
  assert.equal(m.format, type);
  assert.ok(!m.exif && !m.xmp && !m.iptc && !m.orientation, `${type} keeps no metadata`);
  assert.deepEqual([m.width, m.height], [20, 40], `${type} is upright`);
}
await assert.rejects(stripMetadata(Buffer.from([0xff, 0xd8, 1, 2]), 'image/jpeg'), /couldn't read/);
console.log('ok metadata');

// Photo deletion: every image goes, including result photos and other people's stay.
const st = await stylist('stylist');
const [a, b] = [await client('a', st), await client('b', st)];
await deletePhotos(a.id);
for (const f of a.files) assert.equal(await exists(f), false, f);
for (const f of b.files) assert.equal(await exists(f), true, f);
const o = await db.query.outcomes.findFirst({ where: eq(s.outcomes.id, a.outcome.id) });
assert.deepEqual([o?.imageKey, o?.rating], [null, 5]);
assert.ok(await user(a.id));
console.log('ok photos');

// A try-on still being made when the photos are deleted leaves nothing behind.
const [selfie] = await db.insert(s.selfies).values({ userId: a.id, imageKey: await put('selfies'), consentAt: new Date() }).returning();
const [live] = await db.insert(s.tryons).values({ userId: a.id, selfieId: selfie.id, lookId: st.look.id }).returning();
const working = runQueue(1_000); // the mock provider takes 1.5 s
await new Promise((r) => setTimeout(r, 700));
assert.equal((await db.query.tryons.findFirst({ where: eq(s.tryons.id, live.id) }))?.status, 'running');
await deletePhotos(a.id);
await working;
const after = await db.query.tryons.findFirst({ where: eq(s.tryons.id, live.id) });
assert.deepEqual([after?.status, after?.resultKey], ['failed', null]);
// Same for a result the RunPod worker uploads late, straight to storage.
const { mkdir, writeFile } = await import('node:fs/promises');
await mkdir('.data/uploads/results', { recursive: true });
for (const id of [live.id, crypto.randomUUID()]) { // photos deleted; account (and row) deleted
  await writeFile(`.data/uploads/results/${id}-1.png`, jpg);
  await syncTryon(id);
  assert.equal(await exists(`results/${id}-1.png`), false);
}
console.log('ok in-flight');

// If removing the sign-in fails, the account is still there to try again.
await assert.rejects(deleteAccount(b.id, async () => { throw new Error('clerk down'); }), /clerk down/);
assert.ok(await user(b.id));
assert.ok(await db.query.bookings.findFirst({ where: eq(s.bookings.id, b.next.id) }));

// Client account. Their email also leaves the landing page list; other addresses stay.
await db.insert(s.waitlist).values([b.id, a.id].map((id) => ({ email: `${id}@test.local`.toLowerCase(), interest: 'client' as const })));
let notices = await deleteAccount(b.id, async () => {});
assert.deepEqual(notices.map((n) => n.to), [`${st.id}@test.local`], 'one email, for the upcoming booking');
assert.equal(await user(b.id), undefined);
for (const f of b.files) assert.equal(await exists(f), false);
assert.equal((await db.select().from(s.bookings).where(eq(s.bookings.clientId, b.id))).length, 0);
assert.equal((await db.select().from(s.events).where(eq(s.events.userId, b.id))).length, 0);
const kept = (await db.select().from(s.events)).filter((e) => e.props.tryonId === b.t.id);
assert.match(kept[0].userId!, /^deleted_/);
assert.deepEqual((await db.select().from(s.waitlist).where(like(s.waitlist.email, `${run}%`))).map((w) => w.email), [`${a.id}@test.local`]);
console.log('ok client account');

// Stylist account: their data goes, a client's own preview and history stay.
const c = await client('c', st);
notices = await deleteAccount(st.id, async () => {});
assert.deepEqual(notices.map((n) => n.to).sort(), [`${run}_a@test.local`, `${run}_c@test.local`]);
assert.equal(await user(st.id), undefined);
for (const f of [st.look.imageKey, st.look.hairRefKey!, st.unusedLook.imageKey]) assert.equal(await exists(f), false);
for (const f of c.files) assert.equal(await exists(f), true);
const p = (await db.query.producers.findFirst({ where: eq(s.producers.id, st.p.id) }))!;
assert.deepEqual([p.displayName, p.bio, p.licenseNumber, p.verification], ['Former stylist', null, null, 'rejected']);
assert.deepEqual((await db.query.looks.findMany({ where: eq(s.looks.producerId, p.id) })).map((l) => [l.title, l.hidden, l.imageKey, l.hairRefKey]), [['Tried', true, '', null]]);
assert.deepEqual((await db.query.services.findMany({ where: eq(s.services.producerId, p.id) })).map((x) => [x.name, x.active]), [['Braids', false]]);
assert.equal((await db.query.bookings.findFirst({ where: eq(s.bookings.id, c.next.id) }))?.status, 'cancelled');
assert.equal((await db.query.bookings.findFirst({ where: eq(s.bookings.id, c.past.id) }))?.status, 'completed');
const { bookEntries } = await import('../src/lib/book.ts');
const [e] = await bookEntries(c.id);
assert.ok(e.resultUrl && !e.lookUrl);
console.log('ok stylist account');

await deleteAccount(c.id, async () => {});
await deleteAccount(a.id, async () => {});
await db.delete(s.users).where(eq(s.users.id, p.userId));
await db.delete(s.events).where(like(s.events.userId, 'deleted_%'));
console.log('all passed');
process.exit(0);
