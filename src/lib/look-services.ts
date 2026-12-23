import 'server-only';
import { and, eq, inArray, notInArray } from 'drizzle-orm';
import { db, schema } from '@/db';

// A look is booked as one service; a service can have many looks (looks.service_id).
// Stylists can set the link from either side. Both functions only touch the stylist's own rows.

async function requireOwnService(producerId: string, serviceId: string) {
  const s = await db.query.services.findFirst({ where: and(eq(schema.services.id, serviceId), eq(schema.services.producerId, producerId)) });
  if (!s) throw new Error('Pick one of your own services.');
}

export async function setLookService(producerId: string, lookId: string, serviceId: string | null) {
  if (serviceId) await requireOwnService(producerId, serviceId);
  await db.update(schema.looks).set({ serviceId }).where(and(eq(schema.looks.id, lookId), eq(schema.looks.producerId, producerId)));
}

// Makes `lookIds` the service's looks: others are disconnected, and looks from another service move here.
// Removed (hidden) looks aren't on the form, so they keep the service they had.
export async function setServiceLooks(producerId: string, serviceId: string, lookIds: string[]) {
  await requireOwnService(producerId, serviceId);
  const own = and(eq(schema.looks.producerId, producerId), eq(schema.looks.hidden, false));
  await db.transaction(async (tx) => {
    await tx.update(schema.looks).set({ serviceId: null }).where(and(own, eq(schema.looks.serviceId, serviceId), notInArray(schema.looks.id, lookIds)));
    await tx.update(schema.looks).set({ serviceId }).where(and(own, inArray(schema.looks.id, lookIds)));
  });
}
