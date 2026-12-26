'use client';
import { useOptimistic, useState, useTransition } from 'react';
import type { ActionState } from '@/components/action-form';

// The service clients book for one portfolio look. Saves as soon as the stylist picks one.
export function LookServiceSelect({ lookId, lookTitle, serviceId, services, action }: {
  lookId: string; lookTitle: string; serviceId: string | null;
  services: { id: string; name: string; active: boolean }[];
  action: (lookId: string, serviceId: string | null) => Promise<ActionState>;
}) {
  const [value, setValue] = useOptimistic(serviceId ?? '');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div>
      <select
        aria-label={`Service for ${lookTitle}`} value={value} disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          start(async () => {
            setValue(next);
            const r = await action(lookId, next || null);
            start(() => setError(r?.error));
          });
        }}
        className="block w-full truncate rounded-lg border border-neutral-300 px-2 py-1.5 text-xs focus:border-violet-500 focus:outline-none disabled:opacity-60"
      >
        <option value="">No service yet</option>
        {services.map((s) => <option key={s.id} value={s.id}>{s.name}{s.active ? '' : ' (paused)'}</option>)}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
