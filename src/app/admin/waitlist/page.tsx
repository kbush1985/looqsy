import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { formatWhen } from '@/lib/time';
import { removeSignup } from './actions';

export default async function Waitlist() {
  await requireUser(['admin']);
  const rows = await db.query.waitlist.findMany({ orderBy: desc(schema.waitlist.createdAt) });
  const stylists = rows.filter((r) => r.interest === 'stylist').length;
  const sources = new Map<string, number>();
  for (const r of rows) sources.set(r.source ?? 'no link name', (sources.get(r.source ?? 'no link name') ?? 0) + 1);
  return (
    <div className="space-y-5">
      <Link href="/admin" className="text-sm text-violet-700 underline">Admin</Link>
      <h1 className="text-2xl font-bold">Email signups</h1>
      <p className="text-neutral-600">{rows.length} {rows.length === 1 ? 'person' : 'people'} on the list: {rows.length - stylists} client{rows.length - stylists === 1 ? '' : 's'} and {stylists} stylist{stylists === 1 ? '' : 's'}.</p>
      {rows.length > 0 && (
        <>
          <p className="text-sm text-neutral-600">Where they came from: {[...sources].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} (${n})`).join(', ')}</p>
          <a href="/admin/waitlist/csv" className="inline-block rounded-full bg-violet-600 px-4 py-2 text-sm font-medium text-white">Download as a spreadsheet</a>
          <ul className="divide-y divide-neutral-100 text-sm">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.email}</p>
                  <p className="text-xs text-neutral-500">{r.interest === 'stylist' ? 'Stylist' : 'Client'}{r.source && ` · ${r.source}`} · {formatWhen(r.createdAt)}</p>
                </div>
                <form action={removeSignup}>
                  <input type="hidden" name="id" value={r.id} />
                  <button aria-label={`Remove ${r.email}`} className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
