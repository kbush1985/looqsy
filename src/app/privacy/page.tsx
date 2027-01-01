import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLink, LegalPage, LegalSection } from '@/components/legal';
import { GOVERNING_STATE, LEGAL_ENTITY } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Privacy Policy | LOOQSY',
  description: 'What LOOQSY collects, how your photos and try-ons are handled, who sees them and how to delete them.',
};

// Every statement here describes what the app does today. If you change what is collected, stored,
// shared or deleted, change this page (and LAST_UPDATED in src/lib/legal.ts) in the same pull request.
export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <section className="space-y-3">
        <p>LOOQSY is run by {LEGAL_ENTITY}, a {GOVERNING_STATE} limited liability company (“LOOQSY”, “we”, “us”). It lets you preview a stylist’s real work on your own photo, save the looks you like, and ask the stylist for a booking. This policy covers looqsy.ai.</p>
        <div className="space-y-2 rounded-2xl bg-violet-50 p-4">
          <p className="font-semibold text-neutral-900">The short version</p>
          <ul className="ml-5 list-disc space-y-1">
            <li>Your selfie is used to make the hairstyle previews you ask for.</li>
            <li>Your photo and previews are not public. A stylist sees a preview only if you attach it to a booking request.</li>
            <li>You can delete all your photos, or your whole account, in the app at any time.</li>
            <li>We don’t sell your personal information, show ads, or use your photos to train AI models.</li>
          </ul>
        </div>
      </section>

      <LegalSection title="Your photos and try-ons">
        <p>We ask for your agreement before you upload a selfie. This is what happens to it:</p>
        <ul>
          <li><strong>Upload.</strong> Large photos are made smaller on your device first. Before we store any photo you upload, we remove the hidden details your camera saved in the file, such as where and when it was taken.</li>
          <li><strong>Storage.</strong> Your selfie and previews are kept in private storage. The app shows them through links that expire.</li>
          <li><strong>Making the preview.</strong> Your selfie is sent through a temporary link to an AI model that we run on servers rented from RunPod. The model creates a new picture of you with the stylist’s look. Our software there is built not to keep your selfie or the preview once the job is done.</li>
          <li><strong>Replacing your selfie.</strong> We keep one selfie at a time. When you upload a new one, the old one is deleted from our storage. Previews already made from it stay until you delete them.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your face">
        <p>To place a hairstyle, our software sorts the parts of your selfie into areas such as hair, face, skin, clothes and accessories, and checks whether you are wearing glasses. The AI model then uses the photo to keep the preview looking like you.</p>
        <p>We don’t use your photo to identify you or to match you with other photos, and we don’t create or store a faceprint or face template.</p>
      </LegalSection>

      <LegalSection title="What else we collect">
        <ul>
          <li><strong>Email signups.</strong> If you leave your email on our signup page, we keep the address, whether you said you are a client or a stylist, when you signed up, and which link brought you to us (for example, our Instagram). You don’t need an account.</li>
          <li><strong>Account details.</strong> Your name (from Google if you sign in that way, or when you add it; we ask for it when you request a booking), your email address, and whether you joined as a client or a stylist.</li>
          <li><strong>What you do with looks.</strong> The looks you try on, save, remove and rate.</li>
          <li><strong>Your agreement.</strong> When you upload a selfie, we record the wording you agreed to and when.</li>
          <li><strong>Bookings.</strong> The stylist, service, date and time, the look you attached, and any note you write. Please only put health details, such as an allergy, in a note if you want the stylist to have them.</li>
          <li><strong>Results after an appointment.</strong> Your rating, and a comment and photo if you choose to add them.</li>
          <li><strong>Stylist details.</strong> Your business name, bio, service area, Instagram handle, license state and number, services, prices, hours, and portfolio photos.</li>
          <li><strong>Activity in the app.</strong> We record events such as a look or stylist page being viewed, a try-on being made, or a booking being requested. If you are signed in, the event is linked to your account.</li>
          <li><strong>Technical information.</strong> The companies that host the app and handle sign-in process information such as your IP address and browser type to run and protect the service.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Signing in with Google">
        <p>If you choose Google sign-in, Google shares your name, email address and profile picture with us through Clerk, our sign-in provider. We use them to create your account, sign you in and contact you about your bookings. We don’t get your Google password, and we don’t ask for access to your Gmail, Drive, calendar or contacts.</p>
        <p>We don’t sell Google user data, use it for advertising, or use it to develop, improve or train AI models. It is shared only as described under “Who sees your information”, kept as described under “How long we keep things”, and deleted when you delete your account or ask us to. Our use of information received from Google follows the <a href="https://developers.google.com/terms/api-services-user-data-policy" className="text-violet-700 underline">Google API Services User Data Policy</a>, including its Limited Use requirements.</p>
      </LegalSection>

      <LegalSection title="How we use information">
        <ul>
          <li>To make your previews and keep your LOOQ BOOK.</li>
          <li>To send booking requests to stylists, and to email you about your bookings or your stylist page.</li>
          <li>To email you news about LOOQSY, such as when it opens, if you signed up for that.</li>
          <li>To review new stylists’ pages and license details, and prepare their portfolio photos for try-on.</li>
          <li>To understand how the app is used, fix problems and improve it.</li>
          <li>To keep the service safe, enforce our <Link href="/terms" className="text-violet-700 underline">terms</Link> and meet legal obligations.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Who sees your information">
        <ul>
          <li><strong>The stylist you ask to book.</strong> They see your name, the service and time, your note, and the preview you attached. They don’t see your original selfie or your other previews in the app.</li>
          <li><strong>Everyone, for stylist pages.</strong> A stylist’s name, bio, service area, Instagram handle, services, prices, portfolio photos and license status are public once we approve the page. Until then, only the stylist and the LOOQSY team can see it. The license number itself is not shown publicly.</li>
          <li><strong>Everyone, for how often a look is tried on.</strong> Each look shows the number of times it has been tried on. It is only a number. We don’t show who tried it on.</li>
          <li><strong>The LOOQSY team.</strong> A small number of people who run LOOQSY can reach stored information when they need it to operate the service, give support or look into a problem.</li>
          <li><strong>Companies that run the service for us.</strong> Vercel (app hosting), Neon (database), Cloudflare (photo storage and email forwarding), RunPod (AI servers), Clerk (sign-in) and Resend (emails we send). They may process information in the United States and other countries.</li>
          <li><strong>When the law requires it,</strong> or when it is needed to protect someone’s safety or rights.</li>
          <li><strong>A new owner,</strong> if LOOQSY is sold or merged.</li>
        </ul>
        <p>We don’t sell your personal information or share it for targeted advertising.</p>
      </LegalSection>

      <LegalSection title="Deleting your photos and account">
        <ul>
          <li><strong>All your photos.</strong> Open your LOOQ BOOK or <Link href="/account" className="text-violet-700 underline">your account</Link> and choose “Delete all my photos”. This deletes your selfie, your previews and any photos you added after an appointment from our storage, stops any try-on still being made, and empties your LOOQ BOOK. A stylist you sent a preview to will no longer see it in LOOQSY.</li>
          <li><strong>One saved look.</strong> “Remove” takes a look out of your LOOQ BOOK, but doesn’t delete the preview image.</li>
          <li><strong>Stylist portfolio photos.</strong> Removing a look takes it off your page. If a client has already tried it on, we keep the photo so their history still works. Email us if you need it deleted completely.</li>
          <li><strong>Your account.</strong> Open <Link href="/account" className="text-violet-700 underline">your account</Link> and choose “Delete my account”. This deletes your sign-in, your details, all your photos, your LOOQ BOOK, and your bookings with their notes, ratings and comments. Upcoming bookings are cancelled and we email the stylist. You can also email <ContactLink /> from the address on your account and ask us to do it. We may need to keep some records where the law requires it.</li>
          <li><strong>Email signups.</strong> Email <ContactLink /> and we will take you off the list and delete your address from it. Deleting your account also removes its email address from the list.</li>
          <li><strong>A stylist’s account.</strong> This also deletes your page, license details, hours and portfolio photos. Upcoming bookings are cancelled and we email those clients. Previews that clients already made are pictures of them, so they keep those, along with the name of the look and of any service they booked, but not your name or photos.</li>
        </ul>
      </LegalSection>

      <LegalSection title="How long we keep things">
        <p>We don’t delete information automatically after a set time. We keep your selfie until you replace or delete it, and your previews, bookings and account details until you delete them or ask us to. We keep an email signup until you ask us to delete it. After you delete your photos, we keep a record that a try-on took place and of what you agreed to when you uploaded your selfie, without the pictures. After you delete your account, we keep only activity counts that are no longer linked to you. Emails we already sent about a booking can’t be taken back.</p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>We use cookies and similar storage needed to sign you in, keep you signed in and protect your account. We don’t use advertising cookies.</p>
      </LegalSection>

      <LegalSection title="Security">
        <p>Connections to LOOQSY are encrypted, photo storage is private, and access to personal information is limited. No online service can promise perfect security.</p>
      </LegalSection>

      <LegalSection title="Your choices and rights">
        <p>You can email us to ask for a copy of your information, or to have it corrected or deleted. Depending on where you live, the law may give you other rights. We may need to confirm that a request comes from you.</p>
      </LegalSection>

      <LegalSection title="Age">
        <p>LOOQSY is for people aged 18 and over. Please don’t upload a photo of anyone under 18. If you think someone has, tell us and we will delete it.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>If we change this policy, we will post the new version here and update the date at the top. If a change affects how we use photos or information you have already given us, we will tell you before it applies.</p>
        <p>Questions or requests: <ContactLink />.</p>
      </LegalSection>
    </LegalPage>
  );
}
