import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { getAppUser } from '@/lib/auth';
import { canPreview, isPublic } from '@/lib/producers';
import { storage } from '@/lib/storage';
import { TrackView } from '@/components/track-view';
import { money } from '@/lib/format';
import { triedOnCounts } from '@/lib/tried-on';
import { LookStrip } from '@/components/look-strip';
import { TriedOnBadge } from '@/components/tried-on';
import { PreviewNotice, VerificationBadge } from '@/components/fields';

// Public stylist portfolio. This is the share link and QR target (Producer Evangelism, manuscript ch. 30).
export default async function StylistPage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string }>;
}) {
  const { slug } = await params;
  const { ref } = await searchParams;
  const p = await db.query.producers.findFirst({ where: eq(schema.producers.slug, slug) });
  if (!p) notFound();
  const live = isPublic(p);
  if (!live && !canPreview(p, await getAppUser())) notFound();
  const [looks, services] = await Promise.all([
    db.query.looks.findMany({ where: and(eq(schema.looks.producerId, p.id), eq(schema.looks.hidden, false)), orderBy: asc(schema.looks.createdAt) }),
    db.query.services.findMany({ where: and(eq(schema.services.producerId, p.id), eq(schema.services.active, true)), orderBy: asc(schema.services.name) }),
  ]);
  const [urls, triedOn] = await Promise.all([
    Promise.all(looks.map((l) => storage.signedUrl(l.imageKey))),
    triedOnCounts(looks.map((l) => l.id)),
  ]);

  const service = new Map<string | null, (typeof services)[number]>(services.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      {live ? <TrackView name={ref ? 'share_link_opened' : 'producer_viewed'} props={{ producerId: p.id, ref: ref ?? null }} /> : <PreviewNotice />}
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{p.displayName}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-600">
          <VerificationBadge state={p.verification} />
          {p.serviceArea && <span>{p.serviceArea}</span>}
          {p.instagram && <span>@{p.instagram.replace(/^@/, '')}</span>}
        </div>
        {p.bio && <p className="text-neutral-700">{p.bio}</p>}
      </header>

      <section className="space-y-3">
        <h2 className="font-semibold">Try a look on yourself</h2>
        {looks.length === 0 ? <p className="text-sm text-neutral-500">No looks yet.</p> : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {looks.map((l, i) => (
              <li key={l.id}>
                <Link href={`/looks/${l.id}`} className="block space-y-1">
                  <span className="relative block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urls[i]} alt={l.title} className="aspect-[3/4] w-full rounded-xl object-cover" />
                    <TriedOnBadge count={triedOn.get(l.id)} />
                  </span>
                  <span className="block truncate text-sm">{l.title}</span>
                  {service.has(l.serviceId) && <span className="block truncate text-xs text-neutral-500">{service.get(l.serviceId)!.name} · {money(service.get(l.serviceId)!.priceCents)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {services.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Services</h2>
          <ul className="divide-y divide-neutral-100 text-sm">
            {services.map((s) => (
              <li key={s.id} className="space-y-2 py-2">
                <div className="flex justify-between"><span>{s.name}</span><span className="text-neutral-600">{money(s.priceCents)} · {s.durationMinutes} min</span></div>
                <LookStrip looks={looks.flatMap((l, i) => l.serviceId === s.id ? [{ id: l.id, title: l.title, url: urls[i] }] : [])} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
