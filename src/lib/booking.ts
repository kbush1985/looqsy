import 'server-only';
import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import { db, schema } from '@/db';
import { weekdayOf, zonedToUtc } from '@/lib/time';

const STEP = 30; // minutes between offered start times
const MIN_LEAD_MS = 2 * 3600_000; // no requests for times less than 2 hours away

// Start times (UTC) a client can request on a local date for a service, from the stylist's weekly windows,
// skipping times that overlap requested or confirmed bookings.
export async function openSlots(producerId: string, durationMinutes: number, date: string) {
  const windows = await db.query.availability.findMany({
    where: and(eq(schema.availability.producerId, producerId), eq(schema.availability.weekday, weekdayOf(date))),
  });
  if (windows.length === 0) return [];
  const dayStart = zonedToUtc(date, 0), dayEnd = zonedToUtc(date, 24 * 60);
  const taken = await db.select({ startsAt: schema.bookings.startsAt, duration: schema.services.durationMinutes })
    .from(schema.bookings).innerJoin(schema.services, eq(schema.bookings.serviceId, schema.services.id))
    .where(and(
      eq(schema.bookings.producerId, producerId),
      inArray(schema.bookings.status, ['requested', 'confirmed']),
      gte(schema.bookings.startsAt, new Date(dayStart.getTime() - 24 * 3600_000)),
      lt(schema.bookings.startsAt, dayEnd),
    ));
  const busy = taken.map((b) => [b.startsAt.getTime(), b.startsAt.getTime() + b.duration * 60_000]);
  const now = Date.now();
  const slots: Date[] = [];
  for (const w of windows) {
    for (let m = w.startMinute; m + durationMinutes <= w.endMinute; m += STEP) {
      const start = zonedToUtc(date, m);
      const s = start.getTime(), e = s + durationMinutes * 60_000;
      if (s < now + MIN_LEAD_MS) continue;
      if (busy.some(([bs, be]) => s < be && bs < e)) continue;
      slots.push(start);
    }
  }
  return slots.sort((a, b) => a.getTime() - b.getTime());
}
