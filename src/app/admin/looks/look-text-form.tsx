'use client';
import { useActionState, useState } from 'react';
import { inputCls } from '@/components/fields';
import { saveLookText } from './actions';

// The fields are controlled so that text the server refuses stays on screen to be corrected.
export function LookTextForm({ id, ...saved }: { id: string; description: string; extra: string; touchup: boolean }) {
  const [state, action, pending] = useActionState(saveLookText, undefined);
  const [description, setDescription] = useState(saved.description);
  const [extra, setExtra] = useState(saved.extra);
  const [touchup, setTouchup] = useState(saved.touchup);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <label className="block text-sm">Description the model is given
        <textarea name="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={1000} className={inputCls}
          placeholder="e.g. a voluminous high-top puff, brushed smoothly straight back into the puff with no parting" />
      </label>
      <label className="block text-sm">Extra instruction (optional)
        <input name="extra" value={extra} onChange={(e) => setExtra(e.target.value)} className={inputCls} placeholder="e.g. There is no visible line or parting on the scalp." />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="touchup" checked={touchup} onChange={(e) => setTouchup(e.target.checked)} /> Run the part-line touch-up on results
      </label>
      <button disabled={pending} className="rounded-full border border-neutral-300 px-3 py-1 text-xs disabled:opacity-50">{pending ? 'Saving…' : 'Save text'}</button>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">Saved. Approve the look again to use it.</p>}
      <p className="text-xs text-neutral-500">Saving changes clears the approval.</p>
    </form>
  );
}
