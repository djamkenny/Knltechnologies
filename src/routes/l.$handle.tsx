import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getBioPage } from "@/lib/affiliate-public.functions";
import { canonical } from "@/lib/site";

/**
 * Public "link in bio" page for one social account. Instagram and TikTok
 * forbid clickable links in posts, so posts point here instead.
 */
export const Route = createFileRoute("/l/$handle")({
  loader: async ({ params }) => {
    const page = await getBioPage({ data: { handle: params.handle } });
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData, params }) => {
    const title = loaderData ? `${loaderData.title} — picks & tools` : "Link page";
    const description = loaderData?.intro
      ? loaderData.intro.slice(0, 155)
      : "The tools and offers mentioned in our posts, all in one place.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: canonical(`/l/${params.handle}`) }],
    };
  },
  component: BioPage,
  errorComponent: () => <Missing />,
  notFoundComponent: () => <Missing />,
});

function Missing() {
  return (
    <main className="mx-auto max-w-md space-y-3 px-6 py-24 text-center">
      <h1 className="text-lg font-semibold tracking-tight">This link page is not available</h1>
      <Link to="/" className="inline-block border border-border px-3 py-1.5 text-xs text-muted-foreground">
        Go to KnL Mall
      </Link>
    </main>
  );
}

function BioPage() {
  const page = Route.useLoaderData();

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-5 py-12">
      <header className="space-y-2 text-center">
        <h1 className="text-xl font-semibold tracking-tight">{page.title}</h1>
        {page.intro ? <p className="text-sm text-muted-foreground">{page.intro}</p> : null}
      </header>

      <ul className="mt-8 space-y-3">
        {page.links.map((link) => (
          <li key={link.slug}>
            <a
              href={`/go/${link.slug}?p=bio&a=${encodeURIComponent(page.handle)}`}
              rel="nofollow sponsored noopener"
              className="block rounded-[2px] border border-border bg-card px-4 py-3 transition hover:border-primary"
            >
              <span className="block text-sm font-medium text-foreground">{link.label}</span>
              {link.blurb ? (
                <span className="mt-0.5 block text-xs text-muted-foreground">{link.blurb}</span>
              ) : null}
            </a>
          </li>
        ))}
        {!page.links.length ? (
          <li className="text-center text-xs text-muted-foreground">Nothing listed yet.</li>
        ) : null}
      </ul>

      <p className="mt-8 text-center text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        Some links are affiliate links — we may earn a commission at no extra cost to you.
      </p>
      <p className="mt-6 text-center">
        <Link to="/" className="text-xs text-muted-foreground underline">
          KnL Mall
        </Link>
      </p>
    </main>
  );
}
