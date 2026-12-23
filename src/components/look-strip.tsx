import Link from 'next/link';

// A row of small look photos, each opening its look page.
export function LookStrip({ looks }: { looks: { id: string; title: string; url: string }[] }) {
  if (looks.length === 0) return null;
  return (
    <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {looks.map((l) => (
        <li key={l.id} className="shrink-0">
          <Link href={`/looks/${l.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={l.url} alt={l.title} className="h-24 w-18 rounded-lg object-cover" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
