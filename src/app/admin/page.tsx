import { count } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';

export default async function Admin() {
  await requireUser(['admin']);
  const [[u], [p], [t], [b]] = await Promise.all([
    db.select({ n: count() }).from(schema.users),
    db.select({ n: count() }).from(schema.producers),
    db.select({ n: count() }).from(schema.tryons),
    db.select({ n: count() }).from(schema.bookings),
  ]);
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Admin</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Users', u.n], ['Stylists', p.n], ['Try-ons', t.n], ['Bookings', b.n]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-neutral-200 p-3"><dt className="text-xs text-neutral-500">{k}</dt><dd className="text-2xl font-semibold">{v}</dd></div>
        ))}
      </dl>
    </section>
  );
}
