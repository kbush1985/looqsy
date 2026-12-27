'use client';
import { useActionState } from 'react';
import Link from 'next/link';
import { joinWaitlist } from '@/app/waitlist-actions';

export function WaitlistForm({ source }: { source: string | null }) {
  const [state, action, pending] = useActionState(joinWaitlist, undefined);
  if (state?.ok) {
    return (
      <div role="status" className="rounded-2xl bg-violet-50 p-5">
        <p className="text-lg font-semibold">You’re on the list.</p>
        <p className="text-neutral-600">We’ll email you when LOOQSY opens.</p>
      </div>
    );
  }
  return (
    // React resets a form after its action runs. Stopping that keeps what the person entered when there's an error.
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-4">
      <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <legend className="mb-1.5 text-sm font-medium">I’m a</legend>
        {[['client', 'Client'], ['stylist', 'Stylist']].map(([value, label], i) => (
          <label key={value} className="flex items-center gap-2">
            <input type="radio" name="interest" value={value} defaultChecked={i === 0} className="h-4 w-4 accent-violet-600" />{label}
          </label>
        ))}
      </fieldset>
      <div className="space-y-1.5">
        <label htmlFor="waitlist-email" className="block text-sm font-medium">Email</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          {/* 16px text, so iPhones don't zoom in on the field */}
          <input id="waitlist-email" name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com"
            aria-describedby={state?.error ? 'waitlist-error' : undefined}
            className="min-w-0 flex-1 rounded-full border border-neutral-400 px-4 py-2.5 text-base focus:border-violet-600 focus:outline-2 focus:outline-violet-600" />
          <button disabled={pending} className="whitespace-nowrap rounded-full bg-violet-600 px-5 py-2.5 font-medium text-white disabled:opacity-50">
            {pending ? 'Saving…' : 'Notify me'}
          </button>
        </div>
        {state?.error && <p id="waitlist-error" role="alert" className="text-sm text-red-600">{state.error}</p>}
      </div>
      <div aria-hidden className="absolute -left-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {source && <input type="hidden" name="source" value={source} />}
      <p className="text-xs text-neutral-500">We’ll only email you about LOOQSY, and you can leave the list at any time. See our <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
    </form>
  );
}
