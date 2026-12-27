import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLink } from '@/components/legal';

const title = 'Atlanta stylists: join the LOOQSY pilot';
const description = 'Let clients try your work on their own photo, then request it from you. Free for stylists during the Atlanta pilot.';

export const metadata: Metadata = {
  title: `${title} | LOOQSY`,
  description,
  openGraph: { title, description, images: '/opengraph-image.png' },
};

const steps = [
  ['Make your page', 'Sign up and choose “I’m a stylist”. If you opened this page inside Instagram, use your email, because Google sign-in doesn’t work there. Add your name, where you work and your Instagram.'],
  ['Add your looks', 'Upload clear photos of finished styles you did yourself, with the OK of the person pictured. Add your services, prices and hours.'],
  ['We check your page', 'Your page stays hidden until we’ve looked it over and approved it. We email you when it’s live. We also prepare each photo for try-on by hand, so a look may not be ready to try right away.'],
  ['Share your link', 'Once your page is live, you get a link and a QR code for your clients. They try on your looks and send you a request, and you confirm or decline it.'],
];

const faqs = [
  ['What does it cost?', 'Nothing during the pilot. LOOQSY doesn’t handle payment either: clients pay you directly, at your prices.'],
  ['Do I need a license?', 'You need whatever license Georgia requires for the services you offer. If you have one, add it to your profile so we can check it.'],
  ['How accurate are the try-ons?', 'They are AI previews that help a client show you what they want. They can get details like color, length or texture wrong, so you still have the consultation.'],
  ['Who owns my photos?', 'You do. You give us permission to show them on LOOQSY and use them for try-ons. You can remove a look at any time.'],
  ['Will you send me clients?', 'We can’t promise bookings. LOOQSY is new, and the first clients will mostly be the ones you share your link with.'],
];

const cta = 'inline-block rounded-full bg-violet-600 px-5 py-2.5 font-medium text-white';

// Where stylist outreach and ads send people. Joining is the normal sign-up, so nothing extra is collected here.
export default function ForStylists() {
  return (
    <div className="space-y-10 py-6">
      <section className="space-y-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-violet-600">For Atlanta stylists</p>
        <h1 className="text-4xl font-bold leading-tight">Let clients try on your work before they book.</h1>
        <p className="text-neutral-600">LOOQSY puts the styles you’ve done on a client’s own photo. They save the one they love and request it from you. We’re looking for a small group of founding stylists in Atlanta to start with.</p>
        <Link href="/sign-up" className={cta}>Join as a stylist</Link>
        <p className="text-sm text-neutral-500">Free during the pilot. Already joined? <Link href="/studio" className="text-violet-700 underline">Open your studio</Link>.</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">How it works</h2>
        <ol className="space-y-4">
          {steps.map(([name, text], i) => (
            <li key={name} className="flex gap-3">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-700">{i + 1}</span>
              <div><h3 className="font-medium">{name}</h3><p className="text-neutral-600">{text}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Questions stylists ask</h2>
        <dl className="space-y-4">
          {faqs.map(([q, a]) => <div key={q}><dt className="font-medium">{q}</dt><dd className="text-neutral-600">{a}</dd></div>)}
        </dl>
      </section>

      <section className="space-y-4 rounded-2xl bg-violet-50 p-5">
        <p className="font-medium">Braids, locs, natural styles, cuts, color or extensions: if you do hair in Atlanta, we’d love to see your work.</p>
        <Link href="/sign-up" className={cta}>Join as a stylist</Link>
        <p className="text-sm text-neutral-600">Questions first? Email <ContactLink />.</p>
      </section>
    </div>
  );
}
