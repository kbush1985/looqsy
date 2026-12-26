import Link from 'next/link';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { bookEntries } from '@/lib/book';
import { StylistLink } from '@/components/stylist-link';

export default async function Compare({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const user = await requireUser();
  const raw = (await searchParams).id;
  const ids = z.array(z.uuid()).max(4).safeParse([raw ?? []].flat());
  const entries = ids.success && ids.data.length ? await bookEntries(user.id, ids.data) : [];
  return (
    <div className="space-y-4">
      <Link href="/book" className="text-sm text-violet-700">← LOOQ BOOK</Link>
      <h1 className="text-2xl font-bold">Compare looks</h1>
      {entries.length < 2 ? <p className="text-neutral-600">Pick two to four looks in your LOOQ BOOK to compare.</p> : (
        <ul className={`grid gap-3 ${entries.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {entries.map((e) => (
            <li key={e.entry.id} className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.resultUrl ?? e.lookUrl} alt={e.look.title} className="aspect-[3/4] w-full rounded-xl object-cover" />
              <div className="text-sm font-medium">{e.look.title}</div>
              <StylistLink p={e.producer} className="text-xs underline" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
