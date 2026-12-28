import { useEffect, useState } from "react";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  deleteMyService,
  getMyStore,
  saveMyService,
  setMyServiceActive,
  saveMyStore,
} from "@/lib/market.functions";
import { initialsOf, money } from "@/lib/market-embed";
import { Plus, Pencil, Trash2, Copy, Package, ExternalLink, Search, Sheet, Send } from "lucide-react";
import { categoryOf, isMallCategory, mallCategories } from "@/lib/mall-categories";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { copyLink } from "@/components/market/share-bar";
import { storeShortUrl } from "@/lib/store-link";
import { GalleryEditor } from "@/components/market/gallery-editor";
import { ImageField } from "@/components/market/image-field";
import {
  normalizeStoreForm,
  normalizeUrl,
  normalizeHandle,
  type FieldErrors,
} from "@/lib/market-normalize";
import { listMyStoreRequests, type StoreRequest } from "@/lib/market-orders.functions";
import { ContactClicksPanel } from "@/components/market/contact-clicks-panel";
import { cn } from "@/lib/utils";
import { StoreAutomationPanel } from "@/components/market/store-automation-panel";
import { SheetImportDialog } from "@/components/market/sheet-import";
import { importStoreSheet } from "@/lib/store-sheet.functions";
import { getMyStoreAutomation, postMyListing } from "@/lib/store-automation.functions";
import { getMyModules } from "@/lib/business-modules.functions";
import { supabase } from "@/integrations/supabase/client";


