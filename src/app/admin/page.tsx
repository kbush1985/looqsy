import Link from 'next/link';
import { count, desc, notLike } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { VerificationBadge } from '@/components/fields';
import { setVerification } from './actions';
import { funnel } from '@/lib/funnel';
import { formatWhen } from '@/lib/time';

export default async function Admin() {
  await requireUser(['admin']);
  const [[u], [p], [t], [b], producers] = await Promise.all([
    db.select({ n: count() }).from(schema.users).where(notLike(schema.users.id, 'deleted\\_%')),
    db.select({ n: count() }).from(schema.producers).where(notLike(schema.producers.userId, 'deleted\\_%')),
    db.select({ n: count() }).from(schema.tryons),
    db.select({ n: count() }).from(schema.bookings),
    db.query.producers.findMany({ where: notLike(schema.producers.userId, 'deleted\\_%'), orderBy: desc(schema.producers.createdAt) }),
  ]);
  const f = await funnel();
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const steps: [string, number, string][] = [
    ['Share link / QR opens', f.shareOpens, ''],
    ['Look views', f.lookViews, ''],
    ['People who uploaded a selfie', f.selfieUsers, ''],
    ['Try-ons requested', f.tryons, ''],
    ['Try-ons succeeded', f.succeeded, pct(f.succeeded, f.tryons)],
    ['Saved to LOOQ BOOK', f.saved, pct(f.saved, f.succeeded)],
    ['Booking requests (distinct try-ons)', f.booked, pct(f.booked, f.saved)],
    ['Bookings confirmed', f.confirmed, pct(f.confirmed, f.bookings)],
    ['Bookings completed', f.completed, pct(f.completed, f.confirmed)],
    ['Results shared', f.outcomes, pct(f.outcomes, f.completed)],
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Users', u.n], ['Stylists', p.n], ['Try-ons', t.n], ['Bookings', b.n]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-neutral-200 p-3"><dt className="text-xs text-neutral-500">{k}</dt><dd className="text-2xl font-semibold">{v}</dd></div>
        ))}
      </dl>
      <section className="space-y-2 rounded-2xl border border-neutral-200 p-4">
        <h2 className="font-semibold">Pilot success check</h2>
        <p className="text-xs text-neutral-500">Bookings confirmed by a stylist whose attached try-on succeeded. The client&apos;s thumbs-up shows whether they judged the hair transfer a success.</p>
        {f.success.length === 0 ? <p className="text-sm text-neutral-600">Not yet. No confirmed booking with a successful try-on attached.</p> : (
          <ul className="text-sm">
            {f.success.map((r) => (
              <li key={r.id} className="py-1">✓ {r.look} with {r.stylist} · {formatWhen(new Date(r.starts_at))} · {r.status} · client rating {r.rating === 1 ? '👍' : r.rating === -1 ? '👎' : 'not given'}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2 rounded-2xl border border-neutral-200 p-4">
        <h2 className="font-semibold">Funnel (all time)</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-neutral-500"><th className="py-1 font-normal">Step</th><th className="font-normal">Count</th><th className="font-normal">From previous</th></tr></thead>
          <tbody>{steps.map(([k, v, r]) => <tr key={k} className="border-t border-neutral-100"><td className="py-1">{k}</td><td>{v}</td><td className="text-neutral-500">{r}</td></tr>)}</tbody>
        </table>
        <p className="text-sm"><strong>Look-to-Booking Rate:</strong> {f.lbr == null ? '—' : `${Math.round(f.lbr * 100)}%`} of saved try-ons led to a booking request.</p>
        <p className="text-xs text-neutral-500">Thumbs up on {pct(f.thumbsUp, f.rated)} of rated try-ons · average result rating {f.avgRating ?? '—'}/5 · model spend reported by the provider ${f.costUsd.toFixed(2)} · average generation {f.latencyMs == null ? '—' : `${(f.latencyMs / 1000).toFixed(1)}s`}</p>
      </section>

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
