import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/site";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — KnL Mall" },
      {
        name: "description",
        content:
          "How KnL Mall collects, uses, shares and protects your personal information across the marketplace, storefronts, orders and the KnL Engine.",
      },
      { property: "og:title", content: "Privacy Policy — KnL Mall" },
      {
        property: "og:description",
        content:
          "How KnL Mall collects, uses, shares and protects your personal information across the marketplace, storefronts and orders.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/privacy") },
    ],
    links: [{ rel: "canonical", href: canonical("/privacy") }],
  }),
  component: PrivacyPage,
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

function PrivacyPage() {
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
          Privacy &amp; Policy
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Last updated: September 2026 · This policy applies to KnL Mall
          (the marketplace), seller storefronts, the KnL Engine, and related
          services operated by KnL Technologies ("KnL", "we", "us", "our").
        </p>

        <div className="mt-10 space-y-10">
          <Section title="1. Who we are">
            <p>
              KnL Technologies operates two connected services: the KnL Mall
              marketplace, where buyers discover and purchase products and
              book services from independent seller storefronts, and the KnL
              Engine, an automation platform that sellers use to manage
              leads, orders, routing and content. KnL is the data controller
              for information collected on this platform. You can reach us at
              any time at enoch@knltechnologies.com.
            </p>
          </Section>

          <Section title="2. Information we collect">
            <p className="font-medium text-foreground">Information you give us</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Account details: name, email address, and password or sign-in provider when you register.</li>
              <li>Seller details: store name, handle, description, contact details, social links, and optional delivery destinations (such as a Google Sheet or webhook URL) you connect.</li>
              <li>Listing content: product and service names, descriptions, prices, images and availability.</li>
              <li>Order and booking requests: buyer name, contact details, delivery or appointment details, notes and payment preference you submit on a listing.</li>
              <li>Support and enquiry messages sent through capture pages or contact forms.</li>
            </ul>
            <p className="font-medium text-foreground">Information collected automatically</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Usage data: pages viewed, searches, filters, and interactions with listings and storefronts.</li>
              <li>Device and log data: IP address, browser type, operating system, timestamps and error logs.</li>
              <li>Cookies and local storage used for sign-in sessions, theme preferences and essential site operation.</li>
            </ul>
            <p className="font-medium text-foreground">Information from third parties</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Social account tokens when a seller connects channels (Facebook, Instagram, LinkedIn, X, TikTok) for publishing — stored securely and used only to publish on your instruction.</li>
              <li>Authentication providers (such as Google) that confirm your identity when you sign in.</li>
            </ul>
          </Section>

          <Section title="3. How we use your information">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>To run the marketplace: display storefronts and listings, process purchase and booking requests, and route them to the correct seller.</li>
              <li>To operate seller tools: lead scoring, tiering, routing rules, automations and content publishing that each seller configures.</li>
              <li>To deliver requests to the destination each seller has connected (for example their Google Sheet or webhook) so they can fulfil orders and respond to enquiries.</li>
              <li>To send transactional emails: account verification, order confirmations, seller notifications and administrative alerts.</li>
              <li>To secure the platform: fraud prevention, abuse detection, auditing and troubleshooting.</li>
              <li>To improve the service: aggregate, de-identified analytics about how the marketplace is used.</li>
            </ul>
            <p>We do not sell your personal information, and we do not use your data to advertise third-party products to you.</p>
          </Section>

          <Section title="4. How orders are routed to sellers">
            <p>
              When you submit an order or booking request on a storefront,
              your details are delivered to that specific store only — the
              destination (sheet or webhook) that the store's owner has
              connected. Requests are never routed to another seller's
              destination. Sellers are independent businesses and act as
              separate controllers of the buyer information they receive
              through their storefront; their use of that information is
              governed by their own policies and obligations.
            </p>
          </Section>

          <Section title="5. Legal bases (UK/EU GDPR)">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Contract: processing necessary to provide your account, listings and order handling.</li>
              <li>Legitimate interests: platform security, fraud prevention, service improvement and administration.</li>
              <li>Consent: optional integrations (for example connecting a social channel) and optional communications. You may withdraw consent at any time.</li>
              <li>Legal obligation: records we must keep to comply with law.</li>
            </ul>
          </Section>

          <Section title="6. Sharing and disclosure">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>With sellers: buyer request details go to the seller whose listing you used.</li>
              <li>With service providers: hosting, database, email delivery and automation infrastructure that process data on our behalf under contract.</li>
              <li>With platforms you connect: when a seller publishes content, the content is sent to the social platform they selected.</li>
              <li>Legal: where required by law, regulation, court order, or to protect the rights, safety and security of users and the platform.</li>
              <li>Business transfers: in connection with a merger, acquisition or sale of assets, subject to this policy.</li>
            </ul>
          </Section>

          <Section title="7. Data retention">
            <p>
              We keep personal information only as long as needed for the
              purposes above. Account data is retained while your account is
              active; order and request records are retained for operational
              and legal accounting periods; logs and security records are
              kept for a limited period and then deleted or anonymised. You
              may request deletion at any time (see Your rights below).
            </p>
          </Section>

          <Section title="8. Data security">
            <p>
              We use encryption in transit, row-level access controls that
              isolate each account's data, server-side credential storage for
              connected integrations, and least-privilege access for
              administrators. No method of transmission or storage is 100%
              secure, but we work to protect your information and will notify
              affected users and authorities of any breach where the law
              requires it.
            </p>
          </Section>

          <Section title="9. Your rights">
            <p>Depending on your location, you have the right to:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Access the personal information we hold about you.</li>
              <li>Correct inaccurate or incomplete information.</li>
              <li>Request deletion of your information.</li>
              <li>Object to or restrict certain processing.</li>
              <li>Data portability — receive a copy of your data in a usable format.</li>
              <li>Withdraw consent where processing is based on consent.</li>
              <li>Lodge a complaint with your local data protection authority (in the UK, the ICO).</li>
            </ul>
            <p>
              To exercise any of these rights, email
              enoch@knltechnologies.com. We respond within 30 days.
            </p>
          </Section>

          <Section title="10. Cookies">
            <p>
              We use only essential cookies and local storage: to keep you
              signed in, remember interface preferences (such as light or
              dark theme), and keep the site secure. We do not use
              third-party advertising or cross-site tracking cookies.
            </p>
          </Section>

          <Section title="11. Children's privacy">
            <p>
              The platform is not directed at children under 16, and we do
              not knowingly collect personal information from them. If you
              believe a child has provided us information, contact us and we
              will delete it.
            </p>
          </Section>

          <Section title="12. International transfers">
            <p>
              Some of our infrastructure providers process data outside the
              UK. Where that happens, we rely on appropriate safeguards such
              as adequacy decisions or standard contractual clauses.
            </p>
          </Section>

          <Section title="13. Changes to this policy">
            <p>
              We may update this policy from time to time. The "last updated"
              date above shows the current version, and material changes will
              be announced on the platform or by email. Continued use after a
              change means you accept the updated policy.
            </p>
          </Section>

          <Section title="14. Contact">
            <p>
              KnL Technologies · enoch@knltechnologies.com
              <br />
              For privacy questions, data requests, or complaints, email us
              and we will respond within 30 days.
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}
