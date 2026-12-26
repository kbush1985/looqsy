import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLink, LegalPage, LegalSection } from '@/components/legal';
import { GOVERNING_STATE, LEGAL_ENTITY } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Terms of Service | LOOQSY',
  description: 'The terms for using LOOQSY as a client or a stylist.',
};

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms are an agreement between you and {LEGAL_ENTITY}, a {GOVERNING_STATE} limited liability company (“LOOQSY”, “we”, “us”) for using looqsy.ai. By creating an account or using LOOQSY, you agree to them. Our <Link href="/privacy" className="text-violet-700 underline">Privacy Policy</Link> explains how we handle your information.</p>

      <LegalSection title="What LOOQSY does">
        <p>LOOQSY lets you preview a stylist’s work on your own photo, save the looks you like, and ask the stylist for a booking. It is an early pilot in Atlanta, so features may change, pause or stop.</p>
      </LegalSection>

      <LegalSection title="Your account">
        <ul>
          <li>You must be at least 18.</li>
          <li>Give accurate information and keep access to your email or Google account secure.</li>
          <li>You are responsible for what happens under your account. Tell us if you think someone else is using it.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Photos for try-on">
        <ul>
          <li>Only upload photos of yourself.</li>
          <li>You keep your rights in your photos. You give us permission to store, process and display them only as needed to provide LOOQSY to you, including sharing a preview with a stylist when you attach it to a booking request.</li>
          <li>There is a daily limit on try-ons.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Previews are AI-generated">
        <p>A preview is a picture made by AI to help you imagine a look and talk about it with a stylist. It can be wrong about color, length, texture, hairline or your features. It is not a promise of how your hair will turn out, and it is not advice about whether a style or product is safe for your hair or skin. Talk to your stylist about that before your appointment.</p>
      </LegalSection>

      <LegalSection title="Bookings">
        <ul>
          <li>Sending a request doesn’t guarantee an appointment. A booking is made when the stylist confirms it.</li>
          <li>LOOQSY doesn’t take payment. You pay the stylist directly, and the price and any deposit, cancellation or refund terms are between you and them.</li>
          <li>You can cancel a request or an upcoming booking from your Bookings page. Please do it as early as you can.</li>
          <li>Stylists are independent. They are not our employees or agents, and they are responsible for their own services.</li>
          <li>License details are self-reported unless the profile is marked as verified. Verified means that we reviewed the license details the stylist gave us. It is not a guarantee of their work.</li>
        </ul>
      </LegalSection>

      <LegalSection title="If you are a stylist">
        <ul>
          <li>Keep your profile, services, prices, hours and license details accurate, and hold any license or permit your work requires.</li>
          <li>Only post your own work, and only with the agreement of the person pictured to being shown and used for try-ons on LOOQSY.</li>
          <li>You keep your rights in your portfolio photos. You give us permission to host and display them on LOOQSY, to prepare a version showing only the hair, and to use them to make previews for clients. When a client has already tried on a look, this permission continues for their existing history after you remove the look, unless you ask us to delete the photo completely.</li>
          <li>Use a client’s name, preview and notes only to respond to their request and provide the service. Don’t post or share them without the client’s agreement.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What isn’t allowed">
        <ul>
          <li>Uploading a photo of someone else for try-on, or of anyone under 18.</li>
          <li>Content that is illegal, sexual, hateful, harassing or misleading, or that you don’t have the right to use.</li>
          <li>Using previews to impersonate someone or deceive people.</li>
          <li>Breaking into, overloading, scraping or copying the service, or getting around its limits.</li>
        </ul>
        <p>We may remove content, hide a profile, or suspend or close an account that breaks these terms or puts others at risk.</p>
      </LegalSection>

      <LegalSection title="Ending your use">
        <p>You can stop using LOOQSY at any time. You can delete your photos or your account from <Link href="/account" className="text-violet-700 underline">your account</Link>, or email <ContactLink />. The Privacy Policy explains what is deleted.</p>
      </LegalSection>

      <LegalSection title="Disclaimers and responsibility">
        <p>LOOQSY is provided “as is” and “as available”. To the extent the law allows, we make no warranties about the service, the previews, or any stylist or appointment, and we are not responsible for indirect or consequential losses or for the services stylists provide.</p>
        <p>Nothing in these terms limits rights or responsibility that the law doesn’t allow to be limited.</p>
      </LegalSection>

      <LegalSection title="Governing law">
        <p>These terms are governed by the laws of the State of {GOVERNING_STATE}, without affecting any consumer protections you have where you live.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>We may update these terms as LOOQSY grows. We will post the new version here and update the date at the top, and we will tell you about important changes before they apply.</p>
        <p>Questions: <ContactLink />.</p>
      </LegalSection>
    </LegalPage>
  );
}
