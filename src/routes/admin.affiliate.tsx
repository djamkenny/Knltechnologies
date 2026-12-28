import { useState, type FormEvent } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  addEasyProgram,
  deleteAffiliateLink,
  deleteGumtreeListing,
  generateRoundup,
  getAffiliateOverview,
  importConversions,
  saveAffiliateLink,
  saveAffiliateProgram,
  saveBioPage,
  saveGumtreeListing,
} from "@/lib/affiliate.functions";
import { networkParam, networks, platformRules, slugify } from "@/lib/affiliate";
import { easyPrograms } from "@/lib/affiliate-easy";

export const Route = createFileRoute("/admin/affiliate")({
  loader: () => getAffiliateOverview(),
  head: () => ({
    meta: [
      { title: "Affiliate engine — KnL Admin" },
      { name: "description", content: "Programs, tracking links, clicks and commissions for the KnL affiliate content engine." },
      { property: "og:title", content: "Affiliate engine — KnL Admin" },
      { property: "og:description", content: "Programs, tracking links, clicks and commissions for the KnL affiliate content engine." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  errorComponent: () => (
    <div className="p-8 text-sm text-muted-foreground">
      The affiliate console needs an admin session. Sign in as an admin and reload.
    </div>
  ),
  component: AffiliatePage,
});

const input =
  "w-full rounded-[2px] border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary";
const label = "block text-[10px] uppercase tracking-[0.16em] text-muted-foreground";

const emptyProgram = {
  id: "",
  name: "",
  network: "partnerstack",
  destination_url: "",
  subid_param: "sid",
  commission: "",
  cookie_days: "30",
  payout_method: "",
  status: "active",
  notes: "",
};

const emptyLink = {
  id: "",
  program_id: "",
  slug: "",
  label: "",
  destination_override: "",
  campaign: "",
  blurb: "",
  show_on_bio: true,
  sort: "0",
  active: true,
};

const emptyBio = { id: "", handle: "", title: "", intro: "", platform: "instagram", published: true };

const emptyGumtree = { id: "", title: "", url: "", price: "", currency: "GHS", status: "listed", notes: "" };

function AffiliatePage() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const saveProgram = useServerFn(saveAffiliateProgram);
  const saveLink = useServerFn(saveAffiliateLink);
  const removeLink = useServerFn(deleteAffiliateLink);
  const saveBio = useServerFn(saveBioPage);
  const importCsv = useServerFn(importConversions);
  const addEasy = useServerFn(addEasyProgram);
  const saveGumtree = useServerFn(saveGumtreeListing);
  const removeGumtree = useServerFn(deleteGumtreeListing);
  const writeRoundup = useServerFn(generateRoundup);

  const [program, setProgram] = useState(emptyProgram);
  const [link, setLink] = useState(emptyLink);
  const [bio, setBio] = useState(emptyBio);
  const [csv, setCsv] = useState("");
  const [easyUrls, setEasyUrls] = useState<Record<string, string>>({});
  const [gumtree, setGumtree] = useState(emptyGumtree);
  const [roundup, setRoundup] = useState({ program_id: "", platform: "facebook", products: "" });
  const [roundupResult, setRoundupResult] = useState<{ body: string; links: { name: string; short: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    setNote(null);
    try {
      await fn();
      setNote(message);
      await router.invalidate();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const submitProgram = (event: FormEvent) => {
    event.preventDefault();
    void run(
      () =>
        saveProgram({
          data: {
            ...(program.id ? { id: program.id } : {}),
            name: program.name,
            network: program.network,
            destination_url: program.destination_url,
            subid_param: program.subid_param,
            commission: program.commission,
            cookie_days: Number(program.cookie_days) || 30,
            payout_method: program.payout_method,
            disclosure: "Affiliate link — we may earn a commission at no extra cost to you.",
            status: program.status as "active" | "paused",
            notes: program.notes,
          },
        }).then(() => setProgram(emptyProgram)),
      "Program saved.",
    );
  };

  const submitLink = (event: FormEvent) => {
    event.preventDefault();
    void run(
      () =>
        saveLink({
          data: {
            ...(link.id ? { id: link.id } : {}),
            program_id: link.program_id,
            slug: slugify(link.slug || link.label),
            label: link.label,
            destination_override: link.destination_override || "",
            campaign: link.campaign,
            blurb: link.blurb,
            show_on_bio: link.show_on_bio,
            sort: Number(link.sort) || 0,
            active: link.active,
          },
        }).then(() => setLink(emptyLink)),
      "Tracking link saved.",
    );
  };

  const submitBio = (event: FormEvent) => {
    event.preventDefault();
    void run(
      () =>
        saveBio({
          data: {
            ...(bio.id ? { id: bio.id } : {}),
            handle: slugify(bio.handle),
            title: bio.title,
            intro: bio.intro,
            platform: bio.platform,
            published: bio.published,
          },
        }).then(() => setBio(emptyBio)),
      "Link page saved.",
    );
  };

  return (
    <div className="space-y-8 p-6">
      <header className="space-y-1">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Affiliate engine</p>
        <h1 className="text-lg font-semibold tracking-tight">Programs, tracking links and earnings</h1>
      </header>

      {note ? <p className="border border-border bg-muted/40 px-3 py-2 text-xs">{note}</p> : null}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          { k: "Clicks 7d", v: data.stats.clicks7.toLocaleString() },
          { k: "Clicks 30d", v: data.stats.clicks30.toLocaleString() },
          { k: "Approved", v: `$${data.stats.earnings.toFixed(2)}` },
          { k: "Pending", v: `$${data.stats.pending.toFixed(2)}` },
          { k: "Earnings / click", v: `$${data.stats.epc.toFixed(2)}` },
        ].map((card) => (
          <div key={card.k} className="border border-border p-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{card.k}</p>
            <p className="mt-1 font-mono text-base tabular-nums">{card.v}</p>
          </div>
        ))}
      </section>

      {/* Easy referral programs */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold tracking-tight">Easy programs — paste a referral link</h2>
          <p className="text-[11px] text-muted-foreground">
            No applications or networks. Pick a brand, paste the referral link you already have, and the console sets up
            the program and a branded short link you can post right away.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {easyPrograms.map((p) => {
            const live = data.links.find((l) => l.label === p.name);
            return (
              <form
                key={p.id}
                onSubmit={(event) => {
                  event.preventDefault();
                  const url = easyUrls[p.id] ?? "";
                  void run(
                    () =>
                      addEasy({ data: { easyId: p.id, url, blurb: p.category } }).then(() =>
                        setEasyUrls((prev) => ({ ...prev, [p.id]: "" })),
                      ),
                    `${p.name} is ready to promote.`,
                  );
                }}
                className="space-y-2 border border-border p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">{p.name}</p>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{p.category}</p>
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">{p.cookieDays}d</span>
                </div>
                <p className="text-[11px] text-muted-foreground">{p.commission} · {p.payout}</p>
                <p className="text-[11px] text-muted-foreground">{p.how}</p>
                <input
                  className={input}
                  placeholder={p.example}
                  value={easyUrls[p.id] ?? ""}
                  required
                  onChange={(e) => setEasyUrls((prev) => ({ ...prev, [p.id]: e.target.value }))}
                />
                <div className="flex items-center justify-between gap-2">
                  <a
                    className="text-[11px] underline underline-offset-2 text-muted-foreground"
                    href={p.joinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Get my link
                  </a>
                  <Button type="submit" size="sm" disabled={busy}>
                    {live ? "Update" : "Add"}
                  </Button>
                </div>
                {live ? (
                  <p className="truncate font-mono text-[10px] text-muted-foreground">{live.short_url}</p>
                ) : null}
              </form>
            );
          })}
        </div>
      </section>

      {/* Tracking links */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">Tracking links</h2>
        <form onSubmit={submitLink} className="grid gap-3 border border-border p-4 md:grid-cols-3">
          <div>
            <span className={label}>Program</span>
            <select className={input} value={link.program_id} required
              onChange={(e) => setLink({ ...link, program_id: e.target.value })}>
              <option value="">Choose…</option>
              {data.programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <span className={label}>Label</span>
            <input className={input} value={link.label} required maxLength={120}
              onChange={(e) => setLink({ ...link, label: e.target.value })} />
          </div>
          <div>
            <span className={label}>Short slug</span>
            <input className={input} value={link.slug} placeholder="hubspot-crm"
              onChange={(e) => setLink({ ...link, slug: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <span className={label}>One-line pitch (shown on link pages)</span>
            <input className={input} value={link.blurb} maxLength={300}
              onChange={(e) => setLink({ ...link, blurb: e.target.value })} />
          </div>
          <div>
            <span className={label}>Campaign tag</span>
            <input className={input} value={link.campaign} maxLength={80}
              onChange={(e) => setLink({ ...link, campaign: e.target.value })} />
          </div>
          <div className="md:col-span-3">
            <span className={label}>Deep link (optional — overrides the program URL)</span>
            <input className={input} value={link.destination_override} placeholder="https://…"
              onChange={(e) => setLink({ ...link, destination_override: e.target.value })} />
          </div>
          <div className="flex items-center gap-4 md:col-span-2">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={link.show_on_bio}
                onChange={(e) => setLink({ ...link, show_on_bio: e.target.checked })} />
              Show on link pages
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={link.active}
                onChange={(e) => setLink({ ...link, active: e.target.checked })} />
              Active
            </label>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm" disabled={busy}>{link.id ? "Update link" : "Create link"}</Button>
            {link.id ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => setLink(emptyLink)}>Cancel</Button>
            ) : null}
          </div>
        </form>

        <div className="overflow-x-auto border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <tr>
                <th className="p-2 text-left">Link</th>
                <th className="p-2 text-left">Program</th>
                <th className="p-2 text-left">Short URL</th>
                <th className="p-2 text-right">Clicks</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {data.links.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="p-2">{row.label}{row.active ? "" : " (paused)"}</td>
                  <td className="p-2 text-muted-foreground">{row.program_name}</td>
                  <td className="p-2 font-mono">
                    <button type="button" className="underline"
                      onClick={() => void navigator.clipboard.writeText(row.short_url)}>
                      {row.short_url}
                    </button>
                  </td>
                  <td className="p-2 text-right font-mono tabular-nums">{row.clicks}</td>
                  <td className="p-2 text-right">
                    <button type="button" className="mr-3 underline"
                      onClick={() => setLink({
                        id: row.id,
                        program_id: row.program_id,
                        slug: row.slug,
                        label: row.label,
                        destination_override: row.destination_override ?? "",
                        campaign: row.campaign,
                        blurb: row.blurb,
                        show_on_bio: row.show_on_bio,
                        sort: String(row.sort),
                        active: row.active,
                      })}>
                      Edit
                    </button>
                    <button type="button" className="text-destructive underline"
                      onClick={() => void run(() => removeLink({ data: { id: row.id } }), "Link removed.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!data.links.length ? (
                <tr><td colSpan={5} className="p-3 text-center text-muted-foreground">No tracking links yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Add <span className="font-mono">?p=platform&amp;a=account</span> to any short link so clicks are credited to the
          right account — the content engine does this automatically.
        </p>
      </section>

      {/* Programs */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">Programs</h2>
        <form onSubmit={submitProgram} className="grid gap-3 border border-border p-4 md:grid-cols-3">
          <div>
            <span className={label}>Name</span>
            <input className={input} value={program.name} required maxLength={120}
              onChange={(e) => setProgram({ ...program, name: e.target.value })} />
          </div>
          <div>
            <span className={label}>Network</span>
            <select className={input} value={program.network}
              onChange={(e) => setProgram({ ...program, network: e.target.value, subid_param: networkParam(e.target.value) })}>
              {networks.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Tracking parameter</span>
            <input className={input} value={program.subid_param}
              onChange={(e) => setProgram({ ...program, subid_param: e.target.value })} />
          </div>
          <div className="md:col-span-3">
            <span className={label}>Your affiliate URL</span>
            <input className={input} value={program.destination_url} required placeholder="https://…"
              onChange={(e) => setProgram({ ...program, destination_url: e.target.value })} />
          </div>
          <div>
            <span className={label}>Commission</span>
            <input className={input} value={program.commission} maxLength={160}
              onChange={(e) => setProgram({ ...program, commission: e.target.value })} />
          </div>
          <div>
            <span className={label}>Cookie (days)</span>
            <input className={input} type="number" min={0} max={400} value={program.cookie_days}
              onChange={(e) => setProgram({ ...program, cookie_days: e.target.value })} />
          </div>
          <div>
            <span className={label}>Payout method</span>
            <input className={input} value={program.payout_method} maxLength={120}
              onChange={(e) => setProgram({ ...program, payout_method: e.target.value })} />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm" disabled={busy}>{program.id ? "Update program" : "Add program"}</Button>
            {program.id ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => setProgram(emptyProgram)}>Cancel</Button>
            ) : null}
          </div>
        </form>

        <div className="overflow-x-auto border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <tr>
                <th className="p-2 text-left">Program</th>
                <th className="p-2 text-left">Network</th>
                <th className="p-2 text-left">Commission</th>
                <th className="p-2 text-right">Cookie</th>
                <th className="p-2 text-left">Payout</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {data.programs.map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="p-2">{p.name}{p.status === "paused" ? " (paused)" : ""}</td>
                  <td className="p-2 text-muted-foreground">{p.network}</td>
                  <td className="p-2">{p.commission}</td>
                  <td className="p-2 text-right font-mono tabular-nums">{p.cookie_days}d</td>
                  <td className="p-2 text-muted-foreground">{p.payout_method}</td>
                  <td className="p-2 text-right">
                    <button type="button" className="underline"
                      onClick={() => setProgram({
                        id: p.id, name: p.name, network: p.network, destination_url: p.destination_url,
                        subid_param: p.subid_param, commission: p.commission, cookie_days: String(p.cookie_days),
                        payout_method: p.payout_method, status: p.status, notes: p.notes,
                      })}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Link pages */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">Link pages (for Instagram &amp; TikTok accounts)</h2>
        <form onSubmit={submitBio} className="grid gap-3 border border-border p-4 md:grid-cols-4">
          <div>
            <span className={label}>Handle</span>
            <input className={input} value={bio.handle} required placeholder="knl-tools"
              onChange={(e) => setBio({ ...bio, handle: e.target.value })} />
          </div>
          <div>
            <span className={label}>Page title</span>
            <input className={input} value={bio.title} required maxLength={120}
              onChange={(e) => setBio({ ...bio, title: e.target.value })} />
          </div>
          <div>
            <span className={label}>Platform</span>
            <select className={input} value={bio.platform} onChange={(e) => setBio({ ...bio, platform: e.target.value })}>
              {platformRules.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" size="sm" disabled={busy}>{bio.id ? "Update page" : "Create page"}</Button>
          </div>
          <div className="md:col-span-4">
            <span className={label}>Intro</span>
            <input className={input} value={bio.intro} maxLength={400}
              onChange={(e) => setBio({ ...bio, intro: e.target.value })} />
          </div>
        </form>
        <ul className="space-y-1 text-xs">
          {data.bioPages.map((p) => (
            <li key={p.id} className="flex items-center justify-between border border-border px-3 py-2">
              <span>{p.title} <span className="text-muted-foreground">/l/{p.handle}</span></span>
              <button type="button" className="underline"
                onClick={() => setBio({ id: p.id, handle: p.handle, title: p.title, intro: p.intro, platform: p.platform, published: p.published })}>
                Edit
              </button>
            </li>
          ))}
          {!data.bioPages.length ? <li className="text-muted-foreground">No link pages yet.</li> : null}
        </ul>
      </section>

      {/* Commissions */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">Commissions</h2>
        <div className="border border-border p-4">
          <span className={label}>Paste a network export — date, program, tracking tag, amount, currency, status</span>
          <textarea className={`${input} mt-1 h-24 font-mono`} value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder="2026-09-14,HubSpot,hubspot-crm~pinterest~knltools,120,USD,pending" />
          <Button className="mt-2" size="sm" disabled={busy || csv.trim().length < 5}
            onClick={() => void run(() => importCsv({ data: { csv } }).then(() => setCsv("")), "Commissions imported.")}>
            Import
          </Button>
        </div>
        <div className="overflow-x-auto border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <tr>
                <th className="p-2 text-left">Date</th>
                <th className="p-2 text-left">Tracking tag</th>
                <th className="p-2 text-left">Platform</th>
                <th className="p-2 text-right">Amount</th>
                <th className="p-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.conversions.slice(0, 40).map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="p-2 font-mono">{c.occurred_on}</td>
                  <td className="p-2 font-mono text-muted-foreground">{c.subid || "—"}</td>
                  <td className="p-2">{c.platform || "—"}</td>
                  <td className="p-2 text-right font-mono tabular-nums">{c.currency} {Number(c.amount).toFixed(2)}</td>
                  <td className="p-2">{c.status}</td>
                </tr>
              ))}
              {!data.conversions.length ? (
                <tr><td colSpan={5} className="p-3 text-center text-muted-foreground">Nothing imported yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {/* Product round-up writer */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold tracking-tight">Product round-up writer</h2>
          <p className="text-[11px] text-muted-foreground">
            Paste 2–5 products (one per line: <span className="font-mono">Product name | https://product-url</span>) from
            Amazon, eBay or any program. The writer creates a tracked short link per product and drafts the post.
          </p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setRoundupResult(null);
            void run(
              () =>
                writeRoundup({ data: roundup }).then((result) => {
                  const r = result as { body: string; links: { name: string; short: string }[] };
                  setRoundupResult({ body: r.body, links: r.links });
                }),
              "Round-up drafted — copy it below.",
            );
          }}
          className="grid gap-3 border border-border p-4 md:grid-cols-3"
        >
          <div>
            <span className={label}>Program</span>
            <select className={input} value={roundup.program_id} required
              onChange={(e) => setRoundup({ ...roundup, program_id: e.target.value })}>
              <option value="">Choose…</option>
              {data.programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <span className={label}>Platform</span>
            <select className={input} value={roundup.platform}
              onChange={(e) => setRoundup({ ...roundup, platform: e.target.value })}>
              {platformRules.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" size="sm" disabled={busy}>Write the post</Button>
          </div>
          <div className="md:col-span-3">
            <span className={label}>Products</span>
            <textarea className={`${input} mt-1 h-24 font-mono`} value={roundup.products} required
              placeholder={"Kindle Paperwhite | https://www.amazon.com/dp/XXXX?tag=yourtag-20\nAnker power bank | https://www.ebay.com/itm/XXXX?mkevt=1..."}
              onChange={(e) => setRoundup({ ...roundup, products: e.target.value })} />
          </div>
        </form>
        {roundupResult ? (
          <div className="space-y-2 border border-border p-4">
            <span className={label}>Draft post</span>
            <textarea className={`${input} h-32`} readOnly value={roundupResult.body} />
            <div className="flex flex-wrap gap-3">
              <Button type="button" size="sm" variant="outline"
                onClick={() => void navigator.clipboard.writeText(roundupResult.body)}>
                Copy post
              </Button>
            </div>
            <span className={label}>Tracked product links</span>
            <ul className="space-y-1 text-xs">
              {roundupResult.links.map((l) => (
                <li key={l.short} className="flex items-center justify-between gap-2">
                  <span className="truncate">{l.name}</span>
                  <button type="button" className="font-mono underline"
                    onClick={() => void navigator.clipboard.writeText(l.short)}>
                    {l.short}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* Gumtree selling tracker */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold tracking-tight">Gumtree selling tracker</h2>
          <p className="text-[11px] text-muted-foreground">
            Gumtree has no affiliate program — income there comes from selling. Track the items you list, what they
            sold for, and keep the listing text next to your other channels.
          </p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(
              () =>
                saveGumtree({
                  data: {
                    ...(gumtree.id ? { id: gumtree.id } : {}),
                    title: gumtree.title,
                    url: gumtree.url,
                    price: gumtree.price ? Number(gumtree.price) : null,
                    currency: gumtree.currency,
                    status: gumtree.status as "listed" | "sold" | "paused",
                    notes: gumtree.notes,
                  },
                }).then(() => setGumtree(emptyGumtree)),
              "Listing saved.",
            );
          }}
          className="grid gap-3 border border-border p-4 md:grid-cols-4"
        >
          <div className="md:col-span-2">
            <span className={label}>Item</span>
            <input className={input} value={gumtree.title} required maxLength={160}
              onChange={(e) => setGumtree({ ...gumtree, title: e.target.value })} />
          </div>
          <div>
            <span className={label}>Price</span>
            <input className={input} type="number" min={0} step="0.01" value={gumtree.price}
              onChange={(e) => setGumtree({ ...gumtree, price: e.target.value })} />
          </div>
          <div>
            <span className={label}>Status</span>
            <select className={input} value={gumtree.status}
              onChange={(e) => setGumtree({ ...gumtree, status: e.target.value })}>
              <option value="listed">Listed</option>
              <option value="sold">Sold</option>
              <option value="paused">Paused</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <span className={label}>Listing URL</span>
            <input className={input} value={gumtree.url} required placeholder="https://www.gumtree.com/p/…"
              onChange={(e) => setGumtree({ ...gumtree, url: e.target.value })} />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm" disabled={busy}>{gumtree.id ? "Update" : "Add listing"}</Button>
            {gumtree.id ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => setGumtree(emptyGumtree)}>Cancel</Button>
            ) : null}
          </div>
        </form>
        <div className="overflow-x-auto border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <tr>
                <th className="p-2 text-left">Item</th>
                <th className="p-2 text-right">Price</th>
                <th className="p-2 text-left">Status</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {data.gumtree.map((g) => (
                <tr key={g.id} className="border-t border-border">
                  <td className="p-2">
                    <a href={g.url} target="_blank" rel="noopener noreferrer" className="underline">{g.title}</a>
                  </td>
                  <td className="p-2 text-right font-mono tabular-nums">
                    {g.price != null ? `${g.currency} ${Number(g.price).toFixed(2)}` : "—"}
                  </td>
                  <td className="p-2">{g.status}</td>
                  <td className="p-2 text-right">
                    <button type="button" className="mr-3 underline"
                      onClick={() => setGumtree({
                        id: g.id, title: g.title, url: g.url,
                        price: g.price != null ? String(g.price) : "",
                        currency: g.currency, status: g.status, notes: g.notes,
                      })}>
                      Edit
                    </button>
                    <button type="button" className="text-destructive underline"
                      onClick={() => void run(() => removeGumtree({ data: { id: g.id } }), "Listing removed.")}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!data.gumtree.length ? (
                <tr><td colSpan={4} className="p-3 text-center text-muted-foreground">No listings tracked yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold tracking-tight">Posting rules the engine enforces</h2>
        <div className="overflow-x-auto border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <tr>
                <th className="p-2 text-left">Platform</th>
                <th className="p-2 text-left">Links</th>
                <th className="p-2 text-right">Max / day</th>
                <th className="p-2 text-right">Min gap</th>
                <th className="p-2 text-left">Note</th>
              </tr>
            </thead>
            <tbody>
              {platformRules.map((rule) => (
                <tr key={rule.id} className="border-t border-border">
                  <td className="p-2">{rule.label}</td>
                  <td className="p-2">{rule.links === "bio" ? "Link page only" : rule.links === "none" ? "No links" : "In the post"}</td>
                  <td className="p-2 text-right font-mono tabular-nums">{rule.dailyCap}</td>
                  <td className="p-2 text-right font-mono tabular-nums">{rule.minGapMinutes}m</td>
                  <td className="p-2 text-muted-foreground">{rule.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
