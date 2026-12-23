import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { bookEntries } from '@/lib/book';
import { openSlots } from '@/lib/booking';
import { isPublic } from '@/lib/producers';
import { money } from '@/lib/format';
import { nextDays, TZ } from '@/lib/time';
import { ActionForm } from '@/components/action-form';
import { inputCls } from '@/components/fields';
import { NameInput } from '@/components/name-form';
import { requestBooking } from '@/app/bookings/actions';

export default async function RequestBooking({ params, searchParams }: {
  params: Promise<{ entryId: string }>; searchParams: Promise<{ service?: string; date?: string }>;
}) {
  const user = await requireUser();
  const { entryId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(entryId)) notFound();
  const [e] = await bookEntries(user.id, [entryId]);
  if (!e || !isPublic(e.producer)) notFound();
  const services = await db.query.services.findMany({
    where: and(eq(schema.services.producerId, e.producer.id), eq(schema.services.active, true)), orderBy: asc(schema.services.name),
  });
  const lookService = services.find((s) => s.id === e.look.serviceId);
  const sp = await searchParams;
  const service = services.find((s) => s.id === sp.service) ?? lookService ?? services[0];
  const days = nextDays(30);
  const date = days.includes(sp.date ?? '') ? sp.date! : days[1] ?? days[0];
  const slots = service ? await openSlots(e.producer.id, service.durationMinutes, date) : [];
  const dayLabel = (d: string) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${d}T12:00:00Z`));
  const timeLabel = (d: Date) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(d);
  const q = (o: Record<string, string>) => `?${new URLSearchParams({ service: service?.id ?? '', date, ...o })}`;

  return (
    <div className="space-y-5">
      <div className="flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={e.resultUrl ?? e.lookUrl} alt={e.look.title} className="h-28 w-21 rounded-xl object-cover" />
        <div>
          <h1 className="text-xl font-bold">Request this look</h1>
          <p className="text-sm text-neutral-600">{e.look.title} from <Link href={`/s/${e.producer.slug}`} className="underline">{e.producer.displayName}</Link></p>
          <p className="mt-1 text-xs text-neutral-500">Your name and try-on are shared with {e.producer.displayName} so they know who is booking and exactly what you want. Nothing is charged; the stylist confirms the time.</p>
        </div>
      </div>

      {services.length === 0 ? <p className="text-neutral-600">This stylist hasn’t listed services yet.</p> : (
        <>
          <form className="flex items-end gap-2">
            <input type="hidden" name="date" value={date} />
            <label className="flex-1 text-sm font-medium">Service
              <select name="service" defaultValue={service?.id} className={inputCls}>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {money(s.priceCents)} · {s.durationMinutes} min</option>)}
              </select>
            </label>
            <button className="rounded-full border border-neutral-300 px-3 py-2 text-sm">Update</button>
          </form>
          {lookService && <p className="text-xs text-neutral-500">{e.producer.displayName} does this look as {lookService.name}.</p>}

          <div className="space-y-2">
            <p className="text-sm font-medium">Day</p>
            <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 text-sm">
              {days.slice(0, 21).map((d) => (
                <Link key={d} href={q({ date: d })} scroll={false} className={`whitespace-nowrap rounded-full border px-3 py-1 ${d === date ? 'border-violet-600 bg-violet-600 text-white' : 'border-neutral-300'}`}>{dayLabel(d)}</Link>
              ))}
            </nav>
          </div>

          <ActionForm action={requestBooking} submitLabel="Send booking request" buttonClassName="w-full rounded-full bg-violet-600 px-4 py-3 font-medium text-white disabled:opacity-50">
            <input type="hidden" name="entryId" value={e.entry.id} />
            <input type="hidden" name="serviceId" value={service!.id} />
            <input type="hidden" name="date" value={date} />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Time (Atlanta)</legend>
              {slots.length === 0 ? <p className="text-sm text-neutral-500">No open times this day. Try another day.</p> : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.map((s) => (
                    <label key={s.toISOString()} className="cursor-pointer rounded-lg border border-neutral-300 px-2 py-2 text-center text-sm has-[:checked]:border-violet-600 has-[:checked]:bg-violet-50">
                      <input type="radio" name="startsAt" value={s.toISOString()} className="sr-only" required />{timeLabel(s)}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            <NameInput name={user.name} />
            <label className="block text-sm font-medium">Note for the stylist (optional)
              <textarea name="note" rows={2} className={inputCls} placeholder="Hair length now, allergies, questions…" />
            </label>
          </ActionForm>
        </>
      )}
    </div>
  );
}
