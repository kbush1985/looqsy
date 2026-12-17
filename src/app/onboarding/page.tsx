import { redirect } from 'next/navigation';
import { getAppUser } from '@/lib/auth';
import { chooseRole } from './actions';

export default async function Onboarding() {
  const user = await getAppUser();
  if (!user) redirect('/sign-up');
  if (user.role) redirect(user.role === 'producer' ? '/studio' : user.role === 'admin' ? '/admin' : '/looks');
  return (
    <form action={chooseRole} className="space-y-4 py-6">
      <h1 className="text-2xl font-bold">How will you use LOOQSY?</h1>
      <button name="role" value="client" className="block w-full rounded-2xl border border-neutral-200 p-5 text-left hover:border-violet-500">
        <span className="font-semibold">I&apos;m looking for my next look</span>
        <span className="block text-sm text-neutral-600">Try stylists&apos; looks on your photo, save them and book.</span>
      </button>
      <button name="role" value="producer" className="block w-full rounded-2xl border border-neutral-200 p-5 text-left hover:border-violet-500">
        <span className="font-semibold">I&apos;m a stylist</span>
        <span className="block text-sm text-neutral-600">Show your work as try-on looks and take booking requests.</span>
      </button>
    </form>
  );
}
