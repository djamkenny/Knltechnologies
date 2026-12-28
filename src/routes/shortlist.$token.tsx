import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSharedShortlist } from "@/lib/hr-shortlist.functions";
import { SharedShortlist } from "@/components/hr/shared-shortlist";

const Shell = ({ children }: { children: React.ReactNode }) => <main className="grid min-h-screen place-items-center bg-shop-soft p-6 text-center text-foreground"><div className="max-w-md">{children}</div></main>;

export const Route = createFileRoute("/shortlist/$token")({
  loader: async ({ params }) => {
    if (!/^[a-f0-9]{32}$/.test(params.token)) throw notFound();
    const data = await getSharedShortlist({ data: { token: params.token } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => ({ meta: [
    { title: loaderData ? `${loaderData.title} — ${loaderData.agency.name}` : "Candidate shortlist" },
    { name: "description", content: "A private shortlist of candidates shared by a recruitment agency." },
    { name: "robots", content: "noindex, nofollow" },
    { property: "og:title", content: loaderData ? `${loaderData.title} — ${loaderData.agency.name}` : "Candidate shortlist" },
    { property: "og:description", content: "A private shortlist of candidates shared by a recruitment agency." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  errorComponent: () => <Shell><p className="text-sm">Something went wrong opening this shortlist. Please refresh the page.</p></Shell>,
  notFoundComponent: () => <Shell><h1 className="font-shop-display text-2xl font-bold">Shortlist not available</h1><p className="mt-2 text-sm text-shop-muted">This link has expired or is incorrect. Please ask the agency for a new one.</p></Shell>,
  component: SharedPage,
});

function SharedPage() {
  const data = Route.useLoaderData();
  const { token } = Route.useParams();
  return <SharedShortlist token={token} data={data} />;
}
