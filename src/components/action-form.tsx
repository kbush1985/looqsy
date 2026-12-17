'use client';
import { useActionState, useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';

export type ActionState = { error?: string; ok?: boolean } | undefined;
type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

function Submit({ label, className }: { label: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={className ?? 'rounded-full bg-violet-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50'}>
      {pending ? 'Saving…' : label}
    </button>
  );
}

// A form bound to a server action that returns { error } or { ok }. Resets on success when `resetOnOk`.
export function ActionForm({ action, children, submitLabel, className, resetOnOk = false, buttonClassName }: {
  action: Action; children?: React.ReactNode; submitLabel: string; className?: string; resetOnOk?: boolean; buttonClassName?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className ?? 'space-y-3'}>
      {children}
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <Submit label={submitLabel} className={buttonClassName} />
    </form>
  );
}
