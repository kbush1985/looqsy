import { asc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { requireUser } from '@/lib/auth';

// Quoted, and a leading = + - or @ is escaped so a spreadsheet can't read an address as a formula.
const cell = (v: string) => `"${v.replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;

export async function GET() {
  await requireUser(['admin']);
  const rows = await db.query.waitlist.findMany({ orderBy: asc(schema.waitlist.createdAt) });
  const lines = [['email', 'interest', 'source', 'signed_up'], ...rows.map((r) => [r.email, r.interest, r.source ?? '', r.createdAt.toISOString()])];
  return new Response(lines.map((l) => l.map(cell).join(',')).join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="looqsy-signups.csv"', 'Cache-Control': 'private, no-store' },
  });
}
