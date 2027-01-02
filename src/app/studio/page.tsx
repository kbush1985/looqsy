import Link from 'next/link';
import QRCode from 'qrcode';
import { asc, eq, and } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { getProducerForUser, isPublic } from '@/lib/producers';
import { storage } from '@/lib/storage';
import { appUrl } from '@/lib/url';
import { triedOnCounts } from '@/lib/tried-on';
import { LOOK_ATTRIBUTES, WEEKDAYS, minutesToLabel, money } from '@/lib/format';
import { ActionForm } from '@/components/action-form';
import { Field, VerificationBadge, inputCls } from '@/components/fields';
import { LookServiceSelect } from '@/components/look-service-select';
import { ContactLink } from '@/components/legal';
import { TriedOnBadge } from '@/components/tried-on';
import { saveProfile, addService, toggleService, addAvailability, removeAvailability, addLook, deleteLook, saveLookService, saveServiceLooks } from './actions';

type Producer = typeof schema.producers.$inferSelect;

function ProfileForm({ p }: { p?: Producer }) {
  return (
    <ActionForm action={saveProfile} submitLabel={p ? 'Save profile' : 'Create my profile'}>
      <Field label="Name or business name"><input name="displayName" required defaultValue={p?.displayName} className={inputCls} /></Field>
      <Field label="About you" hint="Your specialties and how you work."><textarea name="bio" rows={3} defaultValue={p?.bio ?? ''} className={inputCls} /></Field>
      <Field label="Where you work" hint="Neighborhood or salon, e.g. West Midtown, Atlanta."><input name="serviceArea" defaultValue={p?.serviceArea ?? ''} className={inputCls} /></Field>
      <Field label="Instagram handle"><input name="instagram" defaultValue={p?.instagram ?? ''} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="License state"><input name="licenseJurisdiction" placeholder="GA" defaultValue={p?.licenseJurisdiction ?? ''} className={inputCls} /></Field>
        <Field label="License number"><input name="licenseNumber" defaultValue={p?.licenseNumber ?? ''} className={inputCls} /></Field>
      </div>
      <p className="text-xs text-neutral-500">Your license shows as self-reported until LOOQSY verifies it.</p>
    </ActionForm>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-3 rounded-2xl border border-neutral-200 p-4"><h2 className="font-semibold">{title}</h2>{children}</section>;
}

export default async function Studio() {
  const user = await requireUser(['producer', 'admin']);
  const p = await getProducerForUser(user.id);
  if (!p) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Set up your stylist profile</h1>
        <p className="text-neutral-600">This is what clients see when they find your looks. Your page stays hidden until LOOQSY has checked and approved it.</p>
        <ProfileForm />
      </div>
    );
  }

  const [services, windows, looks, waiting] = await Promise.all([
    db.query.services.findMany({ where: eq(schema.services.producerId, p.id), orderBy: asc(schema.services.name) }),
    db.query.availability.findMany({ where: eq(schema.availability.producerId, p.id), orderBy: [asc(schema.availability.weekday), asc(schema.availability.startMinute)] }),
    db.query.looks.findMany({ where: and(eq(schema.looks.producerId, p.id), eq(schema.looks.hidden, false)), orderBy: asc(schema.looks.createdAt) }),
    db.$count(schema.bookings, and(eq(schema.bookings.producerId, p.id), eq(schema.bookings.status, 'requested'))),
  ]);
  const [lookUrls, triedOn] = await Promise.all([
    Promise.all(looks.map((l) => storage.signedUrl(l.imageKey))),
    triedOnCounts(looks.map((l) => l.id)),
  ]);
  const shareUrl = `${await appUrl()}/s/${p.slug}`;
  const qr = await QRCode.toString(`${shareUrl}?ref=qr`, { type: 'svg', margin: 1, width: 160 });

  const live = isPublic(p);
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const unconnected = looks.filter((l) => !l.serviceId).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">{p.displayName}</h1>
        <VerificationBadge state={p.verification} />
      </div>

      {!live && (
        <div className="space-y-1 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          {p.verification === 'rejected' ? (
            <p>Your page isn&apos;t public. Questions? Email <ContactLink />.</p>
          ) : (
            <>
              <p className="font-semibold">Your page is waiting for approval</p>
              <p>Only you and LOOQSY can see it for now. Add your looks, services and hours so we can check it. We&apos;ll email you when it&apos;s live.</p>
            </>
          )}
        </div>
      )}

      {/* Emails sent before requests moved to the Bookings page link to /studio#bookings. */}
      <Link id="bookings" href="/bookings" className="flex items-center justify-between gap-2 rounded-2xl border border-neutral-200 p-4">
        <span className="font-semibold">{waiting === 0 ? 'Client bookings' : waiting === 1 ? '1 client request waiting' : `${waiting} client requests waiting`}</span>
        <span className="text-sm text-violet-700 underline">Open Bookings</span>
      </Link>

      <Section title="Share your portfolio">
        {live ? (
        <>
        <p className="text-sm text-neutral-600">Send this link or show the QR code to your clients. They can try your looks on their own photo and request a booking.</p>
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-40 w-40" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="space-y-2 text-sm">
            <code className="block break-all rounded bg-neutral-100 px-2 py-1">{shareUrl}</code>
            <Link href={`/s/${p.slug}`} className="text-violet-700 underline">View your public page</Link>
          </div>
        </div>
        </>
        ) : (
          <p className="text-sm text-neutral-600">Your link and QR code appear here once your page is approved. <Link href={`/s/${p.slug}`} className="text-violet-700 underline">Preview your page</Link></p>
        )}
      </Section>

      <Section title={`Portfolio looks (${looks.length})`}>
        {services.length > 0 && unconnected > 0 && (
          <p className="text-sm text-neutral-600">{unconnected === 1 ? '1 look has' : `${unconnected} looks have`} no service yet. Pick one so clients see the price and book the right thing.</p>
        )}
        {looks.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {looks.map((l, i) => (
              <li key={l.id} className="space-y-1">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={lookUrls[i]} alt={l.title} className="aspect-[3/4] w-full rounded-xl object-cover" />
                  <TriedOnBadge count={triedOn.get(l.id)} />
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{l.title}</span>
                  <form action={deleteLook}><input type="hidden" name="id" value={l.id} /><button className="text-xs text-neutral-500 hover:text-red-600">Remove</button></form>
                </div>
                {services.length > 0 && <LookServiceSelect lookId={l.id} lookTitle={l.title} serviceId={l.serviceId} services={services.map(({ id, name, active }) => ({ id, name, active }))} action={saveLookService} />}
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-xl bg-neutral-50 p-3" open={looks.length === 0}>
          <summary className="cursor-pointer text-sm font-medium">Add a look</summary>
          <ActionForm action={addLook} submitLabel="Add look" resetOnOk className="mt-3 space-y-3">
            <Field label="Photo" hint="A clear photo of a finished style you created. JPEG, PNG or WebP.">
              <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="mt-1 block text-sm" />
            </Field>
            <Field label="Look name"><input name="title" required placeholder="Knotless bob braids" className={inputCls} /></Field>
            <div className="grid grid-cols-3 gap-2">
              {(['styleFamily', 'length', 'texture'] as const).map((k) => (
                <Field key={k} label={k === 'styleFamily' ? 'Style' : k[0].toUpperCase() + k.slice(1)}>
                  <select name={k} className={inputCls} defaultValue=""><option value="">—</option>{LOOK_ATTRIBUTES[k].map((o) => <option key={o}>{o}</option>)}</select>
                </Field>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Technique"><input name="technique" placeholder="Knotless, boho" className={inputCls} /></Field>
              <Field label="Color"><input name="color" placeholder="1B, copper" className={inputCls} /></Field>
            </div>
            {services.length > 0 && (
              <Field label="Service clients book for this look">
                <select name="serviceId" className={inputCls} defaultValue=""><option value="">—</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
              </Field>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="rights" className="mt-1" />
              <span>This is my own work, and the person pictured agreed to it being shown and used for try-ons on LOOQSY.</span>
            </label>
          </ActionForm>
        </details>
      </Section>

      <Section title="Services">
        {services.length > 0 && (
          <ul className="divide-y divide-neutral-100 text-sm">
            {services.map((s) => {
              const connected = looks.filter((l) => l.serviceId === s.id).map((l) => l.id);
              return (
              <li key={s.id} className="space-y-2 py-2">
                <div className="flex items-center justify-between">
                  <span className={s.active ? '' : 'text-neutral-400 line-through'}>{s.name} · {money(s.priceCents)} · {s.durationMinutes} min</span>
                  <form action={toggleService}><input type="hidden" name="id" value={s.id} /><button className="text-xs text-violet-700">{s.active ? 'Pause' : 'Resume'}</button></form>
                </div>
                {looks.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-xs text-violet-700">{connected.length === 0 ? 'Connect looks' : `${connected.length} ${connected.length === 1 ? 'look' : 'looks'} connected`}</summary>
                    {/* Remounts when the saved looks change, so the checkboxes always start from what is saved. */}
                    <ActionForm key={connected.join()} action={saveServiceLooks} submitLabel="Save looks" className="mt-2 space-y-3 rounded-xl bg-neutral-50 p-3">
                      <input type="hidden" name="serviceId" value={s.id} />
                      <p className="text-xs text-neutral-500">Tick the looks clients book as {s.name}. Each look has one service, so ticking a look from another service moves it here.</p>
                      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {looks.map((l, i) => (
                          <li key={l.id}>
                            <label className="block cursor-pointer space-y-1 rounded-xl border-2 border-transparent p-1 text-xs has-[:checked]:border-violet-600 has-[:checked]:bg-violet-50">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={lookUrls[i]} alt="" className="aspect-[3/4] w-full rounded-lg object-cover" />
                              <span className="flex items-start gap-1">
                                <input type="checkbox" name="lookId" value={l.id} defaultChecked={l.serviceId === s.id} className="mt-0.5" />
                                <span className="min-w-0">
                                  <span className="block truncate">{l.title}</span>
                                  {l.serviceId && l.serviceId !== s.id && <span className="block truncate text-neutral-500">In {serviceName.get(l.serviceId)}</span>}
                                </span>
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </ActionForm>
                  </details>
                )}
              </li>
              );
            })}
          </ul>
        )}
        <ActionForm action={addService} submitLabel="Add service" resetOnOk className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Field label="Service"><input name="name" required placeholder="Knotless braids, medium" className={inputCls} /></Field></div>
          <Field label="Price (USD)"><input name="price" type="number" min="0" step="1" required className={inputCls} /></Field>
          <Field label="Duration (minutes)"><input name="durationMinutes" type="number" min="15" step="15" required className={inputCls} /></Field>
          <div className="col-span-2"><Field label="Category"><select name="category" className={inputCls} defaultValue=""><option value="">—</option>{LOOK_ATTRIBUTES.styleFamily.map((o) => <option key={o}>{o}</option>)}</select></Field></div>
        </ActionForm>
      </Section>

      <Section title="Weekly availability">
        <p className="text-xs text-neutral-500">Times are Atlanta time. Clients request a time inside these windows and you confirm it.</p>
        {windows.length > 0 && (
          <ul className="text-sm">
            {windows.map((w) => (
              <li key={w.id} className="flex items-center justify-between py-1">
                <span>{WEEKDAYS[w.weekday]} · {minutesToLabel(w.startMinute)} to {minutesToLabel(w.endMinute)}</span>
                <form action={removeAvailability}><input type="hidden" name="id" value={w.id} /><button className="text-xs text-neutral-500 hover:text-red-600">Remove</button></form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addAvailability} submitLabel="Add hours" className="grid grid-cols-3 items-end gap-2">
          <Field label="Day"><select name="weekday" className={inputCls}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
          <Field label="From"><input type="time" name="start" defaultValue="09:00" step="900" className={inputCls} /></Field>
          <Field label="To"><input type="time" name="end" defaultValue="17:00" step="900" className={inputCls} /></Field>
        </ActionForm>
      </Section>

      <Section title="Profile">
        <ProfileForm p={p} />
        <Link href="/account" className="text-sm text-violet-700 underline">Your account</Link>
      </Section>
    </div>
  );
}
