import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { usePrototypeBanner } from "@/hooks/usePrototypeBanner";

const UPDATED = "3 December 2026";
const CONTACT = "ledepost@spoovio.com";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-heading font-semibold text-lg mb-2">{title}</h2>
      <div className="space-y-3 text-sm text-foreground/85 leading-relaxed">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const bannerVisible = usePrototypeBanner();

  useEffect(() => {
    document.title = "Privacy · Ledepost";
    return () => {
      document.title = "Ledepost";
    };
  }, []);

  return (
    <div className={cn("min-h-screen pb-24 max-w-2xl mx-auto px-4", bannerVisible ? "lg:pt-[88px]" : "lg:pt-14")}>
      <div className="pt-6 mb-6">
        <Link to="/about" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="w-4 h-4" /> About
        </Link>
      </div>

      <span className="text-[10px] tracking-[0.25em] uppercase text-primary">[ PRIVACY ]</span>
      <h1 className="font-heading font-bold text-2xl mt-2">Privacy</h1>
      <p className="text-xs text-muted-foreground mt-1">Last updated {UPDATED}</p>

      <p className="text-sm text-foreground/85 leading-relaxed mt-6">
        Ledepost is built and run by Spoovio. We collect as little as we can, we don't show ads, we don't use analytics
        or tracking cookies, and we never sell your data. This page explains what we do keep, why, and who helps us run
        the service.
      </p>

      <Section title="Who is responsible">
        <p>Ledepost is operated by the data controller:</p>
        <address className="not-italic rounded-md border border-border bg-card p-4 leading-relaxed">
          <strong>SPOOVIO AUDIOVISUAL PRODUCTIONS</strong>
          <br />
          3is Septemvriou 144, 112 51 Athens, Greece
          <br />
          VAT number: EL801825901
          <br />
          General Commercial Registry (G.E.MI.) no.: 164061303000
          <br />
          Privacy contact:{" "}
          <a href={`mailto:${CONTACT}`} className="text-primary hover:underline">{CONTACT}</a>
        </address>
      </Section>

      <Section title="If you just read">
        <p>
          You can read Ledepost without an account. We don't set tracking cookies or build a profile of you. Your
          browser stores a few settings on your own device (such as your translation language, feed order and whether
          you closed the beta banner) so the site remembers them. They never leave your device.
        </p>
        <p>
          Story pictures are loaded through <strong>wsrv.nl</strong>, a free image service that shrinks them so pages
          load faster and use less data. To deliver an image, wsrv.nl (and the Cloudflare network in front of it) sees
          your IP address and which picture was requested. wsrv.nl keeps its logs for 7 days and runs on servers in the
          European Union. If it's unavailable, the picture loads directly from the newsroom's own website instead, which
          then sees your IP address.
        </p>
        <p>
          When you open a story, you go to the newsroom's own website, and its privacy policy applies there. Links from
          Ledepost carry a <code className="text-xs">utm_source=ledepost</code> tag so newsrooms know the visit came
          from us. It contains nothing about you.
        </p>
      </Section>

      <Section title="If you create an account">
        <p>We keep:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>your email address and, if you add one, your name;</li>
          <li>your password, stored only in scrambled (hashed) form, so we can never read it;</li>
          <li>the newsrooms you follow, the stories you save, and your notifications;</li>
          <li>
            your Must-Read list and notes, and your public profile (public name, username and bio). These are private
            unless you switch on "Show my profile publicly". Then anyone with the link can see them, but never your
            email;
          </li>
          <li>feedback you send us through the site.</li>
        </ul>
        <p>
          If you manage a newsroom, we also keep your claim, the updates you post, your newsroom's links and settings,
          and a record of website moves and ownership transfers.
        </p>
        <p>
          We use this only to run Ledepost: to sign you in, show your feed and lists, and send emails you need, such as
          confirming your address or resetting your password.
        </p>
      </Section>

      <Section title="Translation">
        <p>
          When you translate a story, its title and summary are sent to <strong>DeepL</strong>, a translation service
          based in Germany (EU). If DeepL is unavailable, we use a public LibreTranslate server, an open-source
          translation service, instead. We send only the story text, nothing about you, and the request goes through
          our own server, so the translation service doesn't see your IP address. Translations are stored on our
          server and reused for other readers, then deleted after 3 months. To stop the translation service being
          misused, we count how much new text each visitor translates per day. For this we keep a scrambled code made
          from your IP address (a one-way hash, not the address itself) together with a character count, and delete
          it after 2 days.
        </p>
      </Section>

      <Section title="Who helps us run Ledepost">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Supabase</strong>: our database, sign-in and server functions, hosted in Stockholm, Sweden (EU).
          </li>
          <li>
            <strong>GitHub Pages</strong>: hosts the website itself. GitHub is owned by Microsoft and based in the USA.
          </li>
          <li>
            <strong>Brevo</strong>: sends our emails. It's based in France (EU) and receives your email address and the
            email's content.
          </li>
          <li>
            <strong>wsrv.nl</strong> with <strong>Cloudflare</strong>: resizes story pictures (see above).
          </li>
          <li>
            <strong>DeepL</strong>, in Germany (EU), with <strong>LibreTranslate</strong> public servers as a backup:
            translate story text (see above).
          </li>
        </ul>
        <p>Each of them processes data only to provide its service to us.</p>
      </Section>

      <Section title="How long we keep things">
        <ul className="list-disc pl-5 space-y-1">
          <li>Stories are removed automatically 3 months after they're published.</li>
          <li>Your account data stays until you delete your account.</li>
          <li>Deleting your account removes your profile, follows, saved stories and Must-Read list straight away.</li>
          <li>Feedback you sent stays, but without your email address.</li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          You can see and change most of your data yourself in your{" "}
          <Link to="/profile" className="text-primary hover:underline">Profile</Link>, and delete your account in
          Profile → Account. You can also ask us for a copy of your data, or for anything to be corrected or deleted,
          by emailing{" "}
          <a href={`mailto:${CONTACT}`} className="text-primary hover:underline">{CONTACT}</a>. If you're unhappy with
          how we handle your data, you can complain to your data protection authority. In Greece, that's the Hellenic
          Data Protection Authority.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If we change how we handle data, we'll update this page and the date at the top. For important changes, we'll
          also let account holders know.
        </p>
      </Section>
    </div>
  );
}
