import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/site";

export const Route = createFileRoute("/data-deletion")({
  head: () => ({
    meta: [
      { title: "User Data Deletion — KnL Mall" },
      {
        name: "description",
        content:
          "How to request deletion of your KnL account, storefront, orders, connected social accounts and any data KnL Technologies holds about you.",
      },
      { property: "og:title", content: "User Data Deletion — KnL Mall" },
      {
        property: "og:description",
        content:
          "Request deletion of your KnL account data, storefront, orders and connected social accounts.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/data-deletion") },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "User Data Deletion — KnL Mall" },
      {
        name: "twitter:description",
        content:
          "Request deletion of your KnL account data, storefront, orders and connected social accounts.",
      },
    ],
    links: [{ rel: "canonical", href: canonical("/data-deletion") }],
  }),
  component: DataDeletionPage,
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

function DataDeletionPage() {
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
          User Data Deletion
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Last updated: September 2026 · This page explains how to ask us to
          delete the personal data held about you by KnL Technologies ("KnL",
          "we", "us"), across KnL Mall, seller storefronts, the KnL Engine and
          any social accounts you connected to the platform.
        </p>

        <div className="mt-10 space-y-10">
          <Section title="1. How to request deletion">
            <p>
              Send an email to{" "}
              <a
                className="text-foreground underline"
                href="mailto:enoch@knltechnologies.com?subject=Data%20deletion%20request"
              >
                enoch@knltechnologies.com
              </a>{" "}
              with the subject line "Data deletion request". Please include:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>The email address you use to sign in to KnL.</li>
              <li>
                Your storefront handle or business name, if you sell on KnL
                Mall.
              </li>
              <li>
                Whether you want everything deleted, or only a specific part
                (for example, a connected social account).
              </li>
            </ul>
            <p>
              We confirm receipt within 2 business days and complete verified
              deletion requests within 30 days.
            </p>
          </Section>

          <Section title="2. Deleting connected social accounts yourself">
            <p>
              If you connected Facebook, Instagram, LinkedIn, X or TikTok to
              publish content, you can disconnect at any time from the Content
              area of your KnL Engine dashboard. Disconnecting immediately
              removes the stored access tokens and account details for that
              channel from our systems.
            </p>
            <p>
              You can also remove KnL from the app settings of the social
              network itself; that revokes our access, and we delete the
              associated tokens when we detect the revocation.
            </p>
          </Section>

          <Section title="3. What gets deleted">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Your account, profile and sign-in credentials.</li>
              <li>
                Your storefront, listings, uploaded images and store settings.
              </li>
              <li>
                Leads, enquiries, orders and content generated inside your
                workspace.
              </li>
              <li>
                Connected social accounts, access tokens and publishing history.
              </li>
              <li>Brand profile details and automation configuration.</li>
            </ul>
          </Section>

          <Section title="4. What we may keep, and why">
            <p>
              We may retain a limited set of records where the law requires it
              or where we need them to defend a legal claim — for example
              transaction and invoice records kept for tax and accounting
              purposes, and basic security logs. These are kept only for the
              required period and are not used for any other purpose.
            </p>
            <p>
              Data that a buyer or seller you dealt with holds in their own
              systems (for example an order written into their own spreadsheet
              or CRM) is controlled by them; contact them directly for its
              removal.
            </p>
          </Section>

          <Section title="5. Effect of deletion">
            <p>
              Deletion is permanent and cannot be undone. Your storefront and
              listings stop appearing on KnL Mall, scheduled content stops
              publishing, and you will no longer be able to sign in. If you want
              a copy of your data, ask for it in the same email before we
              proceed.
            </p>
          </Section>

          <Section title="6. Contact">
            <p>
              KnL Technologies ·{" "}
              <a
                className="text-foreground underline"
                href="mailto:enoch@knltechnologies.com"
              >
                enoch@knltechnologies.com
              </a>
            </p>
            <p>
              See also our{" "}
              <Link className="text-foreground underline" to="/privacy">
                Privacy &amp; Policy
              </Link>{" "}
              and{" "}
              <Link className="text-foreground underline" to="/terms">
                Terms of Service
              </Link>
              .
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}
