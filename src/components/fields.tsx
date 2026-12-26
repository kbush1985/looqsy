export const inputCls = 'mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-violet-500 focus:outline-none';

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-neutral-500">{hint}</span>}
    </label>
  );
}

// Shown to the stylist and admins on a page clients can't open yet.
export function PreviewNotice() {
  return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Preview: only the stylist and LOOQSY can see this. It isn&apos;t public until LOOQSY approves the page.</p>;
}

export function VerificationBadge({ state }: { state: 'self_reported' | 'verified' | 'rejected' }) {
  if (state === 'verified') return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Verified by LOOQSY</span>;
  if (state === 'self_reported') return <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">Credentials self-reported</span>;
  return null;
}
