import Link from 'next/link';
import { desc, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { inputCls } from '@/components/fields';
import { checkHairRef, prepareHairRef, saveLookText, setHairRefApproved } from './actions';

const EXAMPLES = {
  braids: 'Side-swept lemonade braids: small cornrows braided flat to the scalp, all running sideways across the head in curved diagonal rows from the left side of the picture over to the right side, with thin, clean scalp lines between the rows. None of the rows run straight back from the forehead and there is no center part. All of the length hangs over the shoulder on the right side of the picture as small braids mixed with loose curly strands, past the chest. The left side is braided close to the head with the ear showing and no hair hanging down. Soft laid baby hairs along the hairline, jet black.',
  color: 'A shoulder-length wavy bob in solid light golden blonde from the roots to the ends, with a deep side part, soft loose waves and lots of volume, ending above the shoulders.',
  colorExtra: 'The hair is the same light blonde everywhere, including at the scalp, the part, the hairline and the temples. There are no dark roots and none of the woman\'s own dark hair is visible.',
};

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
          Check that the reference shows only the hair (no face, earrings or backdrop) and that the description matches the style, with no parting unless the look has one. If the reference has a skin-colored edge along the hairline, remake it with that skin removed, or it can show as a rim on clients.
        </p>
        <DescriptionGuide />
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
                    <>
                      <form action={prepareHairRef}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="mode" value="tight" /><button className={btn}>Remake (tighter mask)</button></form>
                      <form action={prepareHairRef}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="mode" value="hairline" /><button className={btn}>Remake (remove skin at hairline)</button></form>
                    </>
                  )}
                </>
              )}
            </div>
            <form action={saveLookText} className="space-y-2">
              <input type="hidden" name="id" value={l.id} />
              <label className="block text-sm">Description the model is given
                <textarea name="description" defaultValue={l.tryonDescription ?? ''} rows={4} maxLength={1000} className={inputCls}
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

// Experiment 004: the model follows the description even where it contradicts the photo, so a wrong
// word ("darker roots" on an all-blonde look) shows up on every client. The examples are the tested wording.
function DescriptionGuide() {
  return (
    <details className="mt-3 rounded-xl border border-neutral-200 p-4 text-sm">
      <summary className="cursor-pointer font-medium">How to write a description that works</summary>
      <div className="mt-3 space-y-3 text-neutral-700">
        <p>The model follows your words even when they disagree with the photo. Look at the photo and describe only what you see:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Style name:</strong> use the name a stylist would use, such as &ldquo;lemonade braids&rdquo; or &ldquo;knotless braids&rdquo;.</li>
          <li><strong>Color at the roots and at the ends:</strong> say &ldquo;from the roots to the ends&rdquo; if it&apos;s one color. Mention dark roots, balayage or highlights only if the photo shows them.</li>
          <li><strong>Part:</strong> side, center or none.</li>
          <li><strong>Braids:</strong> which way the rows run and where the length hangs. Use the left and right side of the picture, not of the person.</li>
          <li><strong>Length and texture:</strong> where the hair ends, and how curly or straight it is.</li>
        </ul>
        <p>Describe only the hair. Don&apos;t mention the face or eyebrows, because the model may redraw them.</p>
        <div>
          <p className="font-medium">Example: braids swept to one side</p>
          <p className="text-neutral-600">{EXAMPLES.braids}</p>
        </div>
        <div>
          <p className="font-medium">Example: one solid light color</p>
          <p className="text-neutral-600">{EXAMPLES.color}</p>
          <p className="mt-1 text-neutral-600"><span className="font-medium">Extra instruction:</span> {EXAMPLES.colorExtra}</p>
        </div>
      </div>
    </details>
  );
}
