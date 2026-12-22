import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { bookEntries } from '@/lib/book';
import { currentSelfie } from '@/lib/looks';
import { isPublic } from '@/lib/producers';
import { StylistLink } from '@/components/stylist-link';
import { deleteMyImages, removeFromBook } from './actions';

export default async function LooqBook() {
  const user = await requireUser();
  const [entries, selfie] = await Promise.all([bookEntries(user.id), currentSelfie(user.id)]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">LOOQ BOOK</h1>
      {entries.length === 0 ? (
        <p className="text-neutral-600">Looks you try on and save will appear here. <Link href="/looks" className="text-violet-700 underline">Browse looks</Link></p>
      ) : (
        <form action="/book/compare" className="space-y-3">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {entries.map((e) => (
              <li key={e.entry.id} className="space-y-1">
                <Link href={`/tryons/${e.tryon.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.resultUrl ?? e.lookUrl} alt={e.look.title} className="aspect-[3/4] w-full rounded-xl object-cover" />
                </Link>
                <div className="text-sm font-medium">{e.look.title}</div>
                <div className="text-xs text-neutral-500">by <StylistLink p={e.producer} className="underline" /></div>
                {isPublic(e.producer) && <Link href={`/request/${e.entry.id}`} className="block rounded-full bg-violet-600 px-3 py-1.5 text-center text-xs font-medium text-white">Request this look</Link>}
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-1"><input type="checkbox" name="id" value={e.entry.id} /> Compare</label>
                  <button formAction={removeFromBook} name="removeId" value={e.entry.id} className="text-neutral-500 hover:text-red-600">Remove</button>
                </div>
              </li>
            ))}
          </ul>
          {entries.length > 1 && <button className="rounded-full border border-violet-600 px-4 py-2 text-sm text-violet-700">Compare selected</button>}
        </form>
      )}
      <section className="space-y-2 rounded-2xl border border-neutral-200 p-4 text-sm">
        <h2 className="font-semibold">Your photos</h2>
        <p className="text-neutral-600">{selfie?.imageKey ? 'Your current photo is stored privately and used only for your try-ons.' : 'No photo on file.'}</p>
        <form action={deleteMyImages}>
          <button className="text-red-600 underline">Delete all my photos</button>
        </form>
        <p className="text-xs text-neutral-500">This deletes your selfie, your try-on images and any result photos you shared after an appointment, and empties your LOOQ BOOK. It can’t be undone.</p>
        <Link href="/account" className="inline-block text-violet-700 underline">Your account</Link>
      </section>
    </div>
  );
}