export const Route = createFileRoute("/_authenticated/store")({
  beforeLoad: async () => {
    const modules = await getMyModules();
    if (!modules.enabled.includes("store")) throw redirect({ to: "/os", search: { m: "home" } });
  },
  head: () => ({
    meta: [
      { title: "My storefront — KnL Mall" },
      {
        name: "description",
        content: "Manage your KnL Mall store details, products, services and customer requests.",
      },
      { property: "og:title", content: "My storefront — KnL Mall" },
      { property: "og:description", content: "Manage your KnL Mall storefront and listings in one simple workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StoreEditor,
});

const emptyStore = {
  handle: "",
  display_name: "",
  tagline: "",
  bio: "",
  avatar_url: "",
  background_url: "",
  music_url: "",
  accent: "aurora",
  card_style: "holo",
  brand_color: "",
  light_mode: false,
  font_style: "modern",
  music_autoplay: true,
  location: "",
  business_type: "",
  mall_category: "",
  opening_hours: "",
  whatsapp_number: "",
  notify_rule: "whatsapp",
  google_script_url: "",
  published: true,
};

type StoreForm = typeof emptyStore;

const emptyService = {
  kind: "service" as "service" | "product",
  title: "",
  description: "",
  price: "",
  currency: "GHS",
  delivery_time: "",
  image_url: "",
  tags: "",
  category: "",
  stock: "",
  condition: "new",
  sizes: "",
  colours: "",
  made_to_order: false,
  available_today: true,
  active: true,
};

const splitList = (v: string) => v.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20);
const nullable = (v: string) => (v.trim() ? v.trim() : null);

function StoreEditor() {
  const queryClient = useQueryClient();
  const fetchStore = useServerFn(getMyStore);
  const saveStore = useServerFn(saveMyStore);
  const saveService = useServerFn(saveMyService);
  const removeService = useServerFn(deleteMyService);
  const toggleService = useServerFn(setMyServiceActive);
  const postListing = useServerFn(postMyListing);
  const [postingId, setPostingId] = useState<string | null>(null);
  async function onPostListing(id: string) {
    if (!data?.store) return;
    setPostingId(id);
    const res = await postListing({ data: { storefront_id: data.store.id, listing_id: id } }).catch(() => ({ ok: false, detail: "Could not post this listing." }));
    setPostingId(null);
    if (res.ok) toast.success("Posted to your pages", { description: res.detail });
    else toast.error("Not posted", { description: res.detail });
  }

  // Only hit authenticated server fns once a Supabase session is actually
  // present in the browser; otherwise the bearer attacher sends no header.
  const [hasSession, setHasSession] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session?.access_token));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setHasSession(Boolean(session?.access_token));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const { data, isLoading, error: storeLoadError } = useQuery({
    queryKey: ["my-store"],
    queryFn: () => fetchStore(),
    enabled: hasSession,
  });

  const fetchRequests = useServerFn(listMyStoreRequests);
  const { data: requests = [], error: requestsError } = useQuery<StoreRequest[]>({
    queryKey: ["my-store-requests"],
    queryFn: () => fetchRequests(),
    enabled: hasSession,
  });


  const [form, setForm] = useState<StoreForm>(emptyStore);
  const storeCat = categoryOf({ mall_category: form.mall_category, business_type: form.business_type });
  const [service, setService] = useState(emptyService);
  const [listingOpen, setListingOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [tab, setTab] = useState("listings");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serviceErrors, setServiceErrors] = useState<FieldErrors>({});
  const [serviceError, setServiceError] = useState<string | null>(null);

  useEffect(() => {
    if (!data?.store) return;
    const s = data.store;
    setForm({
      handle: s.handle,
      display_name: s.display_name,
      tagline: s.tagline ?? "",
      bio: s.bio ?? "",
      avatar_url: s.avatar_url ?? "",
      background_url: s.background_url ?? "",
      music_url: s.music_url ?? "",
      accent: s.accent,
      card_style: s.card_style ?? "holo",
      brand_color: s.brand_color ?? "",
      light_mode: s.light_mode === true,
      font_style: s.font_style ?? "modern",
      music_autoplay: s.music_autoplay !== false,
      location: s.location ?? "",
      business_type: s.business_type ?? "",
      mall_category: s.mall_category ?? "",
      opening_hours: s.opening_hours ?? "",
      whatsapp_number: s.whatsapp_number ?? "",
      notify_rule: s.notify_rule ?? "whatsapp",
      google_script_url: s.google_script_url ?? "",
      published: s.published,
    });
  }, [data?.store]);

  const set = (k: keyof StoreForm, v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => {
      if (!e[k]) return e;
      const { [k]: _drop, ...rest } = e;
      return rest;
    });
  };

  /** Fix up pasted links / handles as soon as the field loses focus. */
  const normalizeField = (k: "handle" | "avatar_url" | "background_url" | "music_url") =>
    setForm((f) => ({
      ...f,
      [k]: k === "handle" ? normalizeHandle(f.handle) : normalizeUrl(f[k]),
    }));

  const fieldError = (k: string) =>
    errors[k] ? (
      <p className="text-[11px] text-destructive">{errors[k]}</p>
    ) : null;

  async function onSaveStore() {
    const { normalized, errors: found } = normalizeStoreForm(form);
    setForm((f) => ({ ...f, ...normalized }));
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error(`${Object.keys(found).length} field${Object.keys(found).length > 1 ? "s need" : " needs"} attention`, {
        description: Object.values(found)[0],
      });
      return;
    }
    setBusy(true);
    const res = await saveStore({
      data: {
        handle: normalized.handle,
        display_name: normalized.display_name,
        tagline: nullable(normalized.tagline),
        bio: nullable(normalized.bio),
        avatar_url: nullable(normalized.avatar_url),
        background_url: nullable(normalized.background_url),
        music_url: nullable(normalized.music_url),
        accent: form.accent as "aurora" | "solar" | "nebula" | "void",
        card_style: form.card_style as
          | "holo"
          | "orbit"
          | "monolith"
          | "shard"
          | "prism"
          | "circuit"
          | "veil"
          | "terminal",
        brand_color: form.brand_color,
        light_mode: form.light_mode,
        font_style: form.font_style as "modern" | "editorial" | "rounded" | "mono",
        music_autoplay: form.music_autoplay,
        location: nullable(normalized.location),
        business_type: nullable(normalized.business_type ?? form.business_type),
        mall_category: isMallCategory(form.mall_category) ? form.mall_category : null,
        opening_hours: nullable(form.opening_hours),
        whatsapp_number: nullable(form.whatsapp_number),
        notify_rule: form.notify_rule as "whatsapp" | "email" | "both",
        google_script_url: nullable(normalized.google_script_url ?? form.google_script_url),
        published: form.published,
      },
    }).catch(() => ({
      ok: false,
      error: "Could not reach the server. Try again.",
      fieldErrors: {} as FieldErrors,
      store: null,
    }));
    setBusy(false);
    if (!res.ok) {
      setErrors(res.fieldErrors ?? {});
      toast.error(res.error ?? "Could not save your store");
      return;
    }
    setErrors({});
    const savedStore = res.store;
    if (savedStore) {
      setForm((f) => ({
        ...f,
        handle: savedStore.handle,
        avatar_url: savedStore.avatar_url ?? "",
        background_url: savedStore.background_url ?? "",
        music_url: savedStore.music_url ?? "",
      }));
    }
    toast.success("Storefront saved");
    void queryClient.invalidateQueries({ queryKey: ["my-store"] });
  }


  const svcFieldError = (k: string) =>
    serviceErrors[k] ? (
      <p className="text-[11px] text-destructive">
        <span className="font-mono">{k}</span>: {serviceErrors[k]}
      </p>
    ) : null;

  function startEdit(s: {
    id: string;
    kind: string;
    title: string;
    description: string | null;
    price: number;
    currency: string;
    delivery_time: string | null;
    image_url: string | null;
    images?: string[] | null;
    tags: string[];
    category: string | null;
    stock: number | null;
    condition: string | null;
    sizes?: string[];
    colours?: string[];
    made_to_order?: boolean;
    available_today?: boolean;
    active?: boolean;
  }) {
    setEditingId(s.id);
    setImages(s.images?.length ? s.images : s.image_url ? [s.image_url] : []);
    setServiceErrors({});
    setServiceError(null);
    setService({
      kind: s.kind === "product" ? "product" : "service",
      title: s.title,
      description: s.description ?? "",
      price: s.price ? String(s.price) : "",
      currency: s.currency,
      delivery_time: s.delivery_time ?? "",
      image_url: s.image_url ?? "",
      tags: s.tags.join(", "),
      category: s.category ?? "",
      stock: s.stock == null ? "" : String(s.stock),
      condition: s.condition ?? "new",
      sizes: (s.sizes ?? []).join(", "),
      colours: (s.colours ?? []).join(", "),
      made_to_order: s.made_to_order === true,
      available_today: s.available_today !== false,
      active: s.active !== false,
    });
    setListingOpen(true);
  }

  function cancelEdit() {
    setEditingId(null);
    setService(emptyService);
    setImages([]);
    setServiceErrors({});
    setServiceError(null);
  }

  async function onToggleActive(id: string, active: boolean) {
    setBusy(true);
    const res = await toggleService({ data: { id, active } }).catch(() => ({
      ok: false,
      error: "Could not update this listing.",
    }));
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not update this listing");
      return;
    }
    toast.success(active ? "Listing is live" : "Listing hidden from your storefront");
    void queryClient.invalidateQueries({ queryKey: ["my-store"] });
  }

  async function onSaveListing() {
    setServiceErrors({});
    setServiceError(null);
    const isProduct = service.kind === "product";
    if (!service.title.trim()) {
      setServiceErrors({ title: `Give the ${service.kind} a title.` });
      toast.error("Give the listing a title");
      return;
    }
    setBusy(true);
    const res = await saveService({
      data: {
        id: editingId,
        kind: service.kind,
        title: service.title.trim(),
        description: nullable(service.description),
        price: Number(service.price) || 0,
        currency: service.currency as "GHS" | "USD",
        delivery_time: nullable(service.delivery_time),
        image_url: images[0] ?? nullable(service.image_url),
        images,
        category: nullable(service.category),
        stock: isProduct && service.stock.trim() ? Number(service.stock) : null,
        condition: isProduct ? (service.condition as "new" | "refurbished" | "used") : null,
        tags: service.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 6),
        sizes: splitList(service.sizes),
        colours: splitList(service.colours),
        made_to_order: service.made_to_order,
        available_today: service.available_today,
        active: service.active,
      },
    }).catch((e: unknown) => ({
      ok: false,
      error: e instanceof Error ? e.message : "Could not save this listing.",
    }));
    setBusy(false);
    if (!res.ok) {
      const fieldErrs =
        "fieldErrors" in res && res.fieldErrors ? (res.fieldErrors as FieldErrors) : {};
      setServiceErrors(fieldErrs);
      setServiceError(res.error ?? "Could not save this listing");
      toast.error(res.error ?? "Could not save this listing");
      return;
    }
    setService(emptyService);
    setImages([]);
    setEditingId(null);
    toast.success(editingId ? "Listing updated" : "Listing published");
    setListingOpen(false);
    void queryClient.invalidateQueries({ queryKey: ["my-store"] });
  }

  async function onRemove(id: string) {
    setBusy(true);
    const res = await removeService({ data: { id } }).catch(() => ({ ok: false, error: "Could not remove this listing." }));
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not remove");
      return;
    }
    setDeleteId(null);
    toast.success("Listing removed");
    void queryClient.invalidateQueries({ queryKey: ["my-store"] });
  }

  const services = data?.services ?? [];
  const filtered = services.filter((item) => `${item.title} ${item.category ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="os-brand mx-auto w-full max-w-6xl text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div><p className="text-xs font-medium text-muted-foreground">KnL Mall</p><h1 className="mt-1 text-2xl font-bold">My storefront</h1></div>
        <div className="flex flex-wrap gap-2">
          {data?.store?.published && <Button variant="outline" asChild><Link to="/market/$handle" params={{ handle: data.store.handle }}><ExternalLink className="size-4" />View store</Link></Button>}
          <Button variant="outline" disabled={!data?.store} onClick={() => setSheetOpen(true)}><Sheet className="size-4" />Import from spreadsheet</Button>
          <Button disabled={busy || !data?.store} onClick={() => { cancelEdit(); setListingOpen(true); }}><Plus className="size-4" />Add listing</Button>
        </div>
      </header>
      {storeLoadError ? <div role="alert" className="py-8 text-destructive">Could not load your storefront. <Button variant="outline" onClick={() => void queryClient.invalidateQueries({ queryKey: ["my-store"] })}>Try again</Button></div> : isLoading || !hasSession ? <p className="py-8 text-muted-foreground">Loading your store…</p> : <>
        <div className="flex flex-wrap items-center justify-between gap-4 py-5">
          <div className="flex min-w-0 items-center gap-3">
            {form.avatar_url ? <img src={form.avatar_url} alt="Store logo" className="size-14 shrink-0 rounded-sm border border-border object-cover" /> : <span className="flex size-14 shrink-0 items-center justify-center rounded-sm bg-muted text-lg font-bold">{initialsOf(form.display_name || "Store")}</span>}
            <div className="min-w-0"><h2 className="break-words font-semibold">{data?.store?.display_name || "Your store"}</h2><p className="text-sm text-muted-foreground">{services.length} listings · {services.filter((s) => s.active).length} live</p></div>
          </div>
          {data?.store && <Button variant="outline" disabled={!data.store.published} onClick={() => void copyLink(storeShortUrl(data.store.handle))}><Copy className="size-4" />Copy store link</Button>}
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-sm bg-muted p-1">
            <TabsTrigger value="listings" className="rounded-sm">Listings</TabsTrigger><TabsTrigger value="details" className="rounded-sm">Store details</TabsTrigger><TabsTrigger value="requests" className="rounded-sm">Requests{requests.length > 0 ? ` (${requests.length})` : ""}</TabsTrigger><TabsTrigger value="automation" className="rounded-sm">Automation</TabsTrigger>
          </TabsList>
          <TabsContent value="listings" className="mt-5">
            <div className="relative mb-5 max-w-sm"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search listings" className="pl-9" placeholder="Search listings" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            {filtered.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => <article key={item.id} className="overflow-hidden rounded-sm border border-border bg-card">
              <div className="relative aspect-[4/3] bg-muted">{item.images?.[0] || item.image_url ? <img src={item.images?.[0] || item.image_url || ""} alt={item.title} className="size-full object-contain" /> : <div className="flex size-full items-center justify-center"><Package className="size-10 text-muted-foreground" /></div>}<span className={cn("absolute left-3 top-3 rounded-sm px-2 py-1 text-xs font-medium", item.active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{item.active ? "Live" : "Hidden"}</span></div>
              <div className="p-4"><p className="text-xs capitalize text-muted-foreground">{item.kind}{item.category ? ` · ${item.category}` : ""}</p><h3 className="mt-1 break-words font-semibold">{item.title}</h3><p className="mt-2 font-mono font-semibold">{item.price > 0 ? money(item.price, item.currency) : "On request"}</p>{item.kind === "product" && item.stock != null && <p className="mt-1 text-xs text-muted-foreground">{item.stock} in stock</p>}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"><Button variant="outline" size="sm" disabled={busy} onClick={() => startEdit(item)}><Pencil className="size-3.5" />Edit</Button><Button variant="outline" size="sm" disabled={busy || postingId === item.id || !item.active} title={item.active ? "Post to your connected social pages" : "Make the listing visible first"} onClick={() => void onPostListing(item.id)}><Send className="size-3.5" />{postingId === item.id ? "Posting…" : "Post"}</Button><label className="flex items-center gap-2 text-xs"><Switch aria-label={`Show ${item.title} on storefront`} checked={item.active} disabled={busy} onCheckedChange={(active) => void onToggleActive(item.id, active)} />Visible</label><Button variant="ghost" size="icon" disabled={busy} aria-label={`Delete ${item.title}`} title="Delete listing" onClick={() => setDeleteId(item.id)}><Trash2 className="size-4 text-destructive" /></Button></div></div>
            </article>)}</div> : <div className="py-16 text-center"><Package className="mx-auto mb-4 size-10 text-muted-foreground" /><h3 className="font-semibold">{search ? "No matching listings" : "No listings yet"}</h3>{!search && <Button className="mt-4" disabled={!data?.store} onClick={() => { cancelEdit(); setListingOpen(true); }}><Plus className="size-4" />Add your first listing</Button>}{!data?.store && <Button variant="outline" className="ml-2 mt-4" onClick={() => setTab("details")}>Set up store</Button>}</div>}
          </TabsContent>
          <TabsContent value="details" className="mt-6">
            <form className="max-w-3xl space-y-6" onSubmit={(e) => { e.preventDefault(); void onSaveStore(); }}>
              <h2 className="font-semibold">Store details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="store-name">Store name</Label><Input id="store-name" value={form.display_name} onChange={(e) => set("display_name", e.target.value)} aria-invalid={Boolean(errors["display_name"])} />{fieldError("display_name")}</div>
                <div className="space-y-2"><Label htmlFor="store-handle">Store handle</Label><Input id="store-handle" value={form.handle} onBlur={() => normalizeField("handle")} onChange={(e) => set("handle", e.target.value)} aria-invalid={Boolean(errors["handle"])} />{form.handle && <p className="break-all text-xs text-muted-foreground">Your store link: <span className="font-mono text-foreground">{storeShortUrl(normalizeHandle(form.handle)).replace("https://", "")}</span></p>}{fieldError("handle")}</div>
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="store-tagline">Short description</Label><Input id="store-tagline" value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />{fieldError("tagline")}</div>
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="store-about">About your store</Label><Textarea id="store-about" rows={3} value={form.bio} onChange={(e) => set("bio", e.target.value)} />{fieldError("bio")}</div>
                <div className="space-y-2"><Label htmlFor="store-location">Location</Label><Input id="store-location" value={form.location} onChange={(e) => set("location", e.target.value)} />{fieldError("location")}</div>
                <div className="space-y-2"><Label htmlFor="store-business">Business type</Label><Input id="store-business" value={form.business_type} onChange={(e) => set("business_type", e.target.value)} />{fieldError("business_type")}</div>
                <div className="space-y-2"><Label htmlFor="store-category">KnL Mall category</Label><select id="store-category" className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm" value={form.mall_category} onChange={(e) => set("mall_category", e.target.value)}><option value="">Choose where buyers find you…</option>{mallCategories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></div>
                <div className="space-y-2"><Label htmlFor="store-hours">Opening hours</Label><Input id="store-hours" placeholder="e.g. Mon–Sat 8am–9pm, Sun 12–6pm" value={form.opening_hours} onChange={(e) => set("opening_hours", e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="store-whatsapp">WhatsApp number</Label><Input id="store-whatsapp" type="tel" value={form.whatsapp_number} onChange={(e) => set("whatsapp_number", e.target.value)} />{fieldError("whatsapp_number")}</div>
                <div className="space-y-2"><Label htmlFor="store-notifications">Order notifications</Label><select id="store-notifications" className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm" value={form.notify_rule} onChange={(e) => set("notify_rule", e.target.value)}><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="both">WhatsApp and email</option></select>{fieldError("notify_rule")}</div>
              </div>
              <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2"><ImageField label="Store logo" value={form.avatar_url} onChange={(v) => set("avatar_url", v)} onBlur={() => normalizeField("avatar_url")} error={fieldError("avatar_url")} /><ImageField label="Cover photo" value={form.background_url} onChange={(v) => set("background_url", v)} onBlur={() => normalizeField("background_url")} error={fieldError("background_url")} previewClassName="h-20 w-full object-cover" /></div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5"><label className="flex items-center gap-3 text-sm"><Switch checked={form.published} onCheckedChange={(v) => set("published", v)} aria-label="Publish storefront" />{form.published ? "Store visible to buyers" : "Store hidden from buyers"}</label><Button type="submit" disabled={busy}>{busy ? "Saving…" : data?.store ? "Save store details" : "Create storefront"}</Button></div>
            </form>
          </TabsContent>
          <TabsContent value="requests" className="mt-6"><h2 className="font-semibold">Customer requests</h2>{requestsError ? <p role="alert" className="mt-4 text-destructive">Could not load customer requests.</p> : requests.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">No requests yet.</p>
            ) : (
              <div className="mt-4 divide-y border">
                {requests.map((r) => {
                  const p = r.payload;
                  return (
                    <div key={r.id} className="grid gap-1 p-3 text-xs sm:grid-cols-[1fr_auto]">
                      <div className="space-y-1">
                        <p className="font-mono uppercase tracking-[0.14em]">
                          {String(p["listing_title"] ?? "Listing")} · ×
                          {String(p["quantity"] ?? 1)}
                        </p>
                        <p className="text-muted-foreground">
                          {r.contact_name ?? "Buyer"} · {r.email ?? "no email"}
                          {r.phone ? ` · ${r.phone}` : ""}
                        </p>
                        {p["message"] ? (
                          <p className="text-muted-foreground">{String(p["message"])}</p>
                        ) : null}
                      </div>
                      <div className="text-right text-muted-foreground">
                        <p className="font-mono tabular-nums">
                          {money(Number(p["total"] ?? 0), String(p["currency"] ?? "USD"))}
                        </p>
                        <p className="uppercase tracking-[0.14em]">{r.status}</p>
                        <p>{new Date(r.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}<div className="mt-8"><ContactClicksPanel /></div></TabsContent>
          <TabsContent value="automation" className="mt-6">{data?.store && hasSession ? <MyContentAutomation /> : <p className="text-sm text-muted-foreground">Create your storefront first.</p>}</TabsContent>
        </Tabs>
      </>}
      <Dialog open={listingOpen} onOpenChange={(open) => { if (!busy) { setListingOpen(open); if (!open) cancelEdit(); } }}>
        <DialogContent className="os-brand max-h-[90vh] max-w-3xl overflow-y-auto rounded-sm text-foreground" aria-describedby={undefined}><DialogTitle>{editingId ? "Edit listing" : "Add listing"}</DialogTitle>
                      <div
              id="listing-form"
              className="grid gap-4 sm:grid-cols-3"
            >
              <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
                <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {editingId ? "Editing listing" : "New listing"}
                </span>
                {(["service", "product"] as const).map((k) => (
                  <Button
                    key={k}
                    type="button"
                    variant={service.kind === k ? "default" : "outline"}
                    aria-pressed={service.kind === k}
                    onClick={() => setService((s) => ({ ...s, kind: k }))}
                    className="capitalize"
                  >
                    {k}
                  </Button>
                ))}
                <label className="flex items-center gap-2 text-sm sm:ml-auto">
                  <Switch aria-label="Listing visible on storefront" checked={service.active} onCheckedChange={(active) => setService((s) => ({ ...s, active }))} />
                  Visible on storefront
                </label>
              </div>
              {serviceError ? (
                <div className="border border-destructive/40 bg-destructive/10 px-3 py-2 sm:col-span-3">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-destructive">
                    Listing not saved
                  </p>
                  <p className="mt-1 text-xs text-destructive">{serviceError}</p>
                  {Object.keys(serviceErrors).length > 0 ? (
                    <ul className="mt-2 space-y-0.5">
                      {Object.entries(serviceErrors).map(([field, reason]) => (
                        <li key={field} className="text-[11px] text-destructive">
                          <span className="font-mono">{field}</span>: {reason}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
              <div>
                <Input
                  placeholder={service.kind === "product" ? "Product name" : "Service title"}
                  value={service.title}
                  aria-invalid={Boolean(serviceErrors["title"])}
                  onChange={(e) => setService((s) => ({ ...s, title: e.target.value }))}
                />
                {svcFieldError("title")}
              </div>
              <div>
                <Input
                  placeholder="Price"
                  inputMode="decimal"
                  value={service.price}
                  aria-invalid={Boolean(serviceErrors["price"])}
                  onChange={(e) => setService((s) => ({ ...s, price: e.target.value }))}
                />
                {svcFieldError("price")}
              </div>
              <div>
                <select
                  className="h-9 w-full border border-input bg-background px-2 text-sm"
                  value={service.currency}
                  onChange={(e) => setService((s) => ({ ...s, currency: e.target.value }))}
                >
                  <option value="GHS">GHS</option>
                  <option value="USD">USD</option>
                </select>
                {svcFieldError("currency")}
              </div>
              <div>
                <Input
                  placeholder={
                    storeCat === "food"
                      ? "Menu section (e.g. Mains, Drinks)"
                      : storeCat === "fashion"
                        ? "Collection (e.g. Summer 2026)"
                        : service.kind === "product"
                          ? "Category (e.g. Electronics)"
                          : "Category (e.g. Branding)"
                  }
                  value={service.category}
                  aria-invalid={Boolean(serviceErrors["category"])}
                  onChange={(e) => setService((s) => ({ ...s, category: e.target.value }))}
                />
                {svcFieldError("category")}
              </div>
              {service.kind === "product" ? (
                <>
                  <div>
                    <Input
                      placeholder="Stock quantity"
                      inputMode="numeric"
                      value={service.stock}
                      aria-invalid={Boolean(serviceErrors["stock"])}
                      onChange={(e) => setService((s) => ({ ...s, stock: e.target.value }))}
                    />
                    {svcFieldError("stock")}
                  </div>
                  <div>
                    <select
                      className="h-9 w-full border border-input bg-background px-2 text-sm"
                      value={service.condition}
                      onChange={(e) => setService((s) => ({ ...s, condition: e.target.value }))}
                    >
                      <option value="new">New</option>
                      <option value="refurbished">Refurbished</option>
                      <option value="used">Used</option>
                    </select>
                    {svcFieldError("condition")}
                  </div>
                </>
              ) : null}
              <div>
                <Input
                  placeholder={
                    service.kind === "product" ? "Shipping time (e.g. 3 days)" : "Delivery time (e.g. 5 days)"
                  }
                  value={service.delivery_time}
                  aria-invalid={Boolean(serviceErrors["delivery_time"])}
                  onChange={(e) => setService((s) => ({ ...s, delivery_time: e.target.value }))}
                />
                {svcFieldError("delivery_time")}
              </div>
              {storeCat === "fashion" && (
                <>
                  <Input placeholder="Sizes (e.g. S, M, L, XL)" value={service.sizes} onChange={(e) => setService((s) => ({ ...s, sizes: e.target.value }))} />
                  <Input placeholder="Colours (e.g. Black, Gold)" value={service.colours} onChange={(e) => setService((s) => ({ ...s, colours: e.target.value }))} />
                  <label className="flex items-center gap-2 text-sm"><Switch checked={service.made_to_order} onCheckedChange={(v) => setService((s) => ({ ...s, made_to_order: v }))} />Made to measure (custom orders)</label>
                </>
              )}
              {storeCat === "food" && (
                <label className="flex items-center gap-2 text-sm"><Switch checked={service.available_today} onCheckedChange={(v) => setService((s) => ({ ...s, available_today: v }))} />{service.available_today ? "Available today" : "Sold out today"}</label>
              )}
              <div className="sm:col-span-2">
                <Label className="mb-2 block text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {storeCat === "fashion" ? "Photos & style gallery" : "Photo gallery"}
                </Label>
                <GalleryEditor
                  images={images}
                  onChange={setImages}
                  error={serviceErrors["images"] ?? serviceErrors["image_url"] ?? null}
                />
              </div>

              <div className="sm:col-span-3">
                <Textarea
                  rows={3}
                  placeholder={
                    service.kind === "product"
                      ? "Describe the item, specs and what is included"
                      : "What the buyer gets"
                  }
                  value={service.description}
                  aria-invalid={Boolean(serviceErrors["description"])}
                  onChange={(e) => setService((s) => ({ ...s, description: e.target.value }))}
                />
                {svcFieldError("description")}
              </div>
              <Button
                variant="secondary"
                className="sm:col-span-1"
                disabled={busy || !data?.store}
                onClick={() => void onSaveListing()}
              >
                {editingId
                  ? "Save changes"
                  : service.kind === "product"
                    ? "Add product"
                    : "Add service"}
              </Button>
              {!data?.store ? (
                <p className="self-center text-xs text-muted-foreground sm:col-span-2">
                  Save your storefront first.
                </p>
              ) : null}
            </div>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(deleteId)} onOpenChange={(open) => { if (!open && !busy) setDeleteId(null); }}><DialogContent className="os-brand text-foreground" aria-describedby={undefined}><DialogTitle>Delete listing?</DialogTitle><p className="text-sm text-muted-foreground">This removes the listing from your store. This cannot be undone.</p><div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setDeleteId(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={() => { if (deleteId) void onRemove(deleteId); }}>{busy ? "Deleting…" : "Delete listing"}</Button></div></DialogContent></Dialog>
      <SheetImportDialog
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        initialUrl={data?.store?.sheet_url ?? ""}
        importFn={importStoreSheet}
        onImported={() => void queryClient.invalidateQueries({ queryKey: ["my-store"] })}
        heading="Import listings from a spreadsheet"
        description="Fetch products from a Google Sheet straight into your store. The link is saved on your store account so you can re-fetch it any time."
      />
    </div>
  );
}

function MyContentAutomation() {
  const load = useServerFn(getMyStoreAutomation);
  const { data, isLoading, error } = useQuery({ queryKey: ["my-store-automation"], queryFn: () => load() });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading automation…</p>;
  if (error) return <p role="alert" className="text-sm text-destructive">Could not load automation settings.</p>;
  if (!data) return null;
  return <div><h2 className="mb-5 font-semibold">Content automation</h2><StoreAutomationPanel view={data} queryKey={["my-store-automation"]} /></div>;
}
