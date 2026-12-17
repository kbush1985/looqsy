import 'server-only';
import { db, schema } from '@/db';

// Funnel event names (manuscript ch. 15). Keep this list as the single source of truth.
export type EventName =
  | 'look_viewed' | 'producer_viewed' | 'share_link_opened'
  | 'selfie_uploaded' | 'tryon_requested' | 'tryon_succeeded' | 'tryon_failed' | 'tryon_rated'
  | 'looqbook_saved' | 'looqbook_removed'
  | 'booking_requested' | 'booking_confirmed' | 'booking_declined' | 'booking_completed'
  | 'outcome_submitted';

export async function track(name: EventName, userId: string | null, props: Record<string, unknown> = {}) {
  try {
    await db.insert(schema.events).values({ name, userId, props });
  } catch (e) {
    console.error('track failed', name, e); // analytics must never break the product flow
  }
}
