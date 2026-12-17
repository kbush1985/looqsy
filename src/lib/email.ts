import 'server-only';

// Transactional email. Uses Resend's HTTP API when RESEND_API_KEY is set; otherwise logs to the console.
export async function sendEmail(to: string | null | undefined, subject: string, text: string) {
  if (!to) return;
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM ?? 'LOOQSY <bookings@looqsy.app>';
  if (!key) { console.log(`[email] to=${to} subject=${subject}\n${text}`); return; }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, text }),
    });
    if (!r.ok) console.error('email failed', r.status, await r.text());
  } catch (e) { console.error('email failed', e); }
}
