import { and, asc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/db';
import { storage } from '@/lib/storage';
import { formatWhen } from '@/lib/time';
import { money } from '@/lib/format';
import { markCompleted, respondToBooking } from './actions';

// The stylist's side of the Bookings page: requests to answer first, then confirmed appointments,
// which can be marked completed once they have started.
export async function ClientBookings({ producerId }: { producerId: string }) {
  const rows = await db.select({ b: schema.bookings, s: schema.services, client: schema.users, entry: schema.looqbookEntries, tryon: schema.tryons, look: schema.looks })
    .from(schema.bookings)
    .innerJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .innerJoin(schema.users, eq(schema.bookings.clientId, schema.users.id))
    .leftJoin(schema.looqbookEntries, eq(schema.bookings.looqbookEntryId, schema.looqbookEntries.id))
    .leftJoin(schema.tryons, eq(schema.looqbookEntries.tryonId, schema.tryons.id))
    .leftJoin(schema.looks, eq(schema.tryons.lookId, schema.looks.id))
    .where(and(eq(schema.bookings.producerId, producerId), inArray(schema.bookings.status, ['requested', 'confirmed'])))
    .orderBy(asc(schema.bookings.startsAt));
  const items = await Promise.all(rows.map(async (r) => ({ ...r, url: r.tryon?.resultKey ? await storage.signedUrl(r.tryon.resultKey) : null })));
  const now = new Date();
  const list = (status: 'requested' | 'confirmed') => (
    <ul className="space-y-3">
      {items.filter(({ b }) => b.status === status).map(({ b, s, client, look, url }) => (
        <li key={b.id} className="flex gap-3 rounded-xl bg-neutral-50 p-3 text-sm">
          {url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Client's try-on" className="h-24 w-18 shrink-0 rounded-lg object-cover" />
          )}
          <div className="flex-1 space-y-1">
            <div className="font-medium">{client.name ?? 'Client (no name given yet)'} · {s.name} ({money(s.priceCents)})</div>
            <div className="text-neutral-600">{formatWhen(b.startsAt)}{look ? ` · wants “${look.title}”` : ''}</div>
            {b.clientNote && <p className="text-neutral-700">“{b.clientNote}”</p>}
            <div className="flex gap-2 pt-1">
              {b.status === 'requested' ? (
                <form action={respondToBooking} className="flex gap-2">
                  <input type="hidden" name="id" value={b.id} />
                  <button name="decision" value="confirmed" className="rounded-full bg-violet-600 px-3 py-1 text-xs font-medium text-white">Confirm</button>
                  <button name="decision" value="declined" className="rounded-full border border-neutral-300 px-3 py-1 text-xs">Decline</button>
                </form>
              ) : b.startsAt <= now ? (
                <form action={markCompleted}><input type="hidden" name="id" value={b.id} /><button className="rounded-full border border-violet-600 px-3 py-1 text-xs text-violet-700">Mark completed</button></form>
              ) : <span className="text-xs text-emerald-700">Confirmed</span>}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
  const requests = rows.filter(({ b }) => b.status === 'requested').length;
  return (
    <>
      <section className="space-y-3 rounded-2xl border border-neutral-200 p-4">
        <h2 className="font-semibold">Client requests{requests > 0 && ` (${requests})`}</h2>
        {requests > 0 ? list('requested') : <p className="text-sm text-neutral-500">No requests waiting for your answer.</p>}
      </section>
      {rows.length > requests && (
        <section className="space-y-3 rounded-2xl border border-neutral-200 p-4">
          <h2 className="font-semibold">Confirmed with clients</h2>
          {list('confirmed')}
        </section>
      )}
    </>
  );
}
