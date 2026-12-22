import Link from 'next/link';
import { desc, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { inputCls } from '@/components/fields';
import { checkHairRef, prepareHairRef, saveLookText, setHairRefApproved } from './actions';

// Admin: get each catalogue look ready for the RunPod try-on model (decisions 10-12).
export default async function AdminLooks() {
  await requireUser(['admin']);
  const looks = await db.query.looks.findMany({ where: ne(schema.looks.imageKey, ''), orderBy: desc(schema.looks.createdAt), limit: 200 });
  const urls = await Promise.all(looks.map(async (l) => ({
    photo: await storage.signedUrl(l.imageKey),
    ref: l.hairRefKey && !l.hairRefJobId ? await storage.signedUrl(l.hairRefKey) : null,
  })));
  const ready = looks.filter((l) => l.hairRefApprovedAt).length;
  const btn = 'rounded-full border border-neutral-300 px-3 py-1 text-xs';

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm underline">← Admin</Link>
        <h1 className="text-2xl font-bold">Look try-on setup</h1>
        <p className="text-sm text-neutral-600">
          {ready} of {looks.length} looks ready. Clients can only try on a look once its hair-only reference and description are approved.
          Check that the reference shows only the hair (no face, earrings or backdrop) and that the description matches the style, with no parting unless the look has one.
        </p>
      </div>
      <ul className="space-y-6">
        {looks.map((l, i) => (
          <li key={l.id} className="space-y-3 rounded-xl border border-neutral-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{l.title}{l.hidden && <span className="text-xs text-neutral-500"> (hidden)</span>}</h2>
              <span className={`rounded-full px-2 py-0.5 text-xs ${l.hairRefApprovedAt ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                {l.hairRefApprovedAt ? 'Ready' : 'Not ready'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls[i].photo} alt="Look photo" className="aspect-[3/4] w-full rounded-lg object-cover" />
              {urls[i].ref ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urls[i].ref!} alt="Hair-only reference" className="aspect-[3/4] w-full rounded-lg object-contain bg-neutral-100" />
              ) : (
                <div className="flex aspect-[3/4] items-center justify-center rounded-lg bg-neutral-100 p-3 text-center text-xs text-neutral-500">
                  {l.hairRefJobId ? 'Preparing… the model may be starting up.' : 'No hair-only reference yet'}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {l.hairRefJobId ? (
                <form action={checkHairRef}><input type="hidden" name="id" value={l.id} /><button className={btn}>Check again</button></form>
              ) : (
                <>
                  <form action={prepareHairRef}><input type="hidden" name="id" value={l.id} /><button className={btn}>{l.hairRefKey ? 'Remake reference' : 'Make hair-only reference'}</button></form>
                  {l.hairRefKey && (
                    <form action={prepareHairRef}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="mode" value="tight" /><button className={btn}>Remake (tighter mask)</button></form>
                  )}
                </>
              )}
            </div>
            <form action={saveLookText} className="space-y-2">
              <input type="hidden" name="id" value={l.id} />
              <label className="block text-sm">Description the model is given
                <textarea name="description" defaultValue={l.tryonDescription ?? ''} rows={2} className={inputCls}
                  placeholder="e.g. a voluminous high-top puff, brushed smoothly straight back into the puff with no parting" />
              </label>
              <label className="block text-sm">Extra instruction (optional)
                <input name="extra" defaultValue={l.tryonExtra ?? ''} className={inputCls} placeholder="e.g. There is no visible line or parting on the scalp." />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="touchup" defaultChecked={l.tryonTouchup} /> Run the part-line touch-up on results
              </label>
              <button className={btn}>Save text</button>
              <p className="text-xs text-neutral-500">Saving changes clears the approval.</p>
            </form>
            <form action={setHairRefApproved}>
              <input type="hidden" name="id" value={l.id} />
              {l.hairRefApprovedAt ? (
                <button name="approve" value="false" className={btn}>Withdraw approval</button>
              ) : (
                <button name="approve" value="true" disabled={!urls[i].ref || !l.tryonDescription}
                  className="rounded-full bg-violet-600 px-3 py-1 text-xs text-white disabled:opacity-40">Approve for try-on</button>
              )}
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
