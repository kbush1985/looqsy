import Link from 'next/link';
import { CONTACT_EMAIL, LAST_UPDATED } from '@/lib/legal';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="space-y-8 pb-6 leading-relaxed text-neutral-700">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-neutral-900">{title}</h1>
        <p className="text-sm text-neutral-500">Last updated {LAST_UPDATED}</p>
      </header>
      {children}
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">
      <h2 className="text-xl font-semibold text-neutral-900">{title}</h2>
      {children}
    </section>
  );
}

export function ContactLink() {
  return <a href={`mailto:${CONTACT_EMAIL}`} className="text-violet-700 underline">{CONTACT_EMAIL}</a>;
}

// Shown under the sign-in and sign-up forms, because either one can create an account.
export function AgreementNote() {
  return (
    <p className="max-w-sm text-center text-xs text-neutral-500">
      By continuing, you agree to the <Link href="/terms" className="underline">Terms of Service</Link> and
      acknowledge the <Link href="/privacy" className="underline">Privacy Policy</Link>.
    </p>
  );
}
