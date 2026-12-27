import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

// Public: home, email signup, privacy and terms (Google and signed-out visitors must be able to open them), discovery,
// stylist portfolios and share links, sign-in. Everything else needs an account.
const isPublic = createRouteMatcher([
  '/', '/join', '/privacy', '/terms', '/looks(.*)', '/account-deleted', '/stylists(.*)', '/s/(.*)', '/sign-in(.*)', '/sign-up(.*)', '/api/files(.*)', '/api/jobs/run', '/api/track',
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) await auth.protect();
});

export const config = {
  matcher: ['/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)', '/(api|trpc)(.*)'],
};
