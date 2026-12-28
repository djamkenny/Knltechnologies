import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { getSharedShortlist } from "@/lib/hr-shortlist.functions";

export const Route = createFileRoute("/shortlist/$customer/$token")({
  loader: async ({ params }) => {
    if (!/^[a-f0-9]{32}$/.test(params.token) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.customer) || params.customer.length > 60) throw notFound();
    const data = await getSharedShortlist({ data: { token: params.token } });
    if (!data) throw notFound();
    throw redirect({ to: "/shortlist/$token", params: { token: params.token }, replace: true });
  },
  head: () => ({ meta: [
    { title: "Customer candidate review — KnL HR Agency OS" },
    { name: "description", content: "Open the private candidate review shared by your recruitment agency." },
    { name: "robots", content: "noindex, nofollow" },
    { property: "og:title", content: "Customer candidate review — KnL HR Agency OS" },
    { property: "og:description", content: "A private candidate review shared by your recruitment agency." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  errorComponent: () => <main className="p-6 text-center">Could not open this review. Please refresh and try again.</main>,
  notFoundComponent: () => <main className="p-6 text-center"><h1 className="text-xl font-bold">Shortlist not available</h1><p>This link has expired or is incorrect. Please ask the agency for a new one.</p></main>,
  component: () => null,
});