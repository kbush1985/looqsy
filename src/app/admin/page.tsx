import Link from 'next/link';
import { count, desc, eq, notLike } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { VerificationBadge } from '@/components/fields';
import { isPublic } from '@/lib/producers';
import { setPageApproved, setVerification } from './actions';
import { funnel } from '@/lib/funnel';
import { formatWhen } from '@/lib/time';

export default async function Admin() {
  await requireUser(['admin']);
  const [[u], [p], [t], [b], producers, looksPer] = await Promise.all([
    db.select({ n: count() }).from(schema.users).where(notLike(schema.users.id, 'deleted\\_%')),
    db.select({ n: count() }).from(schema.producers).where(notLike(schema.producers.userId, 'deleted\\_%')),
    db.select({ n: count() }).from(schema.tryons),
    db.select({ n: count() }).from(schema.bookings),
    db.query.producers.findMany({ where: notLike(schema.producers.userId, 'deleted\\_%'), orderBy: desc(schema.producers.createdAt) }),
    db.select({ id: schema.looks.producerId, n: count() }).from(schema.looks).where(eq(schema.looks.hidden, false)).groupBy(schema.looks.producerId),
  ]);
  const lookCounts = new Map(looksPer.map((r) => [r.id, r.n]));
  const isWaiting = (s: (typeof producers)[number]) => !isPublic(s) && s.verification !== 'rejected';
  const ordered = [...producers.filter(isWaiting), ...producers.filter((s) => !isWaiting(s))];
  const waiting = producers.filter(isWaiting).length;
  const small = 'rounded-full border border-neutral-300 px-2 py-0.5 text-xs';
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
      <p className="text-sm"><Link href="/admin/waitlist" className="text-violet-700 underline">Email signups</Link></p>
      <section id="stylists" className="space-y-2">
        <h2 className="font-semibold">Stylists{waiting > 0 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{waiting} waiting for approval</span>}</h2>
        <p className="text-xs text-neutral-500">A stylist&apos;s page, looks and photos stay hidden from clients until you approve the page. Verifying the license is separate.</p>
        <ul className="divide-y divide-neutral-100 text-sm">
          {ordered.map((s) => {
            const live = isPublic(s), rejected = s.verification === 'rejected', looks = lookCounts.get(s.id) ?? 0;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="space-y-0.5">
                  <Link href={`/s/${s.slug}`} className="font-medium underline">{s.displayName}</Link>{' '}
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${live ? 'bg-emerald-50 text-emerald-700' : rejected ? 'bg-red-50 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
                    {live ? 'Public' : rejected ? 'Rejected (hidden)' : 'Waiting (hidden)'}
                  </span>{' '}
                  <VerificationBadge state={s.verification} />
                  <div className="text-xs text-neutral-500">
                    {looks} {looks === 1 ? 'look' : 'looks'}{s.serviceArea && ` · ${s.serviceArea}`}{s.instagram && ` · @${s.instagram.replace(/^@/, '')}`} · License: {s.licenseJurisdiction ?? '—'} {s.licenseNumber ?? ''}
                  </div>
                </div>
                <div className="flex gap-1">
                  <form action={setPageApproved} className="flex gap-1">
                    <input type="hidden" name="id" value={s.id} />
                    {!live && <button name="approve" value="true" className="rounded-full bg-violet-600 px-3 py-0.5 text-xs font-medium text-white">Approve page</button>}
                    {!rejected && <button name="approve" value="false" className={small}>{live ? 'Take down' : 'Reject'}</button>}
                  </form>
                  {!rejected && (
                    <form action={setVerification}>
                      <input type="hidden" name="id" value={s.id} />
                      {s.verification === 'verified'
                        ? <button name="state" value="self_reported" className={small}>Unverify license</button>
                        : <button name="state" value="verified" className={small}>Verify license</button>}
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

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

    </div>
  );
}
