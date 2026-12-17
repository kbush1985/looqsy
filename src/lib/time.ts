// Atlanta pilot: all stylist hours are in this zone.
export const TZ = 'America/New_York';

function tzOffsetMinutes(at: Date, tz = TZ) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return (asUtc - at.getTime()) / 60000;
}

// Local wall-clock date (YYYY-MM-DD) + minutes after midnight in TZ -> UTC Date.
export function zonedToUtc(date: string, minutes: number, tz = TZ) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60));
  const first = new Date(guess.getTime() - tzOffsetMinutes(guess, tz) * 60000);
  // Re-check once around DST transitions.
  return new Date(guess.getTime() - tzOffsetMinutes(first, tz) * 60000);
}

export function localDateString(at: Date, tz = TZ) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

export function weekdayOf(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function formatWhen(at: Date, tz = TZ) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(at);
}

export function nextDays(n: number, from = new Date()) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(localDateString(new Date(from.getTime() + i * 86_400_000)));
  return [...new Set(out)];
}
