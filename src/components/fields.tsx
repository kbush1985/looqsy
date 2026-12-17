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

export function VerificationBadge({ state }: { state: 'self_reported' | 'verified' | 'rejected' }) {
  if (state === 'verified') return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Verified by LOOQSY</span>;
  if (state === 'self_reported') return <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">Credentials self-reported</span>;
  return null;
}
