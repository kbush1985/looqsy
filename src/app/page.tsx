import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { Landing } from '@/components/landing';

// While LOOQSY is in development, visitors get the landing page and people with an account get the app's home.
export default async function Home({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { userId } = await auth();
  if (!userId) {
    const { from } = await searchParams;
    return <Landing source={typeof from === 'string' ? from : null} />;
  }
  return (
    <section className="space-y-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-widest text-violet-600">Atlanta pilot</p>
      <h1 className="text-4xl font-bold leading-tight">See the look.<br />Find the artist.<br />Book it.</h1>
      <p className="text-neutral-600">Try a stylist&apos;s real work on your own photo, save it to your LOOQ BOOK, and request it from the stylist who made it.</p>
      <div className="flex gap-3">
        <Link href="/looks" className="rounded-full bg-violet-600 px-5 py-2.5 font-medium text-white">Browse looks</Link>
        <Link href="/stylists" className="rounded-full border border-neutral-300 px-5 py-2.5 font-medium">I&apos;m a stylist</Link>
      </div>
    </section>
  );
}
