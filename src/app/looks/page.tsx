import Link from 'next/link';
import { visibleLooks } from '@/lib/looks';
import { storage } from '@/lib/storage';
import { LOOK_ATTRIBUTES } from '@/lib/format';
import { triedOnCounts } from '@/lib/tried-on';
import { TriedOnBadge } from '@/components/tried-on';

export default async function Looks({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const { style } = await searchParams;
  const styleFamily = (LOOK_ATTRIBUTES.styleFamily as readonly string[]).includes(style ?? '') ? style : undefined;
  const rows = await visibleLooks({ styleFamily });
  const [urls, triedOn] = await Promise.all([
    Promise.all(rows.map((r) => storage.signedUrl(r.look.imageKey))),
    triedOnCounts(rows.map((r) => r.look.id)),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Looks in Atlanta</h1>
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 text-sm">
        <Link href="/looks" className={`whitespace-nowrap rounded-full border px-3 py-1 ${!styleFamily ? 'border-violet-600 bg-violet-600 text-white' : 'border-neutral-300'}`}>All</Link>
        {LOOK_ATTRIBUTES.styleFamily.map((s) => (
          <Link key={s} href={`/looks?style=${encodeURIComponent(s)}`} className={`whitespace-nowrap rounded-full border px-3 py-1 ${styleFamily === s ? 'border-violet-600 bg-violet-600 text-white' : 'border-neutral-300'}`}>{s}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className="text-neutral-500">No looks here yet. Founding stylists are adding their work.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rows.map(({ look, producer }, i) => (
            <li key={look.id}>
              <Link href={`/looks/${look.id}`} className="block space-y-1">
                <span className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urls[i]} alt={look.title} className="aspect-[3/4] w-full rounded-xl object-cover" />
                  <TriedOnBadge count={triedOn.get(look.id)} />
                </span>
                <span className="block truncate text-sm font-medium">{look.title}</span>
                <span className="block truncate text-xs text-neutral-500">by {producer.displayName}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
