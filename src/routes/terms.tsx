import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/site";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — KnL Mall" },
      {
        name: "description",
        content:
          "Terms and conditions governing the use of KnL Mall, seller storefronts, the KnL Engine, and related services operated by KnL Technologies.",
      },
      { property: "og:title", content: "Terms of Service — KnL Mall" },
      {
        property: "og:description",
        content:
          "Terms and conditions governing the use of KnL Mall, seller storefronts and the KnL Engine.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/terms") },
    ],
    links: [{ rel: "canonical", href: canonical("/terms") }],
  }),
  component: TermsPage,
});

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border pt-8">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

function TermsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-5 py-14">
        <Link to="/" className="text-xs text-muted-foreground hover:underline">
          ← Back to KnL Mall
        </Link>

        <p className="mt-8 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          KnL Technologies
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Terms of Service
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Last updated: September 2026 · These terms apply to your use of KnL
          Mall (the marketplace), seller storefronts, the KnL Engine, and all
          related services operated by KnL Technologies ("KnL", "we", "us",
          "our"). By accessing or using any part of the platform, you agree to
          these terms.
        </p>

        <div className="mt-10 space-y-10">
          <Section title="1. About the platform">
            <p>
              KnL Mall is a marketplace that connects buyers with independent
              sellers who operate their own storefronts. The KnL Engine is a
              separate automation platform that sellers may use to manage leads,
              orders, content and communications. We provide the infrastructure
              and tools; sellers are responsible for their own listings, pricing,
              fulfilment and customer relationships.
            </p>
          </Section>

          <Section title="2. Who may use the platform">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                You must be at least 18 years old and legally able to enter
                into contracts.
              </li>
              <li>
                Business sellers must provide accurate business information and
                keep their storefront details up to date.
              </li>
              <li>
                You may not use the platform under a false identity or for
                fraudulent, illegal or abusive purposes.
              </li>
              <li>
                We may suspend or terminate accounts that violate these terms
                or harm other users.
              </li>
            </ul>
          </Section>

          <Section title="3. Accounts and security">
            <p>
              You are responsible for maintaining the confidentiality of your
              account credentials and for all activity that occurs under your
              account. You must notify us immediately of any unauthorised use.
              We may require identity verification, email confirmation or admin
              activation before certain features are enabled.
            </p>
          </Section>

          <Section title="4. Seller storefronts and listings">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Sellers may list products, services or booking options through
                their storefronts.
              </li>
              <li>
                Listings must be accurate, lawful and not misleading. You may
                not list prohibited items, counterfeit goods, or services that
                violate applicable law.
              </li>
              <li>
                Sellers set their own prices, availability and delivery or
                fulfilment terms.
              </li>
              <li>
                We may remove or hide listings that breach these terms or that
                we reasonably consider harmful to buyers or the platform.
              </li>
            </ul>
          </Section>

          <Section title="5. Orders, bookings and payments">
            <p>
              When a buyer submits an order or booking request through a
              storefront, that request is delivered to the seller's configured
              destination (such as a Google Sheet or webhook). The seller is
              responsible for confirming availability, arranging payment and
              completing the transaction.
            </p>
            <p>
              KnL Technologies is not a party to the sale between buyer and
              seller and does not hold funds, process card payments directly, or
              guarantee fulfilment unless expressly stated for a specific
              service. Subscription fees for the KnL Engine are billed
              separately according to the selected monthly plan.
            </p>
          </Section>

          <Section title="6. Subscription and billing">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                KnL Engine plans are billed monthly in advance unless otherwise
                agreed.
              </li>
              <li>
                You may upgrade, downgrade or cancel your plan through the
                billing section of your account.
              </li>
              <li>
                Cancellations take effect at the end of the current billing
                period; no partial refunds are guaranteed unless required by law.
              </li>
              <li>
                We may change plan prices or features with reasonable notice.
              </li>
            </ul>
          </Section>

          <Section title="7. Acceptable use">
            <p>You agree not to:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Use the platform to send spam, harassment, threats or unlawful
                content.
              </li>
              <li>
                Attempt to gain unauthorised access to systems, accounts or
                data.
              </li>
              <li>
                Interfere with the platform's operation, security or
                performance.
              </li>
              <li>
                Scrape, copy or reuse content from the marketplace without
                permission.
              </li>
              <li>
                Upload malware, viruses or any code designed to harm or disrupt.
              </li>
            </ul>
          </Section>

          <Section title="8. Intellectual property">
            <p>
              KnL Technologies owns the platform's code, design, branding and
              underlying technology. Sellers retain ownership of their own
              listing content, images and brand materials, but grant us a
              licence to display them on the marketplace as needed to operate
              their storefronts.
            </p>
          </Section>

          <Section title="9. Data and privacy">
            <p>
              Our collection and use of personal data is described in the{" "}
              <Link to="/privacy" className="underline hover:text-foreground">
                Privacy Policy
              </Link>
              . By using the platform, you consent to that policy. Sellers are
              separately responsible for buyer data they receive through their
              storefronts and must handle it in accordance with applicable data
              protection laws.
            </p>
          </Section>

          <Section title="10. Limitation of liability">
            <p>
              To the fullest extent permitted by law, KnL Technologies is not
              liable for indirect, incidental, special or consequential damages
              arising from your use of the platform, including lost profits,
              data loss or business interruption. Our total liability for any
              claim relating to the platform is limited to the amount you paid
              us in the 12 months before the claim arose, or £100 if no payment
              was made.
            </p>
            <p>
              Nothing in these terms limits liability for death or personal
              injury caused by negligence, fraud, or any other liability that
              cannot be excluded by law.
            </p>
          </Section>

          <Section title="11. Indemnity">
            <p>
              You agree to indemnify and hold harmless KnL Technologies, its
              directors, employees and agents from any claims, losses or
              costs arising from your use of the platform, your listings, your
              breach of these terms, or your infringement of any third-party
              right.
            </p>
          </Section>

          <Section title="12. Suspension and termination">
            <p>
              We may suspend or terminate your access at any time if you breach
              these terms, fail to pay fees, or if required by law. You may
              close your account at any time. Upon termination, your right to
              use the platform ceases immediately, but provisions that by their
              nature survive termination will continue to apply.
            </p>
          </Section>

          <Section title="13. Changes to these terms">
            <p>
              We may update these terms from time to time. The "last updated"
              date shows the current version. Material changes will be announced
              on the platform or by email. Continued use after changes means
              you accept the updated terms.
            </p>
          </Section>

          <Section title="14. Governing law and disputes">
            <p>
              These terms are governed by the laws of England and Wales. Any
              dispute arising from these terms or your use of the platform will
              be subject to the exclusive jurisdiction of the courts of England
              and Wales, although we encourage you to contact us first to
              resolve matters informally.
            </p>
          </Section>

          <Section title="15. Contact">
            <p>
              KnL Technologies · enoch@knltechnologies.com
              <br />
              For questions about these terms, your account, or a seller
              storefront, email us and we will respond as soon as possible.
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}
