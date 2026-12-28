import { SITE_URL } from "./site";

/** Customer names decorate links; the unguessable token still grants access. */
export function customerLinkName(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
}

export function employerLink(token: string, customer?: string | null): string {
  const name = customerLinkName(customer ?? "");
  return `${SITE_URL}/shortlist/${name ? `${name}/` : ""}${encodeURIComponent(token)}`;
}