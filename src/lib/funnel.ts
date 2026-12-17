import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '@/db';

const n = (v: unknown) => Number(v ?? 0);

// Pilot funnel (manuscript ch. 15) and the pilot success check (ch. 33: "a successful hair transfer and booking").
export async function funnel() {
  const [ev] = await db.execute<Record<string, unknown>>(sql`
    select
      count(*) filter (where name = 'share_link_opened') as share_opens,
      count(*) filter (where name = 'look_viewed') as look_views,
      count(distinct user_id) filter (where name = 'selfie_uploaded') as selfie_users,
      count(distinct props->>'tryonId') filter (where name = 'looqbook_saved') as saved_tryons,
      count(distinct props->>'tryonId') filter (where name = 'booking_requested') as booked_tryons
    from events`);
  const [tr] = await db.execute<Record<string, unknown>>(sql`
    select count(*) as requested,
      count(*) filter (where status = 'succeeded') as succeeded,
      count(*) filter (where status = 'failed') as failed,
      count(*) filter (where rating = 1) as thumbs_up,
      count(*) filter (where rating is not null) as rated
    from tryons`);
  const [bk] = await db.execute<Record<string, unknown>>(sql`
    select count(*) as requested,
      count(*) filter (where status in ('confirmed', 'completed')) as confirmed,
      count(*) filter (where status = 'completed') as completed,
      (select count(*) from outcomes) as outcomes,
      (select round(avg(rating)::numeric, 1) from outcomes) as avg_rating
    from bookings`);
  const [cost] = await db.execute<Record<string, unknown>>(sql`
    select coalesce(sum(cost_micros), 0) as micros, round(avg(latency_ms) filter (where succeeded)) as latency
    from generation_ledger`);
  // Bookings whose attached try-on succeeded: the pilot success evidence.
  const success = await db.execute<{ id: string; status: string; starts_at: string; rating: number | null; stylist: string; look: string }>(sql`
    select b.id, b.status, b.starts_at, t.rating, p.display_name as stylist, l.title as look
    from bookings b
    join looqbook_entries e on e.id = b.looqbook_entry_id
    join tryons t on t.id = e.tryon_id and t.status = 'succeeded'
    join producers p on p.id = b.producer_id
    join looks l on l.id = t.look_id
    where b.status in ('confirmed', 'completed')
    order by b.starts_at desc limit 20`);
  const saved = n(ev.saved_tryons), booked = n(ev.booked_tryons);
  return {
    shareOpens: n(ev.share_opens), lookViews: n(ev.look_views), selfieUsers: n(ev.selfie_users),
    tryons: n(tr.requested), succeeded: n(tr.succeeded), failed: n(tr.failed), thumbsUp: n(tr.thumbs_up), rated: n(tr.rated),
    saved, booked, lbr: saved ? booked / saved : null,
    bookings: n(bk.requested), confirmed: n(bk.confirmed), completed: n(bk.completed), outcomes: n(bk.outcomes), avgRating: bk.avg_rating as string | null,
    costUsd: n(cost.micros) / 1e6, latencyMs: cost.latency == null ? null : n(cost.latency),
    success: [...success],
  };
}
