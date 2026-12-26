import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { getProducerForUser } from '@/lib/producers';
import { deleteMyImages } from '@/app/book/actions';
import { NameForm } from '@/components/name-form';
import { DeleteAccountForm } from './delete-form';

export default async function Account() {
  const user = await requireUser();
  const stylist = await getProducerForUser(user.id);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Your account</h1>
        {user.email && <p className="text-sm text-neutral-600">{user.email}</p>}
      </div>
      <section className="space-y-3 rounded-2xl border border-neutral-200 p-4 text-sm">
        <h2 className="font-semibold">Your name</h2>
        <NameForm name={user.name} />
      </section>
      <section className="space-y-3 rounded-2xl border border-neutral-200 p-4 text-sm">
        <h2 className="font-semibold">Delete my photos</h2>
        <p className="text-neutral-600">Deletes your selfie, your try-on images and any result photos you shared after an appointment, and empties your LOOQ BOOK. Your account and bookings stay. It can’t be undone.</p>
        <form action={deleteMyImages}><button className="rounded-full border border-red-600 px-4 py-2 font-medium text-red-600">Delete all my photos</button></form>
      </section>
      <section className="space-y-3 rounded-2xl border border-neutral-200 p-4 text-sm">
        <h2 className="font-semibold">Delete my account</h2>
        {user.role === 'admin' ? <p className="text-neutral-600">Admin accounts can’t be deleted here.</p> : (
          <>
            <ul className="ml-5 list-disc space-y-1 text-neutral-600">
              <li>Your sign-in, your details, all your photos and your LOOQ BOOK are deleted.</li>
              <li>Your bookings are deleted. Upcoming ones are cancelled, and we email the stylist.</li>
              {stylist && <li>Your stylist page, license details, hours and portfolio photos are deleted. Upcoming bookings with you are cancelled, and we email those clients. Clients keep the previews they already made of themselves, without your name or photo.</li>}
            </ul>
            <DeleteAccountForm />
          </>
        )}
      </section>
      <Link href="/privacy" className="text-sm text-violet-700 underline">Privacy Policy</Link>
    </div>
  );
}
