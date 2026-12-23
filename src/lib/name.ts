import { z } from 'zod';

// The name a stylist sees on a booking request. People who sign in with an emailed code
// never gave one, so the app asks for it before their first request.
export const personName = z.string().trim().transform((s) => s.replace(/\s+/g, ' '))
  .pipe(z.string().min(2, 'Enter your name so the stylist knows who is booking.').max(80, 'That name is too long.'));
