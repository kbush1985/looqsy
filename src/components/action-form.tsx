'use client';
import { useActionState, useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';
import { shrinkPhotos } from '@/lib/shrink-photo';

export type ActionState = { error?: string; ok?: boolean } | undefined;
type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

function Submit({ label, pendingLabel = 'Saving…', className }: { label: string; pendingLabel?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={className ?? 'rounded-full bg-violet-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50'}>
      {pending ? pendingLabel : label}
    </button>
  );
}

// A form bound to a server action that returns { error } or { ok }. Resets on success when `resetOnOk`.
// Photos in the form are shrunk in the browser before they are sent.
export function ActionForm({ action, children, submitLabel, pendingLabel, className, resetOnOk = false, buttonClassName, okMessage }: {
  action: Action; children?: React.ReactNode; submitLabel: string; pendingLabel?: string; className?: string; resetOnOk?: boolean; buttonClassName?: string; okMessage?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(async (prev, fd) => {
    let ready: FormData;
    try { ready = await shrinkPhotos(fd); } catch (e) { return { error: e instanceof Error ? e.message : 'Please try a different photo.' }; }
    return action(prev, ready);
  }, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className ?? 'space-y-3'}>
      {children}
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && okMessage && <p role="status" className="text-sm text-emerald-700">{okMessage}</p>}
      <Submit label={submitLabel} pendingLabel={pendingLabel} className={buttonClassName} />
    </form>
  );
}
