import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { getAppUser } from '@/lib/auth';
import { currentSelfie, lookForViewer, otherLooksForService } from '@/lib/looks';
import { storage } from '@/lib/storage';
import { money } from '@/lib/format';
import { ActionForm } from '@/components/action-form';
import { LookStrip } from '@/components/look-strip';
import { PreviewNotice, VerificationBadge } from '@/components/fields';
import { TrackView } from '@/components/track-view';
import { tryWithCurrentSelfie, uploadSelfieAndTry } from '@/app/tryons/actions';

// Interim consent wording, pending the lawyer's review. Keep it in step with "Who sees your information" in src/app/privacy/page.tsx.
function SelfieUpload({ lookId, again }: { lookId: string; again?: boolean }) {
  return (
    <ActionForm action={uploadSelfieAndTry} submitLabel={again ? 'Use this new photo' : 'Upload and try it on'} buttonClassName="w-full rounded-full bg-violet-600 px-4 py-3 font-medium text-white disabled:opacity-50">
      <input type="hidden" name="lookId" value={lookId} />
      <label className="block text-sm font-medium">
        {again ? 'Or use a new photo' : 'Your photo'}
        <span className="block text-xs font-normal text-neutral-500">Take a new selfie or choose one from your photos. Face the camera, hair visible, good light.</span>
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="mt-2 block text-sm" />
      </label>
      <label className="flex items-start gap-2 text-xs text-neutral-600">
        <input type="checkbox" name="consent" className="mt-0.5" />
        <span>I agree that LOOQSY uses an AI model on this photo of me to preview hairstyles. My photo and results are not public. A stylist sees a result only if I attach it to a booking request. The small team that runs LOOQSY can reach my photo and results when needed to run the service, give support or look into a problem. Companies that run parts of the service for LOOQSY, such as photo storage and AI servers, handle them too. I can delete my photo and results at any time from my LOOQ BOOK.</span>
      </label>
      <p className="text-xs text-neutral-500">More about how we handle photos: <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
    </ActionForm>
  );
}

export default async function LookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getAppUser();
  const row = await lookForViewer(id, user);
  if (!row) notFound();
  const { look, producer, live } = row;
  const [img, service] = await Promise.all([
    storage.signedUrl(look.imageKey),
    look.serviceId ? db.query.services.findFirst({ where: eq(schema.services.id, look.serviceId) }) : null,
  ]);
  const others = service?.active ? await otherLooksForService(service.id, look.id) : [];
  const otherUrls = await Promise.all(others.map((l) => storage.signedUrl(l.imageKey)));
  const selfie = user ? await currentSelfie(user.id) : null;
  const attrs = Object.values(look.attributes).filter(Boolean) as string[];

  return (
    <div className="space-y-5">
      {live ? <TrackView name="look_viewed" props={{ lookId: look.id, producerId: producer.id }} /> : <PreviewNotice />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt={look.title} className="max-h-[70vh] w-full rounded-2xl object-cover" />
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{look.title}</h1>
        <p className="text-sm">by <Link href={`/s/${producer.slug}`} className="font-medium underline">{producer.displayName}</Link> <VerificationBadge state={producer.verification} /></p>
        {attrs.length > 0 && <p className="text-sm text-neutral-600">{attrs.join(' · ')}</p>}
        {service && service.active && <p className="text-sm text-neutral-600">{service.name} · {money(service.priceCents)} · {service.durationMinutes} min</p>}
      </div>

      {live && <section className="space-y-3 rounded-2xl bg-violet-50 p-4">
        <h2 className="font-semibold">See it on you</h2>
        {!user ? (
          <Link href={`/sign-up?redirect_url=/looks/${look.id}`} className="block rounded-full bg-violet-600 px-4 py-3 text-center font-medium text-white">Sign up to try it on</Link>
        ) : !user.role ? (
          <Link href="/onboarding" className="block rounded-full bg-violet-600 px-4 py-3 text-center font-medium text-white">Finish setting up your account</Link>
        ) : selfie?.imageKey ? (
          <>
            <ActionForm action={tryWithCurrentSelfie} submitLabel="Try it on with my photo" buttonClassName="w-full rounded-full bg-violet-600 px-4 py-3 font-medium text-white disabled:opacity-50">
              <input type="hidden" name="lookId" value={look.id} />
            </ActionForm>
            <details className="text-sm"><summary className="cursor-pointer text-violet-700">Use a different photo</summary><div className="pt-3"><SelfieUpload lookId={look.id} again /></div></details>
          </>
        ) : (
          <SelfieUpload lookId={look.id} />
        )}
      </section>}

      {others.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">More {service!.name} looks</h2>
          <LookStrip looks={others.map((l, i) => ({ id: l.id, title: l.title, url: otherUrls[i] }))} />
        </section>
      )}
    </div>
  );
}
