import type { Metadata } from 'next';
import Link from 'next/link';
import { WaitlistForm } from '@/components/waitlist-form';

const looks = [
  ['braids', 'Long black side-swept braids with curly ends'],
  ['blonde-bob', 'Wavy blonde bob'],
  ['curly-pixie', 'Black curly pixie cut'],
  ['body-wave', 'Long black body wave with a side part'],
  ['silver-pixie', 'Silver and black pixie cut swept back'],
  ['black-bob', 'Sleek black bob with a side part'],
];

const steps = [
  ['See the look', 'Try a stylist’s real work on your own photo with an AI preview.'],
  ['Find the artist', 'Every look comes from the stylist who did it. Save your favorites to your LOOQ BOOK.'],
  ['Book it', 'Send the stylist your look and ask for a time.'],
];

const title = 'LOOQSY is coming soon to Atlanta';
const description = 'Try a hairstyle on your own photo, then book the stylist who does it. Leave your email and we’ll tell you when it opens.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, url: '/join' },
  twitter: { card: 'summary_large_image' },
};

// Email signup while LOOQSY is in development. Social profiles link here, with ?from= naming the profile.
export default async function Join({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  const source = typeof from === 'string' ? from : null;
  return (
    <div className="space-y-12 py-4 sm:py-8">
      <section className="grid items-center gap-8 sm:grid-cols-2">
        <div className="space-y-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-600">Coming soon, starting in Atlanta</p>
          <h1 className="text-4xl font-bold leading-tight">See the look.<br />Find the artist.<br />Book it.</h1>
          <p className="text-neutral-600">Try a hairstyle on your own photo, then book the stylist who does it. We’re still building LOOQSY. Leave your email and we’ll tell you when it opens.</p>
          <WaitlistForm source={source} />
        </div>
        {/* Real try-on results of a test candidate who agreed to appear on a public page. If they change their mind, remove this figure, public/landing and opengraph-image.png. */}
        <figure className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {looks.map(([file, alt]) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={file} src={`/landing/${file}.webp`} width={600} height={750} alt={alt} className="w-full rounded-2xl" />
            ))}
          </div>
          <figcaption className="text-center text-xs text-neutral-500">One person, six looks. AI previews made with LOOQSY.</figcaption>
        </figure>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">How it will work</h2>
        <ol className="grid gap-5 sm:grid-cols-3">
          {steps.map(([name, text]) => (
            <li key={name}><h3 className="font-semibold">{name}</h3><p className="text-neutral-600">{text}</p></li>
          ))}
        </ol>
      </section>

      <section className="space-y-2 rounded-2xl bg-violet-50 p-5">
        <h2 className="font-semibold">Do hair in Atlanta?</h2>
        <p className="text-neutral-600">We’re looking for a small group of founding stylists now. It’s free during the pilot.</p>
        <Link href="/stylists" className="inline-block font-medium text-violet-700 underline">See how to join</Link>
      </section>
    </div>
  );
}
