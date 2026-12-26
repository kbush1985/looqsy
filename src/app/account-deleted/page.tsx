import Link from 'next/link';

export default function AccountDeleted() {
  return (
    <div className="space-y-3 py-6">
      <h1 className="text-2xl font-bold">Your account is deleted</h1>
      <p className="text-neutral-600">Your photos and details have been removed from LOOQSY. Thank you for trying it.</p>
      <Link href="/" className="text-violet-700 underline">Back to LOOQSY</Link>
    </div>
  );
}
