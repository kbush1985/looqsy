import { requireUser } from '@/lib/auth';

export default async function Studio() {
  const user = await requireUser(['producer', 'admin']);
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-bold">Your studio</h1>
      <p className="text-neutral-600">Welcome{user.name ? `, ${user.name}` : ''}. Profile, services, availability and portfolio come next.</p>
    </section>
  );
}
