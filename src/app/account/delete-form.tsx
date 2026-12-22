'use client';
import { useClerk } from '@clerk/nextjs';
import { ActionForm, type ActionState } from '@/components/action-form';
import { deleteMyAccount } from './actions';

export function DeleteAccountForm() {
  const { signOut } = useClerk();
  async function submit(prev: ActionState, fd: FormData): Promise<ActionState> {
    const res = await deleteMyAccount(prev, fd);
    if (!res?.ok) return res;
    // The sign-in is already gone; clear what this browser remembers, then leave.
    try { await signOut(() => {}); } catch { /* nothing left to sign out of */ }
    // A full page load, so nothing from the deleted account stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/account-deleted');
    return res;
  }
  return (
    <ActionForm action={submit} submitLabel="Delete my account" pendingLabel="Deleting…"
      buttonClassName="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
      <label className="flex items-start gap-2">
        <input type="checkbox" name="confirm" required className="mt-1" />
        <span>I understand that this can’t be undone.</span>
      </label>
    </ActionForm>
  );
}
