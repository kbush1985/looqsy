export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function minutesToLabel(m: number) {
  const h = Math.floor(m / 60), min = m % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${suffix}`;
}

export function labelToMinutes(v: string) {
  const [h, m] = v.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) throw new Error('Invalid time');
  return h * 60 + m;
}

export const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'stylist';
}

// Style attribute vocabulary for portfolio looks (manuscript ch. 25 classification). Working list, extend with founding producers.
export const LOOK_ATTRIBUTES = {
  styleFamily: ['Braids', 'Locs', 'Twists', 'Natural / curls', 'Silk press', 'Cut', 'Color', 'Extensions / sew-in', 'Wig install', 'Updo', 'Other'],
  length: ['Short', 'Medium', 'Long', 'Extra long'],
  texture: ['Straight', 'Wavy', 'Curly', 'Coily', 'Kinky'],
} as const;
