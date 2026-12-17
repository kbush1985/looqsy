import Link from 'next/link';
import { count, desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { VerificationBadge } from '@/components/fields';
import { setVerification } from './actions';

export default async function Admin() {
  await requireUser(['admin']);
  const [[u], [p], [t], [b], producers] = await Promise.all([
    db.select({ n: count() }).from(schema.users),
    db.select({ n: count() }).from(schema.producers),
    db.select({ n: count() }).from(schema.tryons),
    db.select({ n: count() }).from(schema.bookings),
    db.query.producers.findMany({ orderBy: desc(schema.producers.createdAt) }),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Users', u.n], ['Stylists', p.n], ['Try-ons', t.n], ['Bookings', b.n]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-neutral-200 p-3"><dt className="text-xs text-neutral-500">{k}</dt><dd className="text-2xl font-semibold">{v}</dd></div>
        ))}
      </dl>
      <section className="space-y-2">
        <h2 className="font-semibold">Stylist verification</h2>
        <ul className="divide-y divide-neutral-100 text-sm">
          {producers.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <Link href={`/s/${s.slug}`} className="font-medium underline">{s.displayName}</Link>{' '}
                <VerificationBadge state={s.verification} />
                {s.verification === 'rejected' && <span className="text-xs text-red-600"> Rejected (hidden)</span>}
                <div className="text-xs text-neutral-500">License: {s.licenseJurisdiction ?? '—'} {s.licenseNumber ?? ''}</div>
              </div>
              <form action={setVerification} className="flex gap-1">
                <input type="hidden" name="id" value={s.id} />
                {(['verified', 'self_reported', 'rejected'] as const).filter((x) => x !== s.verification).map((x) => (
                  <button key={x} name="state" value={x} className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs">
                    {x === 'verified' ? 'Verify' : x === 'rejected' ? 'Reject' : 'Unverify'}
                  </button>
                ))}
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
