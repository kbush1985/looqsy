import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { formatWhen } from '@/lib/time';
import { cancelBooking } from './actions';

const STATUS: Record<string, string> = {
  requested: 'Waiting for the stylist', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled', completed: 'Completed',
};

export default async function MyBookings({ searchParams }: { searchParams: Promise<{ requested?: string }> }) {
  const user = await requireUser();
  const { requested } = await searchParams;
  const rows = await db.select({ b: schema.bookings, s: schema.services, p: schema.producers })
    .from(schema.bookings)
    .innerJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .innerJoin(schema.producers, eq(schema.bookings.producerId, schema.producers.id))
    .where(eq(schema.bookings.clientId, user.id))
    .orderBy(desc(schema.bookings.startsAt));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">My bookings</h1>
      {requested && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Request sent. You’ll get an email when the stylist responds.</p>}
      {rows.length === 0 ? <p className="text-neutral-600">No bookings yet. Request one from a look in your <Link href="/book" className="underline">LOOQ BOOK</Link>.</p> : (
        <ul className="divide-y divide-neutral-100">
          {rows.map(({ b, s, p }) => (
            <li key={b.id} className="flex items-center justify-between gap-2 py-3 text-sm">
              <div>
                <div className="font-medium">{s.name} with <Link href={`/s/${p.slug}`} className="underline">{p.displayName}</Link></div>
                <div className="text-neutral-600">{formatWhen(b.startsAt)} · {STATUS[b.status]}</div>
              </div>
              {(b.status === 'requested' || b.status === 'confirmed') && b.startsAt > new Date() && (
                <form action={cancelBooking}><input type="hidden" name="id" value={b.id} /><button className="text-xs text-neutral-500 hover:text-red-600">Cancel</button></form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
