import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { getProducerForUser } from '@/lib/producers';
import { formatWhen } from '@/lib/time';
import { cancelBooking, submitOutcome } from './actions';
import { ClientBookings } from './client-bookings';
import { ActionForm } from '@/components/action-form';
import { inputCls } from '@/components/fields';
import { NameForm } from '@/components/name-form';
import { StylistLink } from '@/components/stylist-link';

const STATUS: Record<string, string> = {
  requested: 'Waiting for the stylist', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled', completed: 'Completed',
};

export default async function MyBookings({ searchParams }: { searchParams: Promise<{ requested?: string }> }) {
  const user = await requireUser();
  const { requested } = await searchParams;
  // Stylists answer client requests here too, above the appointments they booked as clients themselves.
  const producer = user.role === 'client' ? undefined : await getProducerForUser(user.id);
  const rows = await db.select({ b: schema.bookings, s: schema.services, p: schema.producers, o: schema.outcomes })
    .from(schema.bookings)
    .leftJoin(schema.outcomes, eq(schema.outcomes.bookingId, schema.bookings.id))
    .innerJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .innerJoin(schema.producers, eq(schema.bookings.producerId, schema.producers.id))
    .where(eq(schema.bookings.clientId, user.id))
    .orderBy(desc(schema.bookings.startsAt));
  // Requests sent before the app asked for a name reach the stylist without one.
  const needsName = !user.name && rows.some(({ b }) => b.status === 'requested' || b.status === 'confirmed');
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{producer ? 'Bookings' : 'My bookings'}</h1>
      {producer && <ClientBookings producerId={producer.id} />}
      {producer && <h2 className="pt-2 font-semibold">Appointments you booked</h2>}
      {requested && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Request sent. You’ll get an email when the stylist responds.</p>}
      {needsName && (
        <section className="space-y-2 rounded-xl bg-amber-50 p-3">
          <p className="text-sm text-amber-900">Your stylist can’t see who you are yet. Add your name so they know who is booking.</p>
          <NameForm name={null} />
        </section>
      )}
      {rows.length === 0 ? <p className="text-neutral-600">No bookings yet. Request one from a look in your <Link href="/book" className="underline">LOOQ BOOK</Link>.</p> : (
        <ul className="divide-y divide-neutral-100">
          {rows.map(({ b, s, p, o }) => (
            <li key={b.id} className="space-y-2 py-3 text-sm">
              <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-medium">{s.name} with <StylistLink p={p} className="underline" /></div>
                <div className="text-neutral-600">{formatWhen(b.startsAt)} · {STATUS[b.status]}</div>
              </div>
              {(b.status === 'requested' || b.status === 'confirmed') && b.startsAt > new Date() && (
                <form action={cancelBooking}><input type="hidden" name="id" value={b.id} /><button className="text-xs text-neutral-500 hover:text-red-600">Cancel</button></form>
              )}
              </div>
              {o ? <p className="text-xs text-emerald-700">Thanks for sharing your result ({o.rating}/5).</p>
                : (b.status === 'completed' || (b.status === 'confirmed' && b.startsAt <= new Date())) && (
                <details className="rounded-xl bg-violet-50 p-3" open>
                  <summary className="cursor-pointer font-medium">How did it turn out?</summary>
                  <ActionForm action={submitOutcome} submitLabel="Share my result" className="mt-2 space-y-2">
                    <input type="hidden" name="id" value={b.id} />
                    <label className="block text-xs">Photo of your finished look (optional)
                      <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="mt-1 block" />
                    </label>
                    <fieldset className="flex gap-1">
                      <legend className="mb-1 text-xs">How close is it to the look you wanted?</legend>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <label key={n} className="cursor-pointer rounded-full border border-neutral-300 px-3 py-1 has-[:checked]:border-violet-600 has-[:checked]:bg-violet-600 has-[:checked]:text-white">
                          <input type="radio" name="rating" value={n} className="sr-only" required />{n}
                        </label>
                      ))}
                    </fieldset>
                    <textarea name="comment" rows={2} placeholder="Anything to add? (optional)" className={inputCls} />
                  </ActionForm>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
