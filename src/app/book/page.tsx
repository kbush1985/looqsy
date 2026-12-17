import { requireUser } from '@/lib/auth';

export default async function LooqBook() {
  await requireUser(['client', 'admin']);
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-bold">LOOQ BOOK</h1>
      <p className="text-neutral-600">Looks you try on and save will appear here.</p>
    </section>
  );
}
