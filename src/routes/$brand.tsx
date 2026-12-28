import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { findStoreHandle } from "@/lib/market.functions";
import { isStoreLinkCandidate } from "@/lib/store-link";

/**
 * Branded short link: /<store-handle> opens that seller's storefront.
 * Every real page has its own route and wins over this one, so only
 * otherwise-unknown single-segment addresses reach it.
 */
export const Route = createFileRoute("/$brand")({
  loader: async ({ params }) => {
    if (!isStoreLinkCandidate(params.brand)) throw notFound();
    const handle = await findStoreHandle({ data: { handle: params.brand } });
    if (!handle) throw notFound();
    throw redirect({ to: "/market/$handle", params: { handle }, replace: true });
  },
  head: () => ({ meta: [{ title: "KnL Mall" }, { name: "robots", content: "noindex" }] }),
  component: () => null,
});
